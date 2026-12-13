// Kör från roten med node --expose-gc tools/bench.cjs 587813f eller WORK.
// Riktig worker, kö och klassificering. Virtuell transport och klocka.
const vm=require('node:vm'),fs=require('node:fs'),cp=require('node:child_process');
const [ref='WORK',cap]=process.argv.slice(2);
const source=f=>ref==='WORK'?fs.readFileSync(f,'utf8'):cp.execFileSync('git',['show',ref+':'+f],{encoding:'utf8'});
const worker=source('mail-worker.js'),queue=source('mail-queue.js'),ui={URL};
vm.runInNewContext(source('email.js'),ui);
const fixed=Date.UTC(2026,11,13);
async function run(size,users,cache,scenario='första'){
  global.gc?.();
  let gets=0,time=0,live=0,peak=0,done=0,wait=0,units=0,calls=0,bytes=0,net=0,list=0,decode=0,html=0,analysis=0,events=0,reads=0,errors=0;
  let memory=process.memoryUsage().heapUsed;
  const start=memory,items=[],tasks=new Set(),pending=new Map();
  const schedule=(fn,ms)=>{const t={fn,at:time+ms};tasks.add(t);return t};
  const clock={now:()=>fixed+time};
  const env={Date:clock};
  vm.runInNewContext(queue,env);
  const q=env.createMailQueue(()=>time,schedule,t=>tasks.delete(t),Number(cap)||undefined);
  const n=size/users;
  const jobs=[],workers=[];
  for(let i=0;i<users;i++){
    const failed=new Set(),owner={worker:{postMessage(d){
      wait+=time-pending.get(i+':'+d.id);
      pending.delete(i+':'+d.id);
      scope.self.onmessage({data:d});
    }}};
    const scope={self:{},URL,URLSearchParams,atob,TextDecoder,AbortController,setTimeout:schedule,clearTimeout:t=>tasks.delete(t),
      Date:class extends Date{static now(){return fixed+time}},Math:Object.assign(Object.create(Math),{random:()=>.5}),
      postMessage(d){
        events++;
        if(d.type==='enqueue'){units+=d.cost;pending.set(i+':'+d.id,time)}
        if(q.handle(owner,d))return;
        if(d.type==='hit')items.push({account:String(i),h:d.hit});
        if(d.type==='done'){done++;reads+=d.count}
        if(['error','quota','cancelled'].includes(d.type))throw Error(d.type);
      },
      fetch:u=>new Promise(resolve=>{
        const path=u.pathname,id=+path.split('/').pop();
        if(Number.isFinite(id))gets++;calls++;peak=Math.max(peak,++live);
        const delay=Number.isFinite(id)?200+(id*73%1101):300;
        if(!Number.isFinite(id))list+=delay;
        net+=delay;
        schedule(()=>{
          live--;
          if((!process.env.SMART||scenario==='första')&&id>0&&id%2000===0&&!failed.has(id)){
            failed.add(id);errors++;
            resolve({ok:false,status:id%4000?429:403,headers:{get:()=>'2'},json:async()=>({error:{status:'RESOURCE_EXHAUSTED'}})});return;
          }
          let body;
          if(path.endsWith('/history'))body={historyId:'2'};
          else if(path.endsWith('/labels'))body={labels:[]};
          else if(path.endsWith('/messages')){
            const from=Number(u.searchParams.get('pageToken')||0);
            body={messages:Array.from({length:Math.min(n-from,500)},(_,j)=>({id:String(from+j)})),resultSizeEstimate:n,nextPageToken:from+500<n?String(from+500):undefined};
          }else{
            const text=(id%100===0?'Subscription confirmed monthly 99 SEK':id%10===0?'Skaffa Premium för 99 kr/månad':'Information')+'<div>'+'x '.repeat(190)+'</div>';
            body={internalDate:fixed,labelIds:['INBOX'],payload:{headers:[{name:'From',value:'@studio'+i+'x'+id+'.invalid'}],mimeType:'text/html',body:{data:Buffer.from(text).toString('base64url')}}};
          }
          const str=JSON.stringify(body);bytes+=Buffer.byteLength(str);
          resolve({ok:true,json:async()=>JSON.parse(str)});
        },delay);
      })};
    vm.runInNewContext(worker,scope);
    vm.runInNewContext("account={provider:'gmail',expires:Infinity,history:'1'}",scope);
    for(const f of ['gmailBody','plain','reviewMessage']){
      const original=scope[f];
      scope[f]=(...args)=>{
        const t=performance.now(),value=original(...args),dt=performance.now()-t;
        if(f==='plain')html+=dt;else if(f==='gmailBody')decode+=dt;else analysis+=dt;
        return value;
      };
    }
    if(cache)await scope.self.onmessage({data:{type:'restore',cache:structuredClone(cache)}});
    workers.push(scope);
    jobs.push(scope.self.onmessage({data:{type:'search',mode:'full',from:0,parallel:Number(cap)||2}}));
  }
  async function drain(){
  while(done<users){
    await new Promise(setImmediate);
    if(done===users)break;
    const t=[...tasks].sort((a,b)=>a.at-b.at)[0];
    if(!t)throw Error('Kön har stannat');
    tasks.delete(t);time=t.at;t.fn();
    if(calls%250===0)memory=Math.max(memory,process.memoryUsage().heapUsed);
  }
  await Promise.all(jobs);
  }
  await drain();
  if(reads!==size)throw Error('missade mejl');
  if(process.env.SMART){
    let baseTime=0;const snapshot=()=>structuredClone(workers[0].sessionState());
    function print(label){
      if(reads!==size||gets-errors!==size-(cache?.summaries.size||0))throw Error('fel antal hämtade');
      console.log([size,label,((time-baseTime)/1000).toFixed(2),calls,gets,units,items.length].join('|'));
    }
    print(scenario);
    if(cache)return;
    const all=snapshot();
    cache=all;
    items.length=0;baseTime=time;done=reads=errors=calls=gets=units=0;jobs.length=0;
    jobs.push(workers[0].self.onmessage({data:{type:'search',mode:'full',from:0,parallel:2}}));
    await drain();print('upprepad');
    await run(size,1,all,'omladdad');
    await run(size,1,all,'återöppnad');
    const half=snapshot();
    for(const id of half.summaries.keys())if(+id>=size/2)half.summaries.delete(id);
    await run(size,1,half,'halvvägs');
    await run(size+50,1,all,'nya');
    return;
  }
  const bank=Array.from({length:14},(_,j)=>({k:'test'+j,g:[{n:'test',t:1,a:500}],last:{t:1,a:500},rate:12}));
  if(process.env.WARM){
    const t=time,u=units,c=calls,b=bytes;
    items.length=0;done=0;reads=0;jobs.length=0;
    for(const scope of workers)jobs.push(scope.self.onmessage({data:{type:'search',mode:'full',from:0,parallel:2}}));
    await drain();
    if(reads!==size)throw Error('missade mejl');
    console.log([size,users,((time-t)/1000).toFixed(2),calls-c,units-u,bytes-b,items.length].join('|'));
    return;
  }
  const startUI=performance.now();
  ui.matchAll(items,bank.flatMap(c=>c.g.map(x=>({...x,k:c.k}))),ui.canon);
  const match=performance.now();
  const r=ui.reconcile(items,bank,fixed/86400000);
  const end=performance.now();
  const hits=items.filter(e=>e.h.kind==='Abonnemang');
  const fp=hits.filter(e=>Number(e.h.gmailId)%100).length;
  if(process.env.RETAIN){global.gc();console.log(size,users,Math.round((process.memoryUsage().heapUsed-start)/100000)/10);return}
  console.log([size,users,(time/60000).toFixed(2),(size*1000/time).toFixed(2),calls,units,(bytes/1e6).toFixed(2),Math.round(wait/1000),list/1000,Math.round(net/1000),errors,peak,events,...[decode-html,html,analysis,match-startUI,end-match,(Math.max(memory,process.memoryUsage().heapUsed)-start)/1e6].map(Math.round),hits.length-fp,size/100-hits.length+fp,fp,r.groups.size].join('|'));
}
(async()=>{
  if(process.env.SMART){
    console.log('antal|läge|sekunder|anrop|get|enheter|träffar');
    for(const n of [1000,6000,15000,50000])await run(n,1);
    return;
  }
  if(process.env.RETAIN)console.log('N konton levande_MB');
  else if(process.env.WARM)console.log('N|konton|sekunder|anrop|enheter|byte|träffar');
  else console.log('N|konton|min|mejl/s|anrop|enheter|MB|kö s|list+etikett s|nät s|fel|max|workerposter|MIME ms|HTML ms|klass ms|bank ms|grupp+serie ms|heap MB|TP|FN|FP|grupper');
  for(const size of cap?[6000]:[1000,6000,15000,50000])for(const users of [1,2])await run(size,users);
})();
