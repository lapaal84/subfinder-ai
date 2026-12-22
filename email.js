'use strict';
// <shield> Källa: shield.js. tools/seal.py kopierar blocket till email.js och mail-worker.js.
// Lokalt integritetsfilter utan nätanrop. Kompletterar men ersätter aldrig
// fältlistor, kontoisolering, nätspärrar och bankOnly i memory.js.
const Shield=(()=>{
  const luhn=s=>{
    let sum=0;
    for(let i=s.length-1,twice=false;i>=0;i--,twice=!twice){
      let n=s.charCodeAt(i)-48;
      if(twice&&(n*=2)>9)n-=9;
      sum+=n;
    }
    return sum%10===0;
  };
  function iban(s){
    const clean=s.replace(/ /g,'');
    // Efterföljande versaler kan ha följt med. Prova kortare längder.
    for(let end=clean.length;end>=15;end--){
      let rest=0;
      for(const ch of clean.slice(4,end)+clean.slice(0,4)){
        for(const d of String(parseInt(ch,36)))rest=(rest*10+Number(d))%97;
      }
      if(rest!==1)continue;
      let at=0;
      for(let n=0;n<end;at++)if(s[at]!==' ')n++;
      return '…'+s.slice(at);
    }
    return s;
  }
  // Mönster med fast övre gräns. Inga nästlade obegränsade upprepningar.
  const card=/(?:^|[^\d])(\d{13,19}|\d{4}([ .-])\d{4}\2\d{4}\2\d{1,7}|\d{4}([ .-])\d{6}\3\d{4,5})(?!\d)/g;
  const account=/((?:kontonummer|kontonr|clearing(?:nummer|nr)?|account (?:number|no\.?))[^\n\d]{0,12})\d[\d ,.-]{4,22}/gi;
  const person=/(^|[^\d-])((?:19|20)?\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]|6[1-9]|[78]\d|9[01])[-+]?\d{4})(?!\d)/g;
  const mobile=/(^|[^\d])(?:\+46|0046|0)[ -]?(?:\(0\) ?)?7[02369](?:[ -]?\d){7}(?!\d)/g;
  const secret=/\b(?:ya29\.[\w-]{16,512}|AIza[\w-]{30,64}|gh[pousr]_\w{30,255}|github_pat_\w{30,255}|sk-[\w-]{20,255}|xox[abprs]-[\w-]{10,255}|AKIA[A-Z0-9]{16}|eyJ[\w-]{10,2048}\.[\w-]{10,2048}(?:\.[\w-]{0,2048})?)/g;
  // Maskera värden men behåll texten runt om. Används för bankrader, mappnamn och mejl.
  function mask(value){
    // Orimligt många IBAN-liknande följder maskeras utan kontrollräkning.
    let checks=0;
    return String(value).replace(secret,'…')
      .replace(/\b[A-Z]{2}\d\d(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g,m=>++checks>200?'…':iban(m))
      .replace(card,(all,number)=>all.replace(number,'…'))
      .replace(account,'$1…')
      .replace(person,(all,before,number)=>luhn(number.replace(/\D/g,'').slice(-10))?before+'…':all)
      .replace(mobile,'$1…');
  }
  const word=/\b(?:cvv|cvc|kortnummer|card number|pin|otp|2fa|mfa|token|reset|bankid)\b|password|lösenord|passcode|engångs(?:kod|lösen)|one.time (?:code|pin|pass)|säkerhetskod|verifieringskod|verification code|security code|recovery code|återställ|inloggningskod|sign.in code|leveransadress|fakturaadress|hemadress|(?:delivery|billing|shipping|home) address/i;
  const given=/(?:lösenord|password|passcode)[^\n:=]{0,20}[:=]\s*(?!https?:)\S|(?:\b(?:otp|pin|2fa|mfa|token)\b|bankid.?kod|engångs(?:kod|lösen)|one.time (?:code|pin|pass)|säkerhetskod|verifieringskod|(?:verification|security|recovery) code|återställningskod|inloggningskod|sign.in code)[^\n\d]{0,30}\d[\d -]{3,9}(?!\d)/i;
  // Normalisera osynliga tecken och sammansatta bokstäver så att filter inte kan kringgås.
  function tidy(value){
    return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u00ad\u034f\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'')
      .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g,' ').normalize('NFC');
  }
  // Långa blankstegsföljder ger annars kvadratisk tid i senare mönster.
  const squeeze=s=>s.replace(/\s{2,}/g,m=>m.includes('\n')?'\n':' ');
  // null betyder säkerhetsmeddelande: varken innehåll eller fält får analyseras.
  // Annars tas bara meningar med känsliga ord bort, så att ett kvitto med
  // "Glömt lösenord?" i sidfoten fortfarande kan granskas.
  function mail(subject,body){
    const head=squeeze(tidy(subject)),text=squeeze(tidy(body));
    if(word.test(head)||given.test(text))return null;
    const clean=text.replace(/https?:\/\/\S{0,2048}/gi,'https://')
      .replace(card,(all,number)=>all.replace(number,'\u0001'));
    const parts=clean.match(/[^\n.!?;|]*[\n.!?;|]?/g)||[];
    return {subject:mask(head),body:squeeze(mask(parts.filter(s=>!s.includes('\u0001')&&!word.test(s)).join('')))};
  }
  return Object.freeze({mask,mail,tidy});
})();
// </shield>
function startEmail(queue,release){
  const byId=id=>document.getElementById(id);
  const mailMemory=typeof SmartMemory!=='undefined'&&SmartMemory.allowMail===true;
  const accounts=new Set();
  const cacheInfo=new Map();
  const pending=new Set();
  const names={gmail:'Gmail',ms:'Microsoft'};
  const note=byId('mail-note');
  let changedStatus=()=>{};
  const results=byId('mail-results');
  let bank=[],series=[],bankIndex;
  const edits=new Map(),splits=new Map();
  function resetBank(){
    edits.clear();splits.clear();
    for(const a of accounts)if(a.targets)a.targets=[];
    for(const id of drafts.keys())if(id.startsWith('hunt:'))drafts.delete(id);
  }
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),
    b=>b.toString(16).padStart(2,'0')).join('');

  // Konto-ID:n är publika OAuth-klient-ID:n från installationens egna registreringar.
  function authorize(provider,expected=null){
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
            if(pending.has(close))channel.postMessage({provider,clientId,challenge,version:release,hint:expected?.name});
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
          // Pågående session får ny åtkomst utan att sökningen avbryts.
          if(provider==='gmail'&&expected?.ready&&accounts.has(expected))expected.worker.postMessage({type:'renew',grant});
          else connect(provider,grant,expected);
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

  let refresh,page=0,dirty=0;
  const partial=button('Visa senaste delresultat',()=>renderMail());
  partial.hidden=true;
  results.before(partial);
  function refreshSoon(){
    dirty++;
    partial.hidden=false;
    if(refresh)return;
    const many=[...accounts].some(a=>a.hits.size>=100);
    refresh=setTimeout(()=>{
      refresh=null;
      if(document.hidden||results.contains(document.activeElement))return;
      if(!many||dirty>=10)renderMail();
    },many?20000:3000);
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&dirty&&!results.contains(document.activeElement))renderMail();
  });
  const halt=a=>{for(const key of ['probe','retry','purge','limit'])clearTimeout(a[key])};
  // Håll skärmen tänd under sökning. Safari pausar annars arbetet när skärmen släcks.
  let wake,asking=false;
  function stayAwake(){
    const busy=!document.hidden&&[...accounts].some(a=>a.busy);
    if(!busy){wake?.release().catch(()=>{});wake=null;return}
    if(wake||asking||!navigator.wakeLock)return;
    asking=true;
    navigator.wakeLock.request('screen').then(lock=>{wake=lock;lock.addEventListener('release',()=>{if(wake===lock)wake=null})})
      .catch(()=>{}).finally(()=>{asking=false});
  }
  // Fortsätt själv efter nätavbrott eller när Googles angivna väntetid har passerat.
  function retryLater(a,delay){
    clearTimeout(a.retry);
    a.retry=setTimeout(()=>{
      if(!accounts.has(a)||!a.ready||a.busy||a.resume.hidden)return;
      if(document.hidden||!navigator.onLine){retryLater(a,5000);return}
      a.tries=(a.tries||0)+1;start(a,true);
    },Math.min(delay,2147483647));
  }
  const connections='Kontrollera SubFinder på Googles sida för anslutningar (länk i integritetspolicyn).';
  function revokeAccess(a){
    if(!accounts.has(a)||a.revoking)return;
    if(!confirm('Återkalla SubFinders läsbehörighet hos Google för '+a.name+' och rensa kontots uppgifter här? Andra flikar och enheter med SubFinder förlorar också åtkomsten.'))return;
    a.revoking=true;a.show('Återkallar åtkomsten …');
    a.worker.postMessage({type:'revoke'});
    a.limit=setTimeout(()=>finishRevoke(a,'unknown'),45000);
  }
  function finishRevoke(a,result){
    if(!accounts.has(a))return;
    remove(a);
    note.textContent=({confirmed:'Google bekräftar att åtkomsten är återkallad. Kontots uppgifter är rensade i den här fliken.',
      expired:'Åtkomsten hade redan gått ut och kan inte återkallas härifrån. Kontots uppgifter är rensade här. '+connections})[result]||
      'Kontots uppgifter är rensade här, men återkallelsen kunde inte bekräftas. '+connections;
  }
  function remove(a,preserve=false){
    if(mailMemory&&!preserve&&vault&&a.name&&a.provider==='gmail'){state(vault);schedule(true)}
    halt(a);a.worker.terminate();
    queue.remove(a);
    a.hits.clear();
    accounts.delete(a);
    if(!preserve){
      for(const m of edits.values())if(m.account===a.name)m.account='';
      drafts.clear();choices.clear();expanded.clear();resetFilters();
    }
    a.row.remove();
    renderMail();
  }
  let depth='1826';
  function investigate(targets){
    const gmail=[...accounts].filter(a=>a.provider==='gmail');
    const ready=gmail.filter(a=>a.ready);
    const message=byId('hunter-note');
    if(!ready.length){message.textContent='Anslut Gmail först.';message.scrollIntoView({block:'center'});return}
    if(gmail.length!==ready.length){message.textContent='Anslut frånkopplade Gmail-konton igen eller ta bort dem först.';return}
    if(ready.some(a=>a.busy||!a.resume.hidden)){
      message.textContent='Slutför eller återuppta pågående sökningar först.';return;
    }
    for(const a of ready)start(a,false,targets);
    byId('mail-accounts').scrollIntoView({block:'center'});
  }
  function choose(list){
    const available=list.filter(a=>a.ready&&!a.busy);
    if(!available.length)return;
    if(available.every(a=>!a.period)){
      for(const a of available)start(a);
      return;
    }
    const dialog=el('dialog','');
    const close=()=>{dialog.close();dialog.remove()};
    function action(label,fn){
      dialog.append(button(label,()=>{close();for(const a of available)if(accounts.has(a))fn(a)}));
    }
    dialog.append(el('h3','Tidigare sökning finns'),
      el('p','Fortsätt för att behålla pågående sökposition. En ny körning ersätter positionen direkt och resultaten först när den är komplett. Djupsökningens extra träffar kan då försvinna.'),
      el('p','Sök efter nya mejl listar om valt urval och återanvänder fullständiga analyser i Gmail. Omstart hämtar allt i valt läge igen.'));
    if(available.some(a=>!a.resume.hidden))action('Fortsätt tidigare sökning',a=>{if(!a.resume.hidden)start(a,true)});
    action('Sök efter nya mejl',a=>start(a));
    action('Starta om hela sökningen',a=>start(a,false,null,true));
    dialog.append(button('Avbryt',close));
    dialog.oncancel=()=>dialog.remove();
    document.body.append(dialog);dialog.showModal();
  }
  function start(a,resume=false,targets=null,force=false,saved=null){
    if(a.busy||!a.ready||a.revoking)return;
    clearTimeout(a.retry);
    const days=saved?.days??Number(targets?depth:byId('mail-period').value);
    const from=saved?.from??(days?Date.now()-days*86400000:0);
    const mode=saved?.mode||(targets?'deep':byId('mail-mode').value);
    if(!resume){
      a.targets=targets;a.spec={days,from,mode,total:targets?.length};a.remaining=[];
      a.incoming=targets?null:new Map();
      a.elapsed=0;a.reused=0;a.found=0;a.exact=false;a.metrics=null;a.screened=0;a.spent=0;a.left=undefined;a.tries=0;
      a.until=undefined;a.pauseUntil=0;
      a.count=0;a.estimate=0;a.skipped=0;
      a.period=saved?a.period:targets?(days?days+' dagar':'All historik'):byId('mail-period').selectedOptions[0].textContent;
      a.mode=targets?'Djupsökning':({fast:'Snabb',smart:'Balanserad'})[mode]||'Grundlig';
    }
    a.selection=resume?a.selection:days+':'+mode;
    a.started=Date.now();a.busy=true;a.partial=true;
    a.run.disabled=true;
    a.resume.hidden=true;
    a.stop.hidden=false;
    a.show('Söker …');
    renderMail();
    if(mailMemory)schedule(true);
    a.worker.postMessage(resume?{type:'resume'}:{type:'search',remember:mailMemory&&!!vault,from,mode,force,parallel:a.provider==='gmail'?2:1,providers:targets?.map(c=>descriptor(c.last.n).provider)});
  }
  function connect(provider,grant,expected){
    let worker;
    try{worker=new Worker('./mail-worker.js?v='+release)}
    catch{note.textContent='Det gick inte att starta e-postanalysen i webbläsaren.';return}
    const row=el('div',''),name=el('b',names[provider]),progress=el('p','Ansluter …');
    const meter=el('progress','');
    meter.setAttribute('aria-label','Sökförlopp');
    meter.hidden=true;
    row.className='mail-account';
    progress.setAttribute('role','status');
    const run=button('Sök',()=>choose([a]));
    const resume=button('Återuppta',()=>start(a,true));
    const stop=button('Avbryt',()=>{worker.postMessage({type:'cancel'});a.show('Avbryter …')});
    const reconnect=button('Återanslut och fortsätt',()=>authorize(provider,a));
    reconnect.hidden=true;
    const extend=button('Förläng åtkomsten utan avbrott',()=>authorize(provider,a));
    extend.hidden=true;
    const withdraw=button('Återkalla Google-åtkomst',()=>revokeAccess(a));
    withdraw.hidden=true;withdraw.className='secondary';
    const disconnect=button('Koppla från',()=>remove(a));
    run.disabled=true;stop.hidden=resume.hidden=true;
    disconnect.className=stop.className='secondary';
    const a={worker,provider,run,stop,row,progress,resume,hits:new Map(),count:0};
    const detail=el('small','');
    a.tick=()=>{
      const access=a.ready&&a.expires?Math.floor((a.expires-Date.now())/60000):null;
      extend.hidden=provider!=='gmail'||access===null||access>=15||a.revoking===true;
      withdraw.hidden=provider!=='gmail'||!a.ready;
      if(!a.period)return;
      const seconds=Math.max(0,((a.elapsed||0)+(a.busy?Date.now()-a.started:0))/1000);
      const total=a.exact?a.found:Math.max(a.found||0,a.estimate||0);
      const remaining=Math.max(0,total-a.count-(a.skipped||0));
      const rate=seconds>0?a.count/seconds:0;
      const fields=['Hittade '+(a.found??'–')+(a.exact?'':' hittills'),
        'Nyanalyserade '+(a.count-(a.reused||0)),'Återanvända '+(a.reused||0),
        'Återstår '+(a.exact?remaining:a.estimate>a.count?'cirka '+remaining:'okänt'),
        'Aktiv körning '+Math.floor(seconds)+' s',rate.toFixed(2).replace('.',',')+' mejl/s'];
      if(a.screened)fields.push('varav via rubrik '+a.screened);
      // Prognosen bygger på återstående kvotarbete, eftersom rubriksvar går fortare än hela mejl.
      const minutes=a.left>=0&&a.spent>0&&seconds>5?Math.ceil(a.left/(a.spent/seconds)/60):remaining&&rate?Math.ceil(remaining/rate/60):0;
      if(a.busy&&remaining&&minutes&&a.count>=5&&Date.now()>(a.pauseUntil||0)){
        fields.push('Cirka '+minutes+' min kvar');
        if(access!==null&&minutes>access)fields.push('Åtkomsten räcker cirka '+Math.max(0,access)+' min. Förläng när knappen visas');
      }
      if(a.metrics)fields.push('Summerad kötid '+Math.round(a.metrics.wait/1000)+' s, API '+Math.round(a.metrics.network/1000)+' s (anrop kan överlappa)');
      if(a.busy&&!navigator.onLine)fields.push('Nätet saknas. Återuppta vid behov när du är online.');
      detail.textContent=fields.join(' · ');
    };
    a.show=message=>{
      a.tick();
      const estimated=a.estimate>a.count&&a.partial?' av cirka '+a.estimate:'';
      const stats=a.period?a.period+' · '+a.count+' mejl lästa'+estimated+' · '+a.mode+
        (a.skipped?' · '+a.skipped+' delar hoppades över':''):'';
      progress.textContent=message+(stats?' · '+stats:'');
      meter.hidden=!a.period;
      if(!a.partial||a.estimate){
        meter.max=Math.max(1,a.estimate||0,a.partial?Math.ceil(a.count/0.99)+1:a.count);
        meter.value=a.partial?a.count:meter.max;
      }else meter.removeAttribute('value');
    };
    accounts.add(a);
    row.append(name,progress,meter,detail,run,resume,extend,stop,reconnect,withdraw,disconnect);
    byId('mail-accounts').append(row);
    note.textContent='';
    function update({data}){
      if(!accounts.has(a)||queue.handle(a,data))return;
      const {type,count,skipped,hit}=data;
      if(type==='cache-policy'){
        cacheInfo.set(data.method,data.value);
        byId('diag-policy').textContent=Array.from(cacheInfo,([k,v])=>k+' · '+v).join(' | ');
        return;
      }
      if(type==='revoked'){finishRevoke(a,data.result);return}
      if(a.revoking)return;
      if(type==='renewed'){
        if(data.ok){a.expires=data.expires;note.textContent='Åtkomsten är förlängd för '+a.name+'.';a.tick();return}
        note.textContent=({account:'Fel Gmail-konto valdes. Tidigare åtkomst gäller fortfarande. Välj '+a.name+'.',
          gone:'Åtkomsten hann gå ut. Välj Återanslut och fortsätt.'})[data.reason]||'Åtkomsten kunde inte förlängas. Försök igen.';
        return;
      }
      if(type==='ready'){
        if(vault&&provider==='gmail'&&!expected&&profiles.has(data.name)&&
           ![...accounts].some(b=>b!==a&&b.name===data.name&&b.provider===provider))offline(profiles.get(data.name));
        const previous=[...accounts].find(b=>b!==a&&b.provider===provider&&b.name===data.name);
        if(expected&&expected!==previous){
          remove(a,true);
          note.textContent='Fel Gmail-konto eller avslutad session. Inga uppgifter flyttades. Välj det tidigare kontot.';
          return;
        }
        a.name=data.name;a.ready=true;a.expires=data.expires;a.history=data.history;if(mailMemory)schedule();
        name.textContent=names[provider]+' · '+a.name;
        run.disabled=false;
        if(previous){
          if(previous.busy){
            remove(a,true);note.textContent='Kontot söker redan.';return;
          }
          if(previous.ready){
            remove(a,true);note.textContent='Kontot är redan anslutet.';return;
          }
          for(const key of ['history','synced','spec','remaining','count','estimate','mode','period','partial','skipped','selection','targets','incoming','metrics','started','elapsed','reused','found','exact','screened','spent','left'])a[key]=previous[key];
          a.hits=new Map(previous.hits);
          if(previous.checkpoint||previous.cache){
            worker.postMessage({type:'restore',job:previous.checkpoint,cache:previous.cache});
            resume.hidden=!previous.checkpoint;
          }
          queue.transfer(previous,a);
          remove(previous,true);
          if(expected&&previous.afterConnect!==undefined){
            const again=previous.afterConnect;expected=null;resumeStored(a,again);return;
          }
          if(expected&&!resume.hidden){expected=null;start(a,true);return}
          expected=null;
        }
        renderMail();
        run.textContent=a.period?'Ny sökning':'Sök';
        a.show(resume.hidden?(a.period&&!a.partial?'Ansluten · klar':'Ansluten'):'Ofullständig – återuppta samma sökning');
        return;
      }
      if(type==='snapshot'){
        for(const [id,h] of data.cache.summaries)remember(a,id,h);
        schedule(true);return;
      }
      if(type==='negative'){remember(a,data.id,null);a.hits.delete(data.id);return}
      if(type==='uncached'){
        if(vault){vault.records.get(a.name)?.delete(data.id);compact=true;schedule()}
        return;
      }
      if(type==='invalidate'){
        if(mailMemory){vault?.records.delete(a.name);compact=true}a.hits.clear();a.incoming?.clear();
        if(mailMemory)schedule();refreshSoon();return;
      }
      if(type==='deleted'){
        if(mailMemory&&vault){for(const id of data.ids)vault.records.get(a.name)?.delete(id);compact=true;schedule()}
        for(const id of data.ids){a.hits.delete(id);a.incoming?.delete(id)}
        refreshSoon();return;
      }
      if(type==='hit'){
        if(!data.incomplete&&(!data.cached||!vault?.records.get(a.name)?.has(hit.gmailId)))remember(a,hit.gmailId,hit);
        if(a.targets&&!a.targets.some(c=>(!c.manual?.account||c.manual.account===a.name)&&related(c,hit)))return;
        const id=hit.gmailId||JSON.stringify([hit.sequence,hit.kind,hit.service,hit.time,hit.cents,hit.event,hit.domain,hit.folder,hit.risk,hit.fields,hit.detected,hit.next,hit.period]);
        a.incoming?.set(id,hit);
        a.hits.set(id,hit);
        refreshSoon();
        return;
      }
      if(data.remaining)a.remaining=data.remaining;
      if(type==='done'&&!skipped){a.history=data.history;a.synced=Date.now()}
      if(count!==undefined)Object.assign(a,{count,skipped,estimate:data.exact?data.found:data.estimate,reused:data.reused,found:data.found,exact:data.exact,screened:data.screened,spent:data.spent,left:data.left,
        metrics:{wait:data.wait,network:data.network}});
      if(type==='backoff'){
        a.until=new Date(data.until).toLocaleTimeString('sv-SE');
        a.pauseUntil=data.until;
        a.show((data.limited?'Kvotpaus':'API-paus')+' · tidigast '+a.until);return;
      }
      if(type==='progress'){a.tries=0;if(Date.now()>=(a.pauseUntil||0))a.show('Söker …');return}
      if(type==='permission'&&provider==='gmail'){
        remove(a);
        note.textContent='Gmail nekade åtkomst. Kontots session är rensad. Kontrollera dina behörigheter hos Google.';
        return;
      }
      if(type==='expired'||!a.ready){
        worker.terminate();a.ready=false;
        queue.release(a);
        a.checkpoint=data.checkpoint;a.cache=data.cache;
        reconnect.hidden=provider!=='gmail'||!a.name;
        if(type==='expired'&&data.early&&a.name){
          // Kan vara en återkallelse hos Google. Behåll inte uppgifterna på obestämd tid.
          a.purge=setTimeout(()=>{
            if(!accounts.has(a)||a.ready)return;
            remove(a);note.textContent='Google nekade åtkomsten i förtid och kontot återanslöts inte inom tio minuter. Kontots uppgifter är rensade.';
          },600000);
        }
      }
      if(a.busy)a.elapsed=(a.elapsed||0)+Date.now()-a.started;
      if(type==='done'&&!skipped&&a.incoming){a.hits=a.incoming;a.incoming=null}
      a.busy=false;run.disabled=!a.ready;stop.hidden=true;
      if(type!=='expired'||a.checkpoint)a.partial=type!=='done'||!!skipped;
      resume.hidden=!a.ready||type==='done';
      run.textContent='Ny sökning';
      const messages={
        done:skipped?'Ofullständig':'Klar',
        cancelled:'Avbruten · ofullständig · pausad',
        daily:'Daglig kvot nådd. Vänta till nästa kvotperiod innan du fortsätter.',
        quota:'API-gräns nådd · ofullständig · återuppta tidigast '+a.until,
        permission:'Ofullständig · kontrollera läsbehörigheten',
        expired:(data.early?'Åtkomsten har gått ut i förtid. Google kan ha återkallat den. Uppgifterna rensas om tio minuter om kontot inte återansluts.':
          'Åtkomsten har gått ut. Delresultaten finns kvar. Återanslut samma konto eller välj Koppla från för att rensa.')+(a.partial?' Ofullständig.':''),
        error:'Ofullständig · kontrollera anslutningen'
      };
      if(mailMemory)schedule(true);
      let message=messages[type]||messages.error;
      if(a.ready&&a.partial&&(a.tries||0)<3){
        if(type==='error'&&data.network){
          const wait=[8,20,60][a.tries||0];
          retryLater(a,wait*1000);message='Ofullständig · nätavbrott · nytt försök om '+wait+' s';
        }else if(type==='quota'&&a.pauseUntil){
          retryLater(a,Math.max(8000,a.pauseUntil-Date.now()+5000));message+=' · fortsätter automatiskt om appen är öppen';
        }
      }
      a.show(message);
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
    for(const entry of safe.filter(e=>e.h.paid).slice(0,3)){
      const h=entry.h;
      box.append(el('small','Möjligt kvitto eller betalningsbesked · '+source(entry)),
        buttonForSearch(h));
    }
    function buttonForSearch(h){
      const b=copyButton('in:anywhere from:'+h.domain+' after:'+((h.day-1)*86400)+' before:'+((h.day+2)*86400));
      b.textContent='Kopiera Gmail-sökning';return b;
    }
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
  const filters={};
  const titles={
    Aktivt:'Aktiva abonnemang',Sannolikt:'Sannolika abonnemang',Möjligt:'Möjliga abonnemang',
    Provperiod:'Provperioder',Förnyelse:'Kommande förnyelser',Avslutat:'Avslutade abonnemang',
    'Okänd betalning':'Okända betalningar',Avbetalning:'Avbetalningar',Kredit:'Krediter och lån',
    Konto:'Registrerade konton utan betalningsbevis',Kundklubb:'Kundklubbar',Bonusprogram:'Bonusprogram',
    'Gratis medlemskap':'Gratis medlemskap',Nyhetsbrev:'Nyhetsbrev',Förbrukning:'Förbrukningsbaserade avtal',
    Reklam:'Bortfiltrerad reklam och kampanjer',Engångsköp:'Engångsköp',Faktura:'Vanliga fakturor',
    Otillräckligt:'Övriga bortfiltrerade träffar'
  };
  function resetFilters(){page=0;for(const k of Object.keys(filters))delete filters[k]}
  function formatFee(cents,currency){
    return new Intl.NumberFormat('sv-SE',{style:'currency',currency}).format(cents/100);
  }
  function filterBar(rows){
    const bar=el('div','');
    bar.className='mail-filter';
    function select(name,label,options){
      const wrap=el('label',label);
      const input=el('select','');
      input.setAttribute('aria-label',label);
      for(const [k,v] of options){
        const o=el('option',v);
        o.value=k;
        input.append(o);
      }
      if(options.some(([k])=>k===filters[name]))input.value=filters[name];
      else delete filters[name];
      input.onchange=()=>{filters[name]=input.value;page=0;renderMail()};
      wrap.append(input);bar.append(wrap);
    }
    const list=parts=>[['','Alla'],...[...new Set(parts.filter(Boolean))].sort().map(v=>[v,v])];
    select('status','Status',[['','Alla'],...Object.entries(titles)]);
    select('sort','Sortera efter',['Tillförlitlighet','Status','Kostnad','Företagsnamn','Senaste aktivitet','Nästa förnyelse','Möjlig besparing','Gmail-konto','Betalningsförmedlare'].map(v=>[v,v]));
    select('account','Gmail-konto',list(rows.flatMap(r=>r.entries.map(e=>e.account))));
    select('provider','Betalningsförmedlare',list(rows.flatMap(r=>r.entries.map(e=>e.h.provider))));
    select('trust','Tillförlitlighet',list(rows.map(r=>r.trust)));
    select('cost','Kostnad',[['','Alla'],['known','Med årskostnad'],['unknown','Övriga']]);
    select('saving','Möjlig besparing',[['','Alla'],['yes','Med beräkning']]);
    select('company','Företagsnamn',list(rows.map(r=>r.service)));
    select('next','Nästa förnyelse',[['','Alla'],['yes','Med kommande datum']]);
    select('recent','Senaste aktivitet',[['','Alla'],['30','30 dagar'],['365','365 dagar']]);
    const more=panel('filters','Fler filter');
    more.append(...Array.from(bar.children).slice(2),button('Rensa filter',()=>{resetFilters();renderMail()}));
    bar.append(more);
    results.append(bar);
  }
  function overview(rows,unmatched){
    const count=k=>rows.filter(r=>r.status===k).length;
    const overview=el('div','');
    overview.className='mail-overview';
    const counted=unmatched.filter(c=>c.countInOverview);
    const stats=[
      ['Unika abonnemangskort',count('Aktivt')+count('Sannolikt')+counted.length],
      ['Samordnade kort',rows.filter(r=>r.group.bank).length],
      ['Separata bankserier',unmatched.length],
      ['Anslutna Gmail-konton',[...accounts].filter(a=>a.provider==='gmail'&&a.ready).length],
      ['Gmail med analys',[...accounts].filter(a=>a.provider==='gmail'&&a.period).length],
      ['Pågående sökningar',[...accounts].filter(a=>a.busy).length],
      ['Klara sökningar',[...accounts].filter(a=>a.period&&!a.partial&&!a.busy).length],
      ['Lästa mejl',[...accounts].reduce((n,a)=>n+(a.count||0),0)],
      ['Aktiva och sannolika i mejl',count('Aktivt')+count('Sannolikt')],
      ['Möjliga',count('Möjligt')],['Avslutade',count('Avslutat')],['Provperioder',count('Provperiod')],
      ['Förnyelser',count('Förnyelse')],['Okända betalningar',count('Okänd betalning')],
      ['Reklammejl',rows.filter(r=>r.status==='Reklam').reduce((n,r)=>n+r.entries.length,0)],
      ['Engångsköp',count('Engångsköp')],['Osäkra träffar',rows.filter(r=>r.trust==='Osäker').length],
      ['Kunduppgifter',rows.reduce((n,r)=>n+new Set(r.entries.flatMap(e=>Object.entries(e.h.fields).map(x=>JSON.stringify([e.account,...x])))).size,0)],
      ['Med uppsägningshjälp',rows.filter(r=>!r.filtered&&r.entries.some(e=>mayDraft(e.h))).length]
    ];
    for(const [label,n] of stats){
      const cell=el('div','');
      cell.append(el('b',String(n)),el('small',label));overview.append(cell);
    }
    results.append(el('h3','Gemensam abonnemangsöversikt'),overview,
      el('small','Lästa mejl är meddelanden. Unika kort avser aktiva och sannolika samt medräknade separata bankserier. En samordnad serie räknas en gång.'),
      el('small','Osäkra träffar omfattar filtrerade meddelanden och kort med svagt stöd. Kategorierna överlappar och ska inte summeras.'));
    for(const [currency,annual] of currencyTotals([...rows,...counted.map(c=>({currency:"SEK",annual:c.annual}))])){
      const total=el('p',formatFee(annual/12,currency)+'/mån · '+formatFee(annual,currency)+'/år');
      total.className='joint-total';results.append(total);
    }
    results.append(el('small','Belagda perioder per valuta. Bankanalysen nedan är en jämförelse och ingår redan där underlaget räcker.'),
      el('small','Osäker eller okänd kostnad · '+rows.filter(r=>!r.filtered&&!r.annual&&r.status!=='Avslutat').length+' utanför summan.'));
  }
  function manualPanel(c){
    const key=seriesId(c),id='hunt:'+key;
    const box=panel(id+'edit','Klassificera eller dela upp');
    const name=el('input','');name.maxLength=55;name.autocomplete='off';name.value=c.manual?.name||'';
    name.placeholder='Endast tjänstens namn';
    const status=el('select',''),account=el('select','');
    status.add(new Option('Automatisk',''));
    for(const kind of ['Sannolikt','Möjligt','Okänd','Hushåll','Försäkring','Elavtal','Boende','Lån och krediter','Avbetalning','Engångsköp','Historisk','Avslutat','Dolt'])
      status.add(new Option(kind==='Sannolikt'?'Bekräfta abonnemang':kind,kind));
    account.add(new Option('Ingen kontokoppling',''));
    for(const a of accounts)if(a.ready&&a.provider==='gmail')account.add(new Option(a.name,a.name));
    status.value=c.manual?.kind||'';account.value=c.manual?.account||'';
    for(const [text,input] of [['Tjänst',name],['Klassificering',status],['Konto enligt dig',account]]){
      const label=el('label',text);input.setAttribute('aria-label',text);label.append(input);box.append(label);
    }
    const error=el('small','');
    box.append(error,button('Spara för sessionen',()=>{
      const value=name.value.trim();
      if(value!==safeDescription(value)||/[@:/]|[0-9]{5}/.test(value)){
        error.textContent='Ange endast ett tjänstenamn utan nummer eller länkar.';name.value='';return;
      }
      schedule(true);edits.set(key,{name:value,kind:status.value,account:account.value});
      drafts.delete(id);renderMail();
    }),button('Återställ bankserie',()=>{
      schedule(true);edits.delete(key);drafts.delete(id);
      if(c.parent){
        for(const child of splits.get(c.parent)){edits.delete(seriesId(child));drafts.delete('hunt:'+seriesId(child))}
        splits.delete(c.parent);
      }
      renderMail();
    }));
    if(!c.parent&&c.g.length>=2){
      const split=panel(id+'split','Välj betalningar för en egen delserie');
      const checks=c.g.map(x=>{
        const label=el('label',iso(x.t)+' · '+money(x.a));
        const check=el('input','');check.type='checkbox';label.prepend(check);split.append(label);return check;
      });
      const warning=el('small','');
      split.append(button('Dela serie',()=>{
        const groups=[true,false].map(flag=>c.g.filter((_,i)=>checks[i].checked===flag));
        if(groups.some(g=>!g.length)){warning.textContent='Välj minst en rad och lämna minst en omarkerad.';return}
        schedule(true);splits.set(key,groups.map((g,i)=>{
          const sub=classify(c.k,g,c.coverage);
          return {...(sub||{k:c.k,g,last:g[g.length-1],period:'Okänd period',rate:0,annual:0,category:2,reliable:false}),
            coverage:c.coverage,parent:key,part:i+1};
        }));
        renderMail();
      }),warning);
      box.append(split);
    }
    return box;
  }
  function bankHelp(c,id){
    const d=descriptor(c.last.n);
    const box=panel(id+'help','Hantera eller avsluta abonnemang');
    box.append(el('p','Kontrollera mottagare, kvitto och rätt konto i Lösenord. Att stoppa betalningen avslutar inte avtalet. Begär skriftligt slutdatum och kontrollera nästa utdrag.'));
    if(d.provider==='apple')box.append(el('p','Jämför ordernummer och datum för appar, spel, iCloud, Apple Music och TV+. Familjeköp och flera kvitton kan ha en gemensam debitering.'));
    const site=helpSites.get(d.provider);
    if(!site&&d.provider){
      const guide=guides.find(([pattern])=>pattern.test(d.provider));
      if(guide){
        const link=el('a','Förmedlarens hjälp · '+guide[1]);
        link.href=guide[2];link.rel='noopener noreferrer';link.target='_blank';link.referrerPolicy='no-referrer';
        box.append(link);
      }
    }
    if(site){
      box.append(el('small',site[0]));
      for(const [label,host,path] of site.slice(1)){
        const url=officialLink(host,path);
        if(!url)continue;
        const link=el('a',label+' · '+host);
        link.referrerPolicy='no-referrer';link.href=url;link.target='_blank';link.rel='noopener noreferrer';box.append(link);
      }
    }
    const draft=bankDraft(c);
    if(draft){
      const area=el('textarea','');area.rows=9;area.value=drafts.get(id)||draft;
      area.oninput=()=>drafts.set(id,area.value);
      box.append(el('p','Granska mottagare och utkast. Inget skickas.'),area,copyButton(()=>area.value));
    }else box.append(el('small','Identifiera först tjänsten. Ange namnet och bekräfta ett faktiskt abonnemang för ett utkast.'));
    return box;
  }
  function paymentCards(list,rows,today){
    const labels=[
      ['Aktiva och sannolika abonnemang',['Sannolikt']],
      ['Misstänkta bortglömda abonnemang',['Möjligt']],
      ['Okända återkommande betalningar',['Okänd']],
      ['Fasta hushållsutgifter',['Hushåll','Boende','Elavtal','Försäkring']],
      ['Historiska abonnemang och betalningar',['Historisk']],
      ['Avslutade abonnemang',['Avslutat']],
      ['Övrigt · lån, avbetalning och köp',['Lån och krediter','Avbetalning','Engångsköp']],
      ['Dolda bankserier',['Dolt']]
    ];
    const costs=el('div','');
    costs.className='bank-proof';
    const saving=currencyTotals([...rows.map(r=>({...r,annual:r.saving})),...list.filter(c=>c.countInOverview&&c.save).map(c=>({annual:c.annual,currency:'SEK'}))]);
    for(const [unit,value] of saving)costs.append(el('small','Möjlig besparing före avgifter · '+formatFee(value,unit)+'/år om alla berörda avtal kan avslutas'));
    results.append(costs);
    const hub=panel('hub','Uppsägningscentral');
    hub.append(el('small','Gå till kortet, kontrollera konto och öppna hjälpen. Spara själv bekräftelsen och jämför ett nytt utdrag efter slutdatum.'));
    results.append(hub);
    const jump=(title,card)=>hub.append(button(title,()=>{
      if(card.parentElement.tagName==='DETAILS')card.parentElement.open=true;
      card.scrollIntoView({block:'center'});card.tabIndex=-1;card.focus({preventScroll:true});
    }));
    for(const [title,kinds] of labels){
      const group=list.filter(c=>kinds.includes(c.kind)).sort((a,b)=>b.last.t-a.last.t);
      if(!group.length)continue;
      const section=panel(title,title+' ('+group.length+')');
      if(['Sannolikt','Möjligt','Okänd'].includes(kinds[0])&&!collapsed.has(title))section.open=true;
      section.addEventListener('toggle',()=>{if(section.isConnected)section.open?collapsed.delete(title):collapsed.add(title)});
      const subtotal=group.filter(c=>c.reliable&&c.rate&&c.g.length>=2&&!['Engångsköp','Lån och krediter','Avbetalning'].includes(expenseType(c.k))&&!['Äldre utdrag','Försenad'].includes(timeline(c,today))).reduce((n,c)=>n+c.annual,0);
      if(subtotal&&['Möjligt','Okänd','Hushåll','Historisk'].includes(kinds[0]))
        costs.append(el('span',title+' · separat uppskattning '+money(subtotal/12)+'/mån · '+money(subtotal)+'/år'));
      for(const c of group){
        const id='hunt:'+seriesId(c),d=descriptor(c.last.n);
        const title=c.manual?.name||d.seller||(d.provider?'Okänd tjänst':c.last.n);
        const label=title+(d.provider?' via '+d.provider:'')+(c.part?' · del '+c.part:'');
        const card=el('div','');card.className='hunter-card';
        const phase=c.rate?timeline(c,today):'För få betalningar';
        card.append(el('b',label),el('small',c.kind+' · '+phase+' · '+(c.manual?'Dina val'+(c.manual.account?' · '+c.manual.account:''):'Automatisk bedömning')),
          el('p',money(c.last.a)+' · '+iso(c.last.t)+' · '+c.period+' · '+c.g.length+' betalningar'));
        if(c.reliable&&c.rate&&!['Engångsköp','Avbetalning','Lån och krediter'].includes(c.kind)&&!['Engångsköp','Avbetalning','Lån och krediter'].includes(expenseType(c.k)))
          card.append(el('strong',(c.countInOverview?'Medräknad':c.kind==='Historisk'?'Tidigare takt':'Separat uppskattning')+' · '+money(c.annual/12)+'/mån · '+money(c.annual)+'/år'));
        else card.append(el('small','Okänd periodkostnad – otillräckligt underlag.'));
        const original=c.last.original||originalPrice(c.last.n);
        if(original)card.append(el('small','Bank · originalbelopp '+formatFee(original.cents,original.currency)+' · '+movement(c)));
        if(c.next)card.append(el('small','Beräknad nästa efter senaste betalning · '+c.next));
        if(phase!=='Aktuell')card.append(el('small','Senaste bankdatum '+iso(c.coverage)+'. Utebliven betalning bevisar ingen uppsägning.'));
        const history=panel(id+'details','Underlag och ledtrådar');
        history.append(el('small',(c.reliable?'Stabil period och prisnivå':'Osäkert mönster')+' · '+(c.reason||'Granska mottagaren')+' · '+movement(c)));
        if(d.hint||d.site)history.append(el('small','Textledtråd från banken · '+(d.hint||d.site)));
        for(const [key,value] of Object.entries(d.fields))history.append(el('small','Bank · '+key+' · '+value),copyButton(value));
        for(const x of c.g.slice().reverse())history.append(el('small',iso(x.t)+' · '+money(x.a)+' · '+x.n));
        if(list.some(x=>x!==c&&company(x.k)===company(c.k)&&x.rate===c.rate&&x.last.a===c.last.a))
          history.append(el('p','Möjlig dubblett. Jämför avtalsnummer och datum innan du döljer den ena serien.'));
        const clues=rows.filter(r=>r.group.links.some(edge=>edge.c.g===c.g&&(edge.direct||edge.reference||edge.dates)));
        for(const r of clues.slice(0,5))history.append(el('small','Möjligt mejl · '+r.service+' · '+source(r.entries[0])+' · kontrollera kontot'));
        card.append(history,manualPanel(c));
        if(!['Dolt','Engångsköp','Lån och krediter','Avbetalning'].includes(c.kind)){
          card.append(button('Identifiera abonnemang',()=>investigate([c])),bankHelp(c,id));
          jump(label,card);
        }
        section.append(card);
      }
      results.append(section);
    }
    return jump;
  }
  const collapsed=new Set();
  function renderMail(){
    queueMicrotask(()=>changedStatus());
    clearTimeout(refresh);refresh=null;dirty=0;partial.hidden=true;
    results.replaceChildren();
    const items=[];
    for(const a of accounts){
      for(const h of a.hits.values())items.push({h,account:a.name});
    }
    suggestMerchants(items);
    matchAll(items,bank,key,bankIndex);
    if([...accounts].some(a=>a.period&&a.partial))results.append(el('p','Delresultat · Minst ett konto är inte färdigsökt.'));
    const rows=[],hidden=[],today=Math.floor(Date.now()/86400000);
    const reviewed=series.flatMap(c=>splits.get(seriesId(c))||[c]).map(c=>applyReview(c,edits.get(seriesId(c)),today));
    const combined=reconcile(items,reviewed,today);
    for(const [id,group] of combined.groups){
      const {entries,identity,result}=group;
      entries.sort((a,b)=>b.h.time-a.h.time);
      const latest=entries[0].h;
      const choice=choices.get(id);
      const status=choice||(latest.blocked?latest.kind:!group.bank&&entries.every(e=>e.h.kind==='Konto')?'Konto':result.status);
      const filtered=!['Aktivt','Sannolikt','Möjligt','Provperiod','Förnyelse','Avslutat'].includes(status);
      const set=value=>{
        if(value)choices.set(id,value);else choices.delete(id);if(mailMemory)schedule(true);
        if(['Reklam','Avbetalning','Engångsköp'].includes(value))drafts.delete(id);
        filters.status='';
        renderMail();
      };
      if(status==='Dolt'){
        hidden.push(button('Visa '+latest.service,()=>set(null)));
        continue;
      }
      const annual=['Aktivt','Sannolikt'].includes(status)?result.annual:0;
      const fee=result.fee||result.price?.h.fee;
      const upcoming=entries.find(e=>e.h.next&&e.h.next>=iso(today));
      const saving=annual&&!entries.some(e=>e.h.fields.Bindningstid||e.h.fields.Uppsägningsavgift)?annual:0;
      const trust=filtered?'Osäker':choice?'Manuell':group.bank||result.evidence?.match?'Bankmatchning':
        result.evidence?.h.proof?'Personligt underlag':'Osäker';
      rows.push({...result,group,id,entries,identity,latest,choice,set,status,filtered,annual,fee,saving,trust,
        service:latest.service,time:latest.time,upcoming,next:upcoming?.h.next||'',currency:fee?.currency||''});
    }
    const sync=byId('sync-feedback');
    const pending=[...accounts].some(a=>a.busy||a.partial);
    sync.textContent=bank.length?([...accounts].some(a=>a.period)?
      (pending?'Preliminärt samordnat':'Bank och e-post har samordnats')+' · '+rows.filter(r=>r.group.bank).length+' gemensamma kort.':
      'Bankanalys klar. Sök i Gmail för att samordna underlagen.'):'';
    if(!rows.length&&!hidden.length&&!accounts.size&&!series.length)return;
    overview(rows,combined.unmatched);
    if(series.length){
      const label=el('label','Djupsökning i Gmail ');
      const select=byId('mail-period').cloneNode(true);
      select.id='hunter-period';select.value=depth;select.onchange=()=>depth=select.value;
      const info=el('p','');info.id='hunter-note';info.setAttribute('role','status');
      label.append(select);
      results.append(label,el('small','Söker i alla anslutna Gmail-konton med fasta ord för kvitton och avtal samt kända förmedlarnamn. Belopp, datum och referenser jämförs lokalt. Träffar läggs till. Räknaren visar senaste körningen inklusive återanvända mejl.'),info);
      const unknown=combined.unmatched.filter(c=>['Okänd','Möjligt','Historisk'].includes(c.kind)&&!expenseType(c.k)&&c.g.length>1).sort((a,b)=>b.last.t-a.last.t);
      if(unknown.length)results.append(button('Undersök alla okända betalningar',()=>investigate(unknown)));
    }
    const jump=paymentCards(combined.unmatched,rows,today);
    if(hidden.length){
      const box=panel('hidden','Dolda ('+hidden.length+')');
      box.append(...hidden);
      results.append(box);
    }
    filterBar(rows);
    const visible=rows.filter(r=>(!filters.status||r.status===filters.status)&&(!filters.trust||filters.trust===r.trust)&&
      (!filters.company||r.service===filters.company)&&(!filters.saving||r.saving)&&(!filters.next||r.next)&&
      (!filters.recent||today-r.latest.day<=+filters.recent)&&(!filters.cost||(filters.cost==='known')===!!r.annual)&&
      r.entries.some(e=>(!filters.account||e.account===filters.account)&&(!filters.provider||e.h.provider===filters.provider)));
    const cmp=(a,b)=>String(a).localeCompare(String(b),'sv');
    const order=(a,b)=>{
      switch(filters.sort){
        case 'Kostnad':return cmp(a.currency||'zzz',b.currency||'zzz')||b.annual-a.annual;
        case 'Möjlig besparing':return cmp(a.currency||'zzz',b.currency||'zzz')||b.saving-a.saving;
        case 'Företagsnamn':return cmp(a.service,b.service);
        case 'Senaste aktivitet':return b.time-a.time;
        case 'Nästa förnyelse':return cmp(a.next||'9999',b.next||'9999');
        case 'Gmail-konto':return cmp(a.entries[0].account,b.entries[0].account);
        case 'Betalningsförmedlare':return cmp(a.latest.provider||'',b.latest.provider||'');
        case 'Status':return cmp(a.status,b.status);
        default:{
          const levels=['Bankmatchning','Personligt underlag','Manuell','Osäker'];
          return levels.indexOf(a.trust)-levels.indexOf(b.trust)||b.time-a.time;
        }
      }
    };
    visible.sort(order);
    results.append(el('small',visible.length+' träffar efter filter. Dina markeringar gäller bara i appen.'));
    function draw(row){
      const {id,entries,identity,latest,choice,set,status,evidence,fee,level,annual,saving,upcoming,filtered}=row;
      const card=el('div','');
      card.className=filtered?'mail-review':'mail-card';
      card.dataset.status=status;
      card.append(el('b',latest.service+' · '+status),el('small',choice?'Status vald av dig':row.trust+' · '+latest.reason));
      card.append(el('small',latest.detected.join(' · ')+' · '+iso(latest.day)+(latest.provider?' · via '+latest.provider:'')));
      if(row.group.bank){
        const c=row.group.bank,signal=row.group.signal;
        const proof=el('div','');
        proof.className='bank-proof';
        proof.append(el('b','Bank + e-post · '+c.period),el('span','Senaste betalning · '+iso(c.last.t)+' · '+money(c.last.a)),
          el('span','Beräknad nästa efter utdraget · '+c.next));
        const previous=c.g.slice(0,-1).reverse().find(x=>x.a!==c.last.a);
        if(movement(c))proof.append(el('small',movement(c)));
        if(previous)proof.append(el('span',(previous.a<c.last.a?'Högre':'Lägre')+' än '+money(previous.a)+' den '+iso(previous.t)));
        proof.append(el('small',(signal.reference?'Gemensam betalningsreferens':signal.dates?'Datum och belopp stämmer med serien':'Tjänstens namn eller domän stämmer med serien')+
          '. Kopplingen gäller tjänsten. Kontrollera själv vilket konto som betalar.'));
        const history=panel(id+'series','Visa bankunderlag ('+c.g.length+')');
        for(const x of c.g.slice().reverse())history.append(el('small',iso(x.t)+' · '+money(x.a)+' · '+x.n));
        if(c.manual)proof.append(el('small','Manuell bankuppgift · '+[c.manual.name,c.manual.account,c.manual.kind].filter(Boolean).join(' · ')));
        card.append(proof,history,manualPanel(c));
        if(bankDraft(c)&&!entries.some(e=>mayDraft(e.h)))card.append(bankHelp(c,'hunt:'+seriesId(c)));
      }else if(row.group.links.length){
        const possible=panel(id+'links','Möjliga bankkopplingar · kontrollera avtal');
        for(const edge of row.group.links){
          possible.append(el('p',edge.c.last.n+' · '+edge.c.period+' · '+iso(edge.c.last.t)),
            el('small',edge.conflict?'Motstridiga priser eller intervall':edge.ambiguous?'Flera konton eller identiteter':'Ingen entydig matchning med aktiv serie'));
        }
        card.append(possible);
        if(row.group.overlap)card.append(el('small','Mejlbelopp ingår inte i summan på grund av möjlig dubbelräkning.'));
      }
      if(row.group.bank&&row.group.result.evidence?.h.fee?.factor){
        const original=row.group.result.evidence;
        const stated=original.h.fee;
        card.append(el('small','Mejl · '+formatFee(stated.cents,stated.currency)+' per '+stated.label+' · '+source(original)+' · ej summerat separat'));
      }
      if(!filtered&&!choice&&!row.group.bank){
        card.append(el('small',status==='Aktivt'?'Aktuellt avtalsbesked med prisperiod eller betalningsstöd.':
          status==='Sannolikt'?'Personligt avtalsunderlag med period eller avtalsnummer.':
          status==='Möjligt'?'Tillräckligt stöd för aktuell debitering saknas.':'Kontrollera datum och villkor i källan.'));
      }
      if(entries[0].hint)card.append(el('small','Möjlig säljare enligt gemensam referens · '+entries[0].hint));
      if(filtered&&status!=='Konto'&&latest.fields&&Object.keys(latest.fields).length){
        const info=panel(id+'info','Obekräftade uppgifter · '+source(entries[0]));
        for(const [k,v] of Object.entries(latest.fields))info.append(el('p',k+' · '+v),copyButton(v));
        card.append(info);
      }
      if(identity.length){
        const owner=entries.find(e=>identity[0]==='avtal'?e.contract:e.address);
        card.append(el('small',identity.join(' · ')+' · '+source(owner)));
      }
      if(!filtered){
        if(evidence?.match&&!row.group.bank)card.append(el('small','Bankmatchning · '+evidence.match.n+' · '+money(evidence.match.a)+' · '+iso(evidence.match.t)+(evidence.repeated?' · återkommande intervall':'')));
        if(status!=='Avslutat'){
          card.append(el('p',fee?formatFee(fee.cents,fee.currency)+' per '+fee.label+' · '+level:'Okänd kostnad – otillräckligt underlag.'));
          if(fee&&!row.group.bank)card.append(el('small','Belopp och period · '+source(row.price)));
          if(annual){
            const cost=el('div','');
            cost.className='mail-cost';
            cost.append(el('span',formatFee(annual,fee.currency)+'/år'),el('span',saving?'Möjlig besparing upp till '+formatFee(saving,fee.currency)+'/år':'Kontrollera bindningstid och avgifter först.'));
            card.append(cost);
          }
          if(upcoming)card.append(el('p',(status==='Provperiod'?'Provperiod till ':'Kommande förnyelse · ')+upcoming.h.next),el('small',source(upcoming)));
        }else card.append(el('small','Kontrollera faktiskt slutdatum i avtalet.'));
      }
      const actions=el('div','');
      actions.className='mail-tools';
      if(!filtered)actions.append(button('Bekräfta',()=>set('Aktivt')),button('Markera avslutat',()=>set('Avslutat')));
      else actions.append(button('Återställ som möjlig',()=>set('Möjligt')));
      actions.append(button('Dölj',()=>set('Dolt')));
      if(choice)actions.append(button('Återställ status',()=>set(null)));
      card.append(actions);
      const classify=panel(id+'class','Ändra klassificering');
      for(const type of ['Reklam','Engångsköp','Avbetalning'])classify.append(button(type,()=>set(type)));
      card.append(classify);
      if((!filtered||status==='Konto')&&!latest.blocked)assistant(card,id,entries);
      if(latest.links&&latest.blocked)card.append(el('small','Osäkra mejllänkar blockerade.'));
      const why=panel(id+'sources','Visa källor och skäl');
      const more=panel(id+'more','Visa samtliga källor ('+entries.length+')');
      const appendSource=(entry,i)=>{
        const h=entry.h;
        (i<5?why:more).append(el('p',source(entry)),el('small',h.detected.join(' · ')+' · '+h.reason));
      };
      entries.slice(0,5).forEach(appendSource);
      if(entries.length>5){
        const fill=()=>{
          if(!more.open||more.childElementCount>1)return;
          entries.slice(5).forEach(e=>appendSource(e,5));
        };
        more.addEventListener('toggle',fill);why.append(more);fill();
      }
      if(row.group.bank)card.append(button('Identifiera abonnemang',()=>investigate([row.group.bank])));
      card.append(why);
      return card;
    }
    const headings=['Aktiva och sannolika abonnemang','Misstänkta bortglömda abonnemang','Provperioder och kommande förnyelser','Avslutade abonnemang'];
    let last='';
    const cards=visible.filter(r=>!r.filtered),pages=Math.ceil(cards.length/25);
    page=Math.max(0,Math.min(page,pages-1));
    if(pages>1){
      const nav=el('div','');
      nav.className='mail-tools';
      const move=step=>{page+=step;renderMail();byId('mail-pages').scrollIntoView({block:'center'})};
      nav.id='mail-pages';
      const back=button('Föregående kort',()=>move(-1)),forward=button('Nästa kort',()=>move(1));
      back.disabled=!page;forward.disabled=page+1>=pages;
      nav.append(back,el('span','E-postkort och genvägar · sida '+(page+1)+' av '+pages),forward);
      results.append(nav);
    }
    for(const r of cards.slice(page*25,page*25+25)){
      const heading=headings[r.status==='Avslutat'?3:['Provperiod','Förnyelse'].includes(r.status)?2:r.status==='Möjligt'?1:0];
      if(last!==heading)results.append(el('h3',heading+' · e-post'));
      last=heading;
      const card=draw(r);
      results.append(card);
      if(r.status!=='Avslutat')jump(r.service,card);
    }
    if(visible.some(r=>r.filtered))results.append(el('h3','Granska bortfiltrerade träffar'));
    for(const [status,label] of Object.entries(titles)){
      const subset=visible.filter(r=>r.filtered&&r.status===status);
      if(!subset.length)continue;
      const box=panel('review'+status,label+' ('+subset.length+')');
      if(filters.status===status)box.open=true;
      let shown=0;
      const more=button('Visa fler',show);
      function show(){
        more.remove();
        for(const row of subset.slice(shown,shown+25))box.append(draw(row));
        shown+=25;
        if(shown<subset.length)box.append(more);
      }
      show();
      results.append(box);
    }
  }
  window.addEventListener('bank-analysis',e=>{if(!e.detail.series.length)resetBank();bank=e.detail.transactions;bankIndex=indexBank(bank);series=e.detail.series;if(vault&&mem('bank').checked)schedule(true);renderMail()});
  function clear(){
    document.querySelectorAll('dialog').forEach(d=>d.remove());
    choices.clear();expanded.clear();resetFilters();drafts.clear();
    for(const m of edits.values())m.account='';
    for(const close of pending)close();
    clearTimeout(refresh);refresh=null;
    for(const a of accounts){halt(a);a.worker.terminate();queue.remove(a);a.hits.clear();a.row.remove()}
    accounts.clear();cacheInfo.clear();
    if(byId('diag-policy'))byId('diag-policy').textContent='Inga svar';
    note.textContent='';
    renderMail();
  }
  byId('mail-gmail').onclick=()=>authorize('gmail');
  byId('mail-ms').onclick=()=>authorize('ms');
  byId('mail-all').onclick=()=>choose([...accounts]);
  setInterval(()=>{stayAwake();if(!document.hidden)for(const a of accounts)a.tick?.()},1000);
  byId('mail-clear').onclick=clear;
  byId('clear').addEventListener('click',clear);
  window.addEventListener('pagehide',clear);
  // Endast färdiga analyser och ID:n lämnar den flyktiga arbetsytan.
  let vault,revision,writeTimer,writing,changed=false,compact=false,failedSave=false;
  let lastSaved;
  let updates=[],lastActivity=Date.now(),opening=false;
  const mem=id=>byId('mem-'+id);
  const stamp=t=>t?new Date(t).toLocaleString('sv-SE'):'–';
  const profiles=new Map();
  function showMemory(){
    queueMicrotask(()=>changedStatus());
    const owners=mem('owner'),selected=owners.value;
    owners.replaceChildren();
    mem('entry').hidden=!!vault;
    mem('active').hidden=!vault;
    mem('open').hidden=mem('delete').hidden=!revision;
    mem('import').hidden=mem('create').hidden=!!revision;
    mem('create').disabled=false;
    const all=vault?.meta.accounts||[];
    for(const a of all)owners.add(new Option(a.name,a.name));
    if(all.some(a=>a.name===selected))owners.value=selected;
    const count=all.reduce((n,a)=>n+a.size,0);
    mem('state').textContent=failedSave?'Sparning avbruten. Senaste ändringar kan saknas.':vault?
      'Aktiverat · upplåst · '+count+' sparade analyser · '+all.length+' konton · '+all.filter(a=>a.partial).length+' ofullständiga sökningar · sparat '+stamp(vault.meta.saved)+' · cirka '+Math.ceil(vault.bytes/1024)+' kB':
      revision?'Krypterat analysminne finns · låst':'Avaktiverat · endast denna session';
    if(vault&&!mailMemory)mem('state').textContent=failedSave?'Sparning avbruten. Senaste ändringar kan saknas.':
      'Bankminne · upplåst · '+vault.meta.bank.length+' serier · sparat '+stamp(vault.meta.saved)+' · cirka '+Math.ceil(vault.bytes/1024)+' kB';
    mem('info').textContent=all.map(a=>a.name+' · '+(a.mode||'Ingen sökning')+' '+(a.period||'')+' · '+(a.partial?'ofullständig':'')+' · senaste Gmail-synkronisering '+stamp(a.synced)).join(' | ');
    for(const id of ['continue','sync','forget'])mem(id).disabled=!all.length;
  }
  function remember(a,id,hit){
    if(!mailMemory||!vault||!id||a.provider!=='gmail')return;
    if(!vault.records.has(a.name))vault.records.set(a.name,new Map());
    const map=vault.records.get(a.name);
    if(map.has(id)&&map.get(id)===hit)return;
    const record=SmartMemory.minimal(hit);
    map.set(id,record);
    updates.push([a.name,id,record]);
    schedule(updates.length>=100);
  }
  function schedule(now=false){
    if(!vault||failedSave)return;
    changed=true;
    if(now)clearTimeout(writeTimer);
    if(now||!writeTimer)writeTimer=setTimeout(flush,now?0:6000);
  }
  const bankRows=()=>series.flatMap(c=>splits.get(seriesId(c))||[c]).filter(c=>c.g.length>=2);
  function manualBank(c){
    const value=edits.get(seriesId(c));
    if(!value)return;
    return {name:value.name,kind:value.kind};
  }
  function state(s){
    const keep=mem('bank').checked,list=keep?bankRows():[];
    for(const a of accounts){
      if(!mailMemory||a.provider!=='gmail'||!a.name)continue;
      const {name,count,partial,history,synced,mode,period,spec,remaining}=a;
      const map=s.records.get(name);
      const targets=a.targets?.map(t=>list.findIndex(c=>seriesId(t)===seriesId(c)));
      profiles.set(name,{name,count,partial,history,synced,mode,period,spec,remaining,targets,
        size:map?.size||0,visible:[...a.hits.keys()].filter(id=>map?.get(id))});
    }
    const bank=list.map(c=>({k:safeDescription(c.k),coverage:c.coverage,
      g:c.g.map(({t,a})=>({t,a})),manual:manualBank(c)}));
    return {accounts:mailMemory?[...profiles.values()]:[],choices:mailMemory?[...choices]:[],bank,keep,delay:mem('delay').value};
  }
  async function flush(){
    clearTimeout(writeTimer);writeTimer=null;
    if(writing){await writing;return flush()}
    const s=vault;
    if(!s||!changed||failedSave)return;
    const replace=compact;
    const rows=replace?[...s.records].flatMap(([name,map])=>Array.from(map,([id,h])=>[name,id,h])):updates;
    updates=[];changed=compact=false;
    writing=(async()=>{
      try{
        await SmartMemory.save(s,state(s),rows,replace,()=>vault===s);
        if(vault===s){revision=s.rev;lastSaved=s.meta.saved;showMemory()}
      }catch(e){
        if(vault===s){
          failedSave=true;showMemory();mem('controls').open=true;
          mem('error').textContent=e.message==='conflict'?'Minnet ändrades i en annan flik. Lås och ladda om.':
            'Sparningen misslyckades. Kontrollera ledigt utrymme. Lås och ladda om för att öppna senaste säkra position.';
        }
      }
    })();
    await writing;writing=null;
  }
  function lock(){
    vault=null;updates=[];failedSave=changed=compact=false;profiles.clear();
    clearTimeout(writeTimer);writeTimer=null;
    mem('pass').value='';mem('bank').checked=false;mem('error').textContent='';
    clear();reset();showMemory();
  }
  function offline(profile){
    const {name,visible,history}=profile;
    const summaries=vault.records.get(name)||new Map();
    const row=el('div','');row.className='mail-account';
    const a={...profile,provider:'gmail',row,worker:{terminate(){}},cache:{history,summaries},
      hits:new Map(visible.map(id=>[id,summaries.get(id)])),targets:profile.targets?.map(i=>series[i]).filter(Boolean)};
    accounts.add(a);
    row.append(el('b','Gmail · '+name),el('p','Sparat · '+(a.mode||'')+' '+(a.period||'')+' · '+a.count+' lästa'+(a.partial?' · ofullständig':'')),
      button('Återanslut Gmail',()=>authorize('gmail',a)),button('Koppla från',()=>remove(a)));
    byId('mail-accounts').append(row);
  }
  function resumeStored(a,again){
    const spec=a.spec;
    if(!spec){note.textContent='Välj sökläge och starta en sökning.';return}
    if(spec.mode==='deep'&&(!a.targets?.length||a.targets.length!==spec.total)){
      mem('error').textContent='Importera utdraget och välj samma serier i Payment Hunter igen. Redan analyserade mejl återanvänds.';return;
    }
    if(!mailMemory)return;
    if(!a.ready){a.afterConnect=again;authorize('gmail',a);return}
    if(!again&&!a.resume.hidden)start(a,true);
    else start(a,false,a.targets,false,{...spec,from:again?undefined:spec.from});
  }
  async function enter(action,file){
    if(opening||vault)return;
    const phrase=mem('pass').value;mem('pass').value='';mem('error').textContent='';
    if(phrase.length<12){mem('error').textContent='Ange minst 12 tecken.';return}
    if(action!=='create'&&(accounts.size||pending.size||series.length||bank.length)){
      mem('error').textContent='Rensa arbetsvyn innan du låser upp eller importerar.';return;
    }
    opening=true;
    try{
      const persistence=action==='open'?navigator.storage?.persisted?.():navigator.storage?.persist?.();
      persistence?.then(ok=>mem('storage').textContent=ok?'Beständig lagring beviljad. Säkerhetskopiera ändå.':'Beständig lagring saknas. Spara en säkerhetskopia.').catch(()=>{});
      let s;
      if(action==='create'){
        s=await SmartMemory.create(phrase);
        await SmartMemory.save(s,{accounts:[],choices:[],bank:[]},[]);
      }else if(file){
        if(file.size>(mailMemory?128:16)*1024*1024)throw Error();
        s=await SmartMemory.restore(JSON.parse(await file.text()),phrase);
      }else s=await SmartMemory.unlock(await SmartMemory.read(),phrase);
      if(action!=='create'&&(accounts.size||pending.size||series.length||bank.length))throw Error();
      revision=s.rev;vault=s;lastSaved=s.meta.saved;lastActivity=Date.now();
      mem('delay').value=s.meta.delay||'15';mem('bank').checked=!!s.meta.keep;
      if(action==='create'){
        for(const a of accounts)if(mailMemory&&a.provider==='gmail'&&a.name){
          if(a.ready)a.worker.postMessage({type:'remember'});
          else for(const [id,h] of a.cache?.summaries||[])remember(a,id,h);
        }
        schedule(true);
      }else{
        series=s.meta.bank.map(({k,g,coverage,manual})=>{
          const rows=g.map(x=>({...x,n:k}));
          const c={...(classify(k,rows,coverage)||{k,g:rows,last:rows.at(-1),period:'Okänd period',rate:0,annual:0,category:2,reliable:false}),coverage};
          if(manual)edits.set(seriesId(c),manual);
          return c;
        });
        bank=series.flatMap(c=>c.g.map(x=>({...x,k:c.k})));bankIndex=indexBank(bank);
        for(const [k,v] of s.meta.choices)choices.set(k,v);
        for(const a of s.meta.accounts){profiles.set(a.name,a);offline(a)}
        renderMail();
      }
      showMemory();
    }catch(e){
      if(vault)lock();
      mem('error').textContent=e.message==='version'?'Äldre eller inkompatibelt minne blockerat. Gmail-kopior kan inte öppnas. Radera det gamla minnet med knappen nedan och eventuella filer separat.':
        'Kunde inte öppna eller skapa minnet. Kontrollera lösenfras, fil, lagring och andra flikar.';
    }finally{opening=false}
  }
  function setupMemory(){
    if(!mem('state'))return;
    const unavailable=()=>mem('state').textContent='Lokalt minne saknas eller är blockerat. Använd sessionsläget.';
    if(typeof SmartMemory==='undefined'||!crypto.subtle){unavailable();return}
    mem('gmail').hidden=!mailMemory;
    const changes=new BroadcastChannel('smart:'+location.pathname.replace(/index\.html$/,''));
    changes.onmessage=()=>{if(vault)lock();probe()};
    const probe=()=>SmartMemory.inspect().then(id=>{if(!vault){revision=id;showMemory()}}).catch(unavailable);
    probe();
    mem('create').onclick=()=>enter('create');
    mem('open').onclick=()=>enter('open');
    mem('file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)enter('import',file)};
    mem('bank').onchange=mem('delay').onchange=()=>schedule(true);
    mem('lock').onclick=async()=>{
      mem('active').hidden=true;
      for(const a of accounts)a.worker.terminate();
      await flush();lock();probe();
    };
    mem('delete').onclick=async()=>{
      if(!confirm('Radera hela minnet på enheten och tömma arbetsvyn? Kopior i Filer påverkas inte.'))return;
      try{await flush();await SmartMemory.erase(revision);revision=undefined;lastSaved=undefined;lock();changes.postMessage('erase');mem('error').textContent='Minnet är raderat.'}
      catch{mem('error').textContent='Radering misslyckades. Kontrollera andra flikar och ladda om.'}
    };
    mem('forget').onclick=async()=>{
      const name=mem('owner').value;
      if(!name||!confirm('Radera analyser för '+name+' och återställa gemensamma manuella e-postval?'))return;
      for(const a of accounts)if(a.name===name)remove(a);
      profiles.delete(name);vault.records.delete(name);choices.clear();
      for(const m of edits.values())if(m.account===name)m.account='';
      compact=changed=true;await flush();if(!failedSave)changes.postMessage('erase');
    };
    for(const id of ['continue','sync'])mem(id).onclick=()=>{
      const a=[...accounts].find(a=>a.provider==='gmail'&&a.name===mem('owner').value);
      if(a&&!a.busy)resumeStored(a,id==='sync');
      else mem('error').textContent='Vänta på pågående sökning eller lås och öppna minnet igen.';
    };
    mem('export').onclick=async()=>{
      const s=vault;
      try{
        await flush();const data=await SmartMemory.read();
        if(!s||s!==vault||failedSave||(!mailMemory&&data.parts.length)||data.head.id!==revision||data.parts.length!==s.meta.ids.length)throw Error();
        const link=el('a','');link.download='SubFinder.sfm';
        link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/octet-stream'}));
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      }catch{mem('error').textContent='Kunde inte skapa en komplett kopia.'}
    };
    function checkTime(){
      if(vault&&Date.now()-lastActivity>=Number(mem('delay').value)*60000)lock();
    }
    for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,()=>{checkTime();lastActivity=Date.now()},true);
    setInterval(checkTime,5000);
    // Fånga även sparade delresultat när statusraden uppdateras glest.
    setInterval(()=>{if(mailMemory&&vault&&[...accounts].some(a=>a.busy&&a.provider==='gmail'))schedule(true)},15000);
    document.addEventListener('visibilitychange',()=>{checkTime();if(document.hidden)flush();else probe()});
    window.addEventListener('pagehide',()=>{if(vault)lock();mem('pass').value=''});
    window.addEventListener('pageshow',probe);
  }
  setupMemory();

  // Säkerhetscenter. Visar enbart tillstånd och antal, aldrig mejl, belopp eller adresser.
  const sec=id=>byId('sec-'+id);
  function securityStatus(){
    const gmail=[...accounts].filter(a=>a.provider==='gmail');
    const ready=gmail.filter(a=>a.ready).length;
    const rows={
      version:release+' · offlinepaket '+byId('diag-cache').textContent,
      memory:revision||vault?'Aktiverat och krypterat (AES-256-GCM)':'Avaktiverat',
      lock:vault?'Upplåst · låses efter '+mem('delay').value+' minuters inaktivitet':revision?'Låst':'Inget sparat minne',
      gmail:ready+' anslutna'+(gmail.length>ready?' · '+(gmail.length-ready)+' utan giltig åtkomst':''),
      scope:gmail.length?'Gmail, endast läsning. Inget kan skickas, ändras eller raderas i brevlådan':'Ingen behörighet används',
      types:'Härledda bankserier samt egna namn och klassificeringar, bara om du väljer det. Aldrig mejl, konton, token eller kontoutdrag',
      mail:mailMemory?'PÅ · endast för testmiljö':'Avstängd i programkoden',
      saved:lastSaved?stamp(lastSaved):'Ingen sparning i denna session'
    };
    for(const [id,text] of Object.entries(rows))if(sec(id).textContent!==text)sec(id).textContent=text;
    sec('lock-now').disabled=!vault;sec('export').disabled=!vault;sec('delete').disabled=!revision;
    sec('revoke').disabled=sec('disconnect').disabled=!gmail.length;
    sec('clear').disabled=!accounts.size;
  }
  async function selfTest(){
    const out=sec('results');
    out.replaceChildren();
    async function run(label,check){
      let state;
      try{state=await check()}catch{state=false}
      out.append(el('li',(state===true?'Godkänt':state===null?'Kunde inte kontrolleras':'Avvikelse')+' · '+label));
    }
    await run('Säker anslutning (HTTPS)',()=>isSecureContext);
    await run('Sidan spärrar egna nätanrop',async()=>{
      try{await fetch('./manifest.webmanifest',{cache:'no-store'});return false}catch{return true}
    });
    await run('Integritetsfiltret maskerar testvärden',()=>
      Shield.mask('4111 1111 1111 1111 SE45 5000 0000 0583 9825 7466 811228-9874')==='… … …'&&Shield.mail('Test','Din engångskod är 123456')===null);
    await run('Kryptering och manipulationsskydd',async()=>{
      const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      const part=await SmartMemory.seal(key,['test']);
      if((await SmartMemory.open(key,part))[0]!=='test'||key.extractable)return false;
      const first=part.data[0]==='A'?'B':'A';
      return SmartMemory.open(key,{...part,data:first+part.data.slice(1)}).then(()=>false,()=>true);
    });
    await run('Permanent Gmail-lagring är avstängd',()=>SmartMemory.allowMail===false);
    await run('Inga uppgifter i webbläsarens öppna lagring',()=>openStorageEmpty());
    await run('Sparat minne är i bankformat och krypterat',async()=>{
      if(!revision)return true;
      const {head,parts}=await SmartMemory.read();
      return head.format==='SF-BANK-1'&&!parts.length&&Object.keys(head).every(k=>['id','iv','data','salt','format'].includes(k));
    });
    await run('Offlinepaketet innehåller bara appfiler',async()=>{
      if(!('caches' in window)||!navigator.serviceWorker?.controller)return null;
      const files=['','index.html','email.js','memory.js','mail-queue.js','mail-worker.js','manifest.webmanifest','icon-192.png','icon-512.png','touch.png'];
      const base=new URL('./',location.href).href;
      for(const name of await caches.keys()){
        if(!name.startsWith('subfinder:'+base+':'))continue;
        for(const request of await (await caches.open(name)).keys())
          if(!files.includes(request.url.split('?')[0].slice(base.length)))return false;
      }
      return true;
    });
    await run('Offlinepaketet har samma version som appen',()=>navigator.serviceWorker?.controller?byId('diag-cache').textContent===release:null);
    out.append(el('li','Kontrollerna gäller appens egna skydd på den här enheten. De visar inte att enheten, webbläsaren eller andra tillägg är säkra.'));
  }
  if(sec('version')){
    const proxy=(id,target)=>{sec(id).onclick=()=>{mem('controls').open=true;mem(target).click()}};
    proxy('lock-now','lock');proxy('export','export');proxy('delete','delete');
    sec('clear').onclick=clear;
    sec('disconnect').onclick=()=>{for(const a of accounts)if(a.provider==='gmail')remove(a);note.textContent='Gmail är frånkopplat här. Behörigheten finns kvar hos Google tills du återkallar den.'};
    sec('revoke').onclick=()=>{
      const list=[...accounts].filter(a=>a.provider==='gmail');
      if(!list.some(a=>a.ready)){note.textContent='Inget konto har giltig åtkomst att återkalla. '+connections;note.scrollIntoView({block:'center'});return}
      for(const a of list)if(a.ready)revokeAccess(a);
    };
    sec('test').onclick=()=>selfTest();
    sec('note').textContent='';
    changedStatus=securityStatus;securityStatus();
    setInterval(()=>{if(!document.hidden)securityStatus()},1500);
  }
}
startEmail.version='0.7.6';
// Endast fasta destinationer. Ingen del av en URL hämtas ur ett meddelande.
const helpSites=new Map([
  ['ccbill',['Kontrollera säljaren hos CCBill. Leta efter kundsupport och sökning efter köp.',
    ['Identifiera betalning · support','support.ccbill.com','/'],['Kundtjänst · Manage Order','ccbill.com','/consumers']]],
  ['verotel',['Kontrollera betalningen hos Verotels faktureringssupport. Att stoppa en betalning avslutar inte i sig avtalet med säljaren.',
    ['Faktureringshjälp','www.vtsup.com','/en/']]],
  ['epoch',['Sök efter faktureringshjälp hos Epoch. Kontrollera uppsägningen hos säljaren även om betalningen stoppas.',
    ['Startsida','epoch.com','/']]],
  ['TIDAL',['Kontrollera abonnemanget i ditt konto och välj rätt betalningskanal.',
    ['Konto','account.tidal.com','/'],['Kundtjänst','support.tidal.com','/']]],
  ['Deezer',['Öppna Hantera abonnemang och kontrollera om en partner tar betalt.',
    ['Kundtjänst','support.deezer.com','/']]],
  ['Proton',['Granska plan och lagringsutrymme innan du byter till en kostnadsfri plan.',
    ['Logga in','account.proton.me','/'],['Hjälp','proton.me','/support']]],
  ['segpay',['Kontrollera transaktionen och identifiera säljaren innan du kontaktar supporten.',
    ['Startsida · sök support','segpay.com','/']]],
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
    ['Köphistorik','support.apple.com','/sv-se/118212'],['Hantera abonnemang · vägledning','support.apple.com','/sv-se/118428']]],
  ['google',['Välj rätt Google-konto under Betalningar och prenumerationer i Google Play.',
    ['Hjälp med prenumerationer','support.google.com','/googleplay/answer/7018481?hl=sv'],['Prenumerationer','play.google.com','/store/account/subscriptions']]],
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
    // Ett tidigare kvitto måste självt innehålla både period och pris.
    // Ett nyare avtal utan ID, med annat konto eller prisändring får inte låna det.
    const contract=h.fields.Prenumerationsnummer||h.fields.Avtalsnummer;
    const previous=contract&&!h.fee&&h.kind==='Abonnemang'&&fresh&&
      !h.detected.includes('Prishöjning')&&safe.find(e=>{
        const old=e.h;
        return e.account===evidence.account&&old.day<=h.day&&old.kind==='Abonnemang'&&
          (old.fields.Prenumerationsnummer||old.fields.Avtalsnummer)===contract&&
          old.paid&&old.fee?.factor&&!old.fee.future&&
          (!h.period||h.period*old.fee.factor===12)&&
          today-old.day<=({52:12,12:45,4:100,1:370}[old.fee.factor]);
      });
    const fee=h.fee||previous?.h?.fee;
    if(fee?.factor&&fresh&&status!=='Avslutat'){
      price=previous||evidence;
      level=price.match?'Bankbekräftad kostnad':fee.future?'Uppskattad framtida kostnad':'Personligt abonnemangsunderlag';
      if(!fee.future&&['Aktivt','Sannolikt'].includes(status))annual=fee.cents*fee.factor;
    }
  }
  return {evidence,price,cycle:price,annual,status,level};
}

// Samma mejl i två brevlådor, till exempel vid vidarebefordran. Kopian får låna
// originalets avtals-ID så att avtalet inte räknas två gånger. Motstridiga ID:n kopplas aldrig.
function linkCopies(items){
  const index=new Map();
  for(const e of items){
    if(e.h.blocked||e.h.risk)continue;
    const keys=['Transaktionsnummer','Ordernummer','Fakturanummer'].filter(k=>e.h.fields[k]?.length>=5)
      .map(k=>JSON.stringify([e.service,k,e.h.fields[k]]));
    if(e.h.domain&&e.h.cents)keys.push(JSON.stringify([e.service,e.h.domain,e.h.kind,e.h.cents,e.h.day]));
    for(const key of keys){
      if(!index.has(key))index.set(key,[]);
      index.get(key).push(e);
    }
    e.copyKeys=keys;
  }
  for(const e of items){
    if(!e.copyKeys||e.contract)continue;
    const originals=e.copyKeys.flatMap(key=>index.get(key).filter(o=>o.account!==e.account&&(o.contract||o.address)&&
      (!key.includes(e.h.domain)||Math.abs(o.h.time-e.h.time)<=600000)&&!(e.address&&o.address&&e.address!==o.address)));
    const ids=new Set(originals.map(o=>o.contract||'')),mails=new Set(originals.map(o=>o.address||''));
    if(originals.length&&ids.size===1&&mails.size===1){
      e.contract=originals[0].contract;e.address||=originals[0].address;
    }
  }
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
    if(entry.h.blocked)continue;
    const fields=entry.h.fields;
    entry.service=entry.h.service.toLowerCase();
    entry.mailbox=JSON.stringify([entry.service,entry.account]);
    entry.contract=fields.Prenumerationsnummer||fields.Avtalsnummer||fields.Medlemsnummer;
    entry.address=fields['Registrerad e-post']?.toLowerCase();
  }
  linkCopies(items);
  for(const entry of items){
    if(entry.h.blocked)continue;
    add(contracts,entry.mailbox,entry.contract);
    add(registrations,entry.mailbox,entry.address);
  }
  for(const entry of items){
    if(entry.h.blocked){
      const id=JSON.stringify(['review',entry.account,entry.h.gmailId,entry.h.time,entry.h.service,entry.h.kind,entry.h.folder,entry.h.sequence]);
      groups.set(id,{entries:[entry],identity:[]});
      continue;
    }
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
function indexBank(bank){
  const index=new Map(),history=new Map();
  for(const row of bank){
    const id=row.t+':'+row.a;
    if(!index.has(id))index.set(id,[]);
    index.get(id).push(row);
    if(!history.has(row.k))history.set(row.k,[]);
    history.get(row.k).push(row);
  }
  return {index,history};
}
function matchAll(items,bank,normalize,prepared){
  const {index,history}=prepared||indexBank(bank),claimed=new Map();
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
  return !h.blocked&&!h.generic&&!h.risk&&!h.unresolved&&h.proof&&['Abonnemang','Provperiod','Förnyelse'].includes(h.kind);
}
function draftFields(entries,account){
  const values={},known={},conflicts=new Set();
  for(const e of entries){
    if(e.account!==account||e.h.risk||e.h.blocked)continue;
    for(const key of e.h.conflicts||[])conflicts.add(key);
    for(const [key,value] of Object.entries(e.h.fields)){
      if(known[key]&&known[key]!==value)conflicts.add(key);
      known[key]=value;
      if(mayDraft(e.h))values[key]=value;
    }
  }
  for(const key of conflicts)delete values[key];
  return values;
}

function currencyTotals(rows){
  const sums=new Map();
  for(const row of rows){
    if(row.annual>0&&!row.filtered)sums.set(row.currency,(sums.get(row.currency)||0)+row.annual);
  }
  return sums;
}

// En referens får bara peka ut en möjlig säljare i samma brevlåda.
// Den ändrar inte status eller kostnad för den okända betalningen.
function suggestMerchants(items){
  const sellers=new Map();
  function refs({h,account}){
    return ['Transaktionsnummer','Betalningsreferens','Ordernummer','Avtalsnummer','Prenumerationsnummer']
      .filter(k=>h.fields[k]?.length>=5).map(k=>JSON.stringify([account,k,h.fields[k]]));
  }
  for(const entry of items){
    const h=entry.h;
    if(h.risk||h.unresolved||(!h.aligned&&!h.processor)||(!h.proof&&!h.registration))continue;
    for(const ref of refs(entry)){
      if(!sellers.has(ref))sellers.set(ref,new Set());
      sellers.get(ref).add(h.service);
    }
  }
  for(const entry of items){
    if(!entry.h.unresolved||entry.h.risk)continue;
    const names=new Set(refs(entry).flatMap(ref=>[...(sellers.get(ref)||[])]));
    if(names.size===1)entry.hint=[...names][0];
  }
}

// Lokal avstämning. Behåll betalningsseriens egna period och belopp tillsammans.
const seriesPeriods={52:'vecka',12:'månad',4:'kvartal',1:'år'};
function canon(value){
  return String(value||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
    .replace(/\+/g,' plus ').replace(/[^a-z0-9]+/g,' ').trim();
}
function company(value){
  return canon(value).replace(/^(?:kortkop|autogiro|betalning|card purchase) /,'')
    .replace(/ (?:ab|ltd|inc|llc|se|com|net|org|io|invalid)$/,'').replace(/ /g,'');
}
function seriesId(c){
  return JSON.stringify([c.k,c.part,c.g.map(x=>[x.t,x.a,x.n])]);
}
function seriesEvidence(c,entries){
  const words=c.words||' '+canon(c.k)+' ';
  const dates=new Set(),accounts=new Set(),identities=new Set();
  let direct=false,via=false,reference=false,conflict=false;
  for(const {h,account} of entries){
    if(h.risk||h.blocked||h.unresolved||h.generic)continue;
    if(h.provider==='apple'&&!h.recurring&&!h.registration)continue;
    const provider=canon(h.provider);
    const d=c.description||descriptor(c.last.n);
    const mediated=provider&&(d.provider===provider||words.includes(' '+provider+' '));
    if(d.contract&&[h.fields.Prenumerationsnummer,h.fields.Avtalsnummer].some(id=>id&&canon(id)!==canon(d.contract)))conflict=true;
    const target=company(d.seller||(mediated?words.replace(' '+provider+' ',' '):c.k));
    const domain=h.domain.replace(/^(?:billing|info|news|mail|noreply|account|notifications)\./,'');
    const exact=[h.service,...(h.processor?[]:[domain])].some(name=>{
      const id=company(name);
      return id.length>=4&&id===target&&!/^(?:paypal|klarna|stripe|apple|google|epoch|verotel|paddle|segpay|ccbill|adyen|fastspring|2checkout|cleverbridge|xsolla|digitalriver|qliro|probiller|gmail|outlook|hotmail|payment|support)$/.test(id);
    });
    const refs=['Avtalsnummer','Prenumerationsnummer','Transaktionsnummer','Betalningsreferens','Ordernummer']
      .map(k=>canon(h.fields[k])).filter(x=>x.replace(/ /g,'').length>=5);
    const ref=refs.some(x=>c.g.some(row=>(' '+canon(row.n)+' ').includes(' '+x+' ')));
    if(!exact&&!mediated&&!ref)continue;
    direct||=exact;
    via||=!!mediated;
    reference||=ref;
    accounts.add(account);
    const identity=h.fields['Registrerad e-post']||h.fields.Användarnamn;
    if(identity)identities.add(identity.toLowerCase());
    if(h.fee&&!h.fee.future){
      if(h.fee.factor&&h.fee.factor!==c.rate)conflict=true;
      const near=c.g.filter(x=>Math.abs(x.t-h.day)<=4);
      if(h.fee.currency!=='SEK'){
        const row=near.find(x=>{
          const price=x.original||originalPrice(x.n);
          return price&&price.currency===h.fee.currency&&price.cents===h.fee.cents;
        });
        if(row)dates.add(row.t);
      }
      if(h.fee.currency==='SEK'&&near.length){
        const row=near.find(x=>x.a===h.fee.cents);
        if(row)dates.add(row.t);
        else if(h.paid)conflict=true;
      }
    }
  }
  if(!direct&&!via&&!reference)return null;
  const ambiguous=identities.size>1||accounts.size>1&&!entries.every(e=>e.contract&&e.contract===entries[0].contract);
  const score=reference&&(direct||via||dates.size)?4:dates.size>=2?3:direct&&dates.size?2:direct?1:0;
  return {score:conflict||ambiguous?0:score,reference,ambiguous,conflict,direct,dates:dates.size};
}
function recentSeries(c,today){
  const age=today-c.last.t;
  return age>=-1&&age<=({52:12,12:55,4:155,1:410}[c.rate]||0);
}
function reconcile(items,series,today){
  const groups=groupSubscriptions(items);
  const options=new Map(),claimed=new Set();
  const candidates=[...new Map(series.map(c=>[seriesId(c),c])).values()];
  for(const group of groups.values()){
    const {entries}=group;
    entries.sort((a,b)=>b.h.time-a.h.time);
    group.result=assess(entries,today);
    group.links=[];
    if(entries[0].h.blocked)continue;
    for(const c of candidates){
      const signal=seriesEvidence(c,entries);
      if(!signal)continue;
      const edge={c,group,...signal};
      group.links.push(edge);
      if(!options.has(c))options.set(c,[]);
      options.get(c).push(edge);
    }
  }
  // Ett entydigt bästa alternativ krävs i båda riktningarna. Vid lika
  // underlag lämnas kostnaden på banksidan, utan koppling till användarnamn.
  function best(edges){
    const sorted=edges.slice().sort((a,b)=>b.score-a.score);
    return sorted[0]?.score&&sorted[0].score!==sorted[1]?.score?sorted[0]:null;
  }
  for(const group of groups.values()){
    const edge=best(group.links);
    if(!edge||best(options.get(edge.c))!==edge)continue;
    const {c}=edge;
    const {result}=group;
    if(!canJoin(c,group.entries,today)||!c.reliable||c.old||!recentSeries(c,today)||c.state==='ended'||c.state==='hidden'||c.g.length<2||
       ['Avslutat','Provperiod'].includes(result.status))continue;
    if(!c.initial&&!c.include&&!edge.reference&&edge.dates<2&&!(edge.direct&&result.evidence?.h.proof))continue;
    if(c.initial&&!c.include)continue;
    claimed.add(c);
    group.bank=c;
    group.signal=edge;
    group.links=[];
    const fee={currency:'SEK',cents:c.last.a,factor:c.rate,label:seriesPeriods[c.rate]};
    group.result={...result,fee,annual:c.last.a*c.rate,status:edge.reference||edge.dates?'Aktivt':'Sannolikt',
      level:'Bankserie · '+c.g.length+' betalningar'};
  }
  for(const group of groups.values()){
    if(!group.links.length)continue;
    const overlap=group.links.some(edge=>edge.direct||edge.reference||edge.dates);
    if(overlap){
      group.overlap=true;
      // En tidigare enradsträff får inte övertrumfa motstridiga serieuppgifter.
      group.result=assess(group.entries.map(e=>({...e,match:null})),today);
      group.result.annual=0;
    }
  }
  const unmatched=candidates.filter(c=>!claimed.has(c)&&c.state!=='hidden'&&c.state!=='ended')
    .map(c=>({...c,countInOverview:c.countInOverview??(c.include&&c.reliable&&!c.old&&recentSeries(c,today))}));
  return {groups,unmatched};
}

// Tid räknas från utdragets slut. Ett gammalt utdrag visar inte dagens status.
function timeline(c,today){
  const end=c.coverage??today,days=365.25/c.rate;
  const late=end-c.last.t-days;
  if(late>days*2)return 'Historisk';
  if(late>days*.65)return 'Möjligen avslutad';
  if(late>Math.max(3,days*.2))return 'Försenad';
  if(today-end>Math.min(45,days)||today<end-1)return 'Äldre utdrag';
  return 'Aktuell';
}
function originalPrice(n){
  const m=n.match(/\b(?:(USD|EUR|GBP)\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(USD|EUR|GBP))\b/i);
  return m&&{currency:(m[1]||m[4]).toUpperCase(),cents:Math.round(100*Number((m[2]||m[3]).replace(',','.')))};
}
function movement(c){
  if(c.g.length<2)return '';
  const prev=c.g[c.g.length-2],a=prev.original||originalPrice(prev.n),b=c.last.original||originalPrice(c.last.n);
  if(a&&b&&a.currency===b.currency&&a.cents!==b.cents)return b.cents>a.cents?'Högre originalpris':'Lägre originalpris';
  if(prev.a===c.last.a)return '';
  if(a||b||prev.fx||c.last.fx)return 'Möjlig valutaeffekt';
  return prev.a<c.last.a?'Möjlig prishöjning':'Lägre belopp';
}
function expenseType(k){
  for(const [re,type] of [
    [/avbetalning|delbetalning|installment/,'Avbetalning'],
    [/\b(lan|bolan|kredit|amortering|loan|credit|bolaneranta)\b/,'Lån och krediter'],
    [/forsakring|insurance/,'Försäkring'],
    [/elnat|elhandel|elavtal|elrakning|elenergi|electricity/,'Elavtal'],
    [/\b(hyra|hyran|brf|hyresavgift|bostadsratt\w*|boendekostnad|fastighetsavgift)\b/,'Boende'],
    [/fjarrvarme|sophamtning|vattenavgift|renhallning/,'Hushåll'],
    [/engangskop|one time purchase/,'Engångsköp']
  ])if(re.test(canon(k)))return type;
}
function bankKind(c,today){
  if(!c.rate)return 'Okänd';
  const phase=timeline(c,today);
  const type=expenseType(c.k);
  if(c.state==='ended')return 'Avslutat';
  if(phase==='Historisk'||phase==='Möjligen avslutad'||c.old)return 'Historisk';
  if(type)return type;
  if(c.topic==='Försäkringar')return 'Försäkring';
  if(c.include&&c.reliable&&phase==='Aktuell'&&!descriptor(c.last.n).provider)return 'Sannolikt';
  if(descriptor(c.last.n).provider&&!descriptor(c.last.n).seller&&!/subscription|abonnemang|prenumeration/i.test(c.k))return 'Okänd';
  if(c.category<2||c.include||c.reliable&&c.g.length>=5&&c.g.every(x=>x.a===c.last.a))return 'Möjligt';
  return 'Okänd';
}

function safeDescription(value){
  return Shield.mask(Shield.tidy(String(value))).replace(/(?:\d[ -]?){13,19}/g,'…')
    .replace(/(?:password|lösenord|engångskod|otp|cvc|cvv|pin\b|security code|reset token|säkerhetskod).*/i,'…');
}
function descriptor(raw){
  const n=safeDescription(raw);
  const known=n.match(/\b(cc\s?bill|verotel|vtsup|epoch|segpay|apple|itunes|google|paypal|klarna|stripe|paddle|adyen|fast\s?spring|fstspring|fsprg|2checkout|2co\.com|cleverbridge|xsolla|digital\s?river|qliro|probiller)\b/i);
  const provider=known?known[0].toLowerCase().replace(/\s/g,'').replace('vtsup','verotel').replace('itunes','apple').replace(/^(fsprg|fstspring)$/,'fastspring').replace('2co.com','2checkout'):
    /(?:processor|betalningsförmedlare|processed by)\s*[:= ]/i.test(n)?'okänd förmedlare':'';
  const fields={};
  const parts=n.replace(/\b(order|transaction|transaktion|ref|subscription|avtal|prenumeration|contract)(?:nummer|nr| id)?\s*[:=#-]\s*([a-z0-9-]{4,40})\b/gi,(_,label,id)=>{
    fields[label.toLowerCase()]=id;return ' ';
  });
  const site=parts.match(/\b[a-z0-9-]+\.(?:se|com|net|org|io|co|invalid)\b/i)?.[0]||'';
  const seller=parts.match(/(?:seller|merchant|säljare|produkt|product|service|tjänst)\s*[:=]\s*([\p{L}\d +.-]{2,45})/iu)?.[1]?.trim()||'';
  const hint=known?parts.slice(known.index+known[0].length).replace(/^(?:\.com(?:\/bill)?|\.net)?\s*[*: ]*/i,'').trim():'';
  return {provider,site,seller,hint,fields,contract:fields.contract||fields.avtal||fields.subscription||fields.prenumeration||'',parts};
}

function related(c,h){
  const d=descriptor(c.last.n);
  const signal=seriesEvidence(c,[{h:{...h,risk:false,blocked:false,unresolved:false,generic:false},account:''}]);
  if(signal?.reference||signal?.direct||signal?.dates)return true;
  const text=canon([h.provider,h.service,h.domain,...Object.values(h.fields)].join(' '));
  const names=[c.manual?.name,d.seller,d.hint,d.provider?'':d.site,d.provider?'':c.k].map(canon).filter(x=>x.length>=4);
  if(signal?.via&&(!d.seller&&!d.hint||h.registration||h.event==='Avslut'))return true;
  if(names.some(x=>(' '+text+' ').includes(' '+x+' ')))return true;
  return c.g.some(x=>{
    const f=x.original||originalPrice(x.n);
    return Math.abs(x.t-h.day)<=4&&h.fee&&
      (h.fee.currency==='SEK'&&x.a===h.fee.cents||f&&f.currency===h.fee.currency&&f.cents===h.fee.cents);
  });
}

function bankDraft(c){
  if(!c.eligible||!c.manual?.name||company(c.manual.name)===company(descriptor(c.last.n).provider)||c.manual.kind!=='Sannolikt'||expenseType(c.k)||c.old||c.g.length<2)return '';
  return cancellationText(c.manual.name,{});
}

function applyReview(c,manual,today){
  const item={...c,manual,description:descriptor(c.last.n),words:' '+canon(c.k)+' '};
  const automatic=bankKind(c,today);
  const kind=manual?.kind||automatic;
  const eligible=!expenseType(c.k)&&c.topic!=='Försäkringar'&&!c.old&&timeline(c,today)==='Aktuell'&&c.reliable&&recentSeries(c,today);
  item.kind=kind;
  item.eligible=eligible;
  item.countInOverview=eligible&&kind==='Sannolikt';
  return item;
}
function canJoin(c,entries,today){
  if(c.coverage==null)return true;
  if(!c.eligible||!['Sannolikt','Möjligt','Okänd'].includes(c.kind))return false;
  const m=c.manual;
  if(m?.account&&entries.some(e=>e.account!==m.account))return false;
  if(m?.name&&entries.every(e=>company(e.h.service)!==company(m.name)))return false;
  return timeline(c,today)==='Aktuell';
}
