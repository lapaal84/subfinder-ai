const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const w={URL,self:{location:{href:'https://example.invalid/mail-worker.js'}}},ui={URL};
for(const [file,scope] of [['mail-worker',w],['email',ui]]){
  vm.runInNewContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),scope);
}
function msg(body,sender='billing@studio.invalid',folder='Inkorg',subject=''){
  return {body,sender,subject,folder,date:Date.now()};
}
for(const [name,text,folder,expected] of [
  ['01 månadsreklam','Skaffa Premium för 99 kr/månad','Inkorg',true],
  ['02 årsreklam','Special offer annual subscription 190 EUR','Inkorg',true],
  ['03 gratiserbjudande','Få tre månader gratis','Inkorg',true],
  ['11 Klarna-reklam','Klarna kampanj. Uppgradera ditt konto','Kampanjer',true],
  ['17 bekräftelse i kampanjer','Subscription confirmed. Monthly 129 SEK','Kampanjer',false],
  ['18 nyhetsbrev i inkorg','Nyhetsbrev med personlig rabatt','Inkorg',true],
  ['19 kvitto i kampanjer','Kvitto för ditt abonnemang','Kampanjer',false],
  ['40 verklig betalning med reklam','Ditt abonnemang har förnyats. Uppgradera till Premium','Kampanjer',false]
])test(name,()=>assert.equal(w.contextOf(text,folder).marketing,expected));
const read=(...args)=>w.reviewMessage(msg(...args));
for(const [name,text,kind] of [
 ['04 provperiod','Din provperiod avslutas den 15 januari','Provperiod'],
 ['05 förnyelse','Ditt abonnemang förnyas 2029-01-02','Förnyelse'],
 ['08 avslut','Uppsägningsbekräftelse för din prenumeration','Avslutat'],
 ['10 engångsköp','Kvitto engångsköp','Engångsköp'],
 ['12 lån','Erbjudande om lån med låg ränta','Kredit'],
 ['13 delbetalning','Avbetalningsplan 299 kr/månad','Avbetalning'],
 ['14 kreditgräns','Kreditgräns 9876 SEK. Månadsavgift','Kredit'],
 ['36 okänd tjänst','Din prenumeration har förnyats för 120 kr','Abonnemang'],
 ['39 villkor','Om du startar ett abonnemang förnyas det månadsvis','Otillräckligt']
])test(name,()=>assert.equal(read(text).kind,kind));
test('15 märkta säljare hos tio förmedlare',()=>{
  for(const name of 'paypal klarna stripe ccbill segpay apple google adyen fastspring paddle'.split(' ')){
    const h=read('Subscription confirmed\nProduct: Studio Plus\nMonthly 59 SEK','test@'+name+'.com');
    assert.equal(h.service,'Studio Plus');
    assert.equal(h.kind,'Abonnemang');
  }
});
test('16 okänd säljare',()=>assert.equal(read('Receipt monthly subscription 90 SEK','x@paypal.com').kind,'Okänd betalning'));
