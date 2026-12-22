"""Gemensam testmiljö för 0.7.6. Tillfällig kopia med simulerad Gmail och Google-inloggning."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import base64,hashlib,re,shutil,threading

root=Path(__file__).resolve().parents[1]
files=['index.html','email.js','memory.js','mail-queue.js','oauth.html','oauth.js','mail-worker.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','touch.png']
# Läggs efter den vanliga testtransporten. Token är kontonamn, aldrig riktiga uppgifter.
extra="""
{const base=self.fetch,gone=new Set();
self.fetch=async(input,opts)=>{
  const u=new URL(input),token=opts.headers?.Authorization?.slice(7);
  if(u.host==='oauth2.googleapis.com'){
    if(opts.method!=='POST'||u.search||opts.redirect!=='error')throw Error('policy');
    const t=opts.body.get('token');if(t==='stuck')throw new TypeError('CORS');gone.add(t);
    return new Response('{}');
  }
  if(gone.has(token))return new Response('{}',{status:401});
  if(token==='fresh')opts={...opts,headers:{...opts.headers,Authorization:'Bearer short'}};
  if(token==='bulk'){
    if(u.pathname.endsWith('/messages')){
      const wide=u.searchParams.get('q').includes('abonnemang');
      return new Response(JSON.stringify({messages:(wide?[0]:[0,7,2]).map(id=>({id}))}));
    }
    if(u.pathname.endsWith('/7'))return new Response(JSON.stringify({...await (await base(input,opts)).json(),snippet:'Här kommer rapporten från mötet'}));
  }
  return base(input,opts);
}}
"""
sdk="""window.google={accounts:{oauth2:{initTokenClient(c){
  document.documentElement.dataset.hint=c.login_hint||'';
  if(!c.scope.endsWith('/gmail.readonly')||c.include_granted_scopes)throw Error('scope');
  return {requestAccessToken(){setTimeout(()=>c.callback({access_token:TOKEN,expires_in:EXPIRES}),100)}}
},hasGrantedAllScopes(){return true}}}};"""
def digest(data):return base64.b64encode(hashlib.sha256(data).digest()).decode()
def deploy(site,mock=True):
 for f in files:shutil.copy(root/f,site/f)
 if mock:
  html=site/'index.html'
  html.write_text(re.sub(r'(client-id" content=")[^"]*',r'\g<1>synthetic',html.read_text()))
  w=site/'mail-worker.js'
  w.write_text((root/'tests/mock-mail.js').read_text()+extra+w.read_text())
def reseal(site,name):
 sw=site/'sw.js'
 sw.write_text(re.sub("('"+re.escape(name)+"':')[^']+",lambda m:m[1]+digest((site/name).read_bytes()),sw.read_text()))
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def serve(site):
 server=ThreadingHTTPServer(('127.0.0.1',0),lambda *a:Handler(*a,directory=str(site)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return server,f'http://127.0.0.1:{server.server_port}/'
