'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=file=>fs.readFileSync(__dirname+'/../'+file,'utf8');
const ok=data=>({ok:true,json:async()=>data});
const error=(status,reason,retry)=>({ok:false,status,json:async()=>({error:{errors:[{reason}]}}),
  headers:{get:()=>retry}});
function simulate(provider,fetch){
  const events=[];
  // Virtuell tid för transporten. Separat test nedan kör den riktiga kön med låtsasklocka.
  const env={self:{},URL,URLSearchParams,atob,TextDecoder,AbortController,fetch,
    setTimeout,clearTimeout,postMessage(data){
      if(data.type==='enqueue')queueMicrotask(()=>send({...data,type:'permit'}));
      else if(data.type!=='release')events.push(data);
    }};
  vm.runInNewContext(source('mail-worker.js'),env);
  vm.runInNewContext("account={provider:'"+provider+"',expires:Infinity}",env);
  const send=data=>env.self.onmessage({data});
  return {events,send,env};
}

test('Gemensam FIFO, viktade anrop och väntetid som bara gäller ett konto',()=>{
  const env={};
  vm.runInNewContext(source('mail-queue.js'),env);
  let clock=0,timer,active;
  const queue=env.createMailQueue(()=>clock,(fn,ms)=>timer={fn,ms},()=>{timer=null});
  const owners=Array.from({length:3},(_,i)=>({worker:{postMessage(){
    assert.equal(active,undefined);
    active=i;
  }}}));
  const history=owners.map(()=>[]);
  const enqueue=i=>queue.handle(owners[i],{type:'enqueue',cost:i===2?0:60,id:i});
  owners.forEach((_,i)=>enqueue(i));
  for(let n=0;n<2000;n++){
    if(active===undefined){clock+=timer.ms;timer.fn()}
    const i=active;
    history[i].push(clock);
    active=undefined;
    queue.handle(owners[i],{type:'release',delay:n===0?10000:0,success:n!==0});
    enqueue(i);
  }
  assert.ok(history[0][1]>=10000&&history[1][1]<10000);
  for(const times of history.slice(0,2)){
    assert.ok(times.length>100);
    for(let i=80;i<times.length;i++)assert.ok(times[i]-times[i-80]>=60000);
  }
});

test('12 500 mejl: överlappande sidor, 403, 429, avbrott och exakt återupptagning',async()=>{
  const reads=new Set(),pages=new Set();
  let stopped=false,first403=true,first429=true;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages')){
      const p=Number(u.searchParams.get('pageToken')||0);
      assert.equal(u.searchParams.get('includeSpamTrash'),'true');
      assert.equal(u.searchParams.get('maxResults'),'500');
      assert.ok(!u.searchParams.get('q').includes('subscription'));
      assert.ok(!pages.has(p));pages.add(p);
      const messages=Array.from({length:Math.min(500,12500-499*p)},(_,i)=>({id:String(499*p+i)}));
      return ok({messages,resultSizeEstimate:12500,nextPageToken:p<25?String(p+1):null});
    }
    const id=Number(u.pathname.split('/').pop());
    if(id===100&&first403){first403=false;return error(403,'userRateLimitExceeded','2')}
    if(id===200&&first429){first429=false;return error(429,'too many requests','3')}
    if(id===6155&&!stopped){
      stopped=true;sim.send({type:'cancel'});throw new Error('cancel');
    }
    assert.ok(!reads.has(id));reads.add(id);
    return ok({internalDate:Date.now(),labelIds:[],payload:{mimeType:'text/plain',headers:[]}});
  });
  await sim.send({type:'search',mode:'full',from:0});
  assert.equal(sim.events.at(-1).type,'cancelled');
  assert.equal(sim.events.at(-1).count,6155);
  await sim.send({type:'resume'});
  assert.equal(sim.events.at(-1).type,'done');
  assert.equal(sim.events.at(-1).count,12500);
  assert.equal(reads.size,12500);
  assert.equal(pages.size,26);
  assert.equal(sim.events.filter(x=>x.type==='backoff').length,2);
});
test('Snabb Gmail-sökning, Segpay, kvotpaus och bevarade delresultat',async()=>{
  let limited=true,lists=0;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages')){
      lists++;
      assert.match(u.searchParams.get('q'),/in:anywhere.*subscription.*segpay/);
      assert.equal(u.searchParams.get('includeSpamTrash'),'true');
      return ok({messages:[{id:'a'},{id:'b'}]});
    }
    if(u.pathname.endsWith('/b')&&limited){limited=false;return error(429,'quota','300')}
    return ok({internalDate:Date.now(),payload:{headers:[{name:'From',value:'billing@segpay.com'},
      {name:'Subject',value:'Subscription receipt: Spotify 119 SEK'}]}});
  });
  await sim.send({type:'search',mode:'fast',from:0});
  assert.equal(sim.events.at(-1).type,'quota');
  assert.equal(sim.events.at(-1).count,1);
  assert.equal(sim.events.find(x=>x.type==='hit').hit.provider,'segpay');
  await sim.send({type:'resume'});
  assert.equal(lists,1);
  assert.equal(sim.events.at(-1).count,2);
});
test('403 utan kvotorsak stoppas direkt. Retry-After i datumformat respekteras.',()=>{
  const {env}=simulate('gmail');
  assert.equal(env.retryPolicy(403,{message:'insufficientPermissions'},null,1),null);
  const date=new Date(Date.now()+30000).toUTCString();
  assert.ok(env.retryPolicy(429,{},date,0).delay>=28500);
  assert.ok(env.retryPolicy(403,{status:'RESOURCE_EXHAUSTED'},null,4).delay>=16000);
});
test('Graph: fortsätt med rätt sida efter avbrott och undvik dubbletter',async()=>{
  let first=0,stopped=false;
  const root='https://graph.microsoft.com/v1.0/me/mailFolders/';
  const msg=id=>({id,subject:'Receipt Netflix',receivedDateTime:new Date().toISOString()});
  const sim=simulate('ms',async u=>{
    if(u.pathname.endsWith('/mailFolders'))return ok({value:[]});
    if(!u.pathname.endsWith('/messages'))return ok({id:u.pathname.split('/').pop()});
    if(!u.pathname.includes('junkemail'))return ok({value:[]});
    if(!u.searchParams.has('next')){
      first++;
      assert.ok(u.searchParams.get('$select').includes('bodyPreview'));
      return ok({value:[msg('a')],'@odata.nextLink':root+'junkemail/messages?next=1'});
    }
    if(!stopped){stopped=true;sim.send({type:'cancel'});throw Error('cancel')}
    return ok({value:[msg('a'),msg('b')]});
  });
  await sim.send({type:'search',mode:'fast',from:0});
  assert.equal(sim.events.at(-1).type,'cancelled');
  await sim.send({type:'resume'});
  assert.equal(first,1);
  assert.equal(sim.events.at(-1).count,2);
  assert.ok(sim.events.filter(e=>e.type==='hit').every(e=>e.hit.risk));
});
test('Projektpaus gäller Gmail men blockerar inte Graph. Bortkoppling frigör kön.',()=>{
  const env={};
  vm.runInNewContext(source('mail-queue.js'),env);
  let clock=0,timer;
  const served=[];
  const q=env.createMailQueue(()=>clock,(fn,ms)=>timer={fn,ms},()=>{timer=null});
  const users=[0,1,2].map(i=>({worker:{postMessage(){served.push(i)}}}));
  for(const [i,user] of users.entries())q.handle(user,{type:'enqueue',cost:i===2?0:60,id:i});
  q.handle(users[0],{type:'release',project:true,delay:60000});
  clock+=timer.ms;timer.fn();
  assert.deepEqual(served,[0,2]);
  q.remove(users[2]);
  clock+=timer.ms;timer.fn();
  assert.equal(clock,60000);
  assert.deepEqual(served,[0,2,1]);
});
test('En enda profilsökning, listning och meddelandehämtning har rätt vikt',()=>{
  const {env}=simulate('gmail');
  const units=path=>env.quotaUnits(new URL('https://gmail.googleapis.com/gmail/v1/users/me/'+path));
  assert.deepEqual(['profile','labels','messages','messages/123?format=full'].map(units),[1,1,5,60]);
});

test('10–17,44 Djupsökning i två konton, äldre registreringar, avbrott, återbruk och överlapp',async()=>{
  await Promise.all(['SPAM','TRASH'].map(async folder=>{
    let calls=0,stop=true;
    const sim=simulate('gmail',async u=>{
      if(u.pathname.endsWith('/labels'))return ok({labels:[]});
      if(u.pathname.endsWith('/messages')){
        assert.equal(u.searchParams.get('includeSpamTrash'),'true');
        const q=u.searchParams.get('q');
        assert.match(q,/in:anywhere/);assert.match(q,/ccbill/);
        assert.doesNotMatch(q,/after:|PRIVATE/);
        return ok({messages:[{id:'one'},{id:'two'}]});
      }
      if(stop&&calls){stop=false;sim.send({type:'cancel'});throw Error('cancel')}
      calls++;
      return ok({internalDate:Date.now()-calls*1100*86400000,labelIds:[folder],
        payload:{mimeType:'text/plain',headers:[{name:'Subject',value:'Welcome to Studio'},{name:'From',value:'@studio.invalid'}]}});
    });
    const data={type:'search',mode:'deep',from:0,providers:['ccbill']};
    await sim.send(data);
    assert.equal(sim.events.at(-1).type,'cancelled');
    await sim.send({type:'resume'});
    assert.equal(sim.events.at(-1).type,'done');
    await sim.send(data);
    assert.equal(calls,2);
    const hits=sim.events.filter(e=>e.hit);
    assert.equal(hits.length,4);
    assert.equal(new Set(hits.map(e=>e.hit.gmailId)).size,2);
    assert.ok(hits.every(e=>e.hit.risk));
    assert.ok(!sim.env.hunterQuery(['PRIVATE']).includes('PRIVATE'));
  }));
});

test('Budget för metadata, minimal, raw och dagligt stopp utan automatisk omstart',async()=>{
  let calls=0;
  const sim=simulate('gmail',async()=>{calls++;return error(403,'dailyLimitExceeded')});
  for(const [format,cost] of [['minimal',20],['metadata',20],['raw',60],['full',60]])
    assert.equal(sim.env.quotaUnits(new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages/a?format='+format)),cost);
  await sim.send({type:'search',mode:'full',from:0,parallel:2});
  assert.equal(sim.events.at(-1).type,'daily');
  assert.equal(calls,1);
});
test('Två parallella svar, avbrott i första luckan och fortsättning utan dubblering',async()=>{
  let tries=0,live=0,max=0;
  const sim=simulate('gmail',async(u,{signal})=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:['a','b','b','c'].map(id=>({id}))});
    max=Math.max(max,++live);
    if(u.pathname.endsWith('/a')&&!tries++)await new Promise(resolve=>signal.addEventListener('abort',resolve));
    if(u.pathname.endsWith('/c')){sim.send({type:'cancel'})}
    live--;signal.throwIfAborted();
    return ok({internalDate:Date.now(),payload:{headers:[{name:'Subject',value:'Receipt'}]}});
  });
  const start={type:'search',mode:'full',from:0,parallel:2};
  await sim.send(start);
  assert.equal(max,2);
  assert.equal(sim.events.at(-1).count,1);
  vm.runInNewContext("fetch=async()=>({ok:true,json:async()=>({internalDate:Date.now(),payload:{headers:[{name:'Subject',value:'Receipt'}]}})})",sim.env);
  await sim.send({type:'resume'});
  assert.equal(sim.events.at(-1).count,3);
  assert.equal(sim.events.filter(x=>x.hit?.gmailId==='b').length,1);
});
test('Adaptiv start, kvotpaus, parallellitet och gräns per användare',()=>{
  const env={};vm.runInNewContext(source('mail-queue.js'),env);
  let t=0,timer;
  const q=env.createMailQueue(()=>t,(fn,ms)=>timer={fn,ms},()=>timer=null);
  const served=[];
  const owner={worker:{postMessage({id}){served.push([id,t])}}};
  const go=()=>{t+=timer.ms;timer.fn()};
  const finish=(id,delay=0)=>q.handle(owner,{type:'release',success:!delay,delay,id});
  for(let id=0;id<110;id++)q.handle(owner,{type:'enqueue',id,cost:60,parallel:true});
  for(let i=0;i<6;i++){assert.equal(served.length,i+1);finish(i);while(served.length<i+2)go()}
  while(served.length<8)go();
  finish(6,5000);assert.ok(!timer);
  finish(7);
  for(let i=8;i<110;i++){while(served.length<=i)go();finish(i)}
  assert.ok(served[8][1]-served[7][1]>=5000);
  for(let i=94;i<110;i++)assert.ok(served[i][1]-served[i-94][1]>=60000);
});
test('Full analys återanvänds mellan lägen, etikettändring och borttagning ogiltigförklarar',async()=>{
  let ids=['a','b'],changes=[],calls=0;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/history'))return ok({history:changes,historyId:'2'});
    if(u.pathname.endsWith('/messages'))return ok({messages:ids.map(id=>({id}))});
    calls++;
    assert.equal(u.searchParams.get('format'),'full');
    return ok({internalDate:Date.now(),payload:{headers:[{name:'Subject',value:'Receipt'}]}});
  });
  vm.runInNewContext("account.history='1'",sim.env);
  const run=mode=>sim.send({type:'search',mode,from:0,parallel:2});
  await run('fast');ids.push('c');await run('full');
  assert.equal(calls,3);assert.equal(sim.events.at(-1).reused,2);
  await run('deep');assert.equal(sim.events.at(-1).reused,3);
  changes=[{messages:[{id:'a'}],messagesDeleted:[{message:{id:'b'}}]}];
  ids=['a','c'];await run('full');
  assert.equal(calls,4);assert.equal(sim.events.at(-1).count,2);
  assert.ok(sim.events.some(d=>d.type==='deleted'&&d.ids[0]==='b'));
});
test('401 lämnar tokenfri kontrollpunkt även när svaren byter ordning',async()=>{
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:['a','b'].map(id=>({id}))});
    if(u.pathname.endsWith('/a')){await new Promise(setImmediate);return error(401,'expired')}
    return ok({internalDate:Date.now(),payload:{headers:[]}});
  });
  await sim.send({type:'search',mode:'fast',parallel:2,from:0});
  const result=sim.events.at(-1);
  assert.equal(result.type,'expired');
  assert.equal(result.checkpoint.mode,'fast');
  assert.ok(result.checkpoint.seen.has('b')&&!result.checkpoint.seen.has('a'));
  assert.ok(result.cache.summaries.has('b'));
  assert.ok(!JSON.stringify(result).includes('token'));
});
test('Överlappande period, ny listning och explicit omstart',async()=>{
  let reads=0;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:[{id:'a'},{id:'a'}],resultSizeEstimate:50});
    reads++;
    return ok({internalDate:Date.now()-400*86400000,payload:{headers:[{name:'Subject',value:'Receipt'}]}});
  });
  const start={type:'search',mode:'full',from:0};
  await sim.send(start);
  assert.equal(sim.events.at(-1).found,1);
  assert.ok(sim.events.at(-1).exact);
  await sim.send({...start,from:Date.now()-30*86400000});
  assert.equal(sim.events.at(-1).count,0);
  await sim.send({...start,force:true});
  assert.equal(reads,2);
});
test('För gammal Gmail-historik ger ny fullhämtning och inga gamla sammanfattningar',async()=>{
  let detail=0,history=0;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/history')){history++;return error(404,'notFound')}
    if(u.pathname.endsWith('/profile'))return ok({historyId:'20'});
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:[{id:'a'}]});
    detail++;return ok({internalDate:Date.now(),payload:{headers:[]}});
  });
  vm.runInNewContext("account.history='1'",sim.env);
  for(const mode of ['fast','full'])await sim.send({type:'search',mode,from:0});
  assert.equal(history,1);assert.equal(detail,2);assert.equal(sim.events.at(-1).reused,0);
});

test('Projektets startavstånd och högst åtta aktiva, andra konton går vidare',()=>{
  const env={};vm.runInNewContext(source('mail-queue.js'),env);
  let t=0,timer;
  const q=env.createMailQueue(()=>t,(fn,ms)=>timer={fn,ms},()=>timer=null);
  const served=[];
  const owners=Array.from({length:10},(_,i)=>({worker:{postMessage(){served.push({i,t})}}}));
  owners.forEach((owner,id)=>q.handle(owner,{type:'enqueue',id,cost:60,parallel:true}));
  const go=()=>{t+=timer.ms;timer.fn()};
  while(served.length<8)go();
  assert.equal(served.length,8);
  q.handle(owners[0],{type:'release',id:0,delay:60000,project:true});
  while(served.length===8)go();
  assert.ok(served[8].t-served[7].t>=60000);
  for(let i=1;i<served.length;i++)assert.ok(served[i].t-served[i-1].t>=40);
});
test('En långsam anslutning sänker parallelliteten till ett anrop',()=>{
  const env={};vm.runInNewContext(source('mail-queue.js'),env);
  let t=0,timer,granted=0;
  const q=env.createMailQueue(()=>t,(fn,ms)=>timer={fn,ms},()=>timer=null);
  const owner={worker:{postMessage(){granted++}}};
  for(let id=0;id<10;id++)q.handle(owner,{type:'enqueue',id,cost:60,parallel:true});
  const release=id=>q.handle(owner,{type:'release',id,success:true});
  const until=n=>{while(granted<n){t+=timer.ms;timer.fn()}};
  for(let id=0;id<6;id++){until(id+1);release(id)}
  until(8);t+=3000;release(6);assert.ok(!timer);
  release(7);assert.equal(granted,9);
});
test('ID noll och motsvarande sträng återanvänds även efter nätavbrott',async()=>{
  let detail=0,broken=true;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:[{id:0},{id:'0'},{id:1}]});
    if(u.pathname.endsWith('/1')&&broken){broken=false;throw new TypeError('offline')}
    detail++;return ok({internalDate:Date.now(),payload:{headers:[]}});
  });
  const start={type:'search',mode:'full',from:0};
  await sim.send(start);assert.equal(sim.events.at(-1).type,'error');
  await sim.send({type:'resume'});await sim.send(start);
  assert.equal(sim.events.at(-1).reused,2);
  assert.equal(detail,2);
});
test('Smart Memory sparar negativa ID:n och flyttar inte historik vid fel',async()=>{
  let failed=true;
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/history'))return ok({history:[{labelsAdded:[{message:{id:'a'}}]}],historyId:'9'});
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:[{id:'a'}]});
    if(failed){failed=false;throw new TypeError('offline')}
    return ok({internalDate:Date.now(),payload:{headers:[]}});
  });
  vm.runInNewContext("account.history='1';summaries.set('a',null)",sim.env);
  await sim.send({type:'search',remember:true,mode:'full',from:0});
  assert.equal(vm.runInNewContext('account.history',sim.env),'1');
  assert.equal(sim.events.at(-1).remaining[0],'a');
  await sim.send({type:'resume'});
  assert.equal(sim.events.at(-1).history,'9');
  assert.ok(sim.events.some(e=>e.type==='negative'&&e.id==='a'));
});
test('Återöppnat minne, ny etikett, borttagning och nytt mejl',async()=>{
  const fetched=[];
  const sim=simulate('gmail',async u=>{
    if(u.pathname.endsWith('/history')){
      assert.equal(u.searchParams.get('startHistoryId'),'3');
      return ok({history:[{messagesDeleted:[{message:{id:'b'}}],labelsRemoved:[{message:{id:'c'}}]}],historyId:'6'});
    }
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:['a','c','d'].map(id=>({id}))});
    fetched.push(u.pathname.split('/').at(-1));return ok({internalDate:Date.now(),payload:{headers:[]}});
  });
  await sim.send({type:'restore',cache:{history:'3',summaries:new Map(['a','b','c'].map(id=>[id,null]))}});
  await sim.send({type:'search',remember:true,mode:'full',from:0});
  assert.deepEqual(fetched,['c','d']);assert.equal(sim.events.at(-1).history,'6');
  assert.equal(vm.runInNewContext("summaries.has('b')",sim.env),false);
});
test('Diagnostik visar direktiv men inga mejl-ID, okända fält eller URL:er',async()=>{
  const sim=simulate('gmail',async u=>({
    ...ok(u.pathname.endsWith('/labels')?{labels:[]}:u.pathname.endsWith('/messages')?
      {messages:[{id:'synthetic'}]}:{internalDate:Date.now(),payload:{headers:[]}}),
    headers:{get:()=> 'private, max-age=0, no-cache, x-secret=example'}
  }));
  await sim.send({type:'search',mode:'full',from:0});
  const result=sim.events.filter(e=>e.type==='cache-policy');
  assert.deepEqual(result.map(e=>e.method),['labels.list','messages.list','messages.get']);
  for(const entry of result)assert.equal(entry.value,'private, max-age=0, no-cache');
  assert.doesNotMatch(JSON.stringify(result),/synthetic|example|https/);
});
