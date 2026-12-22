"""Säkerhetscenter, återkallelse, förlängning, tvåstegsläge och nätspärr i webbläsare. Simulerat Gmail.

ENGINES=chromium begränsar motorerna när WebKit för Playwright saknas."""
import os,re,tempfile,zipfile,io
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from security_env import deploy,serve,sdk,reseal

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 site=Path(tmp)/'mock';site.mkdir();deploy(site);server,url=serve(site)
 real=Path(tmp)/'real';real.mkdir();deploy(real,False)
 # Provkrok i arbetaren. Själva nätspärren kommer från den oförändrade service workern.
 w=real/'mail-worker.js'
 w.write_text(w.read_text()+"""
self.addEventListener('securitypolicyviolation',e=>postMessage({blocked:e.blockedURI||e.effectiveDirective}));
const old=self.onmessage;self.onmessage=async e=>{if(!e.data.probe)return old(e);
 let state;try{await fetch(e.data.probe,{mode:'no-cors'});state='sent'}catch{state='failed'}
 setTimeout(()=>postMessage({probe:e.data.probe,state}),100)};
""")
 reseal(real,'mail-worker.js');server2,url2=serve(real)
 for name in os.getenv('ENGINES','chromium,webkit').split(','):
  engine=getattr(pw,name)
  browser=engine.launch(**({'executable_path':os.environ['CHROMIUM']} if name=='chromium' and os.getenv('CHROMIUM') else {}))
  ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844},has_touch=True)
  errors=[];login={'token':'','expires':3600}
  def route(r):
   u=r.request.url
   if u.startswith(url):return r.continue_()
   if u=='https://accounts.google.com/gsi/client':
    return r.fulfill(content_type='application/javascript',body=sdk.replace('TOKEN',repr(login['token'])).replace('EXPIRES',str(login['expires'])))
   errors.append(u);r.abort()
  ctx.route('**/*',route)
  p=ctx.new_page();p.set_default_timeout(8000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('dialog',lambda d:d.accept())
  p.goto(url)
  def sec(k):return p.locator('#sec-'+k)
  def sign(button,token,expires=3600):
   login.update(token=token,expires=expires)
   with ctx.expect_page() as popup:button.tap()
   popup.value.locator('#login').tap()
   return popup.value
  def add(token,address=None,expires=3600):
   sign(p.locator('#mail-gmail'),token,expires)
   row=p.locator('.mail-account').filter(has_text=(address or token)+'@example.invalid')
   expect(row).to_have_count(1);return row
  # Utgångsläge
  expect(sec('version')).to_contain_text('0.7.6')
  expect(sec('memory')).to_have_text('Avaktiverat')
  expect(sec('mail')).to_have_text('Avstängd i programkoden')
  for k in ['lock-now','export','delete','revoke','disconnect','clear']:expect(sec(k)).to_be_disabled()
  # Tvåstegsläget läser hela träffar och granskar övriga via rubrik.
  p.select_option('#mail-mode','smart');p.select_option('#mail-period','0')
  bulk=add('bulk')
  expect(sec('gmail')).to_contain_text('1 anslutna')
  bulk.get_by_text('Sök',exact=True).tap()
  expect(bulk).to_contain_text('3 mejl lästa · Balanserad · Komplett',timeout=20000)
  expect(bulk).to_contain_text('varav via rubrik 1')
  expect(p.locator('#mail-results')).to_contain_text('Spotify')
  assert 'example.invalid' not in p.locator('#sakerhet').inner_text()
  # Förlängning under pågående session, först med fel konto.
  short=add('short',expires=800)
  extend=short.get_by_text('Förläng åtkomsten utan avbrott')
  expect(extend).to_be_visible()
  expect(bulk.get_by_text('Förläng åtkomsten utan avbrott')).to_be_hidden()
  tab=sign(extend,'wrong')
  expect(p.locator('#mail-note')).to_contain_text('Fel Gmail-konto valdes')
  expect(short).to_have_count(1)
  sign(extend,'fresh')
  expect(p.locator('#mail-note')).to_contain_text('förlängd')
  expect(extend).to_be_hidden(timeout=4000)
  short.get_by_text('Sök',exact=True).tap()
  expect(short).to_contain_text('Komplett',timeout=20000)
  # Återkallelse, bekräftad och obekräftad.
  bulk.get_by_text('Återkalla Google-åtkomst').tap()
  expect(p.locator('#mail-note')).to_contain_text('Google bekräftar',timeout=15000)
  expect(bulk).to_have_count(0)
  assert 'bulk@' not in p.locator('#mail-results').text_content()
  stuck=add('stuck');stuck.get_by_text('Återkalla Google-åtkomst').tap()
  expect(p.locator('#mail-note')).to_contain_text('kunde inte bekräftas',timeout=20000)
  expect(stuck).to_have_count(0)
  sec('disconnect').tap();expect(p.locator('.mail-account')).to_have_count(0)
  # Bankminne via säkerhetscentret
  p.locator('#mem-controls summary').tap()
  p.locator('#mem-pass').fill('syntetisk lösenfras 1');p.locator('#mem-create').tap()
  expect(sec('lock')).to_contain_text('Upplåst · låses efter 15')
  expect(sec('saved')).not_to_contain_text('Ingen')
  with p.expect_download() as dl:sec('export').tap()
  assert dl.value.suggested_filename=='SubFinder.sfm'
  sec('lock-now').tap();expect(sec('lock')).to_have_text('Låst')
  # Diagnostiken visar inga avvikelser och inga privata uppgifter.
  sec('test').tap()
  expect(sec('results').locator('li')).to_have_count(10)
  text=sec('results').inner_text()
  assert 'Avvikelse' not in text and '@' not in text,text
  assert text.count('Godkänt')>=6,text
  sec('delete').tap();expect(sec('memory')).to_have_text('Avaktiverat')
  # Manipulerade filer ger tydligt fel och krascher inte.
  def load(n,b):
   p.locator('#file').set_input_files(dict(name=n,mimeType='application/octet-stream',buffer=b))
   expect(p.locator('#status')).not_to_contain_text('Läser');return p.locator('#status').inner_text()
  def pack(n,data):
   f=io.BytesIO()
   with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:z.writestr(n,data)
   return f.getvalue()
  assert 'otillåtna filnamn' in load('a.zip',pack('../bank.csv','x'))
  assert 'stor' in load('b.zip',pack('bank.csv',b'\0'*30000000))
  assert '8 MB' in load('c.csv',b'a'*8000001)
  bomb='<!DOCTYPE x [<!ENTITY a "aaaa">]><worksheet/>'
  f=io.BytesIO()
  with zipfile.ZipFile(f,'w') as z:
   z.writestr('xl/workbook.xml',bomb)
  assert 'skadad' in load('d.xlsx',f.getvalue())
  for width in [320,390,820]:
   p.set_viewport_size(dict(width=width,height=900))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  assert p.evaluate('localStorage.length+sessionStorage.length')==0
  assert not errors,errors
  ctx.close()
  # Den riktiga service workern ger arbetaren en webbläsartvingad nätspärr.
  if name=='chromium':
   ctx=browser.new_context()
   ctx.route(lambda u:not u.startswith(url2),lambda r:r.abort())
   p=ctx.new_page();p.goto(url2)
   p.evaluate('async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener("controllerchange",r,{once:true}))}')
   probe="""target=>new Promise(resolve=>{const w=new Worker('./mail-worker.js?v=0.7.6'),seen=[];
     w.onmessage=e=>{if(e.data.blocked)seen.push(e.data.blocked);if(e.data.probe){w.terminate();resolve([e.data.state,seen.length])}};
     w.postMessage({probe:target})})"""
   for target in ['https://evil.invalid/x',url2+'manifest.webmanifest','https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send',
                  'https://gmail.googleapis.com/gmail/v1/users/annan/messages','https://oauth2.googleapis.com/token','data:text/plain,x']:
    assert p.evaluate(probe,target)==['failed',1],(target,p.evaluate(probe,target))
   for target in ['https://gmail.googleapis.com/gmail/v1/users/me/profile','https://oauth2.googleapis.com/revoke']:
    assert p.evaluate(probe,target)[1]==0,target
   ctx.close()
  print(name,browser.version,'säkerhetscenter, återkallelse, förlängning, filgränser och nätspärr OK',flush=True)
  browser.close()
 server.shutdown();server2.shutdown()
