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
test('Produktionsgräns blockerar även negativa Gmail-ID, markörer och val före skrivning',async()=>{
  assert.equal(m.allowMail,false);
  assert.ok(Object.isFrozen(m));
  const state={accounts:[],choices:[],bank:[]};
  const s=await m.create(phrase());
  await assert.rejects(m.save(s,state,[['a','id',null]]),/invalid/);
  for(const entry of [{accounts:[{name:'a'}]},{choices:[['a','b']]},{history:'7'},
    {keep:true,bank:[{k:'a',coverage:3,g:[{a:5,t:1},{a:5,t:2}],manual:{kind:'Okänd',name:'test',account:'a'}}]}])
    await assert.rejects(m.save(s,{...state,...entry},[]),/invalid/);
});
test('Gamla kopior, labbkopior och ommärkta krypterade mejldata avvisas innan import',async()=>{
  const text=phrase(),{key,salt}=await m.create(text);
  for(const format of ['SF-GCM-1','SF-LAB-1'])await assert.rejects(m.restore({head:{format},parts:[]},text),/version/);
  const a=await m.seal(key,[['a','id',null]]);
  const meta={schema:1,rules:1,cursor:1,ids:[a.id],choices:[],accounts:[],bank:[]};
  const head={...await m.seal(key,meta),salt,format:'SF-BANK-1'};
  await assert.rejects(m.restore({head,parts:[a]},text),/invalid/);
});
