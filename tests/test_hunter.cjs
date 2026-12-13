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
