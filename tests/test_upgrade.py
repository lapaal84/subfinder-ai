"""Lokalt test med historiska utgåvor från Git. Ingen riktig inloggning."""
import os
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from engines import selected,skipped,not_run

root = Path(__file__).resolve().parents[1]
files = 'index.html sw.js memory.js email.js mail-worker.js mail-queue.js manifest.webmanifest icon-192.png icon-512.png touch.png'.split()

def deploy(ref=None):
    for name in files:
        dest = site/name
        if ref and ref not in ('49f0102','115c805','cdd990e','d9d4695','ffa2565','812883c') and name=='memory.js' or ref == '79a3ea1' and name == 'mail-queue.js':
            dest.unlink(missing_ok=True)
            continue
        dest.write_bytes(subprocess.check_output(['git','show',ref+':'+name],cwd=root)
                         if ref else (root/name).read_bytes())

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # Filbyten i samma sekund får inte ge ett falskt 304-svar.
        del self.headers["If-Modified-Since"]
        super().do_GET()
    def log_message(self,*args): pass
    def end_headers(self):
        self.send_header('Cache-Control','max-age=600')
        super().end_headers()

update = """async()=>{
 const reg=await navigator.serviceWorker.ready;
 const found=new Promise(resolve=>reg.addEventListener("updatefound",()=>resolve(reg.installing),{once:true}));
 await reg.update();
 const next=await Promise.race([found,new Promise((_,reject)=>setTimeout(()=>reject(Error("Ingen uppdatering")),10000))]);
 return new Promise(resolve=>{
   function check(){if(['activated','redundant'].includes(next.state))resolve(next.state)}
   next.addEventListener('statechange',check);
   check();
 });
}"""

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    site = Path(tmp)/'subfinder-ai'
    site.mkdir()
    server = ThreadingHTTPServer(('127.0.0.1',0),lambda *a: Handler(*a,directory=tmp))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/subfinder-ai/'
    for engine in selected(pw):
        options = {'executable_path':os.getenv('CHROMIUM')} if engine==pw.chromium else {}
        b = engine.launch(**options)
        if engine==pw.chromium:
            for ref,version in [('79a3ea1','0.6.1'),('125bd42','0.6.2'),('e7f13d8','0.6.3'),('8e6f5d2','0.7'),('79a09df','0.7.1'),('c5f75cc','0.7.2'),('587813f','0.7.3'),('9010f77','0.7.4'),('49f0102','0.7.5'),('115c805','0.7.5-bank1'),('cdd990e','0.7.6'),('d9d4695','0.7.6-r2'),('ffa2565','0.7.6-r3'),('812883c','0.7.6-r4')]:
                deploy(ref)
                p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=820,height=1024))
                p.goto(url)
                p.evaluate('async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener("controllerchange",r,{once:true}));return true}')
                old=['subfinder:'+url+':'+version]
                assert p.evaluate('caches.keys()')==old
                stale=(site/'email.js').read_bytes()
                deploy()
                (site/'email.js').write_bytes(stale)
                assert p.evaluate(update)=='redundant'
                assert p.evaluate('caches.keys()')==old
                deploy()
                assert p.evaluate(update)=='activated'
                assert p.evaluate('caches.keys()')==['subfinder:'+url+':0.7.6-r5']
                p.context.set_offline(True)
                p.reload()
                expect(p.locator('#diag-cache')).to_have_text('0.7.6')
                expect(p.locator('#mail-start')).to_have_text('E-postmodulen är redo.')
                p.locator('#mail-gmail').tap()
                expect(p.locator('#mail-note')).to_contain_text('internet')
                p.context.close()
                print(version,ref,'→ 0.7.6-r5 OK',flush=True)
        else:not_run('webkit','historiska uppgraderingar och skadat paket')
        deploy()
        for width in [390,820]:
            for bad in ['mail-queue.js','email.js','popup','channel']:
                p=b.new_page(service_workers='block',is_mobile=True,has_touch=True,
                             viewport=dict(width=width,height=950))
                p.add_init_script('window.open=()=>null')
                if bad=='channel':
                    p.add_init_script('window.BroadcastChannel=undefined')
                if bad.endswith('.js'):
                    p.route('**/'+bad+'?*',lambda route: route.abort() if bad=='mail-queue.js'
                            else route.fulfill(body='throw Error("old")',content_type='text/javascript'))
                p.goto(url)
                p.locator('#mail-gmail').tap()
                if bad=='popup':
                    expect(p.locator('#mail-note')).to_contain_text('Inget svar',timeout=10000)
                else:
                    expect(p.locator('#mail-start')).to_contain_text('HTTPS' if bad=='channel' else bad)
                p.locator('#demo').tap()
                assert '419,00' in p.inner_text('#monthly')
                p.context.close()
            print(engine.name,width,'startfel och bankanalys OK',flush=True)
        b.close()
    skipped('test_upgrade')
    server.shutdown()
