'use strict';
// Regressionstester för Codex fynd E4: prisändring och dubbelräkning. Endast syntetiska värden.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ui={URL};vm.runInNewContext(source('email.js'),ui);
const w={URL,TextDecoder,atob,self:{}};vm.runInNewContext(source('mail-worker.js'),w);
const now=Date.now(),today=Math.floor(now/86400000);
const A='Avtalsnummer: AVT-1001',B='Avtalsnummer: AVT-1002',a='konto-a@example.invalid',b='konto-b@example.invalid',d='konto-d@example.invalid';
const mail=(account,extra='',kr=145,age=0,sender='info@spotify.com')=>({account,h:w.reviewMessage({date:now-age*86400000,subject:'Kvitto',sender,folder:'Inkorg',
  body:'Ditt abonnemang har förnyats. Debiterat '+kr+' kr per månad.'+(extra&&'\n'+extra)})});
// Banktexten får samma nyckel som i bankdelen: gemener, utan skiljetecken.
const bank=(prices,text='SPOTIFY AVT-1001',over={})=>{
  const g=prices.map((kr,i)=>({t:today-30*(prices.length-1-i),a:kr*100,n:text})),last=g.at(-1);
  return {k:text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),g,last,rate:12,annual:last.a*12,period:'Månadsvis',next:'',reliable:true,include:true,initial:true,category:0,old:false,state:'auto',coverage:today,topic:'',...over};
};
const up=[145,145,145,145,155],down=[145,145,145,145,135],yes=(more={})=>({name:'',kind:'Sannolikt',account:'',...more});
const run=(items,rows,choices)=>ui.reconcile(items,rows.map(([c,m])=>ui.applyReview(c,m,today)),today,new Map(choices));
// Samma summering som översikten: mejlkort som inte är dolda eller avslutade, plus separata bankserier.
const sum=(r,choices=[])=>{
  const off=new Map(choices);let n=0;
  for(const [id,g] of r.groups)if(['Aktivt','Sannolikt'].includes(off.get(id)||g.result.status))n+=g.result.annual;
  for(const c of r.unmatched)if(c.countInOverview)n+=c.annual;
  return n/1200;
};
const total=(items,rows,choices=[])=>sum(run(items(),rows,choices),choices);
const id=(items,account)=>[...ui.reconcile(items(),[],today).groups].find(([,g])=>g.entries.some(e=>e.account===account))[0];
const link=(items,account)=>({id:id(items,account),accounts:[account]});
const every=(items,rows)=>[[items,rows],[()=>items().reverse(),rows],[items,rows.slice().reverse()],[()=>items().reverse(),rows.slice().reverse()]];
const same=(items,rows,want,label,choices)=>{for(const [i,r] of every(items,rows))assert.equal(total(i,r,choices),want,label)};

const one=()=>[mail(a,A)],plain=()=>[mail(a)];
const texts=['SPOTIFY AVT-1001','SPOTIFY','SPOTIFY avtal: AVT-1001'];
const confirmations={'inget val':undefined,'bekräftad':yes(),'bekräftad med konto':yes({account:a}),'bekräftad med namn':yes({name:'Spotify'}),'bekräftad med namn och konto':yes({name:'Spotify',account:a}),'bara konto':{name:'',kind:'',account:a}};
for(const [name,manual] of Object.entries(confirmations))test('E4 Prisändring räknas en gång · '+name,()=>{
  for(const text of texts)for(const items of [one,plain])for(const [prices,want] of [[up,155],[down,135],[[145,145,145,145,145],145],[[145,145,145,145,229],229],[[145,145,145,145,89],89],[[129,129,145,145,155],155]])
    same(items,[[bank(prices,text),manual]],want,text+' '+prices);
});
test('E4 Senaste styrkta pris: nyare kvitto går före ett äldre utdrag',()=>{
  const items=()=>[mail(a,A,155)],old=bank([145,145,145,145]);
  for(const x of old.g)x.t-=28;old.coverage=today-28;
  for(const m of [undefined,yes(),yes({account:a})])same(items,[[old,m]],155,'nyare kvitto');
  // Utdraget täcker kvittots dag men visar det gamla priset: banken avgör.
  const covered=bank([145,145,145,145]);for(const x of covered.g)x.t-=10;
  same(()=>[mail(a,A,155,9)],[[covered,undefined]],145,'täckt av utdraget');
  // Ett aviserat framtida pris är inte styrkt.
  const future=()=>[mail(a,A,155)];const h=future();h[0].h.fee.future=true;
  assert.equal(total(()=>h,[[bank([145,145,145,145]),undefined]]),145);
});
test('E4 Kvitto från före prisändringen',()=>{
  for(const age of [1,4,20,30])same(()=>[mail(a,A,145,age)],[[bank(up),yes({account:a})]],155,'ålder '+age);
});
test('E4 Uttryckligt separat abonnemang räknas för sig, oavsett pris',()=>{
  for(const [prices,want] of [[up,300],[down,280],[[145,145,145,145,145],290],[[99,99,99,99,99],244]])for(const kind of ['','Sannolikt'])
    same(one,[[bank(prices),yes({kind,link:'separat'})]],want,'separat '+prices);
  // Annat konto är ensamt inget val om ett eget avtal.
  same(one,[[bank(up),yes({account:b})]],155,'annat konto');
});
test('E4 Uttrycklig koppling till ett identifierat abonnemang',()=>{
  // Även när banktexten inte säger något om tjänsten.
  for(const text of ['SPOTIFY','XQ BETALNING 77'])for(const [prices,want] of [[up,155],[[99,99,99,99,99],99],[[155,155,155,155,155],155]])for(const kind of ['','Sannolikt'])
    same(one,[[bank(prices,text),yes({kind,link:link(one,a)})]],want,text+' '+prices);
  // En koppling till ett kort som inte längre finns faller tillbaka på automatisk bedömning.
  same(one,[[bank(up),yes({link:{id:'borta',accounts:[a]}})]],155,'saknat kort');
  // Två delserier av samma avtal räknas en gång, med den senaste.
  const old=bank([145,145,145,145],'SPOTIFY');for(const x of old.g)x.t-=30;
  same(one,[[old,yes({link:link(one,a)})],[bank([155,155,155],'SPOTIFY PREMIUM'),yes({link:link(one,a)})]],155,'två delar');
});
test('E4 Två avtal med samma pris där det ena har höjts',()=>{
  const two=()=>[mail(a,A),mail(b,B)];
  same(two,[[bank(up),undefined]],300,'referens');
  same(two,[[bank(up),yes()]],300,'referens bekräftad');
  same(two,[[bank(up,'SPOTIFY'),yes({account:a})]],300,'konto');
  same(two,[[bank(up,'SPOTIFY'),yes({account:b})]],300,'konto b');
  same(two,[[bank(up,'SPOTIFY'),yes({link:link(two,b)})]],300,'koppling');
  same(two,[[bank(up,'SPOTIFY'),yes({link:'separat'})]],445,'separat');
  // Utan uppgift om vilket avtal som betalas adderas aldrig bankserien.
  for(const m of [undefined,yes()])same(two,[[bank(up,'SPOTIFY'),m]],290,'okänt vilket');
  same(two,[[bank(up),yes()],[bank([145,145,145,145,165],'SPOTIFY AVT-1002'),yes()]],320,'båda höjda');
});
test('E4 Osäker kopia av ett avtal med ändrat pris räknas inte',()=>{
  const items=()=>[mail(a,A),mail(d)];
  for(const text of texts)for(const m of [undefined,yes({account:a}),yes({link:link(items,a)})]){
    if(text==='SPOTIFY'&&!m)continue;
    same(items,[[bank(up,text),m]],155,text);
    assert.equal(total(items,[[bank(up,text),m]],[[id(items,d),'Aktivt']]),300,text+' bekräftat');
  }
  same(items,[[bank(up,'XQ AVT-1001'),undefined]],155,'bara avtalsnummer i banktexten');
});
test('E4 Separata avtal med olika priser bevaras',()=>{
  const two=()=>[mail(a,A),mail(b,B)],bs=(p,m)=>[bank(Array(5).fill(p),'SPOTIFY',{part:p}),m];
  same(two,[bs(145),bs(99,{name:'',kind:'Möjligt'})],290,'obekräftad');
  same(two,[bs(145),bs(99,yes())],389,'Codex fall med bekräftelse');
  same(two,[bs(99,yes({link:'separat'}))],389,'uttryckligt');
  same(one,[bs(145),bs(155)],300,'två samtidiga bankserier');
  same(()=>[mail(a,A),mail(a,B,99)],[[bank(up),undefined],[bank([99,99,99,99,109],'SPOTIFY AVT-1002'),undefined]],264,'två avtal i samma konto');
  // Avvikande avtalsnummer i banktexten är aldrig samma avtal.
  const r=run(one(),[[bank(up,'SPOTIFY avtal: AVT-9999'),undefined]],[]);
  assert.ok(![...r.groups.values()].some(g=>g.bank));
  for(const p of [up,[145,145,145,145,145]])for(const m of [undefined,yes()])same(one,[[bank(p,'SPOTIFY AVT-1002'),m]],145+p.at(-1),'annat nummer i banktexten');
});
test('E4 Närliggande pris utan gemensam historik adderas bara efter uttryckligt val',()=>{
  const c=()=>bank([155,155,155,155,155],'SPOTIFY');
  for(const m of [undefined,yes()])same(one,[[c(),m]],155,'oklart');
  same(one,[[c(),yes({link:'separat'})]],300,'separat');
});
test('E4 Döljning, avslut och återställning',()=>{
  for(const m of [undefined,yes(),yes({account:a}),yes({link:link(one,a)})]){
    const x=id(one,a),rows=[[bank(up),m]];
    for(const choice of ['Dolt','Avslutat'])assert.equal(total(one,rows,[[x,choice]]),0,choice);
    assert.equal(total(one,rows,[[x,'Aktivt']]),155);assert.equal(total(one,rows),155);
  }
  // Dold eller avslutad bankserie: kvittot räknas ensamt. Återställd: en gång med senaste priset.
  for(const kind of ['Dolt','Avslutat'])for(const extra of [{},{account:a},{link:link(one,a)},{link:'separat'}])same(one,[[bank(up),yes({kind,...extra})]],145,kind);
  for(const state of ['hidden','ended'])same(one,[[bank(up,texts[0],{state}),undefined]],145,state);
  same(one,[[bank(up),undefined]],155,'återställt');
  // Separat val: ett avslutat mejlavtal tar inte bort bankserien.
  assert.equal(total(one,[[bank(up),yes({link:'separat'})]],[[id(one,a),'Avslutat']]),155);
});
test('E4 Förmedlad betalning med höjt pris räknas en gång',()=>{
  const items=()=>[mail(a,'Studio via CCBill\n'+A,145,0,'info@studio.invalid')];
  const c=()=>bank(up,'CCBill.com',{initial:false,include:false,category:1});
  for(const m of [yes(),yes({account:a}),yes({name:'Studio'}),yes({link:link(items,a)})])assert.ok(total(items,[[c(),m]])<=155,JSON.stringify(m)+total(items,[[c(),m]]));
  assert.equal(total(items,[[c(),yes({link:link(items,a)})]]),155);
});
test('E4 Förklaringen följer summan',()=>{
  const state=(rows,items=one)=>{const r=run(items(),rows,[]),g=[...r.groups.values()][0];return ui.costNote(g,g.result.annual,r.unmatched)};
  assert.match(state([[bank(up),yes({account:a})]]),/Räknas en gång · 155,00\skr per månad enligt senaste bankbetalningen/);
  assert.match(state([[bank([155,155,155,155,155],'SPOTIFY'),yes()]]),/Räknas redan via bankserien/);
  assert.match(state([[bank([99,99,99,99,99],'SPOTIFY'),yes()]]),/räknas också/);
  const two=()=>[mail(a,A),mail(b,B)];
  assert.match(state([[bank(up,'SPOTIFY'),yes()]],two),/Bankserien räknas inte en gång till/);
  const old=bank([145,145,145,145]);for(const x of old.g)x.t-=28;old.coverage=today-28;
  assert.match(state([[old,undefined]],()=>[mail(a,A,155)]),/Räknas en gång · 155,00\skr per månad enligt nyare kvitto/);
});
test('E4 Kopplingen till mejl sparas aldrig i bankminnet',()=>{
  assert.equal(JSON.stringify(ui.persistedChoice({name:'Studio',kind:'Sannolikt',account:a,link:link(one,a),persist:true})),'{"name":"Studio","kind":"Sannolikt"}');
});
