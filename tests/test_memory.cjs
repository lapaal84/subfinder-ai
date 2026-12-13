const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const m=vm.runInNewContext(fs.readFileSync('memory.js','utf8')+';SmartMemory',{crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa});
const phrase=()=>crypto.randomUUID();
test('Separata salt och icke exporterbara nycklar',async()=>{
  const text=phrase(),a=await m.create(text),b=await m.create(text);
  assert.notEqual(a.salt,b.salt);assert.equal(a.key.extractable,false);
  assert.equal(a.key.algorithm.length,256);
});
test('Unika IV, avkodning, fel nyckel, bytt identitet och ändrad chiffertext',async()=>{
  const {key}=await m.create(phrase()),a=await m.seal(key,['hemligt']),b=await m.seal(key,['hemligt']);
  assert.notEqual(a.iv,b.iv);assert.equal((await m.open(key,a))[0],'hemligt');
  assert.ok(!JSON.stringify(a).includes('hemligt'));
  await assert.rejects(m.open((await m.create(phrase())).key,a));
  await assert.rejects(m.open(key,{...a,id:b.id}));
  await assert.rejects(m.open(key,{...a,data:a.data.slice(4)}));
});
test('Fel lösenfras, schema, regelversion och saknad del av säkerhetskopia',async()=>{
  const text=phrase(),{key,salt}=await m.create(text);
  const a=await m.seal(key,[]);
  const bundle=async rules=>({head:{...await m.seal(key,{schema:1,rules,cursor:1,ids:[a.id],choices:[],accounts:[],bank:[]}),salt,format:'SF-BANK-1'},parts:[a]});
  const data=await bundle(1);await m.unlock(data,text);
  await assert.rejects(m.unlock(data,phrase()));await assert.rejects(m.unlock(await bundle(2),text),/version/);
  await assert.rejects(m.unlock({...data,parts:[]},text));
});
test('Tillåt bara strukturerad analys, maskera känsliga mappnamn',()=>{
  const h=m.minimal({service:'Test',folder:'OTP demo',payload:{},body:'demo',access_token:'demo',attachment:'demo'});
  assert.deepEqual(Object.keys(h),['service','folder']);
  assert.equal(h.folder,'…');
});
test('Avvisa okänd databas och sökposition före import',async()=>{
  const text=phrase(),{key,salt}=await m.create(text);
  for(const [schema,cursor] of [[2,1],[1,2]]){
    const header=await m.seal(key,{schema,cursor,rules:1});
    await assert.rejects(m.unlock({head:{...header,salt,format:'SF-BANK-1'},parts:[]},text),/version/);
  }
});
