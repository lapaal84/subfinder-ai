"""Simulerade anslutningar. Inga riktiga klienter, konton eller nätanrop till leverantörer."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from datetime import datetime,timezone,timedelta
import tempfile,threading,os,shutil,json
from playwright.sync_api import sync_playwright,expect
from engines import selected,skipped

root=Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory()
os.chdir(tmp.name)
for f in ['index.html','email.js','memory.js','mail-queue.js','oauth.html','oauth.js','mail-worker.js','manifest.webmanifest','icon-192.png','icon-512.png','touch.png']:
 shutil.copy(root/f,f)
html=Path('index.html')
import re
html.write_text(re.sub(r'(client-id" content=")[^"]*',r'\g<1>synthetic',html.read_text()))
if os.getenv("SMART_TEST"):
 # Endast separat testkopia med syntetiskt klient-ID, mockad transport och egen SRI.
 import base64,hashlib
 module=Path("memory.js")
 module.write_text(module.read_text().replace("const allowMail=false;", "const allowMail=true;"))
 digest=base64.b64encode(hashlib.sha256(module.read_bytes()).digest()).decode()
 html.write_text(re.sub(r'(memory.js\?v=[0-9.]+" integrity="sha256-)[^"]+',lambda m:m[1]+digest,html.read_text()))
worker=Path('mail-worker.js')
worker.write_text((root/'tests/mock-mail.js').read_text()+'\n'+worker.read_text())
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
today=datetime.now(timezone.utc).date().isoformat()
with sync_playwright() as pw:
 for engine in selected(pw):
  opts={'executable_path':os.getenv('CHROMIUM')} if engine==pw.chromium and os.getenv('CHROMIUM') else {}
  browser=engine.launch(**opts)
  ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844},has_touch=True)
  errors=[]
  def route(r):
   u=r.request.url
   if u.startswith(url):return r.continue_()
   if u=='https://accounts.google.com/gsi/client':
    return r.fulfill(content_type='application/javascript',body="""
      window.google={accounts:{oauth2:{
       initTokenClient(c){
         if(!c.scope.endsWith('/gmail.readonly')||c.include_granted_scopes)throw Error('scope');
         return {requestAccessToken(){setTimeout(()=>c.callback({access_token:'"""+user+"""',expires_in:3600}),200)}}
       },hasGrantedAllScopes(){return true}
      }}};
    """)
   if u.startswith('https://login.microsoftonline.com/common/oauth2/v2.0/authorize?'):
    q=parse_qs(urlparse(u).query)
    assert q['code_challenge_method']==['S256'] and len(q['code_challenge'][0])==43
    assert q['scope']==['https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read']
    assert q['redirect_uri']==[url+'oauth.html']
    dest=url+'oauth.html#code=mock-code&state='+q['state'][0]
    return r.fulfill(content_type='text/html',body='<script>location.replace('+json.dumps(dest)+')</script>')
   errors.append(u)
   r.abort()
  ctx.route('**/*',route)
  ctx.on('weberror',lambda e:errors.append(str(e.error)))
  p=ctx.new_page()
  p.set_default_timeout(7000)
  p.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}})")
  p.goto(url)
  def add(provider,name,address=None):
   global user
   user=name
   with ctx.expect_page(timeout=8000) as popup:
    p.locator('#mail-'+provider).tap()
   if provider=='gmail':popup.value.locator('#login').tap(timeout=5000)
   row=p.locator('.mail-account').filter(has_text=(address or name)+'@example.invalid')
   expect(row).to_have_count(1)
   return row
  if os.getenv('POLICY_TEST'):
   from uuid import uuid4
   secret=str(uuid4())
   def m(k):return p.locator('#mem-'+k)
   p.locator('#mem-controls summary').click()
   m('pass').fill(secret)
   m('create').click()
   expect(m('state')).to_contain_text('Bankminne')
   expect(m('gmail')).to_be_hidden()
   live=add('gmail','memory')
   live.get_by_text('Sök',exact=True).click()
   expect(live).to_contain_text('Komplett',timeout=40000)
   expect(p.locator('#diag-policy')).to_contain_text('messages.get')
   expect(p.locator('#mail-results')).to_contain_text('Spotify')
   p.evaluate("""()=>{
     const now=Math.floor(Date.now()/86400000);
     const g=[-60,-30,0].map(x=>({t:now+x,a:9900,n:'DemoStudio'}));
     const c=classify('demostudio',g,now);
     window.dispatchEvent(new CustomEvent('bank-analysis',{detail:{series:[{...c,coverage:now}],transactions:[]}}));
   }""")
   m('bank').check()
   p.wait_for_function("async secret=>(await SmartMemory.unlock(await SmartMemory.read(),secret)).meta.bank.length===1",arg=secret)
   with p.expect_download() as dl:m('export').click()
   bundle=json.loads(dl.value.path().read_bytes())
   assert bundle['head']['format']=='SF-BANK-1' and bundle['parts']==[]
   data=p.evaluate('async ([b,s])=>(await SmartMemory.unlock(b,s)).meta',[bundle,secret])
   assert data['bank'][0]['k']=='demostudio' and data['accounts']==data['choices']==[]
   assert all(x not in json.dumps(data) for x in ['@','Spotify','gmailId','history','token'])
   denied=add('gmail','denied')
   denied.get_by_text('Sök',exact=True).click()
   expect(denied).to_have_count(0)
   expect(p.locator('#mail-note')).to_contain_text('nekade åtkomst')
   expect(live).to_have_count(1)
   p.reload()
   p.locator('#mem-controls summary').click()
   m('pass').fill(secret)
   m('open').click()
   expect(m('state')).to_contain_text('1 serier')
   expect(p.locator('.mail-account')).to_have_count(0)
   assert 'Spotify' not in p.locator('#mail-results').text_content()
   p.on('dialog',lambda d:d.accept())
   m('delete').click()
   expect(m('state')).to_contain_text('Avaktiverat')
   bundle['head']['format']='SF-GCM-1'
   m('pass').fill(secret)
   m('file').set_input_files(dict(name='old.sfm',mimeType='application/octet-stream',buffer=json.dumps(bundle).encode()))
   expect(m('error')).to_contain_text('blockerat')
   assert not p.evaluate('SmartMemory.inspect()')
   assert not errors,errors
   print(engine.name,'Gmail sessionsbundet, bank separat, nekad åtkomst och äldre kopia OK',flush=True)
   browser.close()
   continue
  if os.getenv('SMART_TEST'):
   from smart_browser import exercise
   def set_account(name):
    global user
    user=name
   exercise(p,engine.name,add,set_account)
   assert not errors,errors
   browser.close()
   continue
  first=add('gmail','one')
  second=add('gmail','two')
  graph=add('ms','graph')
  p.select_option('#mail-period','0')
  p.locator('#mail-all').click()
  for a in [first,second,graph]:expect(a).to_contain_text('Klar · All tillgänglig historik',timeout=35000)
  assert not errors,errors
  cards=p.locator('.mail-card')
  spotify=cards.filter(has_text='Spotify')
  expect(spotify).to_have_count(1)
  expect(spotify).to_contain_text('Möjligt')
  def bank():
   data=f'Datum;Text;Belopp\n{today};PayPal;-119\n{today};PayPal;-149'.encode()
   p.locator('#file').set_input_files(dict(name='bank.csv',mimeType='text/csv',buffer=data))
   expect(spotify).to_contain_text('Spotify · Aktivt')
  bank()
  bank()
  expect(spotify).to_have_count(1)
  expect(spotify).to_contain_text('Bankmatchning · PayPal')
  assert p.inner_text('#monthly').startswith('0,00')
  expect(cards.filter(has_text='Netflix')).to_contain_text('Avslutat')
  assert 'Disney+' not in p.text_content('#mail-results')
  assert 'Bankmatchning' not in cards.filter(has_text='Netflix').text_content()
  assert not p.locator('#mail-results img,#mail-results script').count()
  links=p.locator('#mail-results a').evaluate_all("aa=>aa.map(a=>[a.href,a.rel,a.referrerPolicy])")
  assert links
  for href,rel,policy in links:
   assert urlparse(href).scheme=='https' and '.invalid' not in href
   assert rel=='noopener noreferrer' and policy=='no-referrer'
  spotify.get_by_text('Uppsägningshjälp och kunduppgifter',exact=True).click()
  expect(spotify).to_contain_text('Möjligt registreringsmejl')
  expect(spotify).to_contain_text('Uppsägningstid · 1 månad')
  spotify.locator('.mail-field').filter(has_text='Kundnummer').first.get_by_text('Kopiera').tap()
  assert p.evaluate('window.copied')=='C-129'
  spotify.get_by_text('Utkast · one@example.invalid',exact=True).click()
  draft=spotify.locator('textarea')
  assert 'Kundnummer: C-129' in draft.input_value()
  assert 'Ordernummer: ORD-44X' in draft.input_value()
  assert 'two@' not in draft.input_value()
  draft.fill('Ändrad text')
  spotify.get_by_text('Markera avslutat',exact=True).click()
  expect(spotify).to_contain_text('Spotify · Avslutat')
  assert draft.input_value()=='Ändrad text'
  spotify.get_by_text('Bekräfta',exact=True).click()
  expect(spotify).to_contain_text('Status vald av dig')
  spotify.get_by_text('Dölj',exact=True).click()
  expect(spotify).to_have_count(0)
  p.get_by_text('Dolda (1)',exact=True).click()
  p.get_by_text('Visa Spotify',exact=True).click()
  expect(spotify).to_have_count(1)
  content=p.text_content('#mail-results')
  for source in ['Inkorg','Kampanjer','Skräppost','Skickat','Papperskorg','Arkiv','Mina kvitton','Rot / Barn / Under','Osäker källa','Prishöjning','Provperiod','Faktura','Förnyelse','Kvitto']:
   assert source in content,source
  for source in ['one@','two@','graph@']:assert source in spotify.text_content()
  p.get_by_label('Status',exact=True).select_option('Reklam')
  review=p.locator('.mail-review').first
  expect(review).to_be_visible()
  assert not review.locator('textarea').count()
  review.get_by_text('Återställ som möjlig').tap()
  restored=cards.filter(has_text='Adobe').first
  expect(restored).to_contain_text('Okänd kostnad')
  assert not restored.locator('textarea').count()
  restored.get_by_text('Återställ status',exact=True).tap()
  p.get_by_label('Sortera efter',exact=True).select_option('Kostnad')
  p.select_option('#mail-period','365')
  p.locator('#mail-all').tap()
  p.locator('dialog').get_by_text('Avbryt').tap()
  expect(spotify).to_have_count(1)
  p.locator('#mail-all').tap()
  p.locator('dialog').get_by_text('Sök efter nya mejl',exact=True).tap()
  for a in [first,second]:expect(a).to_contain_text('Klar · 365 dagar',timeout=40000)
  expect(spotify).to_have_count(1)
  for width in [320,820,390]:
   p.set_viewport_size(dict(width=width,height=944))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  first.get_by_text('Koppla från').click()
  assert 'one@' not in spotify.text_content()
  p.select_option('#mail-period','30')
  ranged=add('gmail','range')
  ranged.get_by_text('Sök',exact=True).click()
  expect(ranged).to_contain_text('Klar · 30 dagar · 0 mejl',timeout=25000)
  assert 'range@' not in p.text_content('#mail-results')
  quota=add('gmail','quota')
  quota.get_by_text('Sök',exact=True).click()
  expect(quota).to_contain_text('API-gräns nådd')
  slow=add('gmail','slow')
  slow.get_by_text('Sök',exact=True).click()
  slow.get_by_text('Avbryt').click()
  expect(slow).to_contain_text('Avbruten')
  expired=add('gmail','expired')
  expired.get_by_text('Sök',exact=True).click()
  expect(expired).to_contain_text('Åtkomsten har gått ut')
  p.select_option('#mail-mode','full')
  paused=add('gmail','resume')
  paused.get_by_text('Sök',exact=True).click()
  expect(paused).to_contain_text('1 mejl lästa av cirka 2')
  p.wait_for_timeout(1000)  # Låt köintervallet på 640 ms löpa ut för att testa pågående hämtning.
  paused.get_by_text('Avbryt').click()
  expect(paused).to_contain_text('ofullständig')
  assert 'resume@' in spotify.text_content()
  p.select_option('#mail-mode','fast')
  paused.get_by_role('button',name='Återuppta',exact=True).click()
  expect(paused).to_contain_text('2 mejl lästa · Grundlig · Komplett')
  p.select_option('#mail-mode','full')
  old=add('gmail','renew')
  old.get_by_text('Sök',exact=True).click()
  expect(old).to_contain_text('Åtkomsten har gått ut')
  new=add('gmail','reauth','renew')
  expect(new.get_by_role('button',name='Återuppta',exact=True)).to_be_visible()
  new.get_by_role('button',name='Återuppta',exact=True).click()
  expect(new).to_contain_text('2 mejl lästa · Grundlig · Komplett')
  assert 'renew@' in spotify.text_content()
  assert p.evaluate('localStorage.length+sessionStorage.length')==0
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.locator('#clear').click()
  assert not cards.count() and not p.locator('.mail-account').count()
  assert not errors,errors
  # Samma underlag ska ge samma gemensamma kort i båda ordningarna.
  def recurring_bank():
   data='Datum;Text;Belopp\n'
   for i,price in enumerate([129,99,99]):
    date=datetime.now(timezone.utc).date()-timedelta(days=i*30)
    data+=f'{date};Spotify;-{price}\n'
   p.locator('#file').set_input_files(dict(name='series.csv',mimeType='text/csv',buffer=data.encode()))
   expect(p.locator('#monthly')).to_contain_text('129,00')
   p.locator('#scan').tap()
   expect(p.locator('#scan-feedback')).to_contain_text('Analys klar')
  def registration():
   account=add('gmail','series')
   account.get_by_text('Sök',exact=True).tap()
   expect(account).to_contain_text('Klar ·',timeout=20000)
  for before,after in [(recurring_bank,registration),(registration,recurring_bank)]:
   before()
   after()
   expect(spotify).to_have_count(1)
   expect(spotify).to_contain_text('Bank + e-post')
   expect(spotify).to_contain_text('Högre än')
   expect(spotify).to_contain_text('Beräknad nästa')
   expect(spotify).to_contain_text('Möjligt registreringsmejl')
   expect(p.locator('#sync-feedback')).to_contain_text('samordnats')
   expect(p.locator('.joint-total')).to_have_count(1)
   expect(p.locator('.joint-total')).to_contain_text('129,00')
   assert not spotify.locator('textarea').count()
   p.locator('#clear').tap()
   assert not p.locator('.joint-total').count()
  assert not errors,errors
  # Payment Hunter, samma produkt genom två olika flöden.
  recurring_bank()
  registration()
  expect(spotify).to_contain_text('Bank + e-post')
  p.select_option('#hunter-period','0')
  spotify.get_by_text('Identifiera abonnemang',exact=True).tap()
  expect(p.locator('.mail-account')).to_contain_text('Djupsökning · Komplett',timeout=20000)
  expect(spotify).to_have_count(1)
  expect(spotify).to_contain_text('Bank + e-post')
  expect(p.locator('.joint-total')).to_contain_text('129,00')
  other=add('gmail','extra')
  data='Datum;Text;Belopp\n'
  for i in range(6):
   date=datetime.now(timezone.utc).date()-timedelta(days=i*30)
   data+=f'{date};CCBill.com;-99\n'
  p.locator('#file').set_input_files(dict(name='test.csv',mimeType='text/csv',buffer=data.encode()))
  card=p.locator('.hunter-card')
  expect(card).to_have_count(1)
  expect(card).to_contain_text('Okänd tjänst via ccbill')
  assert not card.locator('textarea').count()
  p.get_by_text('Undersök alla okända betalningar',exact=True).tap()
  for a in [other,p.locator('.mail-account').first]:
   expect(a).to_contain_text('Djupsökning · Komplett',timeout=30000)
  expect(p.locator(".mail-review").filter(has_text="Spotify")).to_have_count(1)
  card.get_by_text('Klassificera eller dela upp',exact=True).tap()
  card.get_by_placeholder('Endast tjänstens namn').fill('Studio')
  card.get_by_label('Klassificering',exact=True).select_option('Sannolikt')
  card.get_by_label('Konto enligt dig').select_option(index=1)
  card.get_by_text('Spara för sessionen').tap()
  expect(card).to_contain_text('Dina val')
  assert 'Studio' in card.locator('textarea').input_value()
  for width in [320,390,820]:
   p.set_viewport_size(dict(width=width,height=890))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  card.get_by_text('Återställ bankserie').tap()
  expect(card).to_contain_text('Automatisk bedömning')
  card.get_by_text('Välj betalningar för en egen delserie').tap()
  for i in range(3):card.locator('[type=checkbox]').nth(i).check()
  card.get_by_text('Dela serie').tap()
  expect(card).to_have_count(2)
  card.first.get_by_text('Klassificera eller dela upp').tap()
  card.first.get_by_text('Återställ bankserie').tap()
  expect(card).to_have_count(1)
  p.locator('#clear').tap()
  expect(card).to_have_count(0)
  assert not errors,errors
  # Kontospecifik återanslutning efter utgången åtkomst.
  p.select_option('#mail-mode','full')
  renew=add('gmail','renew')
  renew.get_by_text('Sök',exact=True).tap()
  expect(renew).to_contain_text('Åtkomsten har gått ut')
  assert renew.locator('progress').evaluate('m=>m.position<1')
  for user in ['wrong','reauth']:
   with ctx.expect_page() as popup:
    renew.get_by_text('Återanslut och fortsätt').tap()
   popup.value.locator('#login').tap()
   if user=='wrong':
    expect(p.locator('#mail-note')).to_contain_text('Fel Gmail-konto')
    assert 'wrong@' not in p.text_content('#mail-results')
    expect(renew).to_contain_text('Åtkomsten har gått ut')
  expect(renew).to_contain_text('2 mejl lästa · Grundlig · Komplett')
  expect(renew).to_contain_text('Återanvända 0')
  assert renew.locator('progress').evaluate('m=>m.position===1')
  renew.get_by_text('Ny sökning').tap()
  p.locator('dialog').get_by_text('Avbryt').tap()
  expect(renew).to_contain_text('Komplett')
  p.locator('#clear').tap()
  assert not errors,errors
  flaky=add('gmail','flaky')
  flaky.get_by_text('Sök',exact=True).tap()
  expect(flaky).to_contain_text('1 mejl lästa')
  tab=ctx.new_page()
  tab.bring_to_front()
  p.wait_for_timeout(1700)
  p.bring_to_front()
  tab.close()
  expect(flaky).to_contain_text('Ofullständig')
  assert flaky.locator('progress').evaluate('m=>m.position<1')
  flaky.get_by_text('Ny sökning').tap()
  p.locator('dialog').get_by_text('Fortsätt tidigare sökning').tap()
  expect(flaky).to_contain_text('2 mejl lästa · Grundlig · Komplett')
  flaky.get_by_text('Ny sökning').tap()
  p.locator('dialog').get_by_text('Sök efter nya mejl',exact=True).tap()
  expect(flaky).to_contain_text('Återanvända 2')
  expect(flaky).to_contain_text('Komplett')
  flaky.get_by_text('Ny sökning').tap()
  p.locator('dialog').get_by_text('Starta om hela sökningen').tap()
  expect(flaky).to_contain_text('Nyanalyserade 2')
  expect(flaky).to_contain_text('Komplett')
  p.locator('#clear').tap()
  assert not errors,errors
  print(engine.name,'simulerad OAuth och e-post OK',flush=True)
  browser.close()
skipped('test_mail')
server.shutdown()
