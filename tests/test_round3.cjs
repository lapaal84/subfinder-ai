'use strict';
// Regressionstester för Codex slutgranskning, fynd A–F. Endast syntetiska värden.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ui={URL};vm.runInNewContext(source('email.js'),ui);
const encode=t=>Buffer.from(t).toString('base64url');
const ok=data=>({ok:true,json:async()=>data});
function worker(fetch=async()=>assert.fail('oväntat anrop')){
  const events=[];
  const env={self:{location:{href:'https://example.invalid/'}},URL,URLSearchParams,atob,TextDecoder,AbortController,fetch,clearTimeout,
    setTimeout:(fn,ms)=>{const t=setTimeout(fn,ms<30000?Math.min(ms,1):ms);if(ms>=30000)t.unref();return t},
    postMessage(d){if(d.type==='enqueue')queueMicrotask(()=>send({...d,type:'permit'}));else if(d.type!=='release')events.push(d)}};
  vm.runInNewContext(source('mail-worker.js'),env);
  vm.runInNewContext("account={provider:'gmail',name:'a',token:'syntet',expires:Date.now()+3600000}",env);
  const send=data=>env.self.onmessage({data});
  return {env,events,send,last:()=>events.at(-1)};
}
const w=worker().env,now=Date.now(),today=Math.floor(now/86400000);
const paid='Ditt abonnemang har förnyats. Debiterat 129 kr per månad.';
const read=(extra='',body=paid)=>w.reviewMessage({date:now,subject:'Kvitto',sender:'info@spotify.com',folder:'Inkorg',body:body+(extra&&'\n'+extra)});
const entry=(account,extra='',over={})=>({account,h:Object.assign(read(extra),over)});
const permutations=list=>list.length<2?[list]:list.flatMap((x,i)=>permutations([...list.slice(0,i),...list.slice(i+1)]).map(rest=>[x,...rest]));
const digits=s=>String(s).replace(/\D/g,'');
const card='4111111111111111';

// ---- A ----
const cards=['4111 1111 1111 1111','4111\u00a01111\u00a01111\u00a01111','4111\u202f1111\u202f1111\u202f1111','4111\u20091111\u20091111\u20091111','4111\u20111111\u20111111\u20111111','4111\t1111\t1111\t1111',
  '4111\n1111\n1111\n1111','4111\u20281111\u20281111\u20281111','4111*1111*1111*1111','4111|1111|1111|1111','4111, 1111, 1111, 1111','4111\u200b1111\ufeff1111\u20601111','4111\ufe0f1111\u061c1111\u115f1111',
  '４１１１ １１１１ １１１１ １１１１','٤١١١ ١١١١ ١١١١ ١١١١','४१११११११११११११११','𝟒𝟏𝟏𝟏 𝟏𝟏𝟏𝟏 𝟏𝟏𝟏𝟏 𝟏𝟏𝟏𝟏'];
const ascii=s=>String(s).normalize('NFKC').replace(/\p{Nd}/gu,c=>{let z=c.codePointAt(0);while(z>0&&/\p{Nd}/u.test(String.fromCodePoint(z-1))&&c.codePointAt(0)-z<9)z--;return String(c.codePointAt(0)-z)});
test('A Kortnummer stoppas oavsett Unicode-form, blanksteg, tabb och radbrytning',()=>{
  for(const value of cards)for(const text of ['Referens '+value,'Hej,\n'+value+'\nTack','Kundnummer: '+value])
    assert.ok(!digits(ascii(ui.safeText(text))).includes(card),JSON.stringify(text)+' → '+JSON.stringify(ui.safeText(text)));
});
const secrets=['Verifieringskod: 123456','Verifieringskod:\u00a0123\u00a0456','Verifieringskod\n123456','Min engångskod är 123456','Koden jag fick är 123456','Kod: 998877','Security code 123','CVV: 123','CVC 4567','PIN-kod = 1234','Återställningskod: ABCD-EFGH',
  'OTP 12 34 56','Your verification code is 445566','Lösenord: EXEMPEL','Lösenord:\u00a0EXEMPEL','Lösenord:\nEXEMPEL','Lo\u0308senord: EXEMPEL','Lösen\u00adord: EXEMPEL','Lösenord = exempel','Lösenord - EXEMPEL','Lösenordet är EXEMPEL','Lösenord EXEMPEL1','Lösenord "exempel"',
  'password: EXEMPEL','Password is EXEMPEL','Mitt lösenord är EXEMPEL och kundnumret 55','pwd=EXEMPEL','Lösenord för kontot: EXEMPEL','Lösenordet till appen är EXEMPEL','API-nyckel: EXEMPEL','Access token: EXEMPEL'];
test('A Uttryckliga lösenord och koder tas bort ur sluttexten',()=>{
  for(const secret of secrets){
    const out=ui.safeText('Hej,\n'+secret+'\nMed vänlig hälsning');
    assert.doesNotMatch(out,/EXEMPEL|"exempel"|= exempel|ABCD-EFGH/,secret+' → '+out);
    assert.doesNotMatch(digits(ascii(out)),/123456|998877|123|4567|1234|445566/,secret+' → '+out);
    assert.match(out,/Hej,/);assert.match(out,/Med vänlig hälsning/);
  }
});
const legit=['Kundnummer: C-129','Kundnummer: 10293847','Ordernummer: 100-2003-4455','Prenumerationsnummer: AV2026-00123','Jag har glömt mitt lösenord.','Hur gör jag för lösenordsåterställning?','Fråga om lösenordsåterställning: hur gör jag?',
  'Skicka en länk för att återställa lösenordet: https://example.invalid/reset','Mitt lösenord fungerar inte längre.','Mitt lösenord är borttappat.','Lösenord: glömt','Jag har glömt mitt lösenord, ordernummer: 10293','Mitt lösenord till appen är borttappat.','Jag har inte fått någon verifieringskod.','Rabattkod: SOMMAR10','Uppsägning till 2026-12-31, belopp 1 299,00 kr',
  'Ring mig på 08-123 45 67','Postadress 123 45 Teststad'];
test('A Legitima kundnummer och texter om lösenordsåterställning bevaras',()=>{
  for(const text of legit){assert.equal(ui.safeText(text),text);assert.equal(ui.checkText?.(text).found,false,text)}
});
test('A Slutkontrollen anger att något hittades och är stabil vid upprepning',()=>{
  for(const text of [...cards.map(c=>'Ref '+c),...secrets]){
    const r=ui.checkText(text);
    assert.equal(r.found,true,text);
    assert.equal(ui.checkText(r.text).found,false,'maskerad text ska gå att kopiera: '+r.text);
  }
  const draft=ui.cancellationText('Studio',{Kundnummer:'C-129'});
  assert.equal(ui.checkText(draft).found,false);
});

// ---- B ----
const count=items=>ui.groupSubscriptions(items).size;
test('B Samma värde med olika identifierartyp är inte samma avtal',()=>{
  const types=['Avtalsnummer','Prenumerationsnummer','Medlemsnummer'];
  for(const x of types)for(const y of types){
    const make=()=>[entry('a',x+': ABCDE'),entry('b',y+': ABCDE')];
    for(const items of permutations(make()))assert.equal(count(items),x===y?1:2,x+'/'+y);
  }
  assert.equal(count([entry('a','Avtalsnummer: ABCDE'),entry('a','Prenumerationsnummer: ABCDE')]),2);
});
test('B Motstridiga registrerade adresser stoppar även vid samma avtalsnummer',()=>{
  const a=()=>entry('a','Avtalsnummer: ABCDE\nRegistrerad e-post: en@example.invalid'),b=()=>entry('b','Avtalsnummer: ABCDE\nRegistrerad e-post: tva@example.invalid');
  const c=()=>entry('c','Avtalsnummer: ABCDE');
  for(const items of permutations([a(),b()]))assert.equal(count(items),2);
  // En tredje brevlåda utan adress kan höra till vilken som helst och ska inte välja sida.
  for(const items of permutations([a(),b(),c()]))assert.equal(count(items),3);
  assert.equal(count([a(),entry('b','Avtalsnummer: ABCDE\nRegistrerad e-post: EN@example.invalid')]),1);
  assert.equal(count([a(),c()]),1);
  // Adressbyte i samma brevlåda är fortfarande samma avtal.
  assert.equal(count([a(),entry('a','Avtalsnummer: ABCDE\nRegistrerad e-post: ny@example.invalid')]),1);
});
test('B Fler konflikter, kedjor och tjänster',()=>{
  assert.equal(count([entry('a','Avtalsnummer: ABCDE'),entry('b','Avtalsnummer: FGHIJ')]),2);
  assert.equal(count([entry('a','Avtalsnummer: ABCDE\nMedlemsnummer: MED-1'),entry('b','Avtalsnummer: ABCDE\nMedlemsnummer: MED-2')]),2);
  assert.equal(count([entry('a','Avtalsnummer: ABCDE'),entry('b','Avtalsnummer: ABCDE',{service:'Annan'})]),2);
  // Två avtal i ett konto och ett kvitto i ett annat som pekar på båda via order respektive avtal.
  for(const items of permutations([entry('a','Avtalsnummer: ABCDE\nOrdernummer: ORD-11111'),entry('a','Avtalsnummer: FGHIJ\nOrdernummer: ORD-22222'),entry('b','Avtalsnummer: ABCDE\nOrdernummer: ORD-22222')]))
    assert.ok(count(items)>=2);
  for(const items of permutations([entry('a','Avtalsnummer: ABCDE\nOrdernummer: ORD-11111'),entry('b','Ordernummer: ORD-11111')]))assert.equal(count(items),1);
});
test('B Gruppnycklar är stabila oavsett ordning och unika per kort',()=>{
  const make=()=>[entry('a','Avtalsnummer: ABCDE\nRegistrerad e-post: en@example.invalid'),entry('b','Avtalsnummer: ABCDE\nRegistrerad e-post: tva@example.invalid'),entry('c','Prenumerationsnummer: ABCDE'),entry('d')];
  const keys=permutations(make()).map(items=>JSON.stringify([...ui.groupSubscriptions(items).keys()].sort()));
  assert.equal(new Set(keys).size,1);assert.equal(JSON.parse(keys[0]).length,4);
});
test('B Utkast får bara kundfält från det egna kortet',()=>{
  const g=[...ui.groupSubscriptions([entry('a','Avtalsnummer: ABCDE\nKundnummer: KUND-A'),entry('b','Prenumerationsnummer: ABCDE\nKundnummer: KUND-B')]).values()];
  for(const group of g){const own=group.entries[0].account==='a'?'KUND-A':'KUND-B';assert.equal(ui.draftFields(group.entries,group.entries[0].account).Kundnummer,own);assert.equal(group.entries.length,1)}
});

// ---- E ----
const sum=(items,series=[],choices)=>{let n=0;const r=ui.reconcile(items,series,today,choices);for(const g of r.groups.values())n+=g.result?.annual||0;for(const c of r.unmatched)if(c.countInOverview)n+=c.annual;return n};
const year=154800;
const scenarios={
  'Codex tre kandidater':[[['a'],['b','Avtalsnummer: ABCDE'],['c','Avtalsnummer: FGHIJ']],2],
  'två styrkta':[[['a','Avtalsnummer: ABCDE'],['b','Avtalsnummer: FGHIJ']],2],
  'två okända':[[['a'],['b']],1],
  'fyra okända':[[['a'],['b'],['c'],['d']],1],
  'tre styrkta och två okända':[[['a','Avtalsnummer: ABCDE'],['b','Avtalsnummer: FGHIJ'],['c','Avtalsnummer: KLMNO'],['d'],['e']],3],
  'två styrkta i samma konto och ett okänt där':[[['a','Avtalsnummer: ABCDE'],['a','Avtalsnummer: FGHIJ'],['a']],2],
  'samma avtal i två konton':[[['a','Avtalsnummer: ABCDE'],['b','Avtalsnummer: ABCDE'],['c']],1],
  'olika registrerade adresser':[[['a','Avtalsnummer: ABCDE\nRegistrerad e-post: en@example.invalid'],['b','Avtalsnummer: ABCDE\nRegistrerad e-post: tva@example.invalid'],['c','Avtalsnummer: ABCDE']],2],
  'samma värde olika typ är osäkert':[[['a','Avtalsnummer: ABCDE'],['b','Prenumerationsnummer: ABCDE']],1]
};
for(const [name,[parts,expected]] of Object.entries(scenarios))test('E Summan är oberoende av ordningen · '+name,()=>{
  for(const order of permutations(parts))assert.equal(sum(order.map(p=>entry(...p))),expected*year,order.map(p=>p.join(' ')).join(' | '));
});
const keyOf=(items,account)=>[...ui.reconcile(items,[],today).groups].find(([,g])=>g.entries.some(e=>e.account===account))[0];
test('E Bekräftelse, döljning och återställning ger samma summa i alla ordningar',()=>{
  const parts=[['a'],['b','Avtalsnummer: ABCDE'],['c','Avtalsnummer: FGHIJ']];
  for(const order of permutations(parts)){
    const make=()=>order.map(p=>entry(...p)),a=keyOf(make(),'a'),b=keyOf(make(),'b');
    assert.equal(sum(make(),[],new Map([[a,'Aktivt']])),3*year,'bekräftad');
    assert.equal(sum(make(),[],new Map([[a,'Dolt']])),2*year,'okänd dold');
    assert.equal(sum(make(),[],new Map()),2*year,'återställd');
    const hidden=ui.reconcile(make(),[],today,new Map([[b,'Dolt']])).groups;
    assert.equal(hidden.get(b).result.annual,0);assert.ok([...hidden.values()].reduce((n,g)=>n+g.result.annual,0)>=year);
  }
  for(const order of permutations([['a'],['b']])){
    const make=()=>order.map(p=>entry(...p));
    for(const account of ['a','b'])assert.equal(sum(make(),[],new Map([[keyOf(make(),account),'Dolt']])),year,'den kvarvarande räknas');
    assert.equal(sum(make(),[],new Map([[keyOf(make(),'a'),'Avslutat']])),0,'avslutat avtal återuppstår inte genom en osäker kopia');
  }
});
const series=(k='spotify',a=12900,extra={})=>{const g=[60,30,0].map(x=>({t:today-x,a,n:k}));return {k,g,last:g[2],rate:12,annual:a*12,period:'Månadsvis',next:'',reliable:true,include:true,initial:true,category:0,old:false,...extra}};
test('E En oklar bankserie kan inte dölja flera styrkta avtal',()=>{
  const parts=[['a','Avtalsnummer: ABCDE'],['b','Avtalsnummer: FGHIJ'],['c']];
  for(const order of permutations(parts))assert.equal(sum(order.map(p=>entry(...p)),[series()]),2*year);
  assert.equal(sum([entry('a','Avtalsnummer: ABCDE')],[series()]),year);
  assert.equal(sum([entry('a'),entry('b')],[series()]),year);
  assert.equal(sum([],[series()]),year);
});
test('E Osäkra belopp redovisas separat från styrkta',()=>{
  const {groups}=ui.reconcile([entry('a'),entry('b','Avtalsnummer: ABCDE'),entry('c','Avtalsnummer: FGHIJ')],[],today);
  const list=[...groups.values()];
  assert.deepEqual(list.map(g=>[g.entries[0].account,g.result.annual,g.uncertainAnnual||0]).sort(),[['a',0,year],['b',year,0],['c',year,0]]);
});

// ---- C ----
const search={type:'search',mode:'full',from:0,parallel:2};
function box(payload,snippet='Rapport',calls=[]){
  return async u=>{
    const p=u.pathname;
    if(p.endsWith('/labels'))return ok({labels:[]});
    if(p.endsWith('/history'))return ok({historyId:'2'});
    if(p.endsWith('/messages'))return ok({messages:[{id:'m'}]});
    calls.push(p.split('/me/')[1]);
    return ok({internalDate:now,labelIds:['INBOX'],snippet,payload:{...payload,headers:[{name:'From',value:'info@studio.invalid'},...(payload.headers||[])]}});
  };
}
const text=(t,over={})=>({mimeType:'text/plain',body:{size:Buffer.byteLength(t),data:encode(t)},...over});
const missing=(type='text/plain',over={})=>({mimeType:type,filename:'',body:{size:300000,attachmentId:'synthetic'},...over});
const long='Vanlig text utan betalning. '.repeat(10);
const contents={
  'saknad textdel':[missing(),1],
  'saknad del utan ID men med storlek':[{mimeType:'text/plain',filename:'',body:{size:400}},1],
  'saknad HTML-del':[missing('text/html'),1],
  'saknad del i blandat mejl':[{mimeType:'multipart/mixed',parts:[text(long),missing()]},1],
  'båda alternativen saknas':[{mimeType:'multipart/alternative',parts:[missing(),missing('text/html')]},1],
  'kort text och saknad HTML':[{mimeType:'multipart/alternative',parts:[text('Se HTML'),missing('text/html')]},1],
  'kortare data än angiven storlek':[{mimeType:'text/plain',body:{size:9000,data:encode(long)}},1],
  'bara förhandsvisning':[{mimeType:'application/x-okand',body:{size:10}},1],
  'saknad text men fullständig HTML':[{mimeType:'multipart/alternative',parts:[missing(),{mimeType:'text/html',body:{data:encode('<p>'+long+'</p>')}}]},0],
  'fullständig text och saknad HTML':[{mimeType:'multipart/alternative',parts:[text(long),missing('text/html')]},0],
  'vanlig text':[text(long),0],
  'text med riktig bilaga':[{mimeType:'multipart/mixed',parts:[text(long),{mimeType:'application/pdf',filename:'a.pdf',body:{size:9,attachmentId:'x'}}]},0],
  'text med namngiven textbilaga':[{mimeType:'multipart/mixed',parts:[text(long),missing('text/plain',{filename:'logg.txt'})]},0],
  'text med bilaga utan namn':[{mimeType:'multipart/mixed',parts:[text(long),missing('text/plain',{headers:[{name:'Content-Disposition',value:'attachment'}]})]},0]
};
for(const [name,[payload,expected]] of Object.entries(contents))test('C Innehållsstatus · '+name,async()=>{
  const calls=[],s=worker(box(payload,'Rapport',calls));
  for(let i=0;i<2;i++){
    await s.send(search);
    assert.equal(s.last().type,'done');assert.equal(s.last().count,1);assert.equal(s.last().skipped,0);
    assert.equal(s.last().limited,expected,'körning '+(i+1));
  }
  if(expected)assert.equal(vm.runInNewContext("!summaries.has('m')||summaries.get('m')?.limited===true",s.env),true);
  assert.ok(!calls.some(c=>c.includes('attachments')),'bilagor hämtas aldrig');
});
test('C Tomt mejl utan förhandstext är fullständigt läst, träff ur förhandstext märks',async()=>{
  const empty=worker(box({mimeType:'text/plain',body:{size:0}},''));await empty.send(search);assert.equal(empty.last().limited,0);
  const s=worker(box(missing(),paid));await s.send(search);
  const hit=s.events.find(e=>e.type==='hit').hit;
  assert.equal(hit.limited,true);assert.equal(hit.content,'förhandsvisning');
});

// ---- D ----
const ads=['Upptäck våra kreditkort idag','Din förmån: kreditkort utan avgift','Skaffa ett kreditkort idag','Kreditkort med 0 kr i årsavgift första året','Månadens tips: lån till bra ränta','Lån på 100 000 kr utan säkerhet','Ditt nya kreditkort väntar','Nytt! Kreditgräns på 50 000 kr direkt',
  'Vår partner hjälper dig med privatlån','Samla poäng med vårt kreditkort','Ränta 4,95 %','Smidig delbetalning med Klarna','Delbetalning från 99 kr i månaden','Betala senare eller delbetala nästa köp','Kreditkortet med bäst cashback',
  'Discover our credit cards today','Your perk: a loan with low interest','Pay in 3 with our partner','Low interest loan of 5 000 SEK','Credit limit increases for members','Flexible instalments available','Välkommen till vår kundklubb','Bonuspoäng på alla köp','Presentkort som engångsköp i butiken','Byt elavtal och spara tid','Månadsavgift 0 kr på kreditkortet','Bolån från 3,9 % hos vår partner','Nu med räntefri kredit i 60 dagar','Låna 50 000 kr för 990 kr/mån','Hemförsäkring från 99 kr per månad','Hemförsäkring, månadsavgift 99 kr','Välj mellan 10 000 kr och 50 000 kr'];
test('D Reklam för kredit, lån, delbetalning och klubbar döljer inte förnyelsen',()=>{
  const subject=read();
  for(const ad of ads)for(const body of [paid+'\n'+ad,ad+'\n'+paid,paid+' '+ad+'.']){
    const h=read('',body);
    assert.equal(h.kind,'Abonnemang',body+' → '+h.kind);assert.ok(ui.mayDraft(h),body);
    assert.deepEqual([h.fee?.cents,h.fee?.factor,h.event],[12900,12,subject.event],body);
  }
});
test('D Engelska kvitton med reklam och kreditkort som betalsätt',()=>{
  const eng='Your subscription has renewed. Charged 129 SEK per month.';
  for(const ad of ['',...ads])assert.equal(read(ad,eng).kind,'Abonnemang',ad);
  for(const body of ['Ditt abonnemang har förnyats. 129 kr per månad har dragits från ditt kreditkort.','Your subscription has renewed. Charged 129 SEK per month to your credit card.','Ditt abonnemang har förnyats. Debiterat 129 kr per månad utan ränta.']){
    const h=read('',body);assert.equal(h.kind,'Abonnemang',body);assert.equal(h.fee?.cents,12900,body);
  }
});
test('D Verkliga krediter, lån och delbetalningar behåller sin klass',()=>{
  for(const [body,kind] of [
    ['Ditt lån har debiterats 1 290 kr per månad. Kvarvarande skuld 50 000 kr','Kredit'],
    [paid+'\nDin kreditgräns är 10 000 kr och din skuld är 4 000 kr','Kredit'],
    [paid+'\nAmortering på ditt lån har dragits med 2 000 kr','Kredit'],
    ['Medlemskap i lånekassan. Your loan payment of 900 SEK was charged. Your membership is active','Kredit'],
    ['Kreditgräns 9876 SEK. Månadsavgift','Kredit'],
    ['Kreditkortsfaktura. 1 290 kr har debiterats för ditt kreditkort','Kredit'],
    ['Din prenumeration. Avbetalning 90 kr','Avbetalning'],
    ['Ditt abonnemang på telefon har förnyats. Delbetalning 2 av 24 har dragits med 299 kr','Avbetalning'],
    ['Your subscription is active. Installment 2 of 6 charged 90 SEK','Avbetalning'],
    ['Din prenumeration debiterat 90 kr. Detta är ett engångsköp','Engångsköp']])assert.equal(read('',body).kind,kind,body);
});
test('D Ren reklam blir aldrig abonnemang',()=>{for(const ad of ads)assert.notEqual(read('',ad)?.kind,'Abonnemang',ad)});

// ---- F ----
function queue(){
  const env={};vm.runInNewContext(source('mail-queue.js'),env);
  const s={t:1e6,timer:null,served:[]};
  s.q=env.createMailQueue(()=>s.t,(fn,ms)=>s.timer={fn,at:s.t+ms},()=>s.timer=null);
  s.owner=()=>{const o={worker:{postMessage({id}){s.served.push([s.t,id]);s.q.handle(o,{type:'release',id,success:true})}}};return o};
  s.run=until=>{while(s.timer&&s.timer.at<=until){s.t=Math.max(s.t,s.timer.at);const f=s.timer.fn;s.timer=null;f()}s.t=Math.max(s.t,until)};
  return s;
}
test('F Liten förbrukning i en annan flik ger ingen väntetid',()=>{
  const s=queue(),o=s.owner();
  for(let i=0;i<5;i++)s.q.foreign(s.t-1000*i,60);
  s.q.handle(o,{type:'enqueue',id:'x',cost:60});s.run(s.t+100);
  assert.equal(s.served.length,1);
});
test('F Full förbrukning i en annan flik ger exakt den paus som behövs',()=>{
  const s=queue(),o=s.owner(),start=s.t;
  for(let i=0;i<100;i++)s.q.foreign(start-30000+i*100,60);
  s.q.handle(o,{type:'enqueue',id:'x',cost:60});s.run(start+29999);
  assert.equal(s.served.length,0);
  s.run(start+30001);assert.equal(s.served.length,1);
});
test('F Summan över flikar håller 6 000 enheter per rullande minut, även efter frånkoppling',()=>{
  const s=queue(),start=s.t,log=[];
  for(let i=0;i<70;i++){const t=start-50000+i*640;s.q.foreign(t,60);log.push([t,60])}
  const a=s.owner();
  for(let i=0;i<60;i++)s.q.handle(a,{type:'enqueue',id:i,cost:60});
  s.run(start+40000);s.q.remove(a);
  const b=s.owner();for(let i=100;i<220;i++)s.q.handle(b,{type:'enqueue',id:i,cost:60});
  s.run(start+400000);
  for(const [t] of s.served)log.push([t,60]);
  log.sort((x,y)=>x[0]-y[0]);
  for(let i=0;i<log.length;i++){let n=0;for(let j=i;j<log.length&&log[j][0]<log[i][0]+60000;j++)n+=60;assert.ok(n<=6000,String(n))}
  assert.ok(s.served.length>=120);
});
test('F Kön rapporterar faktisk användning, inte väntan',()=>{
  const s=queue(),o=s.owner(),used=[];s.q.onUse=(t,cost)=>used.push(cost);
  s.q.hold(Infinity);s.q.handle(o,{type:'enqueue',id:1,cost:60});s.run(s.t+90000);
  assert.deepEqual(used,[]);
  s.q.hold(0);s.run(s.t+10);assert.deepEqual(used,[60]);
});
test('A Alla kopieringsvägar i gränssnittet går genom slutkontrollen',()=>{
  const s=source('email.js');
  assert.equal((s.match(/clipboard\.writeText/g)||[]).length,1);
  // Alla redigerbara rutor skapas av den gemensamma funktionen.
  assert.equal((s.match(/el\('textarea'/g)||[]).length,1);
  assert.doesNotMatch(source('index.html').split('<script>')[1],/clipboard|textarea/);
  for(const kind of ['copy','cut','dragstart'])assert.ok(s.includes("'"+kind+"'"));
});
test('E Bankserie och styrkta avtal med olika priser, ordning och egna val',()=>{
  const parts=[['a','Avtalsnummer: ABCDE'],['b','Avtalsnummer: FGHIJ']];
  for(const order of permutations(parts)){
    const make=()=>order.map(p=>entry(...p)),b=keyOf(make(),'b');
    const r=ui.reconcile(make(),[series('spotify',14900)],today);
    assert.equal([...r.groups.values()].reduce((n,g)=>n+g.result.annual,0),2*year);assert.equal(r.unmatched[0].covered,true);
    // Döljs det ena avtalet finns ett avtal och en serie kvar. Då räknas betalningen en gång.
    assert.equal(sum(make(),[series()],new Map([[b,'Dolt']])),year);
    assert.equal(sum(make(),[series('spotify'),series('annan',5000)]),2*year+60000);
  }
});
