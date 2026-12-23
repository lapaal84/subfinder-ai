'use strict';
// node --expose-gc tools/bench076.cjs > resultat.psv
// Riktig arbetare, kö och klassificering ur Git. Syntetisk brevlåda med facit, virtuell klocka och
// simulerad ordsökning. Tiderna är modellerad kö- och transporttid, inte uppmätt Gmail.
const vm=require('node:vm'),fs=require('node:fs'),cp=require('node:child_process');
const versions={'0.7.4':'9010f77','0.7.5':'115c805','0.7.6':'WORK'};
const load=(ref,f)=>ref==='WORK'?fs.readFileSync(f,'utf8'):cp.execFileSync('git',['show',ref+':'+f],{encoding:'utf8'});
const fixed=Date.UTC(2026,11,13);
const filler='Vi hörs snart igen och tackar för den här veckan. Allt gott till dig och dina nära. '.repeat(4);
// Av 100 mejl: 2 avtal, 8 reklam, 8 engångsköp, 5 konton, 3 säkerhetskoder, 74 övrigt.
function make(i){
  const n=i%100,round=Math.floor(i/100),host='studio'+i%700+'.invalid';
  const html=body=>({mime:'text/html',body:'<p>'+body+'</p><div>'+filler+'</div>'});
  if(n<2){
    const kind=(round*2+n)%20,good='Ditt abonnemang har förnyats. Debiterat 129 kr per månad.';
    const mail={truth:true,trap:'vanligt',from:'kundtjanst@'+host,subject:'Kvitto',...html(good)};
    if(kind===1||kind===11)Object.assign(mail,{trap:'lösenordslänk',...html(good+'</p><p>Glömt lösenord? Kontakta oss.')});
    if(kind===3)Object.assign(mail,{trap:'långt nummer',...html(good+'</p><p>Kvittonummer 20261213000'+String(i).padStart(6,'0'))});
    if(kind===5||kind===15)Object.assign(mail,{trap:'HTML-entiteter',...html('Ditt abonnemang har f&ouml;rnyats. Debiterat 129&nbsp;kr per m&aring;nad.')});
    if(kind===7)Object.assign(mail,{trap:'BankID i sidfot',...html(good+'</p><p>Betala tryggt med BankID.')});
    if(kind===9)Object.assign(mail,{trap:'sammansatt ord i ämne',subject:'Din familjeabonnemangsplan',...html('Familjeabonnemangsavgiften har dragits. Avgiften är 129 kr per månad.')});
    // Medvetet svårt: inga sökbara ord och intetsägande ämne och inledning.
    if(kind===13)Object.assign(mail,{trap:'dold djupt i texten',subject:'Hej från oss',mime:'text/html',body:'<p>'+filler+'</p><p>Familjeabonnemangsavgiften har dragits. Avgiften är 129 kr per månad.</p>'});
    if(kind===17)Object.assign(mail,{trap:'engelska',subject:'Receipt',...html('Your subscription has renewed. Charged 129 SEK per month.')});
    return mail;
  }
  if(n<10)return {from:'news@'+host,subject:'Just nu',labels:['CATEGORY_PROMOTIONS'],...html('Skaffa Premium för 99 kr per månad. Erbjudande denna vecka.')};
  if(n<18)return {from:'order@'+host,subject:'Orderbekräftelse',...html('Tack för din beställning. Engångsköp 499 kr. Kvitto bifogas.')};
  if(n<23)return {from:'hej@'+host,subject:'Välkommen',...html('Välkommen till oss. Ditt konto har skapats.')};
  if(n<26)return {from:'login@'+host,subject:'Säkerhetskod',...html('Din engångskod är 123456')};
  return {from:'person'+i%900+'@friend.invalid',subject:['Hej igen','Mötet på torsdag','Bilder från helgen','Rapporten'][i%4],...html('Hör av dig när du har tid. '+filler)};
}
const text=m=>m.body.replace(/&ouml;/g,'ö').replace(/&aring;/g,'å').replace(/&nbsp;/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
// Hela ord och fraser som i Gmail. Ingen böjning eller delordsträff antas.
function matcher(q){
  const group=q.match(/\{(.*)\}/)?.[1];
  if(!group)return ()=>true;
  const terms=[...group.matchAll(/"([^"]+)"|(\S+)/g)].map(m=>(m[1]||m[2]).toLowerCase());
  const senders=terms.filter(t=>t.startsWith('from:')).map(t=>t.slice(5)),words=terms.filter(t=>!t.startsWith('from:')).map(t=>' '+t+' ');
  return m=>{
    m.index??=' '+(m.subject+' '+text(m)).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ')+' ';
    return senders.some(s=>m.from.endsWith(s))||words.some(w=>m.index.includes(w));
  };
}
async function run(version,size,mode,stopAt=0){
  global.gc?.();
  const ref=versions[version],box=Array.from({length:size},(_,i)=>make(i)),found=new Map();
  let time=0,calls=0,units=0,bytes=0,cpu=0,done,peak=0,reads=0,stopped=false,seenDuring=0;
  // Testets eget sökindex ska inte räknas som appens minne.
  const probe=matcher('{x}');for(const m of box)probe(m);
  global.gc?.();
  const base=process.memoryUsage().heapUsed,tasks=new Set();
  const schedule=(fn,ms)=>{const t={fn,at:time+(ms||0)};tasks.add(t);return t};
  const env={};vm.runInNewContext(load(ref,'mail-queue.js'),env);
  const q=env.createMailQueue(()=>time,schedule,t=>tasks.delete(t));
  const owner={worker:{postMessage(d){scope.self.onmessage({data:d})}}};
  const cache=new Map();
  const scope={self:{},URL,URLSearchParams,atob,TextDecoder,AbortController,setTimeout:schedule,clearTimeout:t=>tasks.delete(t),
    Date:class extends Date{static now(){return fixed+time}},Math:Object.assign(Object.create(Math),{random:()=>.5}),
    postMessage(d){
      if(d.type==='enqueue')units+=d.cost;
      if(q.handle(owner,d))return;
      if(d.type==='hit')found.set(d.hit.gmailId,d.hit);
      if(['done','cancelled','error','quota'].includes(d.type))done=d;
      if(d.type==='progress')reads=d.count;
    },
    fetch:(u,{signal})=>new Promise((resolve,reject)=>{
      calls++;
      const format=u.searchParams.get('format'),id=Number(u.pathname.split('/').at(-1));
      const delay=format==='full'?200+(calls*7919)%1100:format==='metadata'?120+(calls*7919)%480:300;
      if(stopAt&&!stopped&&calls===stopAt){stopped=true;schedule(()=>scope.self.onmessage({data:{type:'cancel'}}),1)}
      const t=schedule(()=>{
        let body;
        if(u.pathname.endsWith('/labels'))body={labels:[]};
        else if(u.pathname.endsWith('/history'))body={historyId:'2'};
        else if(u.pathname.endsWith('/messages')){
          const query=u.searchParams.get('q');
          if(!cache.has(query))cache.set(query,box.flatMap((m,i)=>matcher0(query)(m)?[String(i)]:[]));
          const all=cache.get(query),from=Number(u.searchParams.get('pageToken')||0);
          body={messages:all.slice(from,from+500).map(id=>({id})),resultSizeEstimate:all.length,nextPageToken:from+500<all.length?String(from+500):undefined};
        }else{
          const m=box[id],headers=[{name:'From',value:m.from},{name:'Subject',value:m.subject}];
          body={internalDate:fixed-1000,labelIds:m.labels||['INBOX'],snippet:text(m).slice(0,180),payload:{headers}};
          if(format==='full')Object.assign(body.payload,{mimeType:m.mime,body:{data:Buffer.from(m.body).toString('base64url')}});
        }
        const str=JSON.stringify(body);bytes+=Buffer.byteLength(str);
        resolve({ok:true,json:async()=>JSON.parse(str)});
      },delay);
      signal.addEventListener('abort',()=>{tasks.delete(t);reject(signal.reason)});
    })};
  const matchers=new Map();function matcher0(q){if(!matchers.has(q))matchers.set(q,matcher(q));return matchers.get(q)}
  vm.runInNewContext(load(ref,'mail-worker.js'),scope);
  vm.runInNewContext("account={provider:'gmail',name:'a',token:'x',expires:Infinity,history:'1'}",scope);
  for(const f of ['reviewMessage','gmailBody']){const original=scope[f];let depth=0;scope[f]=(...a)=>{const t=performance.now();depth++;try{return original(...a)}finally{if(!--depth)cpu+=performance.now()-t}}}
  let ticks=0;
  async function drain(){
    done=null;
    while(!done){
      for(let i=0;i<3;i++)await new Promise(setImmediate);
      if(done)break;
      let t;for(const x of tasks)if(!t||x.at<t.at)t=x;
      if(!t)throw Error('Kön har stannat '+version+' '+mode);
      tasks.delete(t);time=Math.max(time,t.at);t.fn();
      if(++ticks%200===0)peak=Math.max(peak,process.memoryUsage().heapUsed-base);
    }
  }
  scope.self.onmessage({data:{type:'search',mode,from:0,parallel:2}});await drain();
  let note='';
  if(stopAt){
    if(done.type!=='cancelled')throw Error('avbrott saknas');
    seenDuring=done.count;await new Promise(setImmediate);
    scope.self.onmessage({data:{type:'resume'}});await drain();note='avbrott vid '+seenDuring;
  }
  if(done.type!=='done')throw Error(done.type);
  const cold={minutes:time/60000,calls,units,bytes,reads:done.count,screened:done.screened||0};
  const hits=[...found].filter(([,h])=>h.kind==='Abonnemang');
  const truth=box.flatMap((m,i)=>m.truth?[String(i)]:[]),ids=new Map(hits);
  const tp=truth.filter(id=>ids.has(id)),priced=tp.filter(id=>ids.get(id).fee?.cents===12900&&ids.get(id).fee.factor===12);
  const missed={};for(const id of truth)if(!ids.has(id))missed[box[id].trap]=(missed[box[id].trap]||0)+1;
  // Upprepa i samma session
  const t0=time,c0=calls,u0=units;
  scope.self.onmessage({data:{type:'search',mode,from:0,parallel:2}});await drain();
  console.log([version,size,mode,cold.minutes.toFixed(1),cold.calls,cold.units,(cold.bytes/1e6).toFixed(1),Math.round(cpu),Math.round(peak/1e6),cold.reads,cold.screened,
    truth.length,tp.length,truth.length-tp.length,hits.length-tp.length,priced.length,((time-t0)/1000).toFixed(1),calls-c0,units-u0,done.reused,
    [note,...Object.entries(missed).map(([k,v])=>'miss '+k+' '+v)].filter(Boolean).join(', ')].join('|'));
}
(async()=>{
  console.log('version|mejl|läge|min|anrop|enheter|MB|analys ms|minnestopp MB|granskade|varav rubrik|facit|rätt|missade|falska|rätt kostnad|upprepad s|anrop|enheter|återanvända|anmärkning');
  for(const size of (process.argv[2]||'1000,6000,15000,50000').split(',').map(Number))
    for(const v of Object.keys(versions))for(const mode of v==='0.7.6'?['fast','smart','full']:['fast','full'])await run(v,size,mode);
  for(const mode of ['fast','smart','full'])await run('0.7.6',6000,mode,700);
})();
