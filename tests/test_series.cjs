const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const w={URL,self:{location:{href:'https://example.invalid/mail-worker.js'}}},ui={URL};
for(const [file,scope] of [['mail-worker',w],['email',ui]]){
  vm.runInNewContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),scope);
}
function read(body,sender='@studio.invalid',date=Date.now()){
  return w.reviewMessage({body,sender,subject:'',date,folder:'Inkorg'});
}
for(const [kind,text] of [
  ['Konto','Welcome to Studio'],
  ['Kundklubb','Välkommen till vår kundklubb'],
  ['Gratis medlemskap','Gratis medlemskap. Membership confirmed monthly 0 SEK'],
  ['Bonusprogram','Bonusprogram med nya bonuspoäng'],
  ['Nyhetsbrev','Nyhetsbrev. Uppgradera till 55 kr/månad'],
  ['Förbrukning','Ditt elavtal. Årsavgift 1000 kr. Förbrukning 800 kWh']
])test(kind+' utan årskostnad eller utkast',()=>{
  const h=read(text);
  assert.equal(h.kind,kind);
  assert.ok(!h.fee&&!ui.mayDraft(h));
});
test('Betalt medlemskap med avgift och bekräftelse',()=>{
  const h=read('Paid membership confirmed. Charged monthly 39 SEK');
  assert.equal(h.kind,'Abonnemang');
  assert.ok(ui.mayDraft(h));
  assert.equal(h.fee.cents,3900);
});
test('Generisk förmedlare utan automatiskt utkast eller extern adress',()=>{
  const h=read('Payment processor: Test Pay\nMerchant: Studio\nSubscription confirmed monthly 99 SEK');
  assert.equal(h.provider,'Test Pay');
  assert.equal(h.service,'Studio');
  assert.ok(!ui.mayDraft(h)&&!h.fee);
});
test('Epoch och Verotel med fasta mål och avtalsuppgifter',()=>{
  for(const name of ['epoch','verotel']){
    const h=read('Subscription confirmed\nMerchant: Studio\nOrder ID: TEST-A\nTransaction ID: TEST-B\nContract ID: TEST-C\nLogin name: test-user','@'+name+'.com');
    assert.equal(h.provider,name);
    assert.equal(h.service,'Studio');
    assert.equal(h.fields.Avtalsnummer,'TEST-C');
    assert.equal(h.fields.Transaktionsnummer,'TEST-B');
    assert.equal(h.fields.Ordernummer,'TEST-A');
    assert.equal(h.fields.Användarnamn,'test-user');
  }
  assert.equal(ui.officialLink('www.vtsup.com','/en/'),'https://www.vtsup.com/en/');
  assert.equal(ui.officialLink('epoch.com','/'),'https://epoch.com/');
});
const today=Math.floor(Date.now()/86400000);
function series(name='Spotify',prices=[9900,9900,12900]){
  const g=prices.map((a,i)=>({n:name,a,t:today-30*(prices.length-i-1)}));
  return {g,last:g.at(-1),rate:12,reliable:true,k:name.toLowerCase(),initial:true,include:true,state:'auto',annual:g.at(-1).a*12};
}
function entry(body='Welcome to Spotify',account='a',sender='@spotify.com'){
  return {account,h:read(body,sender)};
}
function only(items,bank){
  const r=ui.reconcile(items,bank,today);
  return [...r.groups.values()][0];
}
test('Registrering utan mejlbelopp får period och senaste pris från entydig serie',()=>{
  const g=only([entry()],[series('SPOTIFY AB')]);
  assert.equal(g.result.status,'Sannolikt');
  assert.equal(g.result.fee.cents,12900);
  assert.equal(g.result.annual,154800);
  assert.ok(!ui.mayDraft(g.entries[0].h));
});
test('En serie och två mejl räknas en gång, även med dubblerad bankkälla',()=>{
  const r=ui.reconcile([entry(),entry('Subscription confirmed monthly 129 SEK')],[series(),series()],today);
  assert.equal(r.groups.size,1);
  assert.equal(r.unmatched.length,0);
  assert.equal([...r.groups.values()][0].result.annual,154800);
});
test('Två konton med samma företag utan säker identitet kopplas inte',()=>{
  const g=only([entry(),entry(undefined,'b')],[series()]);
  assert.ok(!g.bank&&g.links[0].ambiguous);
});
test('Två avtalsnummer hos samma tjänst kräver entydig referens',()=>{
  const items=['TEST-A','TEST-B'].map(id=>entry('Subscription confirmed\nContract ID: '+id));
  const bank=series();
  assert.ok([...ui.reconcile(items,[bank],today).groups.values()].every(g=>!g.bank));
  bank.g[1].n+=' TEST-B';
  const gs=[...ui.reconcile(items,[bank],today).groups.values()];
  assert.ok(!gs[0].bank&&gs[1].bank);
});
test('Motsägande kostnad eller fel betalare ger ingen säker koppling',()=>{
  const h=entry('Subscription confirmed. Charged monthly 89 SEK');
  assert.ok(!only([h],[series()]).bank);
  assert.ok(!only([entry()],[series('Spotifyverkstan')]).bank);
  assert.ok(!only([entry()],[{...series(),old:true}]).bank);
});
test('Reklam och kredit får aldrig ärva seriepris',()=>{
  for(const text of ['Skaffa Premium för 99 kr/månad','Kreditgräns 14000 SEK','Gratis medlemskap']){
    const g=only([entry(text)],[series()]);
    assert.ok(!g.bank&&!g.result.annual);
  }
});
test('Ett tidigare fullständigt kvitto får bara stödja samma konto och avtal',()=>{
  const latest=entry('Subscription confirmed\nContract ID: TEST-AGREEMENT');
  const receipt=entry('Subscription payment received monthly 80 SEK\nContract ID: TEST-AGREEMENT');
  receipt.h.day=today-6;
  assert.equal(ui.assess([latest,receipt],today).annual,96000);
  assert.equal(ui.assess([latest,{...receipt,account:'b'}],today).annual,0);
  receipt.h.fields.Avtalsnummer='TEST-OTHER';
  assert.equal(ui.assess([latest,receipt],today).annual,0);
});
test('Enstaka kvitto i kundklubb är inte en abonnemangsavgift',()=>{
  assert.equal(read('Kundklubb. Kvitto 300 SEK. Medlemskap.').kind,'Kundklubb');
});
test('Historisk serie ger ingen aktuell årsprognos i gemensam summa',()=>{
  const bank=series();
  for(const x of bank.g)x.t-=90;
  const r=ui.reconcile([entry()],[bank],today);
  assert.ok(!r.unmatched[0].countInOverview);
  assert.ok(![...r.groups.values()][0].bank);
});
test('Samma förmedlare och två priser kräver stöd av hela serien',()=>{
  const bank=series('PayPal',[6900,6900,6900]);
  bank.initial=bank.include=false;
  const items=[0,30].map(days=>({account:'a',h:read('Merchant: Studio\nMonthly subscription payment received 69 SEK','@paypal.com',Date.now()-days*86400000)}));
  assert.ok(!only(items.slice(0,1),[bank]).bank);
  assert.equal(only(items,[bank]).result.annual,82800);
  assert.ok(only(items,[bank]).bank);
});
