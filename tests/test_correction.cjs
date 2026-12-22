'use strict';
// Regressionstester för Codex-granskningens fynd H1–H3, M1–M7, L1 och flera flikar. Endast syntetiska värden.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=f=>fs.readFileSync(path.join(root,f),'utf8');
const ui={URL};vm.runInNewContext(source('email.js'),ui);
const encode=t=>Buffer.from(t).toString('base64url');
const ok=data=>({ok:true,json:async()=>data});
function worker(fetch=async()=>assert.fail('oväntat anrop'),account="{provider:'gmail',name:'a',token:'syntet',expires:Date.now()+3600000}",fast=true){
  const events=[];
  const env={self:{location:{href:'https://example.invalid/'}},URL,URLSearchParams,atob,TextDecoder,AbortController,fetch,clearTimeout,
    setTimeout:(fn,ms)=>{const t=setTimeout(fn,fast&&ms<30000?Math.min(ms,1):ms);if(ms>=30000)t.unref();return t},
    postMessage(d){if(d.type==='enqueue')queueMicrotask(()=>send({...d,type:'permit'}));else if(d.type!=='release')events.push(d)}};
  vm.runInNewContext(source('mail-worker.js'),env);vm.runInNewContext('account='+account,env);
  const send=data=>env.self.onmessage({data});
  return {env,events,send,last:()=>events.at(-1)};
}
const w=worker().env;
const paid='Ditt abonnemang har förnyats. Debiterat 129 kr per månad.';
const read=(extra='',over={})=>w.reviewMessage({date:Date.now(),subject:'Kvitto',sender:'info@spotify.com',folder:'Inkorg',body:paid+(extra&&'\n'+extra),...over});
const card='4111111111111111',person='8112289874';
const digits=s=>String(s).replace(/\D/g,'');
const groupings=[card,'4111-11111111-1111','4111 1111-1111 1111','41-11-11-11-11-11-11-11','4111/1111/1111/1111','4111_1111_1111_1111','4111–1111–1111–1111','DEMO4111-11111111-1111',
  '８１１２２８-９８７４','DEMO-811228-9874','DEMO-8112289874','X19811228-9874','81.12.28.9874','811228/9874','1981-12-28-9874','ID-46701234567','A-070.123.45.67','SE45-5000-0000-0583-9825-7466','K-SE4550000000058398257466'];

test('H1 Inget känsligt nummer når fält eller utkast oavsett gruppering, prefix och avgränsare',()=>{
  for(const value of groupings)for(const label of ['Kundnummer','Ordernummer','Avtalsnummer','Medlemsnummer','Användarnamn']){
    const h=read(label+': '+value);
    assert.equal(h.kind,'Abonnemang',value);
    const text=ui.cancellationText(h.service,ui.draftFields([{account:'a',h}],'a'));
    for(const secret of [card,person,'701234567','5000000005839825'])
      assert.ok(!digits(JSON.stringify(h.fields)+text).includes(secret),label+' '+value+' → '+JSON.stringify(h.fields));
    assert.ok(!Object.values(h.fields).includes(value),value);
  }
});
test('H1 Utkastets egna lager stoppar värden även om fälten är manipulerade',()=>{
  for(const value of groupings){
    const text=ui.cancellationText('Studio '+value,{Kundnummer:value,Medlemsnummer:'M-77'});
    for(const secret of [card,person])assert.ok(!digits(text).includes(secret),value);
    assert.match(text,/Medlemsnummer: M-77/);
  }
  assert.ok(!digits(ui.safeText('Hej 4111-11111111-1111 och 811228-9874')).includes('4111'));
});
test('H1 Slumpade grupperingar når varken fält, banktext eller utkast',()=>{
  let seed=20261222;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const seps=['-',' ','.','/','_','–',' - ','--'];
  for(let i=0;i<4000;i++){
    const secret=i%2?card:person,one=rnd()<.6?seps[Math.floor(rnd()*8)]:null;
    let s=rnd()<.5?'DEMO-':'';
    for(let j=0;j<secret.length;j++){s+=secret[j];if(j<secret.length-1&&rnd()<.3)s+=one??seps[Math.floor(rnd()*8)]}
    for(const out of [ui.safeDescription('Studio '+s+' slut'),ui.safeText('Hej '+s+' slut'),ui.safeText('Kundnummer: '+s)])
      assert.ok(!digits(out).includes(secret),s+' → '+out);
  }
});
test('H1 Vanliga identifierare bevaras',()=>{
  for(const value of ['C-129','TEST-A','100-2003-4455','AV2026-00123','INV-20261222'])assert.equal(read('Kundnummer: '+value).fields.Kundnummer,value);
});
test('H2 Bankdelen har ett eget filter som inte beror på e-postmodulen',()=>{
  const inline=source('index.html').split('<script>')[1].split('</script>')[0];
  const block=s=>s.slice(s.indexOf('// <shield>'),s.indexOf('// </shield>'));
  assert.ok(block(inline).length>2000);
  assert.equal(block(inline),block(source('shield.js')));
  assert.doesNotMatch(inline,/typeof safeDescription/);
});
async function revoke(fetch,account){const s=worker(fetch,account,false);await s.send({type:'revoke'});return s}
test('H3 Nätfel och token som hinner gå ut blir aldrig bekräftad återkallelse',async()=>{
  const late=await revoke(async()=>{await new Promise(r=>setTimeout(r,80));throw new TypeError('nät')},"{provider:'gmail',name:'a',token:'syntet',expires:Date.now()+50}");
  assert.equal(late.last().type,'revoked');assert.equal(late.last().result,'unknown');
  const rejected=await revoke(async u=>String(u).includes('revoke')?Promise.reject(new TypeError('CORS')):{ok:false,status:401,json:async()=>({}),headers:{get:()=>null}});
  assert.equal(rejected.last().result,'unknown');
});
test('H3 Endast läsbart framgångssvar bekräftar, ogiltig token redovisas separat, allt rensas',async()=>{
  const reply=(ok,status,data={})=>async()=>({ok,status,json:async()=>data});
  for(const [fetch,expected] of [[reply(true,200),'confirmed'],[reply(false,400,{error:'invalid_token'}),'invalid'],[reply(false,400,{error:'invalid_request'}),'unknown'],
    [reply(false,503),'unknown'],[reply(false,0),'unknown']]){
    const s=worker(fetch,undefined,false);
    vm.runInNewContext("summaries.set('a',null)",s.env);
    await s.send({type:'revoke'});
    assert.equal(s.last().result,expected);
    assert.equal(vm.runInNewContext('summaries.size+screened.size+(account?1:0)',s.env),0);
  }
});
test('M1 Koder och kontoetiketter i mappnamn, banktext och mejl',()=>{
  const folder=read('',{folder:'Inkorg / OTP: 000000'}).folder;
  assert.doesNotMatch(folder,/000000/);assert.match(folder,/Inkorg/);
  for(const value of ['Verifieringskod: 000000','Konto: 1234-1234567','Konto 1234 1234567','Bankkonto 12341234567','Kontonr. 1234,123 456 7','PIN-kod 0000','Pinkod: 0000','Aktiveringskod 000000',
    'Lösen: DEMO','Lösenordet är DEMO','Clearing 1234 konto 1234567','Account no 1234-1234567','Personnr 811228-0000'])
    assert.doesNotMatch(ui.safeDescription('Studio '+value),/0000|1234567|123 456 7|DEMO/,value);
  assert.match(ui.safeDescription('Studio Konto: 1234-1234567'),/^Studio/);
  for(const text of ['Lösenord är DEMO','Ditt lösenord är: DEMO','Lösenordet blir DEMO1','Your password is DEMO','Din kod är 123456','Verifieringskod: AB12CD','Engångskod\n123456','Pinkod 1234','Aktiveringskod: 998877'])
    assert.equal(read(text),undefined,text);
  for(const text of ['Lösenordet är personligt','Rabattkod: SOMMAR10','Du får aldrig en engångskod av oss\nOrder 123456'])assert.equal(read(text)?.kind,'Abonnemang',text);
});
test('M1 Resultatet städas en sista gång innan det lämnar arbetaren och när det tas emot',()=>{
  const bad={service:'Studio '+card,domain:'x'+card+'.invalid',folder:'PIN: 1234',provider:'p',fields:{Kundnummer:card,Medlemsnummer:'M-7'}};
  for(const clean of [w.cleanHit,ui.cleanHit]){
    const h=clean(structuredClone(bad));
    assert.ok(!digits(JSON.stringify(h)).includes(card));assert.equal(JSON.stringify(h.fields),'{"Medlemsnummer":"M-7"}');assert.doesNotMatch(h.folder,/1234/);
  }
});
const now=Date.now();
const entry=(account,extra)=>({account,h:Object.assign(read(extra),{time:now,day:Math.floor(now/86400000)})});
const groups=items=>[...ui.groupSubscriptions(items).values()];
test('M2 Svagt underlag slår inte ihop två konton',()=>{
  assert.equal(groups([entry('a','Avtalsnummer: TEST-A\nOrdernummer: TEST-ALFA'),entry('b','Ordernummer: TEST-BETA')]).length,2);
  assert.equal(groups([entry('a','Avtalsnummer: TEST-A'),entry('b')]).length,2);
  assert.equal(groups([entry('a'),entry('b')]).length,2);
  assert.equal(groups([entry('a','Ordernummer: TEST-ALFA\nTransaktionsnummer: TRANS-1'),entry('b','Ordernummer: TEST-ALFA\nTransaktionsnummer: TRANS-2')]).length,2);
});
test('M2 Gemensam stark identifierare slår ihop, även kedjat',()=>{
  assert.equal(groups([entry('a','Avtalsnummer: TEST-A'),entry('b','Avtalsnummer: TEST-A')]).length,1);
  assert.equal(groups([entry('a','Avtalsnummer: TEST-A\nOrdernummer: TEST-ALFA'),entry('b','Ordernummer: TEST-ALFA')]).length,1);
  assert.equal(groups([entry('a'),entry('a')]).length,1);
});
test('M2 Osäker kopia visas separat och räknas inte två gånger',()=>{
  const {groups:g}=ui.reconcile([entry('a'),entry('b')],[],Math.floor(now/86400000));
  const list=[...g.values()];
  assert.equal(list.length,2);
  assert.equal(list.filter(x=>x.twin).length,1);
  assert.ok(list.find(x=>x.twin).twin==='a'||list.find(x=>x.twin).twin==='b');
});
function box(mails,calls){
  return async u=>{
    const p=u.pathname;
    if(p.endsWith('/labels'))return ok({labels:[]});
    if(p.endsWith('/history'))return ok({historyId:'2'});
    if(p.endsWith('/messages')){
      const wide=u.searchParams.get('q').includes('abonnemang');
      return ok({messages:Object.keys(mails).filter(id=>!wide||mails[id].wide).map(id=>({id}))});
    }
    const id=p.split('/').at(-1),m=mails[id],format=u.searchParams.get('format');calls.push(id+':'+format);
    const headers=[{name:'From',value:m.from||'info@studio.invalid'},{name:'Subject',value:m.subject||''}];
    return ok({internalDate:Date.now(),labelIds:['INBOX'],snippet:m.snippet,payload:format==='full'?{mimeType:'text/plain',headers,body:{data:encode(m.body)}}:{headers}});
  };
}
const search=(mode,over={})=>({type:'search',mode,from:0,parallel:2,...over});
test('M3 Avkortat mejl märks och blir aldrig fullständigt negativt',async()=>{
  // Betalningstexten ligger mitt i, utanför både början och slutet som analyseras.
  const calls=[],s=worker(box({a:{body:'x '.repeat(35000)+'\n'+paid+'\n'+'y '.repeat(35000)}},calls));
  for(let i=0;i<2;i++){
    await s.send(search('full'));
    assert.equal(s.last().type,'done');assert.equal(s.last().limited,1,'körning '+i);
  }
  assert.equal(vm.runInNewContext("summaries.has('a')",s.env),false);
});
test('M3 Slutet av ett långt mejl analyseras och träffen märks som begränsad',async()=>{
  const s=worker(box({a:{body:'x'.repeat(80005)+'\n'+paid}},[]));
  await s.send(search('full'));
  const hit=s.events.find(e=>e.type==='hit')?.hit;
  assert.equal(hit?.kind,'Abonnemang');assert.equal(hit.limited,true);assert.equal(s.last().limited,1);
});
test('M3 Alla gränser i MIME-tolkningen märks',()=>{
  const limited=part=>{const f={};w.gmailBody(part,0,f);return !!f.limited};
  const text=(n,type='text/plain')=>({mimeType:type,body:{data:encode('a'.repeat(n))}});
  assert.equal(limited(text(1000)),false);
  assert.equal(limited(text(200000)),true);
  assert.equal(limited({mimeType:'multipart/mixed',parts:Array.from({length:101},()=>text(1))}),true);
  assert.equal(limited({mimeType:'multipart/mixed',parts:Array.from({length:9},()=>text(60000))}),true);
  let deep=text(5);for(let i=0;i<14;i++)deep={mimeType:'multipart/mixed',parts:[deep]};
  assert.equal(limited(deep),true);
});
const plainReport={snippet:'Rapport från veckan med lite allmän information',body:'Rapport från veckan med lite allmän information.\n'+paid};
test('M4 Tidigare bortval omprövas när domänen får stöd i en senare sökning',async()=>{
  const mails={a:plainReport},calls=[],s=worker(box(mails,calls));
  await s.send(search('smart'));
  assert.deepEqual(calls,['a:metadata']);
  mails.b={wide:true,subject:'Kvitto',body:paid};calls.length=0;
  await s.send(search('smart'));
  assert.deepEqual(calls.sort(),['a:full','b:full']);
  assert.equal(s.last().count,2);assert.equal(s.last().screened,0);
});
test('M4 Domänstöd från återanvända träffar och från senare mejl i samma körning',async()=>{
  let calls=[],s=worker(box({b:{wide:true,subject:'Kvitto',body:paid}},calls));
  await s.send(search('fast'));
  s.env.fetch=box({a:plainReport,b:{wide:true,subject:'Kvitto',body:paid}},calls);calls.length=0;
  await s.send(search('smart'));
  assert.ok(calls.includes('a:full'));
  calls=[];s=worker(box({a:plainReport,b:{subject:'Kvitto',snippet:'Tack för din betalning av abonnemanget',body:paid}},calls));
  await s.send(search('smart',{parallel:1}));
  assert.ok(calls.includes('a:full'),calls.join());assert.equal(s.last().count,2);assert.equal(s.last().type,'done');
});
test('M5 Reklam i sidfoten döljer inte en verklig förnyelse och ändrar inte kostnaden',()=>{
  for(const foot of ['Skaffa ett kreditkort idag','Ansök om lån upp till 500 000 kr','Behöver du låna pengar?','Kreditkort med årsavgift 295 kr, ansök nu','Dela upp betalningen med delbetalning',
    'Bli medlem i vår kundklubb','Du kan också göra ett engångsköp','Gratis medlemskap i vårt bonusprogram, gå med nu','Låna från 1 000 kr till låg ränta']){
    const h=read(foot);
    assert.equal(h.kind,'Abonnemang',foot+' → '+h.kind);assert.ok(ui.mayDraft(h),foot);
    assert.equal(h.fee?.cents,12900,foot);assert.equal(h.fee.factor,12);
  }
});
test('M5 Verklig kredit, avbetalning och ren reklam blir inte abonnemang',()=>{
  const kind=body=>read('',{body}).kind;
  assert.equal(kind('Ditt lån har debiterats 1 290 kr per månad. Kvarvarande skuld 50 000 kr'),'Kredit');
  assert.equal(kind(paid+'\nDin kreditgräns är 10 000 kr och din skuld är 4 000 kr'),'Kredit');
  assert.equal(kind('Din prenumeration. Avbetalning 90 kr'),'Avbetalning');
  assert.notEqual(kind('Skaffa ett kreditkort idag. Månadsavgift 45 kr'),'Abonnemang');
  assert.notEqual(kind('Skaffa Premium för 99 kr per månad. Ansök om lån'),'Abonnemang');
});
test('M6 Sessionsval lämnas utanför det bankminnet sparar',()=>{
  const s=source('email.js');
  assert.match(s,/Spara även i bankminnet/);
  assert.equal(JSON.stringify(ui.persistedChoice({name:'Studio',kind:'Sannolikt',account:'a@example.invalid'})),undefined);
  assert.equal(JSON.stringify(ui.persistedChoice({name:'Studio',kind:'Sannolikt',account:'a@example.invalid',persist:true})),'{"name":"Studio","kind":"Sannolikt"}');
});
test('M7 Kontroller utan belägg blir inte verifierade',()=>{
  const s=ui.securityStates;
  assert.equal(ui.networkVerdict({resolved:false,violation:false}),s.unknown);
  assert.equal(ui.networkVerdict({resolved:false,violation:true}),s.verified);
  assert.equal(ui.networkVerdict({resolved:true,violation:true}),s.failed);
  const files={'index.html':'A','email.js':'B'};
  assert.equal(ui.cacheVerdict(files,{}),s.failed);
  assert.equal(ui.cacheVerdict(files,{'index.html':'A'}),s.failed);
  assert.equal(ui.cacheVerdict(files,{'index.html':'A','email.js':'X'}),s.failed);
  assert.equal(ui.cacheVerdict(files,{...files,'extra.js':'C'}),s.failed);
  assert.equal(ui.cacheVerdict(null,files),s.unknown);
  assert.equal(ui.cacheVerdict(files,files),s.verified);
});
for(const [name,cost] of [['lätta',()=>20],['fullständiga',()=>60],['blandade',i=>i%2?60:20],['blandade med listor',i=>[5,20,60,2][i%4]]])
  test('L1 Kvottakt per rullande minut, '+name+' anrop',()=>{
    const env={};vm.runInNewContext(source('mail-queue.js'),env);
    let t=0,timer;const live=new Map(),used=[];let peakFull=0,peak=0;
    const q=env.createMailQueue(()=>t,(fn,ms)=>timer={fn,ms},()=>timer=null);
    const owner={worker:{postMessage({id}){live.set(id,t+800);used.push([t,cost(id)]);peak=Math.max(peak,live.size);
      peakFull=Math.max(peakFull,[...live.keys()].filter(i=>cost(i)===60).length)}}};
    for(let id=0;id<900;id++)q.handle(owner,{type:'enqueue',id,cost:cost(id),parallel:true});
    while(used.length<900||live.size){
      const due=Math.min(...live.values()),tick=timer?t+timer.ms:Infinity;
      if(due<=tick){t=due;for(const [id,at] of live)if(at<=t){live.delete(id);q.handle(owner,{type:'release',id,success:true})}}
      else{t=tick;const f=timer.fn;timer=null;f()}
    }
    let max=0;
    for(let i=0,j=0,sum=0;i<used.length;i++){while(j<used.length&&used[j][0]<used[i][0]+60000)sum+=used[j++][1];max=Math.max(max,sum);sum-=used[i][1]}
    assert.ok(max<=6000,name+' '+max);assert.ok(peak<=4);assert.ok(peakFull<=(name==='fullständiga'?2:4));
  });
test('Flera flikar: spärrad kö släpper bara inloggning tills fliken får turen',()=>{
  const env={};vm.runInNewContext(source('mail-queue.js'),env);
  let t=0,timer;const served=[];
  const q=env.createMailQueue(()=>t,(fn,ms)=>timer={fn,ms},()=>timer=null);
  const owner={worker:{postMessage({id}){served.push(id);q.handle(owner,{type:'release',id,success:true})}}};
  q.hold(Infinity);
  q.handle(owner,{type:'enqueue',id:'list',cost:5});q.handle(owner,{type:'enqueue',id:'mejl',cost:60});
  assert.deepEqual(served,[]);
  q.hold(5000);
  while(timer&&served.length<2){t+=timer.ms;const f=timer.fn;timer=null;f()}
  assert.deepEqual(served,['list','mejl']);assert.ok(t>=5000);
});
