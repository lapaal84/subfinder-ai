// Endast verifierade, statiska filer. OAuth och meddelanden går aldrig via cachen.
const version='0.7.4';
const scope=self.registration.scope;
const prefix='subfinder:'+scope+':';
const cacheName=prefix+version;
const hashes={
  'index.html':'2gbVmgLOJ+wHEF0d7soWffPf+BYC/owpbt2Tqr72y/U=',
  'email.js':'0F72a+dXE62PpfeaqKiijaFzLsIWGAwzQEhBCzc/cj8=',
  'mail-queue.js':'gVUc0SK0cbEsBPsFAkPddMU+VWCLhJOSmC2NW+uu0+Y=',
  'mail-worker.js':'W0nMEKbnJX5wuVPif7WHOmVzmdlt4D5ENcwIouvtKmM=',
  'manifest.webmanifest':'129LeaDlBU9gLKvkxiptpJt0gZX3Ej3b1uMK9yceT90=',
  'icon-192.png':'e40ucFQDWgu7ZEmRHtMKiVw8ZDeB823FwZQGfIpJVcM=',
  'icon-512.png':'dvCab4CUkgxbn+J/Dbh/xrCZRvUWSFAutVnN4Z6SRyc=',
  'touch.png':'R5Gsz181ZSVkFFKAvPu5Cvhmh+H7FHn7UBIY+Lrk1Vw='
};
const assets=new Map(Object.entries(hashes).map(([path,hash])=>[
  new URL(path+(path.endsWith('.js')?'?v='+version:''),scope).href,hash
]));

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const bundle=await Promise.all(Array.from(assets,async([url,expected])=>{
    const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'});
    if(!response.ok)throw Error('Appfil saknas');
    const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
    if(btoa(String.fromCharCode(...new Uint8Array(digest)))!==expected)throw Error('Fel appversion');
    return [url,response];
  }));
  const cache=await caches.open(cacheName);
  await Promise.all(bundle.map(([url,response])=>cache.put(url,response)));
  await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
  }
  await self.clients.claim();
})()));

self.addEventListener('message',event=>{
  if(event.data?.type==='version')event.source?.postMessage({type:'version',version});
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=request.url===scope?scope+'index.html':request.url;
  if(!assets.has(url))return;
  event.respondWith((async()=>{
    const response=await caches.match(url,{cacheName});
    if(response)return response;
    const fresh=await fetch(url,{cache:'no-store',redirect:'error',integrity:'sha256-'+assets.get(url)});
    return fresh.ok?fresh:Response.error();
  })());
});
