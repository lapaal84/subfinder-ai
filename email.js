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
    a.row.remove();
    renderMail();
  }
  function start(a,resume=false){
    if(a.busy||!a.ready)return;
    const days=Number(byId('mail-period').value);
    const from=days?Date.now()-days*86400000:0;
    const mode=byId('mail-mode').value;
    if(!resume){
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
        const id=JSON.stringify([hit.service,hit.day,hit.cents,hit.event,hit.domain,hit.folder,hit.risk]);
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
  function bankMatch(h,index){
    if(h.risk||!h.cents)return null;
    const matches=new Set();
    const service=key(h.service);
    const vendor=h.domain.split('.').at(-2);
    for(let d=h.day-4;d<=h.day+4;d++){
      for(const row of index.get(d+':'+h.cents)||[]){
        const words=' '+row.k+' ';
        const direct=words.includes(' '+service+' ')||
          (vendor?.length>=4&&words.includes(' '+vendor+' '));
        const mediated=h.provider&&words.includes(' '+h.provider+' ');
        if(mediated||direct)matches.add(row);
      }
    }
    return matches.size===1?[...matches][0]:null;
  }
  function renderMail(){
    const openCards=[...results.querySelectorAll('details[open]')].map(d=>d.parentNode.dataset.service);
    results.replaceChildren();
    const index=new Map(),groups=new Map();
    for(const row of bank){
      const id=row.t+':'+row.a;
      if(!index.has(id))index.set(id,[]);
      index.get(id).push(row);
    }
    for(const a of accounts){
      for(const h of a.hits.values()){
        const id=h.service.toLowerCase();
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push({h,account:a.name,match:bankMatch(h,index)});
      }
    }
    if([...accounts].some(a=>a.period&&a.partial)){
      results.append(el('p','Delresultat · Minst ett konto är inte färdigsökt.'));
    }
    if(!groups.size){
      if([...accounts].some(a=>a.period&&!a.busy))results.append(el('p','Inga träffar i det lästa underlaget.'));
      return;
    }
    results.append(el('h3',groups.size+' tjänster eller avsändare'));
    const cards=[];
    const expanded=new Set(openCards);
    for(const entries of groups.values()){
      entries.sort((a,b)=>b.h.time-a.h.time);
      const trusted=entries.filter(e=>!e.h.risk&&(e.h.aligned||e.match));
      const evidence=trusted.find(e=>e.h.event==='Avslut'||e.h.event==='Bekräftelse'||
        e.h.event==='Förnyelse'||(e.match&&e.h.recurring));
      let status='Möjligt';
      if(evidence?.h.event==='Avslut')status='Avslutat';
      else if(evidence && evidence.match && evidence.h.event!=='Provperiod' &&
        Date.now()/86400000-evidence.h.day<370)status='Aktivt';
      const card=el('div','');
      card.className='mail-card';
      const latest=entries[0].h;
      card.dataset.service=latest.service;
      card.dataset.status=status;
      card.append(el('b',latest.service+' · '+status));
      const sourcesCount=new Set(entries.map(e=>e.account)).size;
      card.append(el('small',latest.event+' · '+iso(latest.day)+(latest.cents?' · '+money(latest.cents):'')+
        ' · '+sourcesCount+(sourcesCount===1?' konto':' konton')));
      if(entries.some(e=>e.h.risk))card.append(el('small','Osäkra källor förekommer. De används inte som statusunderlag.'));
      const why=el('details','');
      if(evidence)card.append(el('small','Statusunderlag · '+evidence.h.event+' · '+iso(evidence.h.day)));
      const matched=entries.find(e=>e.match);
      if(matched){
        card.append(el('p','Bankmatchning · '+matched.match.n+' · '+money(matched.match.a)+' · '+iso(matched.match.t)));
      }
      why.append(el('summary','Visa källor och skäl'));
      const events=new Map();
      for(const {h,account,match} of entries){
        const reason=[iso(h.day),h.event,h.cents?money(h.cents):'',h.provider||'',
          h.risk?'Osäker källa – kontrollera manuellt':match?'Datum, belopp och namn eller förmedlare stämmer':'Ej bankbekräftad'
        ].filter(Boolean).join(' · ');
        if(!events.has(reason))events.set(reason,new Set());
        events.get(reason).add(account+' · '+h.folder+' · '+(h.domain||'okänd domän'));
      }
      for(const [reason,sources] of events){
        why.append(el('p',reason));
        for(const source of sources)why.append(el('small',source));
      }
      card.append(why);
      why.open=expanded.has(latest.service);
      cards.push({card,status,time:latest.time});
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
startEmail.version='0.6.3';
