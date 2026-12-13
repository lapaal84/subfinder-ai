const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const ui={URL},w={URL,self:{location:{href:'https://example.invalid/mail-worker.js'}}};
for(const [file,scope] of [['mail-worker',w],['email',ui]])
  vm.runInNewContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),scope);
function series(k='Studio',end=90){
  const g=[30,60,90].map(t=>({n:k,a:9900,t}));
  return {k,g,last:g[2],rate:12,reliable:true,include:true,initial:true,coverage:end,category:0};
}
test('1 Bank utan mejl',()=>assert.equal(ui.bankKind(series(),92),'Sannolikt'));
test('22 Valuta',()=>{
  const c=series('Studio USD 9.99');c.last.a++;
  assert.match(ui.movement(c),/valuta/);
});
test('23 Prishöjning',()=>{
  const c=series('Studio USD 9.99');c.last.n='Studio 11,99 USD';
  assert.match(ui.movement(c),/Högre/);
});
test('24 Historisk',()=>assert.equal(ui.bankKind(series('Studio',230),230),'Historisk'));
test('25 Försenad',()=>assert.equal(ui.timeline(series('Studio',130),130),'Försenad'));
test('26 Gammalt utdrag',()=>assert.equal(ui.bankKind(series(),500),'Möjligt'));
for(const [k,type] of [['elhandel','Elavtal'],['hemförsäkring','Försäkring'],['hyra','Boende'],['lån','Lån och krediter'],['delbetalning','Avbetalning']])
  test('27–30 '+k,()=>assert.equal(ui.bankKind(series(k),90),type));
const parse=ui.descriptor;
test('2 CCBill säljare',()=>assert.equal(parse('CCBill*seller: Studio').seller,'Studio'));
test('3 CCBill anonym',()=>assert.equal(parse('CCBill.com').seller,''));
test('4 Olika avtal',()=>assert.notEqual(parse('Stripe avtal:TESTA').contract,parse('Stripe avtal:TESTB').contract));
for(const [n,p] of [['VTSUP.com','verotel'],['Verotel','verotel'],['Epoch.com','epoch'],['Segpay','segpay'],['processor: Other','okänd förmedlare']])
  test('5–8 '+n,()=>assert.equal(parse(n).provider,p));
test('9 Kort kod är ledtråd',()=>{const d=parse('CCBill*STU');assert.equal(d.hint,'STU');assert.ok(!d.seller)});
test('41 Känslig text',()=>assert.equal(ui.safeDescription('1'.repeat(16)+'Password: test'),'……'));
function mail(body,sender='@apple.com',day=90){
  return w.reviewMessage({body,sender,subject:'',date:day*86400000,folder:'Inkorg'});
}
test('19 Apple separata appar',()=>assert.equal(ui.groupSubscriptions(['Alpha','Beta'].map(n=>({account:'a',h:mail('Product: '+n+'\nSubscription confirmed monthly 99 SEK')}))).size,2));
test('20 Spelköp',()=>assert.equal(mail('Receipt game purchase 99 SEK').kind,'Engångsköp'));
test('21 Samlingsköp',()=>assert.equal(mail('Product: Alpha\nProduct: Beta\nSubscription confirmed monthly 99 SEK').kind,'Okänd betalning'));
test('31 Gratis',()=>assert.equal(mail('Gratis medlemskap').kind,'Gratis medlemskap'));
test('32 Reklam',()=>assert.ok(!mail('Skaffa Premium för 99 kr/månad').fee));
test('33 Okänd',()=>assert.ok(!ui.bankDraft(series('APPLE.COM/BILL'))));
test('34 Utkast',()=>assert.match(ui.bankDraft({...series(),manual:{name:'Studio',kind:'Sannolikt'}}),/upp mitt abonnemang på Studio/));
test('35 Fel domän',()=>assert.ok(!ui.officialLink('support.apple.com.invalid','/sv-se/118212')));
test('36 Portal',()=>assert.equal(ui.officialLink('www.vtsup.com','/en/'),'https://www.vtsup.com/en/'));
test('37 Konflikt',()=>{
  const entries=['TEST-A','TEST-B'].map(id=>({account:'a',h:{fields:{Kundnummer:id},kind:'Abonnemang',proof:true}}));
  assert.ok(!ui.draftFields(entries,'a').Kundnummer);
});
test('38 Fel konto',()=>assert.ok(!ui.canJoin(ui.applyReview(series(),{account:'b'},90),[{account:'a'}],90)));
test('39 Manuell identifiering',()=>assert.ok(ui.applyReview({...series(),category:2,include:false},{name:'Studio',kind:'Sannolikt'},90).countInOverview));
test('40 Återställ utan sidoeffekt',()=>{
  const c=series();assert.ok(!ui.applyReview(c,{kind:'Historisk'},90).countInOverview);
  assert.ok(ui.applyReview(c,null,90).countInOverview);
});
