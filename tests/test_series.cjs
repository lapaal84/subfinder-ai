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
