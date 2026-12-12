// Bara appens statiska resurser får finnas i cachen.
const prefix='subfinder:'+self.registration.scope+':';
const cacheName=prefix+'0.6.2';
const assets=['index.html','email.js','mail-queue.js','mail-worker.js','manifest.webmanifest','icon-192.png','icon-512.png','touch.png']
  .map(path=>new URL(path,self.registration.scope).href);

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=request.url===self.registration.scope?assets[0]:request.url;
  if(!assets.includes(url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      return await fetch(request);
    }catch{
      return (await cache.match(url))||Response.error();
    }
  })());
});
