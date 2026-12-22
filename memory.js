'use strict';
// Inga nätanrop. Rubriken och alla datadelar autentiseras separat.
// Varje nytt objekt får en slumpmässig identitet som binds till dess innehåll.
const SmartMemory=(()=>{
  // Fast produktionsgräns. Ingen inställning, fil eller URL kan slå på Gmail-minnet.
  const allowMail=false;
  const schema=1,rules=1,cursor=1,format=allowMail?'SF-LAB-1':'SF-BANK-1';
  function bankOnly(state){
    const keys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k));
    check(keys(state,['schema','rules','cursor','ids','saved','accounts','choices','bank','keep','delay']));
    check(Array.isArray(state.accounts)&&!state.accounts.length&&Array.isArray(state.choices)&&!state.choices.length);
    check(Array.isArray(state.bank)&&(!state.bank.length||state.keep===true));
    check(state.bank.length<=5000);
    for(const c of state.bank){
      check(keys(c,['k','coverage','g','manual'])&&typeof c.k==='string'&&c.k.length<=600&&Number.isFinite(c.coverage));
      check(Array.isArray(c.g)&&c.g.length>=2&&c.g.length<=60000&&c.g.every(x=>keys(x,['t','a'])&&Number.isFinite(x.t)&&Number.isFinite(x.a)));
      if(c.manual!==undefined)check(keys(c.manual,['name','kind'])&&typeof c.manual.name==='string'&&c.manual.name.length<=200&&
        !/[@:/]|[0-9]{5}/.test(c.manual.name)&&typeof c.manual.kind==='string'&&c.manual.kind.length<=40);
    }
  }
  const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
  function check(condition){if(!condition)throw Error('invalid')}
  function b64(bytes){
    let s='';
    for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(s);
  }
  function unpack(s){
    check(typeof s==='string');
    const bytes=Uint8Array.from(atob(s),x=>x.charCodeAt(0));
    check(b64(bytes)===s);
    return bytes;
  }
  const random=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
  async function derive(phrase,salt){
    check(phrase.length>=12&&unpack(salt).length===16);
    const raw=enc.encode(phrase);
    const material=await crypto.subtle.importKey('raw',raw,'PBKDF2',false,['deriveKey']);
    raw.fill(0);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt:unpack(salt),hash:'SHA-256',iterations:600000},
      material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function algorithm(id,iv){
    check(unpack(id).length===16&&unpack(iv).length===12);
    return {name:'AES-GCM',iv:unpack(iv),additionalData:enc.encode(format+':'+id),tagLength:128};
  }
  async function seal(key,value){
    const id=random(16),iv=random(12);
    const bytes=enc.encode(JSON.stringify(value));
    try{return {id,iv,data:b64(new Uint8Array(await crypto.subtle.encrypt(algorithm(id,iv),key,bytes)))}}
    finally{bytes.fill(0)}
  }
  async function open(key,part){
    const bytes=new Uint8Array(await crypto.subtle.decrypt(algorithm(part.id,part.iv),key,unpack(part.data)));
    try{return JSON.parse(dec.decode(bytes))}
    finally{bytes.fill(0)}
  }
  function database(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('SubFinder:'+location.pathname.replace(/index\.html$/,''),2);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('parts'))req.result.createObjectStore('parts')};
      req.onerror=req.onblocked=()=>reject(Error('storage'));
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db)};
    });
  }
  async function transaction(mode,work){
    const db=await database();
    try{
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('parts',mode);
        let value,reason;
        tx.oncomplete=()=>resolve(value);
        tx.onabort=()=>reject(reason||tx.error||Error('storage'));
        const store=tx.objectStore('parts'),request=store.get('head');
        request.onsuccess=()=>{
          try{work(store,request.result,r=>{value=r})}
          catch(e){reason=e;tx.abort()}
        };
      });
    }finally{db.close()}
  }
  const inspect=()=>transaction('readonly',(_,head,set)=>set(head?.id));
  async function read(){
    return transaction('readonly',(store,head,set)=>{
      check(head);
      if(head.format!==format)throw Error('version');
      const req=store.getAll();
      req.onsuccess=()=>set({head,parts:req.result.filter(x=>x.id!==head.id)});
    });
  }
  function commit(expected,head,parts,replace=false){
    return transaction('readwrite',(store,current)=>{
      if(current?.id!==expected)throw Error('conflict');
      if(replace)store.clear();
      for(const part of parts)store.add(part,part.id);
      if(head)store.put(head,'head');
    });
  }
  // Oberoende spärr före skrivning. Bankfiltret ska redan ha maskerat långa sifferföljder.
  const noNumbers=text=>!/\d(?:[^\p{L}\d]{0,3}\d){12}/u.test(text);
  const erase=id=>commit(id,null,[],true);
  // Spara bara analysens fält. Nya fält i arbetaren kräver ett aktivt beslut.
  const allowed=new Set(('gmailId service provider domain event cents time day folder risk aligned recurring period next '+
    'receipt registration detected processor fields links generic unresolved conflicts kind reason blocked proof paid fee sequence').split(' '));
  function minimal(hit){
    if(!hit)return hit;
    const out={};
    for(const k of allowed)if(Object.hasOwn(hit,k))out[k]=hit[k];
    if(out.folder)out.folder=out.folder.replace(/(?:\d[ -]?){13,19}|(?:password|lösenord|engångskod|otp|cvc|cvv|token|säkerhetskod).*/ig,'…');
    return out;
  }
  async function unlock(bundle,phrase){
    const {head,parts}=bundle;
    if(head.format!==format)throw Error('version');
    check(Array.isArray(parts)&&parts.length<=100000);
    const key=await derive(phrase,head.salt);
    const meta=await open(key,head);
    if(meta.schema!==schema||meta.cursor!==cursor||meta.rules!==rules)throw Error('version');
    if(!allowMail)bankOnly(meta);
    check(Array.isArray(meta.ids)&&meta.ids.length===parts.length&&new Set(meta.ids).size===parts.length);
    const byId=new Map(parts.map(p=>[p.id,p]));
    const records=new Map();
    for(const id of meta.ids){
      const rows=await open(key,byId.get(id));
      check(Array.isArray(rows)&&rows.length<=500&&(allowMail||!rows.length));
      for(const [owner,message,hit] of rows){
        check(typeof owner==='string'&&typeof message==='string');
        if(!records.has(owner))records.set(owner,new Map());
        const map=records.get(owner);
        if(hit===false)map.delete(message);
        else{
          check(hit===null||hit.gmailId===message&&typeof hit.service==='string'&&Array.isArray(hit.detected)&&hit.fields&&Number.isFinite(hit.time));
          map.set(message,hit);
        }
      }
    }
    check(Array.isArray(meta.accounts)&&Array.isArray(meta.choices)&&Array.isArray(meta.bank));
    const owners=new Set();
    for(const a of meta.accounts){
      check(typeof a.name==='string'&&!owners.has(a.name)&&Array.isArray(a.visible));
      check(!a.spec||Number.isFinite(a.spec.from)&&Number.isFinite(a.spec.days)&&typeof a.spec.mode==='string');
      check(!a.targets||Array.isArray(a.targets)&&a.targets.every(Number.isInteger));
      check(!a.history||typeof a.history==='string');
      owners.add(a.name);
      for(const id of a.visible)check(records.get(a.name)?.get(id));
    }
    check(!meta.delay||['5','15','60'].includes(meta.delay));
    for(const entry of meta.choices)check(Array.isArray(entry)&&entry.length===2&&entry.every(x=>typeof x==='string'));
    for(const item of meta.bank){
      check(meta.keep&&typeof item.k==='string'&&Array.isArray(item.g)&&item.g.length>=2&&Number.isFinite(item.coverage));
      check(item.g.every(x=>Number.isFinite(x.t)&&Number.isFinite(x.a)));
    }
    for(const owner of records.keys())check(owners.has(owner));
    return {key,salt:head.salt,rev:head.id,headBytes:JSON.stringify(head).length,meta,records,bytes:JSON.stringify(bundle).length};
  }
  async function create(phrase){
    const salt=random(16);
    return {salt,key:await derive(phrase,salt),meta:{ids:[]},records:new Map(),bytes:0};
  }
  async function save(session,state,rows,replace=false,valid=()=>true){
    if(!allowMail){check(!rows.length);bankOnly(state);check(state.bank.every(c=>noNumbers(c.k)&&noNumbers(c.manual?.name||'')))}
    const {key,salt,rev}=session,parts=[];
    for(let i=0;i<rows.length;i+=500)parts.push(await seal(key,rows.slice(i,i+500)));
    const ids=(replace?[]:session.meta.ids).concat(parts.map(p=>p.id));
    const meta={...state,saved:Date.now(),ids,schema,rules,cursor};
    const head={...await seal(key,meta),salt,format};
    check(valid());
    await commit(rev,head,parts,replace);
    session.bytes=(replace?0:session.bytes-(session.headBytes||0))+JSON.stringify(parts).length+JSON.stringify(head).length;
    session.headBytes=JSON.stringify(head).length;
    session.meta=meta;session.rev=head.id;
  }
  // Importera aldrig fria JSON-fält från filen till databasen.
  async function restore(bundle,phrase){
    const s=await unlock(bundle,phrase);
    const fields=({id,iv,data})=>({id,iv,data});
    const head={...fields(bundle.head),salt:s.salt,format};
    await commit(undefined,head,bundle.parts.map(fields));
    return s;
  }
  return Object.freeze({allowMail,minimal,create,save,read,inspect,erase,unlock,restore,seal,open});
})();
