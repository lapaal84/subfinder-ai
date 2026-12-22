// Endast verifierade, statiska filer. OAuth och meddelanden går aldrig via cachen.
const version='0.7.6';
const scope=self.registration.scope;
const prefix='subfinder:'+scope+':';
const cacheName=prefix+version;
const hashes={
  'index.html':'f5uwFKq86GEIbCAcyJB+r+KSsincTajlI6HTXIS67pE=',
  'email.js':'tqO+XjgoSFyOLfPR8qvab92n6fRp6//f5s1DnhNfk0c=',
  'memory.js':'7dDjr9N/TuWHVVsdX4rGusLNHzkGXWDbTwAzw22tme0=',
  'mail-queue.js':'QC5+tO8mLE3q9K4gYkReIaqEQwV1MTQ9/yFDM8hSwHY=',
  'mail-worker.js':'x9BpvUikKLpcFBLFUQ6l9wwFyO9ld9A3kxJqNbfHdLs=',
  'manifest.webmanifest':'129LeaDlBU9gLKvkxiptpJt0gZX3Ej3b1uMK9yceT90=',
  'icon-192.png':'e40ucFQDWgu7ZEmRHtMKiVw8ZDeB823FwZQGfIpJVcM=',
  'icon-512.png':'dvCab4CUkgxbn+J/Dbh/xrCZRvUWSFAutVnN4Z6SRyc=',
  'touch.png':'R5Gsz181ZSVkFFKAvPu5Cvhmh+H7FHn7UBIY+Lrk1Vw='
};
const assets=new Map(Object.entries(hashes).map(([path,hash])=>[
  new URL(path+(path.endsWith('.js')?'?v='+version:''),scope).href,hash
]));

// E-postarbetaren omfattas inte av sidans CSP. Statisk hosting kan inte sätta
// huvuden, så nätspärren läggs till här. Webbläsaren stoppar då alla andra mål
// även om arbetarens egen adresskontroll skulle brista.
const workerPolicy="default-src 'none'; connect-src https://gmail.googleapis.com/gmail/v1/users/me/ https://oauth2.googleapis.com/revoke https://graph.microsoft.com/v1.0/ https://login.microsoftonline.com/common/oauth2/v2.0/token";
function guard(url,response){
  if(!response.ok||!new URL(url).pathname.endsWith('/mail-worker.js'))return response;
  const headers=new Headers(response.headers);
  headers.set('Content-Security-Policy',workerPolicy);
  headers.set('X-Content-Type-Options','nosniff');
  return new Response(response.body,{status:200,headers});
}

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
    if(response)return guard(url,response);
    const fresh=await fetch(url,{cache:'no-store',redirect:'error',integrity:'sha256-'+assets.get(url)});
    return fresh.ok?guard(url,fresh):Response.error();
  })());
});
