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
