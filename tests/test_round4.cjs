'use strict';
// Regressionstester för Codex slutverifiering r3, avvikelserna i A, C, D och E. Endast syntetiska värden.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ui={URL};vm.runInNewContext(source('email.js'),ui);
const encode=(t,e)=>Buffer.from(t,e).toString('base64url');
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
const paid='Ditt abonnemang har förnyats. Debiterat 145 kr per månad.';
const read=body=>w.reviewMessage({date:now,subject:'Kvitto',sender:'info@spotify.com',folder:'Inkorg',body});
const permutations=list=>list.length<2?[list]:list.flatMap((x,i)=>permutations([...list.slice(0,i),...list.slice(i+1)]).map(rest=>[x,...rest]));

// ---- A ----
const words=['Nu','Lost','inte','Jag','för','har','Glömt','Saknas','Fel','not','No','required','how','Hur','kan','okänt','reset','Giltigt','http','https','borttaget','Hemligt'];
const shapes=[x=>x+'!2345',x=>x+'2345',x=>x+'.2345',x=>x+'-2345',x=>x+'?!',x=>x+' 2345',x=>x+' hund',x=>x+'_x',x=>x+'#',x=>'"'+x+'"',x=>x+':x',x=>x+','+x+'9',x=>x+' '+x+' '+x];
const labels=['Lösenord: ','Lösenord:','Lösenord:\u00a0','Lösenord:\n','Lösenord = ','Password: ','password=','Lösenord för kontot: ','Passphrase: ','PASSWORD : ','Lösen: ','Lösenord - ','Lösenord –\u202f'];
test('A Ett uttryckligt lösenordsfält är känsligt oberoende av innehållet',()=>{
  for(const label of labels)for(const word of words)for(const shape of shapes){
    const secret=shape(word),r=ui.checkText('Hej,\n'+label+secret+'\nMed vänlig hälsning');
    assert.equal(r.found,true,JSON.stringify(label+secret));
    assert.ok(!r.text.replace(/Hej,|Med vänlig hälsning/g,'').includes(secret),JSON.stringify(label+secret)+' → '+r.text);
    assert.match(r.text,/Hej,[\s\S]*Med vänlig hälsning/);
    assert.equal(ui.checkText(r.text).found,false,r.text);
  }
});
test('A Lösenord i löpande text stoppas även när det börjar med ett vanligt ord',()=>{
  for(const text of ['Lösenordet är Nu!2345','Mitt lösenord är inte!77','Lösenordet är nu Katt','Lösenordet är glömt2345','Password is Lost!2345','My password is not_x','Lösenordet är borttappat. Nya lösenordet är Katt','Mitt lösenord är ändrat till Katt','Password was changed to Kitten','Lösenord Nu!2345','Lösenord: [borttaget] Katt','Mitt lösenord är för#1','Mitt nya lösenord blev Katt','Lösenord: http://;Katt','Lösenord: https://Katt!77'])
    {const r=ui.checkText(text);assert.equal(r.found,true,text);assert.doesNotMatch(r.text,/2345|77|Katt|Kitten|not_x|för#1/,text+' → '+r.text)}
});
const legit=['Kundnummer: C-129','Kundnummer: 10293847','Medlemsnummer: Nu-2345','Jag har glömt mitt lösenord.','Lösenord: glömt','Lösenord: saknas.','Lösenord: jag har glömt det','Lösenord - hur gör jag för att byta?','Lösenord: hur återställer jag det?','Password: forgotten',
  'Mitt lösenord är inte giltigt längre.','Mitt lösenord är borttappat.','Lösenordet är felaktigt, vad gör jag?','Lösenordet är nu återställt.','Mitt lösenord är för gammalt.','My password is no longer valid.','My password is lost.','Lösenordet till appen är spärrat!','Lösenordet fungerar inte.',
  'Instruktion för lösenordsåterställning: klicka på länken','Länk för nytt lösenord: https://example.invalid/reset','Lösenordsåterställning: https://example.invalid/reset','Jag vill inte lämna ut mitt lösenord'];
test('A Kundnummer och hjälptexter om lösenord bevaras',()=>{
  for(const text of legit){const r=ui.checkText(text);assert.equal(r.found,false,text+' → '+r.text);assert.equal(r.text,text)}
});
test('A Mejl med lösenord som börjar med ett vanligt ord analyseras inte',()=>{
  for(const text of ['Lösenord är nu!2345','Lösenord: Nu!2345','Your password is not!77'])assert.equal(read(paid+'\n'+text),undefined,text);
  assert.equal(read(paid+'\nLösenordet är inte längre giltigt').kind,'Abonnemang');
});

// ---- D ----
const offers=['Your balance: 12 reward points.','Dela upp nästa köp! Delbetalning 80 kr per månad.','Dela upp nästa köp!\nDelbetalning 80 kr per månad.','Your balance: 1 250 points','Current balance: 45 stars','Ditt saldo: 300 poäng','Total balance: 12',
  'Your gift card balance: 120 SEK','Split your next purchase! Installment 80 SEK per month.','Vid nästa köp: delbetalning 1 av 3, 80 kr','Delbetalning 80 kr per månad när du handlar igen','Avbetalning 99 kr i månaden på din nästa telefon','Din delbetalning vid nästa köp: 80 kr','Delbetalning kan debiteras med 80 kr per månad',
  'Your next purchase can be paid in installments of 80 SEK','Ett lån kan debiteras månadsvis från 990 kr','Din skuld: 0 kr','Din kreditgräns blir 50 000 kr om du ansöker','Du har 45 kr i bonus','Outstanding balance: 0 SEK','Nästa köp kan bli ett engångsköp debiterat direkt'];
test('D Bonusinformation och erbjudanden om framtida köp ändrar inte en styrkt betalning',()=>{
  for(const text of offers)for(const body of [paid+'\n'+text,text+'\n'+paid]){
    const h=read(body);
    assert.equal(h.kind,'Abonnemang',body+' → '+h.kind);assert.deepEqual([h.fee?.cents,h.fee?.factor],[14500,12],body);assert.ok(ui.mayDraft(h),body);
  }
});
test('D Verkliga krediter, lån och delbetalningar behåller sin klass även bredvid ett abonnemang',()=>{
  for(const [text,kind] of [['Delbetalning 2 av 24','Avbetalning'],['Delbetalning 80 kr har dragits','Avbetalning'],['Din delbetalning: 80 kr','Avbetalning'],['Månadens delbetalning: 299 kr','Avbetalning'],['Installment 2 of 6','Avbetalning'],['Your installment: 80 SEK','Avbetalning'],
    ['Din skuld är 4 000 kr','Kredit'],['Your outstanding balance: 4,000 SEK','Kredit'],['Your loan balance: 900 SEK','Kredit'],['Kvarvarande skuld 50 000 kr','Kredit'],['Your loan payment of 900 SEK was charged','Kredit'],['Total skuld: 1 200 kr','Kredit'],
    ['Nästa order skickas snart.\nDin skuld är 4 000 kr','Kredit']])
    for(const body of [paid+'\n'+text,text+'\n'+paid])assert.equal(read(body).kind,kind,body);
  assert.equal(read('Din prenumeration. Avbetalning 90 kr').kind,'Avbetalning');
});

// ---- C ----
const search={type:'search',mode:'full',from:0,parallel:2};
function box(payload,snippet=''){
  return async u=>{
    const p=u.pathname;
    if(p.endsWith('/labels'))return ok({labels:[]});
    if(p.endsWith('/history'))return ok({historyId:'2'});
    if(p.endsWith('/messages'))return ok({messages:[{id:'m'}]});
    if(p.includes('attachments'))assert.fail('bilaga hämtades');
    return ok({internalDate:now,labelIds:['INBOX'],snippet,payload:{...payload,headers:[{name:'From',value:'info@studio.invalid'},...(payload.headers||[])]}});
  };
}
const part=(text,short=0,type='text/plain',enc,headers)=>{const b=Buffer.from(text,enc);return {mimeType:type,headers,body:{size:b.length+short,data:b.toString('base64url')}}};
const long='Vanlig information. '.repeat(12);
const cases={
  'Codex: 18 av 20 byte':[part('arton tecken ascii',2),1],
  ...Object.fromEntries([1,2,3,10].map(n=>['saknar '+n+' byte',[part(long,n),1]])),
  'exakt storlek':[part(long),0],'exakt storlek med åäö och emoji':[part('Förnyelse åäö 🎧 '+long),0],
  'svensk text saknar en byte':[part('Förnyelse åäö '+long,1),1],'latin1 med exakt storlek':[part('Förnyelse åäö '+long,0,'text/plain','latin1',[{name:'Content-Type',value:'text/plain; charset=iso-8859-1'}]),0],
  'mindre angiven storlek än innehåll':[part(long,-2),0],'storlek saknas':[{mimeType:'text/plain',body:{data:encode(long)}},0],'radbrytningar':[part('a\r\nb\r\n'+long),0],'tom del':[part(''),0],
  'HTML saknar en byte':[part('<p>'+long+'</p>',1,'text/html'),1],
  'alternativ: text saknar en byte, HTML hel':[{mimeType:'multipart/alternative',parts:[part(long,1),part('<p>'+long+'</p>',0,'text/html')]},0],
  'alternativ: båda saknar en byte':[{mimeType:'multipart/alternative',parts:[part(long,1),part('<p>'+long+'</p>',1,'text/html')]},1],
  'related i mixed saknar en byte':[{mimeType:'multipart/mixed',parts:[{mimeType:'multipart/related',parts:[part('<p>'+long+'</p>',1,'text/html')]}]},1],
  'bara kalenderdel':[part('BEGIN:VCALENDAR',0,'text/calendar'),1],
  'text och kalenderdel':[{mimeType:'multipart/mixed',parts:[part(long),part('BEGIN:VCALENDAR',0,'text/calendar')]},0],
  'bilaga med avvikande storlek':[{mimeType:'multipart/mixed',parts:[part(long),{...part('x',50),filename:'a.txt'}]},0]
};
for(const [name,[payload,expected]] of Object.entries(cases))test('C Storlek och innehåll · '+name,async()=>{
  const s=worker(box(payload));
  for(let i=0;i<2;i++){await s.send(search);assert.deepEqual([s.last().type,s.last().count,s.last().skipped,s.last().limited],['done',1,0,expected],'körning '+(i+1))}
});
test('C Format som inte stöds skiljs från ett tomt mejl',()=>{
  const state=payload=>{const flags={},body=w.gmailBody(payload,0,flags);return w.contentState(body,'',flags)};
  assert.equal(state(part('BEGIN:VCALENDAR',0,'text/calendar')),'format stöds inte');
  assert.equal(state(part('')),'tom');
});

// ---- E ----
const entry=(account,extra='',cents=14500,over={})=>({account,h:Object.assign(read('Ditt abonnemang har förnyats. Debiterat '+cents/100+' kr per månad.'+(extra&&'\n'+extra)),over)});
const series=(a=14500,k='spotify',extra={})=>{const g=[120,90,60,30,0].map(x=>({t:today-x,a,n:k}));return {k,g,last:g[4],rate:12,annual:a*12,period:'Månadsvis',next:'',reliable:true,include:true,initial:true,category:0,old:false,...extra}};
const total=(items,bank=[],choices)=>{let n=0;const r=ui.reconcile(items,bank,today,choices);for(const g of r.groups.values())n+=g.result?.annual||0;for(const c of r.unmatched)if(c.countInOverview)n+=c.annual;return n};
const key=(items,account)=>[...ui.reconcile(items,[],today).groups].find(([,g])=>g.entries.some(e=>e.account===account))[0];
const four=[['a','Avtalsnummer: AVT-1001'],['b','Avtalsnummer: AVT-1002'],['c','Avtalsnummer: AVT-1003'],['d']],year=174000;
const banks={'utan bank':()=>[],'en överlappande serie':()=>[series()],'två överlappande serier':()=>[series(),series(14500,'spotify',{part:1})]};
for(const [name,bank] of Object.entries(banks))test('E Fyra konton i alla 24 ordningar · '+name,()=>{
  for(const order of permutations(four)){
    const make=()=>order.map(x=>entry(...x)),id=x=>key(make(),x);
    const expect=(choices,n,label)=>assert.equal(total(make(),bank(),new Map(choices)),n*year,label+' '+order.map(x=>x[0]));
    expect([],3,'ursprungligt');
    expect([[id('d'),'Aktivt']],4,'bekräftat');
    expect([[id('d'),'Aktivt'],[id('a'),'Dolt']],3,'bekräftat och ett dolt');
    expect([[id('d'),'Aktivt'],[id('a'),'Avslutat']],3,'bekräftat och ett avslutat');
    expect([[id('a'),'Dolt']],2,'dolt');expect([[id('a'),'Avslutat']],2,'avslutat');
    expect([],3,'återställt');
  }
});
test('E Codex minimala fall: två styrkta, ett bekräftat och en bankserie',()=>{
  for(const order of permutations([['a','Avtalsnummer: AVT-1001'],['b','Avtalsnummer: AVT-1002'],['c']])){
    const make=()=>order.map(x=>entry(...x));
    assert.equal(total(make(),[series()]),348000);assert.equal(total(make(),[series()],new Map([[key(make(),'c'),'Aktivt']])),522000);
  }
});
test('E Bekräftelse skapar ingen dubbelräkning mot den egna bankserien',()=>{
  const one=()=>[entry('a')];
  assert.equal(total(one(),[series()],new Map([[key(one(),'a'),'Aktivt']])),year);
  const two=()=>[entry('a'),entry('b')];
  assert.equal(total(two(),[series()]),year);
  assert.equal(total(two(),[series()],new Map([[key(two(),'a'),'Aktivt']])),year);
  assert.equal(total(two(),[series()],new Map([[key(two(),'a'),'Aktivt'],[key(two(),'b'),'Aktivt']])),2*year);
});
test('E Olika pris i bank och mejl: summan understiger aldrig vad som är styrkt på någon sida',()=>{
  const items=()=>[entry('a','Avtalsnummer: AVT-1001'),entry('b','Avtalsnummer: AVT-1002')];
  assert.equal(total(items(),[series(),series(9900,'spotify',{part:1})]),2*year);
  assert.equal(total(items(),[series(),series(9900,'spotify',{part:1}),series(29900,'spotify',{part:2})]),(14500+9900+29900)*12);
  // En serie som användaren själv har bekräftat och som inget avtal har samma pris som är en egen betalning.
  assert.equal(total(items(),[series(9900,'spotify',{manual:{kind:'Sannolikt'},countInOverview:true})]),2*year+118800);
  assert.equal(total(items(),[series(14500,'spotify',{manual:{kind:'Sannolikt'},countInOverview:true})]),2*year);
  // Annan tjänst påverkas inte.
  assert.equal(total(items(),[series(),series(5000,'annan')]),2*year+60000);
});
test('E Obekräftat belopp bredvid en bankserie redovisas som osäkert',()=>{
  const g=[...ui.reconcile([entry('a','Avtalsnummer: AVT-1001'),entry('b','Avtalsnummer: AVT-1002'),entry('c')],[series()],today).groups.values()].find(g=>g.entries[0].account==='c');
  assert.equal(g.result.annual,0);assert.equal(g.uncertainAnnual,year);
});
