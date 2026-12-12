'use strict';
// En separat worker per konto. Inga bankrader passerar detta gränssnitt.
const GMAIL='https://gmail.googleapis.com/gmail/v1/users/me';
const GRAPH='https://graph.microsoft.com/v1.0/me';
const TOKEN='https://login.microsoftonline.com/common/oauth2/v2.0/token';
const scopes='https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read';
const fail=message=>{throw new Error(message)};
// Bara kostnad och löpnummer går till den gemensamma kön i huvudfliken.
let ticket=0,waiting;
function permit(cost,signal){
  signal.throwIfAborted();
  const id=++ticket;
  return new Promise((resolve,reject)=>{
    const stop=()=>{
      waiting=null;
      postMessage({type:'release'});
      reject(signal.reason);
    };
    signal.addEventListener('abort',stop,{once:true});
    waiting={id,grant(){signal.removeEventListener('abort',stop);waiting=null;resolve()}};
    postMessage({type:'enqueue',cost,id});
  });
}
function quotaUnits(u){
  if(u.origin!=='https://gmail.googleapis.com')return 0;
  if(u.pathname.endsWith('/messages'))return 5;
  if(u.pathname.includes('/messages/'))return 60;
  return 1;
}
function retryPolicy(status,error,header,attempt){
  const reasons=[error?.status,error?.message,...(error?.errors||[]).map(x=>x.reason)].join(' ');
  const limited=status===429||status===403&&
    /rate.?limit|quota|resource_exhausted|daily.?limit|too many requests/i.test(reasons);
  if(!limited&&![500,502,503,504].includes(status))return null;
  const retry=header?(Number.isFinite(+header)?Number(header)*1000:Date.parse(header)-Date.now()):0;
  const backoff=Math.min(64000,1000*2**attempt)+Math.random()*800;
  const delay=Math.max(retry||0,backoff);
  return {delay:Math.ceil(delay),limited,project:limited&&
    !/user.?rate|per user/i.test(reasons)&&/rateLimitExceeded|per project|dailyLimitExceeded/i.test(reasons)};
}
async function request(account,url,signal,options={}){
  const u=new URL(url);
  const base=account.provider==='gmail'?GMAIL:GRAPH;
  if(options.body ? url!==TOKEN||account.provider!=='ms' :
     !(u.href===base||u.href.startsWith(base+'/')||u.href.startsWith(base+'?')) )
    fail('address');
  for(let attempt=0;;attempt++){
    if(!options.body && Date.now()>=account.expires)fail('expired');
    await permit(quotaUnits(u),signal);
    const release={type:'release'};
    // Även en hängande anslutning måste lämna tillbaka den gemensamma platsen.
    const network=new AbortController();
    const abort=()=>network.abort();
    signal.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,45000);
    try{
      signal.throwIfAborted();
      if(!options.body&&Date.now()>=account.expires)fail('expired');
      const response=await fetch(u,{...options,signal:network.signal,cache:'no-store',credentials:'omit',
        redirect:'error',referrerPolicy:'no-referrer',headers:options.body?{}:{
          Authorization:'Bearer '+account.token,
          ...(account.provider==='ms'?{Prefer:'outlook.body-content-type="text"'}:{})
        }});
      if(response.ok){
        const result=await response.json();
        release.success=true;
        return result;
      }
      if(response.status===401)fail('expired');
      if(response.status===404)fail('missing');
      const error=await response.json().catch(()=>({}));
      const policy=retryPolicy(response.status,error.error,response.headers.get('Retry-After'),attempt);
      if(!policy||options.body)fail(response.status===403?'permission':'api');
      release.delay=policy.delay;
      release.project=account.provider==='gmail'&&policy.project;
      const until=Date.now()+policy.delay;
      postMessage({type:'backoff',until});
      if(attempt>=5||policy.delay>120000)fail(policy.limited?'quota':'api');
      // Nästa försök går sist i kön. Andra konton slipper vänta på detta konto.
    }finally{
      clearTimeout(timeout);
      signal.removeEventListener('abort',abort);
      postMessage(release);
    }
  }
}

// Ingen HTML-tolk eller DOM. Extrahera text utan att ladda resurser.
function plain(html){
  return html.slice(0,200000).split(/<\/?(?:script|style)\b[^<>]{0,2048}>/i)
    .filter((_,i)=>i%2===0).join(' ')
    .replace(/<[^<>]{0,2048}>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&');
}
function gmailBody(part,depth=0){
  if(depth>12||part.filename||part.body?.attachmentId||part.headers?.some(h=>
      h.name.toLowerCase()==='content-disposition'&&/attachment/i.test(h.value)))return '';
  if(part.mimeType?.startsWith('multipart/')){
    const parts=part.parts||[];
    const text=parts.find(p=>p.mimeType==='text/plain'&&!p.filename);
    return (part.mimeType==='multipart/alternative'&&text?[text]:parts)
      .map(p=>gmailBody(p,depth+1)).join(' ').slice(0,100000);
  }
  if(!['text/plain','text/html'].includes(part.mimeType)||!part.body?.data)return '';
  const data=part.body.data.slice(0,240000).replace(/-/g,'+').replace(/_/g,'/');
  const raw=new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
  return part.mimeType==='text/html'?plain(raw):raw;
}

const labels={INBOX:'Inkorg',SPAM:'Skräppost',TRASH:'Papperskorg',SENT:'Skickat',
  CATEGORY_PROMOTIONS:'Kampanjer'};
const targeted='{subscription subscriptions subscribe membership recurring renewal renewed receipt invoice trial cancellation cancelled "price increase" abonnemang prenumeration medlemskap förnyelse förnyas kvitto faktura provperiod uppsägning prishöjning månadsavgift årsavgift segpay}';
function checkCursor(job,url){
  if(job.urls.has(url))fail('pagination');
}
async function gmail(a,job,signal,visit,progress){
  if(!a.labels)a.labels=new Map((await request(a,GMAIL+'/labels',signal)).labels.map(l=>[l.id,l.name]));
  if(!job.url){
    const query=[];
    if(job.from)query.push('after:'+Math.floor((job.from-1000)/1000));
    query.push('in:anywhere','-in:drafts');
    if(job.mode==='fast')query.push(targeted);
    const params=new URLSearchParams({includeSpamTrash:'true',maxResults:'500',q:query.join(' '),
      fields:'messages/id,nextPageToken,resultSizeEstimate'});
    job.url=GMAIL+'/messages?'+params;
  }
  while(job.url){
    if(!job.page){
      checkCursor(job,job.url);
      const page=await request(a,job.url,signal);
      job.urls.add(job.url);
      job.page=(page.messages||[]).map(x=>x.id);
      job.offset=0;
      job.next=page.nextPageToken;
      if(job.urls.size===1)job.estimate=page.resultSizeEstimate;
      progress();
    }
    while(job.offset<job.page.length){
      signal.throwIfAborted();
      const id=job.page[job.offset];
      if(!job.seen.has(id)){
        let m;
        try{
          m=await request(a,GMAIL+'/messages/'+encodeURIComponent(id)+'?format=full&fields=internalDate,labelIds,snippet,payload',signal);
        }catch(e){if(e.message!=='missing')throw e;job.skipped++}
        if(m){
          const ids=m.labelIds||[];
          if(!ids.includes('DRAFT')&&+m.internalDate>=job.from){
            const header=name=>m.payload.headers?.find(h=>h.name.toLowerCase()===name)?.value||'';
            const folders=ids.filter(id=>labels[id]||id.startsWith('Label_')).map(id=>labels[id]||a.labels.get(id)||id);
            if(!ids.some(id=>['INBOX','SPAM','TRASH','SENT'].includes(id)))folders.unshift('Arkiv');
            let body='';
            try{body=gmailBody(m.payload)}catch{job.skipped++}
            visit({date:+m.internalDate,subject:header('subject'),sender:header('from'),body:body||m.snippet||'',
              folder:folders.join(' / '),risk:ids.some(id=>['SPAM','TRASH','SENT'].includes(id))||
              /(?:dmarc|spf|dkim)=(?:fail|softfail)/i.test(header('authentication-results'))});
          }
        }
        job.seen.add(id);
      }
      job.offset++;
    }
    if(!job.next)break;
    const url=new URL(job.url);
    url.searchParams.set('pageToken',job.next);
    job.url=url.href;
    job.page=null;
  }
}

function graphTasks(){
  const url=GRAPH+'/mailFolders';
  return [{kind:'folders',url:url+'?includeHiddenFolders=true&$select=id,displayName,childFolderCount&$top=100',path:''},
    ...['junkemail','deleteditems','sentitems','drafts'].map(key=>({kind:'system',key,
      url:url+'/'+key+'?$select=id,displayName,childFolderCount'}))];
}
async function graph(a,job,signal,visit,progress){
  // Spara bara nästa sidlänk och mappkön. En hel Graph-sida behandlas synkront.
  const systemNames={junkemail:'Skräppost',deleteditems:'Papperskorg',sentitems:'Skickat',drafts:'Utkast'};
  if(!job.tasks){
    job.tasks=graphTasks();job.special=new Map();job.folders=new Set();
  }
  const tasks=job.tasks;
  while(tasks.length){
    const task=tasks[tasks.length-1];
    if(task.kind==='folder'){
      tasks.pop();
      const {f,path,risk}=task;
      if(job.folders.has(f.id))continue;
      job.folders.add(f.id);
      const system=job.special.get(f.id);
      const folder=path+(systemNames[system]||f.displayName);
      const unsafe=risk||!!system;
      const url=GRAPH+'/mailFolders/'+encodeURIComponent(f.id);
      if(f.childFolderCount)tasks.push({kind:'folders',path:folder+' / ',risk:unsafe,
        url:url+'/childFolders?includeHiddenFolders=true&$select=id,displayName,childFolderCount&$top=100'});
      if(system!=='drafts'){
        const params=new URLSearchParams({'$select':'id,subject,from,receivedDateTime,isDraft,'+
          (job.mode==='fast'?'bodyPreview':'body'),'$top':job.mode==='fast'?'100':'25'});
        if(job.from)params.set('$filter','receivedDateTime ge '+new Date(job.from).toISOString());
        tasks.push({kind:'messages',folder,risk:unsafe,url:url+'/messages?'+params});
      }
      continue;
    }
    checkCursor(job,task.url);
    let page;
    try{page=await request(a,task.url,signal)}
    catch(e){
      if(e.message!=='missing')throw e;
      job.skipped++;tasks.pop();continue;
    }
    tasks.pop();job.urls.add(task.url);
    if(task.kind==='system'){
      job.special.set(page.id,task.key);
      // Lägg reservmappar underst så att alla system-ID:n blir kända först.
      tasks.unshift({kind:'folder',f:page,path:''});
    }else{
      const next=page['@odata.nextLink'];
      if(next)tasks.push({...task,url:next});
      if(task.kind==='folders'){
        for(const f of page.value)tasks.push({kind:'folder',f,path:task.path,risk:task.risk});
      }else{
        for(const m of page.value){
          if(m.isDraft||Date.parse(m.receivedDateTime)<job.from||m.id&&job.seen.has(m.id))continue;
          const body=m.body?.content||'';
          visit({date:Date.parse(m.receivedDateTime),subject:m.subject||'',
            sender:m.from?.emailAddress?.address||'',folder:task.folder,risk:task.risk,
            body:job.mode==='fast'?m.bodyPreview||'':m.body?.contentType?.toLowerCase()==='html'?plain(body):body});
          if(m.id)job.seen.add(m.id);
        }
      }
    }
    progress();
  }
}
// Endast leverantörer som har en officiell, implementerad adapter kan väljas.
const adapters={
  gmail:{scan:gmail,identity:async(a,s)=>(await request(a,GMAIL+'/profile',s)).emailAddress},
  ms:{scan:graph,identity:async(a,s)=>{
    const me=await request(a,GRAPH+'?$select=mail,userPrincipalName',s);
    return me.mail||me.userPrincipalName;
  }}
};

const events=[
 ['Avslut',/uppsägningsbekräftelse|bekräftelse på (?:din )?uppsägning|uppsägning bekräftad|uppsägningen är bekräftad|har sagts upp|(?:abonnemang|prenumeration|medlemskap).{0,32}(?:avsluta[ts]|uppsagt|upphör)|(?:subscription|membership|plan).{0,32}(?:cancel[l]?ed|ended|expired)|cancellation confirmation|you.{0,8}ve cancel[l]?ed/i],
 ['Prishöjning',/prishöjning|priset höjs|nytt pris|prisändring|price is increasing|price (?:change|increase|update)|new price/i],
 ['Provperiod',/provperiod|prova gratis|gratisperiod|free trial|trial (?:ends|started)/i],
 ['Förnyelse',/förnyelse|förnyas|förnyat|renewal|renewed|renews|next billing|nästa debitering/i],
 ['Bekräftelse',/välkommen till din prenumeration|prenumerationsbekräftelse|abonnemangsbekräftelse|bekräftelse på (?:din |ditt )?(?:prenumeration|abonnemang)|(?:abonnemang|prenumeration|medlemskap).{0,32}(?:aktiv|bekräft|starta)|(?:subscription|membership).{0,32}(?:active|confirm|started)|thank you for subscribing|tack för (?:att du prenumererar|din prenumeration)/i],
 ['Faktura',/faktura|invoice/i],
 ['Kvitto',/kvitto|receipt|payment received|betalning mottagen/i]
];
const brands=[
 ['Spotify','spotify.com'],['Netflix','netflix.com'],['Disney+','disneyplus.com'],
 ['Viaplay','viaplay.com'],['Storytel','storytel.com'],['BookBeat','bookbeat.com'],
 ['Nextory','nextory.se'],['TV4 Play','tv4.se'],['Microsoft 365','microsoft.com'],
 ['Adobe','adobe.com'],['YouTube Premium','youtube.com'],['iCloud','apple.com'],
 ['Dropbox','dropbox.com'],['ChatGPT','openai.com'],['Canva','canva.com'],
 ['NordVPN','nordvpn.com'],['Patreon','patreon.com'],['HBO Max','max.com'],
  ['Frisktandvård','folktandvarden.se'],['Readly','readly.com'],['Podme','podme.com'],
  ['Hallon','hallon.se'],['Vimla','vimla.se'],['Telia','telia.se'],['Tele2','tele2.se'],
  ['Dagens Nyheter','dn.se'],['Svenska Dagbladet','svd.se'],['Audible','audible.com'],
  ['Amazon Prime','amazon.com'],['GitHub Copilot','github.com'],['Notion','notion.so'],
  ['Duolingo','duolingo.com'],['1Password','1password.com'],['Strava','strava.com']
];
const providers=/\b(paypal|klarna|stripe|paddle|ccbill|adyen|segpay|fastspring|apple|google)\b/i;
const domainOf=sender=>(sender.match(/@([a-z0-9.-]+)>?\s*$/i)?.[1]||'').toLowerCase();
function analyse(m){
  if(!Number.isFinite(m.date)||m.date<0||m.date>Date.now()+86400000)return;
  const text=(m.subject.slice(0,512)+' '+m.body.slice(0,80000)).replace(/\s+/g,' ');
  const event=events.find(([,re])=>re.test(text))?.[0];
  if(!event)return;
  const domain=domainOf(m.sender);
  const contains=(s,name)=>(' '+s.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu,' ')+' ').includes(' '+name.toLowerCase()+' ');
  const subject=m.subject.slice(0,512);
  const normalized=' '+text.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu,' ')+' ';
  const brand=brands.find(([name])=>contains(subject,name))||
    brands.find(([name])=>normalized.includes(' '+name.toLowerCase()+' '))||
    brands.find(([,host])=>domain===host||domain.endsWith('.'+host));
  const provider=(domain+' '+text).match(providers)?.[1].toLowerCase();
  const processor=provider&&['paypal.com','klarna.com','stripe.com','paddle.com','paddle.net',
    'ccbill.com','segpay.com','segpay.eu','adyen.com','fastspring.com','apple.com','google.com']
    .some(host=>domain===host||domain.endsWith('.'+host));
  // Acceptera korta leverantörsnamn med tydlig fältetikett från en känd förmedlare.
  const seller=processor&&text.match(/(?:merchant|säljare|leverantör|service name)\s*:\s*([\p{L}\p{N}][\p{L}\p{N} +&-]{1,39})(?=\s*(?:[|;,]|$))/iu)?.[1]?.trim();
  const service=brand?.[0]||seller||domain||'Okänd avsändare';
  const suspicious=/verify (your )?(account|identity)|verifiera (ditt )?konto|lösenord|password|bankid|bitcoin|gift card|presentkort|urgent action|omedelbar åtgärd/i.test(text);
  const recurring=/abonnemang|prenumeration|medlemskap|månadsvis|årsvis|subscription|membership|monthly|annual|recurring/i.test(text);
  if(['Kvitto','Faktura'].includes(event)&&!brand&&!recurring&&!provider)return;
  const priceText=text.replace(/(\d) (?=\d{3}(?:[.,]\d{1,2})? (?:kr|sek)\b)/gi,'$1');
  const match=priceText.match(/(?:\b(?:SEK|kr)\s*(\d{1,7}(?:[.,]\d{1,2})?)|(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:kr|SEK)\b)/i);
  const cents=match?Math.round(Number((match[1]||match[2]).replace(',','.'))*100):0;
  const aligned=brand&&(domain===brand[1]||domain.endsWith('.'+brand[1]));
  const risk=!!(m.risk||suspicious||!domain||(brand||provider)&&!aligned&&!processor);
  // Avsändarfält och mappar är ledtrådar, aldrig ett identitetsbevis.
  return {service,provider,domain,event,cents,time:m.date,day:Math.floor(m.date/86400000),
    folder:m.folder.slice(0,350),risk,aligned:!!aligned,recurring};
}

let account,controller,expiry;
function forget(){
  clearTimeout(expiry);
  controller?.abort();
  account=null;
}
async function connect(data,signal){
  const {provider,grant}=data;
  if(!Object.hasOwn(adapters,provider))fail('provider');
  const a={provider};
  let result=grant;
  if(provider==='ms'){
    const body=new URLSearchParams({client_id:grant.clientId,grant_type:'authorization_code',
      code:grant.code,redirect_uri:new URL('./oauth.html',self.location.href).href,
      code_verifier:grant.verifier,scope:scopes});
    result=await request(a,TOKEN,signal,{method:'POST',body});
  }
  if(provider==='ms'&&result.scope){
    const granted=result.scope.toLowerCase().split(/\s+/).map(s=>s.split('/').pop());
    if(granted.some(s=>!['mail.read','user.read','openid','profile','email'].includes(s)))fail('scope');
  }
  if(!result.access_token||!(Number(result.expires_in)>0))fail('expired');
  a.token=result.access_token;
  a.expires=Date.now()+Math.min(Number(result.expires_in),86400)*1000;
  const name=await adapters[provider].identity(a,signal);
  if(!name)fail('identity');
  account=a;
  expiry=setTimeout(()=>{forget();if(!controller)postMessage({type:'expired',...stats(),checkpoint:job})},Math.max(0,a.expires-Date.now()));
  postMessage({type:'ready',name});
}
let job;
function stats(){
  return job?{count:job.count,estimate:job.estimate,skipped:job.skipped}:{};
}
async function search(data,signal){
  if(data.type==='search'){
    job={mode:data.mode,from:data.from,count:0,skipped:0,seen:new Set(),urls:new Set()};
  }else if(!job)fail('missing');
  const progress=()=>postMessage({type:'progress',...stats()});
  const visit=m=>{
    const hit=analyse(m);
    job.count++;
    if(hit)postMessage({type:'hit',hit});
    if(job.count===1||job.count%5===0)progress();
  };
  await adapters[account.provider].scan(account,job,signal,visit,progress);
  postMessage({type:'done',...stats()});
  job=null;
}
self.onmessage=async({data})=>{
  if(data.type==='version'){postMessage({type:'version',version:'0.6.3'});return}
  if(data.type==='permit'){
    if(waiting?.id===data.id)waiting.grant();
    return;
  }
  if(data.type==='cancel'){controller?.abort();return}
  if(controller)return;
  controller=new AbortController();
  const {signal}=controller;
  try{
    if(data.type==='connect')await connect(data,signal);
    else if(data.type==='restore'&&account){job=data.job}
    else if(['search','resume'].includes(data.type)&&account)await search(data,signal);
    else fail('expired');
  }catch(error){
    const expired=error.message==='expired'||(!account&&!!job);
    if(expired)forget();
    postMessage({type:expired?'expired':signal.aborted?'cancelled':
      ['quota','permission'].includes(error.message)?error.message:'error',
      ...stats(),checkpoint:expired?job:undefined});
  }finally{controller=null}
};
