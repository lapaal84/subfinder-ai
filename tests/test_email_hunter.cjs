'use strict';
// Tvåstegsläge, förlängning, återkallelse och kontokopior. Allt är simulerat.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const ok=data=>({ok:true,json:async()=>data});
const error=(status,reason='')=>({ok:false,status,json:async()=>({error:{errors:[{reason}]}}),headers:{get:()=>null}});
function simulate(fetch,account="{provider:'gmail',name:'a@example.invalid',token:'gammal',expires:Date.now()+3600000}"){
  const events=[],permits=[];
  const env={self:{},URL,URLSearchParams,atob,TextDecoder,AbortController,fetch,
    setTimeout:(fn,ms)=>{const t=setTimeout(fn,ms<30000?Math.min(ms,1):ms);if(ms>=30000)t.unref();return t},clearTimeout,postMessage(data){
      if(data.type==='enqueue'){permits.push(data);queueMicrotask(()=>send({...data,type:'permit'}))}
      else if(data.type!=='release')events.push(data);
    }};
  vm.runInNewContext(source('mail-worker.js'),env);
  vm.runInNewContext('account='+account,env);
  const send=data=>env.self.onmessage({data});
  return {events,permits,send,env,last:()=>events.at(-1)};
}
const hits=sim=>[...new Set(sim.events.filter(e=>e.type==='hit').map(e=>e.hit.gmailId))].sort();
const encode=text=>Buffer.from(text).toString('base64url');
// id → [ämne, avsändare, text, träffas av Gmails ordsökning]
const box={
  a:['Kvitto','x@spotify.com','Ditt abonnemang har förnyats. Debiterat 129 kr per månad.',true],
  b:['Hej','y@friend.invalid','Vi ses på lördag och grillar vid sjön, ta med dig en filt',false],
  c:['Information om din familjeabonnemangsplan','z@studio.invalid','Din prenumerationsavgift: debiterat 59 kr per månad. Ditt abonnemang är förnyat.',false],
  d:['Rapport','r@work.invalid','Bifogar siffrorna från mötet i förra veckan, återkom gärna',false],
  e:['Månadsbrev','x@spotify.com','Lyssna på veckans nya spellistor och upptäck fler artister',false],
  f:['Bild','q@friend.invalid','',false]
};
function mailbox(calls,extra={}){
  return async u=>{
    const path=u.pathname;
    calls.push(path.split('/me/')[1]+(u.searchParams.has('format')?':'+u.searchParams.get('format'):''));
    if(path.endsWith('/labels'))return ok({labels:[]});
    if(path.endsWith('/history'))return ok({history:extra.history||[],historyId:'9'});
    if(path.endsWith('/messages')){
      const wide=u.searchParams.get('q').includes('abonnemang');
      assert.equal(u.searchParams.get('includeSpamTrash'),'true');
      return ok({messages:Object.keys(box).filter(id=>!wide||box[id][3]).map(id=>({id})),resultSizeEstimate:3});
    }
    const id=path.split('/').at(-1),[subject,from,text]=box[id];
    if(extra.intercept){const r=extra.intercept(id,u);if(r)return r}
    const headers=[{name:'Subject',value:subject},{name:'From',value:from}];
    const base={internalDate:Date.now(),labelIds:['INBOX'],snippet:text.slice(0,60)};
    return ok(u.searchParams.get('format')==='metadata'?{...base,payload:{headers}}:
      {...base,payload:{mimeType:'text/plain',headers,body:{data:encode(text)}}});
  };
}
const start={type:'search',mode:'smart',from:0,parallel:2};
test('Balanserad hittar samma avtal som Grundlig men läser färre hela mejl',async()=>{
  const smart=[],full=[];
  const s=simulate(mailbox(smart)),g=simulate(mailbox(full));
  await s.send(start);await g.send({...start,mode:'full'});
  assert.equal(s.last().type,'done');
  assert.equal(s.last().count,6);assert.equal(s.last().found,6);assert.ok(s.last().exact);
  assert.equal(s.last().screened,2);
  const services=sim=>sim.events.filter(e=>e.hit&&e.hit.kind==='Abonnemang').map(e=>e.hit.gmailId).sort();
  assert.deepEqual(services(s),['a','c']);
  assert.deepEqual(services(s),services(g));
  assert.equal(full.filter(x=>x.endsWith(':full')).length,6);
  // a via sökning, c via ämnesrad, e via känd avsändare, f saknar förhandstext.
  assert.deepEqual(smart.filter(x=>x.endsWith(':full')).map(x=>x[9]).sort(),['a','c','e','f']);
  assert.ok(smart.indexOf('messages/a:full')<smart.findIndex(x=>x.endsWith(':metadata')),'möjliga träffar läses först');
});
test('Rubrikgranskade mejl räknas aldrig som fullständigt analyserade i Grundlig',async()=>{
  const calls=[],s=simulate(mailbox(calls));
  await s.send(start);
  calls.length=0;await s.send(start);
  assert.equal(calls.filter(x=>x.startsWith('messages/')).length,0);
  assert.equal(s.last().reused,6);assert.equal(s.last().count,6);
  calls.length=0;await s.send({...start,mode:'full'});
  assert.deepEqual(calls.filter(x=>x.startsWith('messages/')).sort(),['messages/b:full','messages/d:full']);
});
test('Ändrad etikett ogiltigförklarar även rubrikgranskning',async()=>{
  const calls=[],extra={};
  const s=simulate(mailbox(calls,extra),"{provider:'gmail',name:'a',token:'t',expires:Infinity,history:'1'}");
  await s.send(start);
  extra.history=[{labelsAdded:[{message:{id:'b'}}]}];calls.length=0;
  await s.send(start);
  assert.deepEqual(calls.filter(x=>x.startsWith('messages/')),['messages/b:metadata']);
});
test('Avbrott i båda stegen kan återupptas utan dubbelläsning och utan falskt klart',async()=>{
  for(const at of ['a:full','b:metadata','d:metadata']){
    const calls=[];let stop=true;
    const s=simulate(mailbox(calls,{intercept:(id,u)=>{
      if(stop&&id+':'+u.searchParams.get('format')===at){stop=false;s.send({type:'cancel'});throw Error('cancel')}
    }}));
    await s.send(start);
    assert.equal(s.last().type,'cancelled',at);
    assert.ok(s.last().count<6);
    await s.send({type:'resume'});
    assert.equal(s.last().type,'done');assert.equal(s.last().count,6);
    assert.equal(calls.filter(x=>x==='messages/a:full').length,at==='a:full'?2:1);
    assert.equal(calls.filter(x=>x==='messages').length,2);
    assert.ok(hits(s).includes('a')&&hits(s).includes('c'));
  }
});
test('Tvåsteget byter till hela mejl när förkontrollen inte lönar sig',async()=>{
  const calls=[];
  const s=simulate(async u=>{
    if(u.pathname.endsWith('/labels'))return ok({labels:[]});
    if(u.pathname.endsWith('/messages'))return ok({messages:u.searchParams.get('q').includes('abonnemang')?[]:Array.from({length:400},(_,i)=>({id:'m'+i}))});
    calls.push(u.searchParams.get('format'));
    return ok({internalDate:Date.now(),labelIds:[],snippet:'Din faktura finns nu att hämta',payload:{headers:[{name:'Subject',value:'Faktura'},{name:'From',value:'@studio.invalid'}]}});
  });
  await s.send(start);
  assert.equal(s.last().count,400);
  assert.ok(calls.filter(x=>x==='metadata').length<80);
});
test('Alla bokförda enheter stämmer med de anrop som görs',async()=>{
  const calls=[],s=simulate(mailbox(calls));
  await s.send(start);
  const cost=calls.reduce((n,c)=>n+(c.endsWith(':full')?60:c.endsWith(':metadata')?20:c==='labels'?1:c==='messages'?5:NaN),0);
  assert.equal(s.permits.reduce((n,p)=>n+p.cost,0),cost);
  assert.equal(s.last().left,0);
});
test('Lätta svar får fyra platser, hela mejl högst två och kvottakten hålls',()=>{
  const env={};vm.runInNewContext(source('mail-queue.js'),env);
  let t=0,timer;const live=new Map(),units=[];let peak=0;
  const q=env.createMailQueue(()=>t,(fn,ms)=>timer={fn,ms},()=>timer=null);
  const owner={worker:{postMessage({id}){live.set(id,t+800);units.push([t,20]);peak=Math.max(peak,live.size)}}};
  for(let id=0;id<900;id++)q.handle(owner,{type:'enqueue',id,cost:20,parallel:true});
  while(units.length<900||live.size){
    const due=Math.min(...live.values()),tick=timer?t+timer.ms:Infinity;
    if(due<=tick){t=due;for(const [id,at] of live)if(at<=t){live.delete(id);q.handle(owner,{type:'release',id,success:true})}}
    else{t=tick;const f=timer.fn;timer=null;f()}
  }
  assert.equal(peak,4);
  for(let i=0;i<units.length;i++){
    let sum=0;for(let j=i;j<units.length&&units[j][0]<units[i][0]+60000;j++)sum+=units[j][1];
    assert.ok(sum<=6000,'högst 6 000 enheter per minut');
  }
});
test('Förlängning byter åtkomst mitt i en sökning utan avbrott',async()=>{
  const tokens=[];let sim;
  const base=mailbox([]);
  sim=simulate(async(u,o)=>{
    const token=o.headers.Authorization;tokens.push(token);
    if(u.pathname.endsWith('/profile'))return ok({emailAddress:'A@example.invalid'});
    if(u.pathname.endsWith('/a')&&!tokens.includes('Bearer ny'))await sim.send({type:'renew',grant:{access_token:'ny',expires_in:3600}});
    return base(u,o);
  });
  await sim.send({...start,parallel:1});
  assert.equal(sim.last().type,'done');assert.equal(sim.last().count,6);
  assert.equal(sim.events.find(e=>e.type==='renewed').ok,true);
  assert.equal(tokens.at(-1),'Bearer ny');
  assert.ok(!JSON.stringify(sim.events).includes('"ny"'));
});
test('Förlängning med fel konto eller ogiltigt svar ändrar inte åtkomsten',async()=>{
  const sim=simulate(async()=>ok({emailAddress:'b@example.invalid'}));
  await sim.send({type:'renew',grant:{access_token:'ny',expires_in:3600}});
  await sim.send({type:'renew',grant:{access_token:'',expires_in:3600}});
  assert.deepEqual(sim.events.map(e=>[e.ok,e.reason]),[[false,'account'],[false,'gone']]);
  assert.equal(vm.runInNewContext('account.token',sim.env),'gammal');
});
test('Återkallelse går bara till Googles adress, bekräftas med 401 och rensar allt',async()=>{
  const calls=[];let revoked=false;
  const sim=simulate(async(u,o)=>{
    calls.push([String(u),o.method||'GET']);
    if(String(u)==='https://oauth2.googleapis.com/revoke'){
      assert.equal(String(o.body),'token=gammal');assert.equal(o.redirect,'error');assert.equal(o.credentials,'omit');
      revoked=true;throw new TypeError('CORS');
    }
    return revoked?error(401):ok({emailAddress:'a@example.invalid'});
  });
  vm.runInNewContext("summaries.set('a',null);screened.add('b')",sim.env);
  await sim.send({type:'revoke'});
  assert.equal(JSON.stringify(sim.last()),'{"type":"revoked","result":"confirmed"}');
  assert.deepEqual(calls.map(c=>c[0]),['https://oauth2.googleapis.com/revoke','https://gmail.googleapis.com/gmail/v1/users/me/profile']);
  assert.ok(!calls.some(c=>c[0].includes('gammal')),'åtkomsten får inte ligga i en adress');
  assert.equal(vm.runInNewContext('summaries.size+screened.size+(account?1:0)',sim.env),0);
});
test('Obekräftad eller redan utgången återkallelse påstås aldrig vara klar',async()=>{
  const works=simulate(async u=>{if(String(u).includes('revoke'))throw new TypeError('offline');return ok({emailAddress:'a'})});
  await works.send({type:'revoke'});assert.equal(works.last().result,'unknown');
  const offline=simulate(async()=>{throw new TypeError('offline')});
  await offline.send({type:'revoke'});assert.equal(offline.last().result,'unknown');
  const old=simulate(async()=>assert.fail('inget anrop'),"{provider:'gmail',name:'a',token:'x',expires:1}");
  await old.send({type:'revoke'});assert.equal(old.last().result,'expired');
});
test('Återkallelse under pågående sökning stoppar den och tömmer minnet',async()=>{
  const base=mailbox([]);let sim;
  sim=simulate(async(u,o)=>{
    if(String(u).includes('/revoke'))return ok({});
    if(u.pathname.endsWith('/profile'))return error(401);
    if(u.pathname.endsWith('/c')){setTimeout(()=>sim.send({type:'revoke'}),5);return new Promise((_,no)=>o.signal.addEventListener('abort',()=>no(o.signal.reason)))}
    return base(u,o);
  });
  await sim.send(start);
  await new Promise(r=>setTimeout(r,60));
  assert.ok(sim.events.some(e=>e.type==='revoked'&&e.result==='confirmed'));
  assert.ok(!sim.events.some(e=>e.type==='done'));
  assert.equal(vm.runInNewContext('summaries.size+screened.size',sim.env),0);
});
test('Nekad åtkomst i förtid skiljs från utgången åtkomst, och nätfel märks ut',async()=>{
  const run=async(account,fetch)=>{const s=simulate(fetch,account);await s.send({...start,mode:'full'});return s.last()};
  const denied=await run("{provider:'gmail',name:'a',token:'t',expires:Date.now()+3000000}",async()=>error(401));
  assert.equal(denied.type,'expired');assert.equal(denied.early,true);
  const late=await run("{provider:'gmail',name:'a',token:'t',expires:Date.now()+1000}",async()=>error(401));
  assert.equal(late.type,'expired');assert.equal(late.early,false);
  const net=await run(undefined,async()=>{throw new TypeError('offline')});
  assert.equal(net.type,'error');assert.equal(net.network,true);
  assert.ok(!JSON.stringify([denied,late]).includes('"t"'));
});
test('Inga bankfält eller fria namn kan bli en Gmail-fråga',()=>{
  const {env}=simulate(async()=>{});
  assert.ok(!env.hunterQuery(['PRIVAT 811228']).includes('PRIVAT'));
  assert.match(env.hunterQuery(['xsolla']),/\{xsolla\}/);
  const url=vm.runInNewContext('listUrl({from:0},[targeted()])',env);
  assert.ok(url.length<4000,String(url.length));
});
test('Nya förmedlare utan känd säljare visas som okänd betalning',()=>{
  const {env}=simulate(async()=>{});
  for(const [host,name] of [['2checkout.com','2checkout'],['cleverbridge.com','cleverbridge'],['xsolla.com','xsolla'],['qliro.com','qliro'],['probiller.com','probiller']]){
    const read=body=>env.reviewMessage({subject:'Receipt',body,sender:'billing@'+host,folder:'Inkorg',date:Date.now()});
    const h=read('Receipt monthly subscription charged 90 SEK');
    assert.equal(h.kind,'Okänd betalning');assert.equal(h.provider,name);assert.ok(!h.fee);
    assert.equal(read('Merchant: Studio\nMonthly subscription charged 90 SEK').service,'Studio');
    assert.equal(env.reviewMessage({subject:'Receipt',body:'Merchant: Studio\nMonthly subscription charged 90 SEK',sender:'x@'+host+'.evil.invalid',folder:'',date:Date.now()}).processor,false);
  }
});
const ui={URL};vm.runInNewContext(source('email.js'),ui);
const mail=(account,fields={},over={})=>({account,h:{service:'Studio',domain:'studio.invalid',time:1.7e12,day:19675,kind:'Abonnemang',event:'Bekräftelse',
  detected:['Bekräftelse'],fields,cents:9900,fee:{currency:'SEK',cents:9900,factor:12,label:'månad'},proof:true,paid:true,aligned:true,period:1,...over}});
const total=items=>{let n=0;for(const g of ui.reconcile(items,[],19680).groups.values())n+=g.result.annual;return n};
test('Vidarebefordrat kvitto i två brevlådor räknas en gång',()=>{
  assert.equal(total([mail('a',{Avtalsnummer:'AV-100'}),mail('b',{},{time:1.7e12+60000})]),118800);
  assert.equal(total([mail('a',{Avtalsnummer:'AV-100',Ordernummer:'O-55555'}),mail('b',{Ordernummer:'O-55555'},{time:1.7e12-9e8,day:19665,cents:0})]),118800);
});
test('Två verkliga avtal med olika nummer slås inte ihop',()=>{
  assert.equal(total([mail('a',{Avtalsnummer:'AV-100'}),mail('b',{Avtalsnummer:'AV-200'},{time:1.7e12+60000})]),237600);
  assert.equal(ui.groupSubscriptions([mail('a',{Avtalsnummer:'AV-1'}),mail('b',{'Registrerad e-post':'b@example.invalid'},{time:1.7e12+7e6})]).size,2);
});
