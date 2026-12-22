'use strict';
// Bankserier och arkivgränser. Kör den inbäddade koden i index.html utan webbläsare.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib');
const html=fs.readFileSync(__dirname+'/../index.html','utf8').split('<script>')[1].split('</script>')[0];
const env={setTimeout,DOMParser:null,DataView,Uint8Array,TextDecoder,DecompressionStream,Blob};
vm.runInNewContext("function check(ok,msg='skadad'){if(!ok)throw new Error(msg)}"+
  html.slice(html.indexOf('function csv('),html.indexOf('let rows=[],candidates'))+
  html.slice(html.indexOf('function columns('),html.indexOf('function setup('))+
  html.slice(html.indexOf('function parseText('),html.indexOf('let extra=[],coverage;'))+
  ';this.detect=detect;this.archive=archive',env);
const month=(start,a,n,step=30.44)=>Array.from({length:n},(_,i)=>({t:start+Math.round(i*step),a,n:'x'}));
const run=(k,...parts)=>env.detect(k,parts.flat().sort((x,y)=>x.t-y.t),20400);
test('Två abonnemang hos samma namngivna leverantör delas upp',()=>{
  const r=run('telia',month(20030,19900,12),month(20045,9900,12));
  assert.deepEqual(Array.from(r,c=>c.annual).sort(),[118800,238800]);
});
test('Ett abonnemang hittas trots enstaka köp hos samma mottagare',()=>{
  const r=run('telia',month(20050,19900,12),[{t:20111,a:129900,n:'x'}]);
  assert.equal(r.length,1);assert.equal(r[0].g.length,12);
  assert.match(r[0].reason,/ingår inte: 1/);
});
test('Upprepade prishöjningar och byte till lägre plan behåller senaste priset',()=>{
  const up=run('netflix',month(20050,9900,4),month(20172,12900,4),month(20294,14900,4))[0];
  assert.ok(up.include);assert.equal(up.annual,14900*12);assert.match(up.reason,/prishöjning/);
  const down=run('spotify',month(20050,17900,6),month(20233,11900,6))[0];
  assert.ok(down.reliable);assert.match(down.reason,/Lägre pris/);
});
test('Täta vardagsköp blir inte många abonnemang',()=>{
  assert.equal(run('kaffebaren',Array.from({length:200},(_,i)=>({t:20000+i*2,a:4500,n:'x'}))).length,0);
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  let wrong=0;
  for(let n=0;n<300;n++)wrong+=run('butik',Array.from({length:5+Math.floor(rnd()*40)},()=>({t:20000+Math.floor(rnd()*400),a:2000+Math.floor(rnd()*30000),n:'x'}))).length;
  assert.ok(wrong<=3,'falska serier: '+wrong);
});
test('Oregelbundna belopp ger inget tillförlitligt årsbelopp',()=>{
  const r=run('netflix',[12000,8000,15000].map((a,i)=>({t:20300+Math.round(i*30.44),a,n:'x'})));
  assert.ok(!r[0].reliable&&!r[0].include);
});
function crc(b){let c=-1;for(const x of b){c^=x;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return ~c>>>0}
function zip(name,data,over={}){
  const n=Buffer.from(name),z=zlib.deflateRawSync(data),size=over.size??data.length;
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(n.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(8,10);c.writeUInt32LE(crc(data),16);
  c.writeUInt32LE(z.length,20);c.writeUInt32LE(size,24);c.writeUInt16LE(n.length,28);
  const at=30+n.length+z.length,e=Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50);e.writeUInt16LE(over.count??1,8);e.writeUInt16LE(over.count??1,10);e.writeUInt32LE(46+n.length,12);e.writeUInt32LE(at,16);
  return new Uint8Array(Buffer.concat([local,n,z,c,n,e]));
}
const open=async(b,name,left=24e6)=>env.archive(b,{left}).get(name);
test('Giltigt arkiv läses',async()=>{
  assert.equal(Buffer.from(await open(zip('bank.csv',Buffer.from('Datum;Text;Belopp')),'bank.csv')).toString(),'Datum;Text;Belopp');
});
test('ZIP-bomber, falska storlekar och för många filer stoppas',async()=>{
  const zeros=Buffer.alloc(20e6);
  await assert.rejects(open(zip('a.csv',zeros),'a.csv'),/stor/i);
  await assert.rejects(open(zip('a.csv',zeros,{size:1000}),'a.csv'));
  await assert.rejects(open(zip('a.csv',Buffer.from('x'),{size:11e6}),'a.csv'),/orimlig/);
  await assert.rejects(open(zip('a.csv',Buffer.alloc(5e6)),'a.csv',4e6),/stor/i);
  assert.throws(()=>env.archive(zip('a.csv',Buffer.from('x'),{count:501}),{left:24e6}));
});
test('Manipulerade sökvägar och trasiga arkiv avvisas',()=>{
  for(const name of ['../bank.csv','a/../../bank.csv','/etc/bank.csv','C:bank.csv','a\\bank.csv','bank\u202evsc.csv','x'.repeat(300)+'.csv'])
    assert.throws(()=>env.archive(zip(name,Buffer.from('x')),{left:24e6}),/filnamn/,name);
  const good=zip('bank.csv',Buffer.from('Datum;Text;Belopp'));
  for(let i=0;i<good.length;i+=3)assert.throws(()=>{env.archive(good.slice(0,i),{left:24e6})});
});
test('Formler i CSV behandlas som vanlig text och körs aldrig',()=>{
  const {rows}=env.parseText(new TextEncoder().encode('Datum;Text;Belopp\n2026-01-02;=HYPERLINK("x");-99\n2026-01-03;@SUM(1);-9'));
  assert.equal(rows[1][1],'=HYPERLINK("x")');assert.equal(rows[2][1],'@SUM(1)');
});
