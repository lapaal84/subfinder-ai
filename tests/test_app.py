"""Kör från projektroten med python tests/test_app.py."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os,shutil,tempfile,threading
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory()
os.chdir(tmp.name)
import fixtures
assets=['index.html','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','touch.png']
site=Path('subfinder-ai')
site.mkdir()
for name in assets:shutil.copy(root/name,site/name)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/subfinder-ai/'
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.webkit]:
  options={}
  if engine==pw.chromium and os.getenv('CHROMIUM'):
   options['executable_path']=os.environ['CHROMIUM']
  b=engine.launch(**options)
  for width in [320,390,820]:
   p=b.new_page(viewport=dict(width=width,height=850),is_mobile=True,has_touch=True)
   p.set_default_timeout(6000)
   errors=[]
   p.on('pageerror',lambda e: errors.append(str(e)))
   p.on('console',lambda m:errors.append(m.text) if 'Content Security Policy' in m.text else None)
   p.on('request',lambda r: errors.append(r.url) if r.url not in [url]+[url+x for x in assets] or r.method!='GET' else None)
   p.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
   p.goto(url)
   if engine==pw.chromium:p.get_by_text('Appen är redo',exact=False).wait_for()
   p.locator('#demo').tap()
   assert '419,00' in p.inner_text('#monthly')
   assert p.locator('article').count()==5
   def load(file):
    if isinstance(file,str):file=dict(name=file,mimeType="application/octet-stream",buffer=Path(file).read_bytes())
    p.locator('#file').set_input_files(file)
    p.locator('#status').filter(has_not_text='Läser').wait_for()
    return p.inner_text('#status')
   for f in ['bank.csv','komma.csv','tab.csv','bank.xlsx','bank.csv.zip','bank.xlsx.zip','extra.xlsx']:
    s=load(f)
    assert '36 utgifter · 6 övriga belopp · 0' in s,(f,s)
    assert p.locator('article div:first-child > b').all_text_contents()==['Netflix','Spotify','Okänd tjänst'],(f,p.inner_text('#results'))
    assert '278,00' in p.inner_text('#monthly')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   def testcsv(lines):
    return load(dict(name='test.csv',mimeType='text/csv',buffer=('Datum;Text;Belopp\n'+lines).encode()))
   s=testcsv('2024-02-30;Fel;-1\n20240101;Lön;120\n01/02/2024;A;−1 234,50 kr\n2024-03-01;B;1.234,50-\n2024-03-01;C;1,2,3')
   assert '2 utgifter · 1 övriga belopp · 2' in s,s
   for name,costs,count in [('Spotify',[119,119],1),('Netflix',[119,145,145],1),('Willys',[80]*3,0),('<img src=x onerror=alert(1)>',[90]*3,1),('Spotify',[99]*3,1)]:
    testcsv('\n'.join(f'{d};"{name}";-{c}' for d,c in zip(['2024-01-31','2024-02-29','2024-03-31'],costs)))
    assert p.locator('article').count()==count and not p.locator('#results img').count()
   assert p.evaluate("[amount('1 234,50'),amount('1234.50'),amount('(99,90)'),amount('1.234'),date('2023-02-29'),date('2024-02-29').toISOString().slice(0,10)]")==[123450,123450,-9990,None,None,'2024-02-29']
   assert 'Kontrollsumman' in load('crc.zip')
   assert not p.locator('article').count() and p.locator('#mapping').is_hidden()
   assert '1 ogiltiga' in load(dict(name='fel.csv',mimeType='text/csv',buffer=b'Datum,Text,Belopp\n2024-01-02,Spotify,-12,90'))
   assert 'exakt en' in load('multi.zip')
   for dates,period in [(['2024-01-01','2024-01-08','2024-01-15','2024-01-22'],'Veckovis'),(['2023-12-01','2024-03-01','2024-06-01'],'Kvartalsvis'),(['2023-03-01','2024-03-01'],'Årsvis')]:
    testcsv('\n'.join(d+';Okänd;-90' for d in dates))
    assert period in p.inner_text('#results') and not p.locator('article input').is_checked()
   testcsv('2024-01-02;Netflix;100\n2024-02-02;Netflix;100\n2024-03-02;Netflix;100\n2024-03-02;Netflix;100')
   p.select_option('#sign','positive')
   p.locator('#scan').tap()
   assert '1 möjliga' in p.inner_text('#status') and '1 200,00' in p.inner_text('#yearly').replace(' ',' ')
   p.locator('article input').tap()
   assert p.inner_text('#monthly').startswith('0,00')
   testcsv('2024-01-02;Spotify;-100\n2024-02-02;Spotify;-100\n2024-03-02;Spotify;-100\n2024-09-02;Lön;500')
   assert 'avslutad' in p.inner_text('#results') and not p.locator('article input').is_checked()
   p.select_option('#name','0')
   p.locator('#scan').tap()
   assert 'tre olika' in p.inner_text('#status') and not p.locator('article').count()
   p.locator('#clear').tap()
   assert not p.locator('#name option').count()
   assert 'skadad'  in load(dict(name='bad.zip',mimeType='application/zip',buffer=b'PK1234'))
   p.locator('#clear').tap()
   assert not p.locator('article').count() and p.locator('#sign option').count()==2 and not p.locator('#name option').count() and not errors,errors
   def series(name,prices,months=None):
    months=months or range(1,len(prices)+1)
    testcsv('\n'.join(f'2025-{m:02}-15;{name};-{a}' for m,a in zip(months,prices)))
   def checkgroup(i,checked):
    assert p.locator('.group').nth(i).locator('article').count()==1,p.inner_text('#results')
    assert p.locator('article input').is_checked()==checked
   for name in ['Apple.com/bill','Google *YouTube','PAYPAL *SPOTIFY','Klarna']:
    series(name,[99]*3)
    checkgroup(1,False)
    series(name,[99])
    assert not p.locator('article').count()
   for name in ['BookBeat','TV4 Play','Microsoft 365','Disney+','Podme','NordVPN']:
    series(name,[99,99,129,129],[1,2,4,5])
    checkgroup(0,True)
    assert '129,00' in p.inner_text('#monthly') and 'lucka' in p.inner_text('#results')
   series('Netflix',[120,80,150])
   checkgroup(1,False)
   series('Årsprenumeration Tidning',[999])
   checkgroup(1,False)
   series('Spotify',[999])
   assert not p.locator('article').count()
   series('Okänd verkstad',[110,300,75])
   checkgroup(2,False)
   for name in ['Egen överföring','Månadssparande','BRF Ängen','Hyra','Bolån','Avanza','ICA Nära']:
    series(name,[100]*4)
    assert not p.locator('article').count()
   series('Nextory',[99,100,101])
   checkgroup(0,True)
   p.locator('article summary').tap()
   p.locator('table').wait_for()
   assert p.locator('tr').count()==3
   assert not errors,errors
   if engine==pw.chromium:
    paths=p.evaluate('async()=> (await (await caches.open((await caches.keys())[0])).keys()).map(r=>r.url)')
    assert sorted(paths)==sorted(url+x for x in assets if x!='sw.js'),paths
    p.context.set_offline(True)
    p.reload()
    p.locator('#demo').tap()
    assert p.locator('article').count()==5
    assert 'Nextory' not in p.inner_text('body')
   assert not errors,errors
   print(engine.name,b.version,width,'OK',flush=True)
   p.close()
  b.close()
server.shutdown()
