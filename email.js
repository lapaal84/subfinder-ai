'use strict';
(()=>{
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
    if(!isSecureContext||location.protocol==='file:'||!window.BroadcastChannel||!window.Worker){
      note.textContent='Öppna appen via HTTPS i en aktuell webbläsare.';return;
    }
    const state=random(),verifier=random();
    const channel=new BroadcastChannel('sf-'+state);
    function close(){
      clearTimeout(timer);
      channel.close();
      pending.delete(close);
    }
    const timer=setTimeout(()=>{close();note.textContent='Anslutningen tog för lång tid. Tillåt popupfönster och försök igen.'},300000);
    pending.add(close);
    channel.onmessage=async({data})=>{
      if(!pending.has(close))return;
      if(data.type==='ready'){
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
        const challenge=btoa(String.fromCharCode(...new Uint8Array(bytes)))
          .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
        if(pending.has(close))channel.postMessage({provider,clientId,challenge});
        return;
      }
      close();
      if(data.type!==provider||!(provider==='ms'?data.code:data.access_token)){
        note.textContent='Anslutningen avbröts eller saknar läsbehörighet.';return;
      }
      const grant=provider==='ms'?{clientId,verifier,code:data.code}:
        {access_token:data.access_token,expires_in:data.expires_in};
      connect(provider,grant);
    };
    note.textContent='Slutför inloggningen i den nya fliken. Öppnas ingen flik, tillåt popupfönster.';
    window.open('./oauth.html#state='+state,'_blank','noopener,noreferrer');
  }

  function button(title,action){
    const b=el('button',title);
    b.type='button';b.onclick=action;return b;
  }
  function remove(a){
    a.worker.terminate();
    a.hits.clear();
    accounts.delete(a);
    a.row.remove();
    renderMail();
  }
  function start(a){
    if(a.busy||!a.ready)return;
    const days=Number(byId('mail-period').value);
    const from=days?Date.now()-days*86400000:0;
    a.hits.clear();
    a.busy=true;
    a.run.disabled=true;
    a.stop.hidden=false;
    a.progress.textContent='Söker …';
    a.period=byId('mail-period').selectedOptions[0].textContent;
    renderMail();
    a.worker.postMessage({type:'search',from});
  }
  function connect(provider,grant){
    let worker;
    try{worker=new Worker('./mail-worker.js')}
    catch{note.textContent='Det gick inte att starta e-postanalysen i webbläsaren.';return}
    const row=el('div',''),name=el('b',names[provider]),progress=el('p','Ansluter …');
    row.className='mail-account';
    progress.setAttribute('role','status');
    const run=button('Sök',()=>start(a));
    const stop=button('Avbryt',()=>{worker.postMessage({type:'cancel'});progress.textContent='Avbryter …'});
    const disconnect=button('Koppla från',()=>remove(a));
    run.disabled=true;stop.hidden=true;
    disconnect.className=stop.className='secondary';
    const a={worker,provider,run,stop,row,progress,hits:new Map()};
    accounts.add(a);
    row.append(name,progress,run,stop,disconnect);
    byId('mail-accounts').append(row);
    note.textContent='';
    function update({data}){
      if(!accounts.has(a))return;
      const {type,count,skipped,hit}=data;
      if(type==='ready'){
        const previous=[...accounts].find(b=>b!==a&&b.provider===provider&&b.name===data.name);
        if(previous)remove(previous);
        a.name=data.name;a.ready=true;
        name.textContent=names[provider]+' · '+a.name;
        run.disabled=false;
        progress.textContent='Anslutet · välj period och tryck på Sök.';
        return;
      }
      if(type==='hit'){
        const id=JSON.stringify([hit.service,hit.day,hit.cents,hit.event,hit.domain,hit.folder,hit.risk]);
        if(!a.hits.has(id)||a.hits.get(id).time<hit.time)a.hits.set(id,hit);
        return;
      }
      const stats=count===undefined?'':a.period+' · '+count+' mejl lästa'+(skipped?' · '+skipped+' överhoppade delar':'');
      if(type==='progress'){progress.textContent=stats;return}
      if(type==='expired'||!a.ready){
        worker.terminate();a.ready=false;
      }
      a.busy=false;run.disabled=!a.ready;stop.hidden=true;
      const messages={
        done:(skipped?'Delvis sökt · ':'Klar · ')+stats,
        cancelled:'Avbruten · ofullständigt resultat.',
        quota:'API-gräns nådd · försök senare. Resultatet är ofullständigt.',
        expired:'Åtkomsten har gått ut. Anslut igen.',
        error:'Kunde inte slutföra. Kontrollera anslutning och behörigheter.'
      };
      progress.textContent=messages[type]||messages.error;
      renderMail();
    }
    worker.onmessage=update;
    worker.onerror=()=>{worker.terminate();a.ready=false;update({data:{type:'error'}})};
    worker.postMessage({type:'connect',provider,grant});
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
    if(!groups.size){
      if([...accounts].some(a=>a.period&&!a.busy))results.append(el('p','Inga träffar i det lästa underlaget.'));
      return;
    }
    results.append(el('h3',groups.size+' tjänster eller avsändare'));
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
      card.append(el('b',latest.service+' · '+status));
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
      results.append(card);
    }
  }

  window.addEventListener('bank-analysis',e=>{bank=e.detail;renderMail()});
  function clear(){
    for(const close of pending)close();
    for(const a of accounts){a.worker.terminate();a.hits.clear();a.row.remove()}
    accounts.clear();
    note.textContent='';
    results.replaceChildren();
  }
  byId('mail-gmail').onclick=()=>authorize('gmail');
  byId('mail-ms').onclick=()=>authorize('ms');
  byId('mail-all').onclick=()=>{for(const a of accounts)start(a)};
  byId('mail-clear').onclick=clear;
  byId('clear').addEventListener('click',clear);
  window.addEventListener('pagehide',clear);
})();
