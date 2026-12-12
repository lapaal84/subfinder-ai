// Testa worker-gränsen utan riktiga adresser, autentiseringsuppgifter eller nätverk.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const sandbox={self:{location:{href:'https://example.invalid/mail-worker.js'}},URL,
  URLSearchParams,TextDecoder,atob,setTimeout,clearTimeout,AbortController};
vm.runInNewContext(fs.readFileSync(__dirname+'/../mail-worker.js','utf8'),sandbox);
const account={provider:'ms',expires:Infinity,token:'synthetic'};
const signal=new AbortController().signal;
test('Avvisa externa nextLink och fel leverantör innan fetch',async()=>{
  sandbox.fetch=()=>assert.fail('Oväntat anrop');
  for(const url of ['https://graph.microsoft.com.example.invalid/v1.0/me/mailFolders',
      'https://graph.microsoft.com/v1.0/users','https://gmail.googleapis.com/gmail/v1/users/me',
      'https://example.invalid/','http://graph.microsoft.com/v1.0/me/messages']){
    await assert.rejects(sandbox.request(account,url,signal),/address/);
  }
});
test('Avbryt cyklisk paginering',async()=>{
  const url='https://graph.microsoft.com/v1.0/me/mailFolders';
  sandbox.postMessage=d=>{
    if(d.type==='enqueue')queueMicrotask(()=>sandbox.self.onmessage({data:{...d,type:'permit'}}));
  };
  sandbox.fetch=async()=>({ok:true,json:async()=>({value:[],'@odata.nextLink':url})});
  const job={tasks:[{kind:'folders',url}],urls:new Set()};
  await assert.rejects(sandbox.graph(account,job,signal,()=>{},()=>{}),/pagination/);
});
test('Öppna inte bilagor eller bilder',()=>{
  const part={mimeType:'text/html',body:{data:btoa('<img src="https://example.invalid/">Receipt')}};
  assert.equal(sandbox.gmailBody({...part,filename:'test.html'}),'');
  assert.equal(sandbox.gmailBody({...part,body:{...part.body,attachmentId:'id'}}),'');
  assert.equal(sandbox.gmailBody(part).trim(),'Receipt');
});
test('Främmande domän kan inte låna trovärdighet genom att nämna PayPal',()=>{
  const h=sandbox.analyse({date:Date.now(),folder:'Inkorg',subject:'Netflix subscription confirmed',
    sender:'service@paypal.com.example.invalid',body:'PayPal 1 199,50 kr'});
  assert.ok(h.risk);
  assert.equal(h.cents,119950);
  assert.ok(!('body' in h||'subject' in h||'sender' in h));
});
test('Läs en märkt säljare bakom Stripe utan att återge själva kvittot',()=>{
  const h=sandbox.analyse({date:Date.now(),folder:'Inkorg',subject:'Receipt for subscription',
    sender:'receipts@stripe.com',body:'Merchant: Testtjänst AB | 99 kr'});
  assert.equal(h.service,'Testtjänst AB');
  assert.equal(h.provider,'stripe');
  assert.equal(h.risk,false);
});
