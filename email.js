'use strict';
function startEmail(queue,release){
  const byId=id=>document.getElementById(id);
  const accounts=new Set();
  const pending=new Set();
  const names={gmail:'Gmail',ms:'Microsoft'};
  const note=byId('mail-note');
  const results=byId('mail-results');
  let bank=[];
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),
    b=>b.toString(16).padStart(2,'0')).join('');

  // Konto-ID:n är publika OAuth-klient-ID:n från installationens egna registreringar.
  function authorize(provider){
    const clientId=byId(provider+'-id').content.trim();
    if(!clientId){
      note.textContent=names[provider]+' är inte konfigurerat. Ett registrerat klient-ID krävs. Se OAUTH.md.';
      return;
    }
    const diag=byId('diag-popup');
    if(!navigator.onLine){
      note.textContent='Anslut till internet för att logga in.';return;
    }
    let channel,slow,timer,received=false;
    function close(){
      clearTimeout(slow);
      clearTimeout(timer);
      channel?.close();
      pending.delete(close);
    }
    function problem(text){
      close();
      diag.textContent='Inloggningen startade inte eller avbröts';
      note.textContent=text;
    }
    try{
      const state=random(),verifier=random();
      channel=new BroadcastChannel('sf-'+state);
      pending.add(close);
      slow=setTimeout(()=>{
        diag.textContent='Inget svar från inloggningsfliken';
        note.textContent='Inget svar från inloggningsfliken. Tillåt popupfönster för webbplatsen i Safari och försök igen i samma webbläsare.';
      },7000);
      timer=setTimeout(()=>problem('Inloggningen tog för lång tid. Försök igen.'),300000);
      channel.onmessage=async({data})=>{
        if(!pending.has(close))return;
        if(data?.version!==release){
          problem('Inloggningsfliken har en annan version. Stäng den och öppna appen på nytt.');return;
        }
        try{
          if(data.type==='ready'){
            if(received)return;
            received=true;
            clearTimeout(slow);
            diag.textContent='Inloggningsflik '+release+' svarade';
            let challenge='';
            if(provider==='ms'){
              const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
              challenge=btoa(String.fromCharCode(...new Uint8Array(bytes)))
                .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
            }
            if(pending.has(close))channel.postMessage({provider,clientId,challenge,version:release});
            return;
          }
          if(!received||data.type!==provider||!(provider==='ms'?data.code:data.access_token)){
            problem(data.type==='sdk-error'?'Googles inloggning kunde inte laddas. Kontrollera nätet och innehållsblockerare.':
              'Inloggningen avbröts eller saknar läsbehörighet. Tillåt popupfönster om Safari blockerade inloggningen.');
            return;
          }
          close();
          const grant=provider==='ms'?{clientId,verifier,code:data.code}:
            {access_token:data.access_token,expires_in:data.expires_in};
          connect(provider,grant);
        }catch{problem('Kunde inte slutföra inloggningen. Öppna appen igen i Safari.')}
      };
      diag.textContent='Väntar på inloggningsfliken';
      note.textContent='Slutför inloggningen i den nya fliken. Öppnas ingen flik, tillåt popupfönster.';
      // Behåll användargesten i Safari. Med noopener kan null även betyda att öppningen lyckades.
      window.open('./oauth.html?v='+release+'#state='+state,'_blank','noopener,noreferrer');
    }catch{problem('Kunde inte öppna inloggningen. Kontrollera popupfönster och webbplatsbehörigheter i Safari.')}
  }

  function button(title,action){
    const b=el('button',title);
    b.type='button';b.onclick=action;return b;
  }

  let refresh;
  function refreshSoon(){
    if(!refresh)refresh=setTimeout(()=>{refresh=null;renderMail()},1000);
  }
  function remove(a){
    clearTimeout(a.probe);a.worker.terminate();
    queue.remove(a);
    a.hits.clear();
    accounts.delete(a);
    drafts.clear();choices.clear();expanded.clear();
    a.row.remove();
    renderMail();
  }
  function start(a,resume=false){
    if(a.busy||!a.ready)return;
    const days=Number(byId('mail-period').value);
    const from=days?Date.now()-days*86400000:0;
    const mode=byId('mail-mode').value;
    if(!resume){
      drafts.clear();
      a.hits.clear();
      a.count=0;a.estimate=0;a.skipped=0;
      a.period=byId('mail-period').selectedOptions[0].textContent;
      a.mode=mode==='fast'?'Snabb':'Grundlig';
    }
    a.selection=resume?a.selection:days+':'+mode;
    a.busy=true;a.partial=true;
    a.run.disabled=true;
    a.resume.hidden=true;
    a.stop.hidden=false;
    a.show('Söker …');
    renderMail();
    a.worker.postMessage(resume?{type:'resume'}:{type:'search',from,mode});
  }
  function connect(provider,grant){
    let worker;
    try{worker=new Worker('./mail-worker.js?v='+release)}
    catch{note.textContent='Det gick inte att starta e-postanalysen i webbläsaren.';return}
    const row=el('div',''),name=el('b',names[provider]),progress=el('p','Ansluter …');
    const meter=el('progress','');
    meter.setAttribute('aria-label','Sökförlopp');
    meter.hidden=true;
    row.className='mail-account';
    progress.setAttribute('role','status');
    const run=button('Sök',()=>start(a));
    const resume=button('Återuppta',()=>start(a,true));
    const stop=button('Avbryt',()=>{worker.postMessage({type:'cancel'});a.show('Avbryter …')});
    const disconnect=button('Koppla från',()=>remove(a));
    run.disabled=true;stop.hidden=resume.hidden=true;
    disconnect.className=stop.className='secondary';
    const a={worker,provider,run,stop,row,progress,resume,hits:new Map(),count:0};
    a.show=message=>{
      const estimated=a.estimate>a.count&&a.partial?' av cirka '+a.estimate:'';
      const stats=a.period?a.period+' · '+a.count+' mejl lästa'+estimated+' · '+a.mode+
        (a.skipped?' · '+a.skipped+' delar hoppades över':''):'';
      progress.textContent=message+(stats?' · '+stats:'');
      meter.hidden=!a.period;
      if(!a.partial||a.estimate){
        meter.max=Math.max(1,a.estimate||0,a.count+(a.partial?1:0));
        meter.value=a.partial?a.count:meter.max;
      }else meter.removeAttribute('value');
    };
    accounts.add(a);
    row.append(name,progress,meter,run,resume,stop,disconnect);
    byId('mail-accounts').append(row);
    note.textContent='';
    function update({data}){
      if(!accounts.has(a)||queue.handle(a,data))return;
      const {type,count,skipped,hit}=data;
      if(type==='ready'){
        const previous=[...accounts].find(b=>b!==a&&b.provider===provider&&b.name===data.name);
        a.name=data.name;a.ready=true;
        name.textContent=names[provider]+' · '+a.name;
        run.disabled=false;
        if(previous){
          if(previous.busy){
            remove(a);note.textContent='Kontot söker redan.';return;
          }
          if(previous.ready){
            remove(a);note.textContent='Kontot är redan anslutet.';return;
          }
          for(const key of ['count','estimate','mode','period','partial','skipped','selection'])a[key]=previous[key];
          a.hits=new Map(previous.hits);
          if(previous.checkpoint){
            worker.postMessage({type:'restore',job:previous.checkpoint});
            resume.hidden=false;
          }
          queue.transfer(previous,a);
          remove(previous);
        }
        run.textContent=a.period?'Ny sökning':'Sök';
        a.show(resume.hidden?'Anslutet':'Ofullständig – återuppta samma sökning');
        return;
      }
      if(type==='hit'){
        const id=JSON.stringify([hit.service,hit.day,hit.cents,hit.event,hit.domain,hit.folder,hit.risk,hit.fields,hit.detected,hit.next,hit.period]);
        if(!a.hits.has(id)||a.hits.get(id).time<hit.time)a.hits.set(id,hit);
        refreshSoon();
        return;
      }
      if(count!==undefined)Object.assign(a,{count,skipped,estimate:data.estimate});
      if(type==='backoff'){
        a.until=new Date(data.until).toLocaleTimeString('sv-SE');
        a.show('Väntar på API · tidigast '+a.until);return;
      }
      if(type==='progress'){a.show('Söker …');return}
      if(type==='expired'||!a.ready){
        worker.terminate();a.ready=false;
        queue.release(a);
        a.checkpoint=data.checkpoint;
      }
      a.busy=false;run.disabled=!a.ready;stop.hidden=true;
      if(type!=='expired'||a.checkpoint)a.partial=type!=='done'||!!skipped;
      resume.hidden=!a.ready||type==='done';
      run.textContent='Ny sökning';
      const messages={
        done:skipped?'Ofullständig':'Klar',
        cancelled:'Avbruten · ofullständig',
        quota:'API-gräns nådd · ofullständig · återuppta tidigast '+a.until,
        permission:'Ofullständig · kontrollera läsbehörigheten',
        expired:'Åtkomsten har gått ut. Anslut samma konto igen.'+(a.partial?' Ofullständig.':''),
        error:'Ofullständig · kontrollera anslutningen'
      };
      a.show(messages[type]||messages.error);
      if(type==='done'&&!skipped)progress.textContent+=' · Komplett för valt läge';
      renderMail();
    }
    const diag=byId('diag-worker');
    diag.textContent='Kontrollerar version …';
    function failed(){
      clearTimeout(a.probe);
      if(!accounts.has(a))return;
      worker.terminate();
      a.ready=false;
      update({data:{type:'error'}});
      diag.textContent='Startfel eller versionsfel';
      note.textContent='E-postanalysen kunde inte startas eller avbröts. Kontrollera appversionen i Diagnostik och öppna appen igen.';
    }
    worker.onerror=failed;
    a.probe=setTimeout(failed,10000);
    worker.onmessage=({data})=>{
      if(data.type!=='version'||data.version!==release){failed();return}
      clearTimeout(a.probe);
      diag.textContent=release+' · startad';
      worker.onmessage=update;
      worker.postMessage({type:'connect',provider,grant});
    };
    worker.postMessage({type:'version'});
  }

  // Matchning sker här. Workern har aldrig tillgång till bankunderlaget.
  const drafts=new Map();
  const choices=new Map();
  const expanded=new Set();
  function copyButton(value){
    const b=button('Kopiera',async()=>{
      try{
        await navigator.clipboard.writeText(typeof value==='function'?value():value);
        b.textContent='Kopierat';
      }catch{b.textContent='Markera och kopiera manuellt'}
    });
    return b;
  }
  function source({account,h}){
    return [account,h.folder,h.domain||'okänd domän',iso(h.day),h.event].join(' · ');
  }
  function panel(id,title){
    const box=el('details','');
    box.append(el('summary',title));
    box.open=expanded.has(id);
    box.ontoggle=()=>{
      if(box.isConnected)box.open?expanded.add(id):expanded.delete(id);
    };
    return box;
  }
  function assistant(card,id,entries){
    const service=entries[0].h.service;
    const box=panel(id+'help','Uppsägningshjälp och kunduppgifter');
    box.append(el('small','Uppgifter ur mejl är inte verifierade. Kontrollera mottagare och avtal på företagets egen webbplats. Kopierad text hamnar i enhetens urklipp.'));
    const safe=entries.filter(e=>!e.h.risk&&!e.h.blocked);
    const accounts=new Map();
    for(const entry of safe){
      const {account,h}=entry;
      if(!accounts.has(account))accounts.set(account,new Map());
      const fields=accounts.get(account);
      for(const [label,value] of Object.entries(h.fields)){
        if(!fields.has(label))fields.set(label,new Map());
        const options=fields.get(label);
        if(!options.has(value))options.set(value,entry);
      }
    }
    for(const entry of safe){
      for(const field of entry.h.conflicts||[])box.append(el('small','Motstridiga uppgifter · '+field+' · '+source(entry)));
    }
    const original=safe.filter(e=>e.h.registration).reverse();
    for(const e of original){
      box.append(el('p','Möjligt registreringsmejl · '+source(e)));
      const search='in:anywhere from:'+e.h.domain+' after:'+((e.h.day-1)*86400)+' before:'+((e.h.day+2)*86400);
      box.append(el('small','Sök i Gmail nära mejlets datum · '+search),copyButton(search));
    }
    for(const [account,fields] of accounts){
      if(!fields.size)continue;
      box.append(el('h4','Från '+account));
      for(const [label,options] of fields){
        for(const [value,entry] of options){
          const line=el('div','');
          line.className='mail-field';
          line.append(el('span',label+' · '+value),copyButton(value));
          box.append(line,el('small',source(entry)));
        }
        if(options.size>1)box.append(el('small','Flera värden för '+label+'. Kontrollera vilket som gäller.'));
      }
    }
    box.append(el('h4','Hitta rätt konto'));
    box.append(el('p','Sök efter tjänstens domän i appen Lösenord eller i Inställningar → Lösenord. Saknas en sparad inloggning, välj Glömt lösenord på företagets egen inloggningssida. Dela aldrig koder här.'));
    if(entries.some(e=>e.h.links))box.append(el('small','Osäkra mejllänkar har blockerats. Endast förvalda webbplatser visas.'));
    if(service!=='Netflix')box.append(el('small','Ingen kontrollerad direktlänk till uppsägning. Använd kontot eller hjälpsidan.'));
    const destinations=new Set();
    function link(title,href){
      if(!href||destinations.has(href))return;
      destinations.add(href);
      const a=el('a',title+' · '+new URL(href).hostname+' ↗');
      a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
      box.append(a);
    }
    const providers=new Set(safe.map(e=>e.h.provider).filter(Boolean));
    for(const name of new Set([service,...providers])){
      const info=helpSites.get(name);
      if(info){
        box.append(el('p',info[0]));
        for(const [title,host,path] of info.slice(1))link((providers.has(name)?'Betalningsförmedlare · ':path==='/cancelplan'?'Direktlänk · ':'Tjänst · ')+title,officialLink(host,path));
      }else if(providers.has(name)){
        const guide=guides.find(([,label])=>label.toLowerCase()===name);
        if(guide&&new URL(guide[2]).protocol==='https:')link('Kontrollera betalningen hos '+guide[1],guide[2]);
      }
    }
    if(!helpSites.has(service))box.append(el('p','Gå till leverantörens officiella webbplats och öppna Konto → Abonnemang. Kontrollera bindnings- och uppsägningstid. Att stoppa betalningen räcker inte alltid.'));
    box.append(el('p','Spara bekräftelsen och sök igen efter uppsägningen. Kontrollera när tjänsten och debiteringen faktiskt upphör.'));
    if(safe.some(e=>mayDraft(e.h))){
      box.append(el('h4','Skapa uppsägningsmejl'),el('small','Välj källkonto. Endast entydiga uppgifter från det kontot fylls i. Granska texten själv. Inget skickas.'));
      const draft=el('textarea','');
      draft.rows=12;draft.hidden=true;draft.spellcheck=false;draft.autocomplete='off';
      draft.setAttribute('aria-label','Redigera uppsägningsmejl');
      draft.oninput=()=>drafts.set(id,draft.value);
      const copy=copyButton(()=>draft.value);
      copy.hidden=true;
      if(drafts.has(id)){draft.value=drafts.get(id);draft.hidden=copy.hidden=false;copy.textContent='Kopiera utkast'}
      for(const [account,fields] of accounts){
        if(!safe.some(e=>e.account===account&&mayDraft(e.h)))continue;
        box.append(button('Utkast · '+account,()=>{
          const values=draftFields(safe,account);
          draft.value=cancellationText(service,values);
          drafts.set(id,draft.value);
          draft.hidden=copy.hidden=false;
          copy.textContent='Kopiera utkast';
        }));
      }
      box.append(draft,copy);
    }
    card.append(box);
  }
  function renderMail(){
    results.replaceChildren();
    const items=[];
    for(const a of accounts){
      for(const h of a.hits.values())items.push({h,account:a.name});
    }
    matchAll(items,bank,key);
    const groups=groupSubscriptions(items);
    if([...accounts].some(a=>a.period&&a.partial)){
      results.append(el('p','Delresultat · Minst ett konto är inte färdigsökt.'));
    }
    const cards=[],hidden=[],today=Math.floor(Date.now()/86400000);
    let ignored=0;
    for(const [id,{entries,identity}] of groups){
      entries.sort((a,b)=>b.h.time-a.h.time);
      const signals=entries.filter(({h})=>h.recurring||(!h.receipt&&h.event!=='Registrering'));
      if(!signals.length){ignored++;continue}
      const {evidence,price,cycle,annual,status:auto}=assess(entries,today);
      const latest=signals.find(e=>!e.h.risk)?.h||signals[0].h;
      const choice=choices.get(id);
      function set(value){
        if(value)choices.set(id,value);else choices.delete(id);
        renderMail();
      }
      if(choice==='Dolt'){
        hidden.push(button('Visa '+latest.service,()=>set(null)));
        continue;
      }
      const status=choice||auto;
      const sourcesCount=new Set(entries.map(e=>e.account)).size;
      const card=el('div','');
      card.className='mail-card';
      card.dataset.service=latest.service;
      card.dataset.status=status;
      card.append(el('b',latest.service+' · '+status));
      if(identity.length){
        const owner=entries.find(e=>identity[0]==='avtal'?e.contract:e.address);
        card.append(el('small','Identifierat '+identity.join(' · ')+' · '+source(owner)));
      }
      card.append(el('small',choice?'Status vald av dig':'Automatisk bedömning · kontrollera mot ditt konto'));
      card.append(el('small',latest.detected.join(' · ')+' · '+iso(latest.day)+
        ' · '+sourcesCount+(sourcesCount===1?' konto':' konton')));
      if(entries.some(e=>e.h.risk))card.append(el('small','Osäkra källor förekommer. De används inte som statusunderlag.'));
      const cancellation=entries.find(e=>e.h.event==='Avslut'&&!e.h.risk);
      if(cancellation)card.append(el('p','Uppsägningsmejl hittat · '+source(cancellation)),
        el('small','Kontrollera slutdatumet. En uppsägning kan gälla först vid periodens slut.'));
      if(evidence)card.append(el('small','Statusunderlag · '+source(evidence)));
      const matched=entries.find(e=>e.match);
      if(matched){
        card.append(el('p','Bankmatchning · '+matched.match.n+' · '+money(matched.match.a)+' · '+iso(matched.match.t)));
      }
      if(price){
        card.append(el('p',money(price.h.cents)+(cycle?(cycle.h.period===12?' per år':' per månad'):' · okänd period')),
          el('small','Belopp · '+source(price)));
        if(cycle&&cycle!==price)card.append(el('small','Period · '+source(cycle)));
      }
      if(annual&&status!=='Avslutat'){
        const cost=el('div','');
        cost.className='mail-cost';
        cost.append(el('span','Uppskattat per år · '+money(annual)),
          el('span','Möjlig besparing · upp till '+money(annual)+'/år'));
        card.append(cost,el('small','Förutsätter oförändrat pris och ett helt år utan avgifter. Bindningstid kan minska besparingen.'));
      }
      const upcoming=entries.find(e=>!e.h.risk&&e.h.next&&e.h.next>=iso(today));
      if(upcoming&&status!=='Avslutat'){
        card.append(el('p',(upcoming.h.detected.includes('Provperiod')?'Provperiod till ':'Kommande förnyelse · ')+upcoming.h.next),
          el('small',source(upcoming)));
      }
      const actions=el('div','');
      actions.className='mail-tools';
      actions.append(button('Bekräfta',()=>set('Aktivt')),button('Markera avslutat',()=>set('Avslutat')),
        button('Dölj',()=>set('Dolt')));
      if(choice)actions.append(button('Återställ status',()=>set(null)));
      card.append(actions);
      assistant(card,id,entries);
      const why=panel(id+'sources','Visa källor och skäl');
      for(const {h,account,match} of entries){
        const reason=[iso(h.day),h.detected.join(' · '),h.cents?money(h.cents):'',h.provider||'',
          h.risk?'Osäker källa – kontrollera manuellt':match?'Datum, belopp och namn eller förmedlare stämmer':'Ej bankbekräftad'
        ].filter(Boolean).join(' · ');
        why.append(el('p',reason),el('small',account+' · '+h.folder+' · '+(h.domain||'okänd domän')));
      }
      card.append(why);
      cards.push({card,status,time:latest.time});
    }
    if(!cards.length&&!hidden.length){
      if([...accounts].some(a=>a.period&&!a.busy))results.append(el('p','Inga abonnemangsträffar i det lästa underlaget.'));
      return;
    }
    results.append(el('h3',cards.length+' synliga abonnemang eller kandidater'),
      el('small','Mejlbedömningar ingår inte i bankens totalsumma. Ändringar gäller bara här tills du rensar eller stänger appen.'));
    if(ignored)results.append(el('small',ignored+' grupper utan abonnemangssignal bortfiltrerade.'));
    if(hidden.length){
      const panelHidden=panel('hidden','Dolda ('+hidden.length+')');
      panelHidden.append(...hidden);
      results.append(panelHidden);
    }
    for(const status of ['Aktivt','Möjligt','Avslutat']){
      const subset=cards.filter(x=>x.status===status).sort((a,b)=>b.time-a.time);
      if(!subset.length)continue;
      results.append(el('h4',status+' · '+subset.length));
      for(const entry of subset)results.append(entry.card);
    }
  }
  window.addEventListener('bank-analysis',e=>{bank=e.detail;renderMail()});
  function clear(){
    choices.clear();expanded.clear();drafts.clear();
    for(const close of pending)close();
    clearTimeout(refresh);refresh=null;
    for(const a of accounts){clearTimeout(a.probe);a.worker.terminate();queue.remove(a);a.hits.clear();a.row.remove()}
    accounts.clear();
    note.textContent='';
    results.replaceChildren();
  }
  byId('mail-gmail').onclick=()=>authorize('gmail');
  byId('mail-ms').onclick=()=>authorize('ms');
  byId('mail-all').onclick=()=>{
    const selection=byId('mail-period').value+':'+byId('mail-mode').value;
    for(const a of accounts){
      if(!a.partial&&a.selection===selection)continue;
      start(a,!a.resume.hidden);
    }
  };
  byId('mail-clear').onclick=clear;
  byId('clear').addEventListener('click',clear);
  window.addEventListener('pagehide',clear);
}
startEmail.version='0.7';
// Endast fasta destinationer. Ingen del av en URL hämtas ur ett meddelande.
const helpSites=new Map([
  ['TIDAL',['Kontrollera abonnemanget i ditt konto och välj rätt betalningskanal.',
    ['Konto','account.tidal.com','/'],['Kundtjänst','support.tidal.com','/']]],
  ['Deezer',['Öppna Hantera abonnemang och kontrollera om en partner tar betalt.',
    ['Kundtjänst','support.deezer.com','/']]],
  ['Proton',['Granska plan och lagringsutrymme innan du byter till en kostnadsfri plan.',
    ['Logga in','account.proton.me','/'],['Hjälp','proton.me','/support']]],
  ['segpay',['Kontrollera transaktionen och identifiera säljaren innan du kontaktar supporten.',
    ['Betalningshjälp','cs.segpay.com','/']]],
  ['Viaplay',['Öppna Mitt konto och välj ditt paket. Kontrollera om paketet betalas via en operatör.',
    ['Mitt konto','viaplay.se','/account'],['Kundtjänst','help.viaplay.com','/sv/']]],
  ['Storytel',['Logga in på webbplatsen och öppna kontots abonnemang. Kontrollera vem som står för faktureringen.',
    ['Logga in','www.storytel.com','/se'],['Kundtjänst','support.storytel.com','/hc/sv']]],
  ['BookBeat',['Öppna ditt konto på webben och välj abonnemang. Kontrollera eventuella extraprofilers avgifter.',
    ['Konto och hjälp','www.bookbeat.com','/se']]],
  ['TV4 Play',['Öppna Mitt konto och kontrollera vilket paket som är aktivt. Kontakta operatören om den fakturerar paketet.',
    ['Logga in','www.tv4play.se','/']]],
  ['Frisktandvård',['Kontakta kliniken som tecknade avtalet. Kontrollera avtalstid och vilket tandvårdsskydd som upphör.',
    ['Hitta klinik hos 1177','www.1177.se','/hitta-vard/']]],
  ['Disney+',['Öppna Konto och välj abonnemanget under Prenumeration. Om en partner fakturerar dig hanteras avslutet där.',
    ['Konto','www.disneyplus.com','/account'],['Kundtjänst','help.disneyplus.com','/']]],
  ['Spotify',['Öppna din plan, välj Ändra plan och avsluta Premium. Visas en partner behöver du kontakta den.',
    ['Hantera plan','www.spotify.com','/account/subscription/'],
    ['Logga in','accounts.spotify.com','/sv/login'],
    ['Återställ lösenord','www.spotify.com','/se/password-reset/'],
    ['Uppsägningshjälp','support.spotify.com','/se/article/cancel-premium/']]],
  ['Netflix',['Välj Avsluta medlemskap och slutför bekräftelsen. Kontrollera nästa faktureringsdag.',
    ['Avsluta medlemskap','www.netflix.com','/cancelplan'],
    ['Konto','www.netflix.com','/YourAccount'],
    ['Logga in','www.netflix.com','/login'],
    ['Återställ lösenord','www.netflix.com','/loginhelp'],
    ['Kundtjänst','help.netflix.com','/sv/contactus']]],
  ['Adobe',['Välj Hantera plan och Avsluta plan. Kontrollera eventuell avgift för återstående bindningstid.',
    ['Hantera plan','account.adobe.com','/plans'],['Kundtjänst','helpx.adobe.com','/se/contact.html']]],
  ['ChatGPT',['Öppna Inställningar och hantera din prenumeration. För appköp använder du motsvarande appbutik.',
    ['Logga in','chatgpt.com','/'],['Kundtjänst','help.openai.com','/']]],
  ['YouTube Premium',['Öppna betalda medlemskap och välj Hantera medlemskap för rätt Google-konto.',
    ['Betalda medlemskap','www.youtube.com','/paid_memberships']]],
  ['iCloud',['Kontrollera lagringsutrymme och säkerhetskopior innan du byter till en mindre plan.',
    ['Apple-konto','account.apple.com','/'],['Återställ lösenord','iforgot.apple.com','/']]],
  ['Dropbox',['Öppna kontots plan och välj att nedgradera. Kontrollera lagringsgränsen.',
    ['Konto','www.dropbox.com','/account/plan'],['Återställ lösenord','www.dropbox.com','/forgot']]],
  ['apple',['Öppna Inställningar på iPhone eller iPad, tryck på ditt namn och sedan Abonnemang.',
    ['Abonnemang','apps.apple.com','/account/subscriptions'],['Kundtjänst','support.apple.com','/sv-se/118428']]],
  ['google',['Välj rätt Google-konto under Betalningar och prenumerationer i Google Play.',
    ['Prenumerationer','play.google.com','/store/account/subscriptions']]],
  ['paypal',['Kontrollera säljaren under automatiska betalningar. Säg även upp avtalet hos säljaren.',
    ['Automatiska betalningar','www.paypal.com','/myaccount/autopay/']]]
]);
function officialLink(host,path){
  const u=new URL('https://'+host+path);
  return u.protocol==='https:'&&u.host===host&&!u.username&&!u.password&&
    [...helpSites.values()].some(([, ...links])=>links.some(([,h,p])=>h===host&&p===path))?u.href:null;
}
function cancellationText(service,fields){
  const allowed=['Användarnamn','Registrerad e-post','Kundnummer','Prenumerationsnummer','Medlemsnummer','Avtalsnummer','Ordernummer'];
  const values=allowed.filter(k=>fields[k]).map(k=>k+': '+fields[k]);
  return ['Ämne: Uppsägning av '+service,'','Hej,','',
    'Jag säger härmed upp mitt abonnemang på '+service+' till tidigast möjliga slutdatum.',
    'Stoppa framtida återkommande debiteringar när avtalet upphör.',
    'Bekräfta skriftligen att ni tagit emot uppsägningen samt vilket slutdatum och eventuell slutbetalning som gäller.',
    '',...values,'','Med vänlig hälsning','[Ditt namn]'].join('\n');
}
function assess(entries,today){
  const safe=entries.filter(e=>!e.h.risk&&!e.h.blocked);
  const evidence=safe.find(({h})=>h.kind==='Avslutat'||h.event==='Avslut'||h.proof||h.detected.includes('Bekräftelse'));
  let status='Möjligt',price,annual=0,level='Okänd kostnad – otillräckligt underlag.';
  if(evidence){
    const {h,match}=evidence;
    const age=today-h.day;
    const fresh=age>=0&&age<=({1:370,4:100,52:12}[h.fee?.factor]||(h.period===12?370:45));
    if(h.event==='Avslut')status='Avslutat';
    else if(h.kind==='Provperiod')status=h.next&&h.next<new Date(today*86400000).toISOString().slice(0,10)?'Möjligt':'Provperiod';
    else if(h.kind==='Förnyelse')status='Förnyelse';
    else if(fresh&&(match||h.aligned&&h.period&&h.event==='Bekräftelse'||h.paid&&h.aligned&&h.fee?.factor))status='Aktivt';
    else if(fresh&&h.proof&&(h.fee?.factor||h.fields.Prenumerationsnummer||h.fields.Avtalsnummer))status='Sannolikt';
    const fee=h.fee;
    if(fee?.factor&&fresh&&status!=='Avslutat'){
      price=evidence;
      level=match?'Bankbekräftad kostnad':fee.future?'Uppskattad framtida kostnad':'Personligt abonnemangsunderlag';
      if(!fee.future&&['Aktivt','Sannolikt'].includes(status))annual=fee.cents*fee.factor;
    }
  }
  return {evidence,price,cycle:price,annual,status,level};
}

// Gruppera ett tydligt avtals-ID över flera brevlådor. Koppla aldrig ett
// oidentifierat mejl till ett namngivet avtal i en annan brevlåda.
function groupSubscriptions(items){
  const contracts=new Map(),registrations=new Map(),groups=new Map();
  function add(map,key,value){
    if(!map.has(key))map.set(key,new Set());
    if(value)map.get(key).add(value);
  }
  for(const entry of items){
    const fields=entry.h.fields;
    entry.service=entry.h.service.toLowerCase();
    entry.mailbox=JSON.stringify([entry.service,entry.account]);
    entry.contract=fields.Prenumerationsnummer||fields.Avtalsnummer;
    entry.address=fields['Registrerad e-post']?.toLowerCase();
    add(contracts,entry.mailbox,entry.contract);
    add(registrations,entry.mailbox,entry.address);
  }
  for(const entry of items){
    const {mailbox,service}=entry;
    const ids=contracts.get(mailbox),emails=registrations.get(mailbox);
    const contract=entry.contract||(ids.size===1&&emails.size<=1?[...ids][0]:'');
    const address=entry.address||(emails.size===1?[...emails][0]:'');
    const identity=contract?['avtal',contract]:address?['e-post',address]:[];
    const key=JSON.stringify([service,...identity]);
    if(!groups.has(key))groups.set(key,{entries:[],identity});
    groups.get(key).entries.push(entry);
  }
  return groups;
}
function matchPayment(h,index,normalize){
  if(h.risk||h.blocked||!h.cents||h.fee?.future||h.fee?.currency!=='SEK')return null;
  const refs=['Transaktionsnummer','Betalningsreferens','Ordernummer'].map(k=>h.fields[k]).filter(x=>x?.length>=5);
  const vendor=h.domain.split('.').at(-2);
  const options=[];
  for(let d=h.day-4;d<=h.day+4;d++){
    for(const row of index.get(d+':'+h.cents)||[]){
      const words=' '+row.k+' ';
      const has=s=>s&&words.includes(' '+normalize(s)+' ');
      const reference=refs.some(has);
      const direct=has(h.service)||(!h.processor&&vendor?.length>=4&&has(vendor));
      const via=has(h.provider);
      if(reference||direct||via&&h.proof)options.push({row,score:reference?3:direct?2:1});
    }
  }
  options.sort((a,b)=>b.score-a.score);
  if(!options.length||options[0].score===options[1]?.score)return null;
  return options[0].row;
}
function matchAll(items,bank,normalize){
  const index=new Map(),claimed=new Map(),history=new Map();
  for(const row of bank){
    const id=row.t+':'+row.a;
    if(!index.has(id))index.set(id,[]);
    index.get(id).push(row);
    if(!history.has(row.k))history.set(row.k,[]);
    history.get(row.k).push(row);
  }
  for(const e of items){
    const h=e.h;
    e.match=matchPayment(h,index,normalize);
    if(!e.match)continue;
    if(!claimed.has(e.match))claimed.set(e.match,new Set());
    claimed.get(e.match).add(JSON.stringify([h.service,h.fields.Prenumerationsnummer||h.fields.Avtalsnummer||h.fields['Registrerad e-post']]));
  }
  for(const e of items){
    if(!e.match)continue;
    if(claimed.get(e.match).size>1){e.match=null;continue}
    const factor=e.h.fee.factor;
    e.repeated=!!factor&&history.get(e.match.k).some(row=>row!==e.match&&
      Math.abs(Math.abs(row.t-e.match.t)-365/factor)<= (factor===52?1:6)&&
      Math.abs(row.a/e.match.a-1)<0.25);
  }
}
function mayDraft(h){
  return !h.blocked&&!h.risk&&!h.unresolved&&h.proof&&['Abonnemang','Provperiod','Förnyelse'].includes(h.kind);
}
function draftFields(entries,account){
  const values={},conflicts=new Set();
  for(const e of entries){
    if(e.account!==account||e.h.risk||e.h.blocked)continue;
    for(const key of e.h.conflicts||[])conflicts.add(key);
    for(const [key,value] of Object.entries(e.h.fields)){
      if(values[key]&&values[key]!==value)conflicts.add(key);
      if(mayDraft(e.h))values[key]=value;
    }
  }
  for(const key of conflicts)delete values[key];
  return values;
}
