"""Huvudflöden i WebKitGTK via WebKitWebDriver. Komplement när Playwrights WebKit saknas.

Kräver paketen webkit2gtk-driver och selenium. Kör: xvfb-run -a python tests/test_webkitgtk.py
Motorn är besläktad med Safari men är inte Safari på iPad eller iPhone."""
import re,tempfile,time,datetime,glob,os
from pathlib import Path
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
from security_env import deploy,serve,sdk,reseal,digest

def browser():
 o=Options();o.binary_location=os.getenv('MINIBROWSER') or glob.glob('/usr/lib/*/webkit2gtk-4.*/MiniBrowser')[0]
 o.add_argument('--automation')
 return webdriver.WebKitGTK(options=o,service=Service(os.getenv('WEBKITDRIVER','/usr/bin/WebKitWebDriver')))
with tempfile.TemporaryDirectory() as tmp:
 site=Path(tmp)/'mock';site.mkdir();deploy(site)
 # Googles skript ersätts av en lokal attrapp. Kontot läses ur en separat fil.
 js=site/'oauth.js';js.write_text(js.read_text().replace('https://accounts.google.com/gsi/client','./sdk.js'))
 page=site/'oauth.html';page.write_text(re.sub(r'(integrity="sha256-)[^"]+',lambda m:m[1]+digest(js.read_bytes()),page.read_text()))
 def login(token,expires=3600):(site/'sdk.js').write_text(sdk.replace('TOKEN',repr(token)).replace('EXPIRES',str(expires)))
 server,url=serve(site)
 real=Path(tmp)/'real';real.mkdir();deploy(real,False)
 w=real/'mail-worker.js'
 w.write_text(w.read_text()+"""
const old=self.onmessage;let blocked=0;self.addEventListener('securitypolicyviolation',()=>blocked++);
self.onmessage=async e=>{if(!e.data.probe)return old(e);let state;
 try{await fetch(e.data.probe,{mode:'no-cors'});state='sent'}catch{state='failed'}setTimeout(()=>postMessage({probe:1,state,blocked}),200)};""")
 reseal(real,'mail-worker.js');server2,url2=serve(real)
 d=browser();d.set_script_timeout(30)
 def text(css):return d.execute_script('return Array.from(document.querySelectorAll(arguments[0]),e=>e.textContent).join("\\n")',css)
 def wait(css,part,seconds=20):
  try:WebDriverWait(d,seconds,.1).until(lambda _:part in text(css))
  except Exception:raise AssertionError((css,part,text(css)[:600]))
 def click(css,label=None):
  d.execute_script("""const e=[...document.querySelectorAll(arguments[0])].find(e=>!arguments[1]||e.textContent===arguments[1]);
   if(!e)throw Error('saknas '+arguments[1]);e.scrollIntoView({block:'center'})""",css,label)
  for e in d.find_elements(By.CSS_SELECTOR,css):
   if not label or e.get_property('textContent')==label:e.click();return
 def upload(name,data):
  f=Path(tmp)/name;f.write_bytes(data);d.find_element(By.ID,'file').send_keys(str(f))
 def sign(css,label,token,expires=3600):
  login(token,expires);main=d.current_window_handle;before=set(d.window_handles)
  click(css,label)
  WebDriverWait(d,10).until(lambda _:set(d.window_handles)-before)
  d.switch_to.window((set(d.window_handles)-before).pop())
  WebDriverWait(d,10).until(lambda _:d.find_element(By.ID,'login').is_displayed())
  d.find_element(By.ID,'login').click()
  time.sleep(.6)
  d.switch_to.window(main)
 try:
  # 1. Verkligt paket: offlinecache, version, nätspärr och bankimport
  d.get(url2);wait('#diag-cache','0.7.6');wait('#mail-start','E-postmodulen är redo.')
  d.find_element(By.ID,'demo').click();wait('#monthly','419,00')
  probe="""const done=arguments[1],w=new Worker('./mail-worker.js?v=0.7.6');w.onmessage=e=>{if(e.data.probe){w.terminate();done([e.data.state,e.data.blocked])}};w.postMessage({probe:arguments[0]})"""
  # WebKit rapporterar ingen händelse i arbetare. Manifestet finns på servern och hade annars laddats.
  for target in [url2+'manifest.webmanifest',url2+'email.js']:
   assert d.execute_async_script(probe,target)[0]=='failed',target
  click('#sec-test');wait('#sec-results','Kontrollerna gäller')
  result=text('#sec-results')
  assert 'Underkänt' not in result and 'Verifierat · Offlinepaketets filer och hashar · 9 filer' in result and 'Verifierat · Sidans nätspärr' in result,result
  # Motorn anger ingen orsak i arbetare. Då får kontrollen inte bli godkänd.
  assert 'Kunde inte verifieras · E-postarbetarens nätspärr' in result,result
  # H2: bankskyddet står kvar när e-postmodulen saknas, är trasig eller kraschar
  card='4111 1111 1111 1111'
  for case,body in [('saknad',None),('syntaxfel','function ('),('krasch',"throw Error('x')")]:
   lost=Path(tmp)/case;lost.mkdir();deploy(lost)
   f=lost/'email.js'
   if body is None:f.unlink()
   else:
    f.write_text(body);h=lost/'index.html'
    h.write_text(re.sub(r'(email\.js\?v=[0-9.]+" integrity="sha256-)[^"]+',lambda m:m[1]+digest(f.read_bytes()),h.read_text()))
   s3,url3=serve(lost);d.get(url3)
   upload(case+'.csv',('Datum;Text;Belopp\n'+''.join(f'2026-{m:02}-05;SPOTIFY {card};-99\n' for m in range(1,8))).encode())
   wait('#results','SPOTIFY');assert '4111' not in text('main'),case
   s3.shutdown()
  # 2. Bankserier och säkra filgränser
  d.get(url);wait('#mail-start','redo')
  now=datetime.date.today()
  lines='Datum;Text;Belopp\n'+''.join(f'{now-datetime.timedelta(days=i*30)};Spotify;-129\n' for i in range(4))
  upload('bank.csv',lines.encode('latin-1'));wait('#monthly','129,00')
  import io,zipfile
  f=io.BytesIO()
  with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:z.writestr('../bank.csv',lines)
  upload('bad.zip',f.getvalue());wait('#status','otillåtna filnamn')
  f=io.BytesIO()
  with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:z.writestr('bank.csv',lines)
  upload('ok.zip',f.getvalue());wait('#monthly','129,00')
  # 3. Bankminne: skapa, spara, låsa, fel fras, låsa upp, radera
  d.execute_script("document.getElementById('mem-controls').open=true")
  d.find_element(By.ID,'mem-pass').send_keys('syntetisk fras 123');click('#mem-create');wait('#mem-state','upplåst')
  click('#mem-bank');wait('#mem-state','1 serier')
  click('#sec-lock-now');wait('#sec-lock','Låst')
  assert '129,00' not in text('#monthly')
  d.find_element(By.ID,'mem-pass').send_keys('fel lösenfras 999');click('#mem-open');wait('#mem-error','Kunde inte öppna')
  d.find_element(By.ID,'mem-pass').send_keys('syntetisk fras 123');click('#mem-open');wait('#mem-state','1 serier')
  # Fynd A i WebKit: slutkontroll, stoppad kopiering och maskerad förhandsvisning
  bad=["Referens 4111\u00a01111\u00a01111\u00a01111","4111\n1111\n1111\n1111","\u0664\u0661\u0661\u0661 \u0661\u0661\u0661\u0661 \u0661\u0661\u0661\u0661 \u0661\u0661\u0661\u0661","Verifieringskod: 123456","Lösenord:\u00a0EXEMPEL"]
  for value in bad:
   r=d.execute_script("const r=checkText(arguments[0]);return [r.found,checkText(r.text).found,r.text]",value)
   assert r[0] and not r[1] and '1111' not in r[2] and '123456' not in r[2] and 'EXEMPEL' not in r[2],r
  assert not d.execute_script("return checkText('Kundnummer: C-129\\nJag har glömt mitt lösenord.').found")
  # 4. Gmail: tvåsteg, förlängning och återkallelse
  d.execute_script("document.getElementById('mail-mode').value='smart';document.getElementById('mail-period').value='0'")
  sign('#mail-gmail',None,'bulk');wait('.mail-account','bulk@example.invalid')
  click('.mail-account button','Sök');wait('.mail-account','3 mejl lästa · Balanserad · Komplett')
  wait('.mail-account','via rubrik 1');wait('#mail-results','Bank + e-post')
  sign('#mail-gmail',None,'short',800);wait('.mail-account:last-child','short@example.invalid')
  sign('.mail-account:last-child button','Förläng åtkomsten utan avbrott','fresh');wait('#mail-note','förlängd')
  click('.mail-account:first-child button','Återkalla Google-åtkomst');d.switch_to.alert.accept()
  wait('#mail-note','Google har bekräftat');assert 'bulk@' not in text('#mail-results')
  # Fynd A: utkastrutan i WebKit
  d.execute_script("window.copied=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.copied=t}},configurable:true})")
  sign('#mail-gmail',None,'one');wait('.mail-account:last-child','one@example.invalid')
  click('.mail-account:last-child button','Sök');wait('.mail-account:last-child','Komplett',40)
  d.execute_script("const c=[...document.querySelectorAll('.mail-card')].find(e=>e.textContent.includes('Utkast · one@'));c.id='prov';[...c.querySelectorAll('button')].find(b=>b.textContent==='Utkast · one@example.invalid').click()")
  js="const a=document.querySelector('#prov textarea');a.value=arguments[0];a.dispatchEvent(new Event('input'));[...a.parentElement.querySelectorAll('textarea ~ button')].at(-1).click();"
  d.execute_script(js,bad[0]);wait('#prov .draft-preview','har inte kopierats');assert d.execute_script('return window.copied')is None
  assert d.execute_script("const e=new Event('copy',{cancelable:true});document.querySelector('#prov textarea').dispatchEvent(e);return e.defaultPrevented")
  d.execute_script(js,'Kundnummer: C-129');time.sleep(.3);assert d.execute_script('return window.copied')=='Kundnummer: C-129'
  # Slutverifiering r3 i WebKit: riktiga tangentkommandon på lösenord som börjar med ett vanligt ord
  from selenium.webdriver.common.keys import Keys
  # Rutan kan ligga utanför den synliga ytan. Då vägrar drivrutinen att skriva i den.
  d.execute_script("for(let e=document.querySelector('#prov textarea');e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;document.querySelector('#prov textarea').scrollIntoView({block:'center'})")
  area=d.find_element(By.CSS_SELECTOR,'#prov textarea')
  for secret in ['Lösenord: Nu!2345','Password: Lost!2345','Lösen = inte-77']:
   for key in ['c','x']:
    d.execute_script("arguments[0].value=arguments[1];arguments[0].dispatchEvent(new Event('input'));arguments[0].focus()",area,secret)
    area.send_keys(Keys.CONTROL,'a',Keys.NULL);area.send_keys(Keys.CONTROL,key,Keys.NULL)
    wait('#prov .draft-preview','har inte kopierats');assert area.get_property('value')==secret,(key,secret)
  # Fynd F i WebKit: avbruten sökning lämnar inget lås
  assert d.execute_async_script("const f=arguments[0];navigator.locks.query().then(q=>f([q.held.length,q.pending.length]))")==[0,0]
  click('#sec-delete');d.switch_to.alert.accept();wait('#sec-memory','Avaktiverat')
  assert d.execute_script('return localStorage.length+sessionStorage.length')==0
  # Enhetstestpaketet: bankfacit i tre filformat
  import sys
  sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'));sys.dont_write_bytecode=True
  import testkit
  kit=testkit.build(Path(tmp)/'kit');s4,url4=serve(kit)
  for kind in ['csv','xlsx','zip']:
   d.get(url4+'app/');wait('#mail-start','redo');d.find_element(By.ID,'file').send_keys(str(kit/'data'/('bank-syntetisk.'+kind)))
   wait('#status','197 utgifter');assert re.sub(r'\s','',text('#yearly'))=='6919,00kr',text('#yearly')
  # E4 i WebKit: prisändring, bekräftelse med konto och uttryckligt separat val
  d.get(url4+'mejl/');wait('#mail-start','redo');d.execute_script("document.getElementById('mail-mode').value='full'")
  main=d.current_window_handle;before=set(d.window_handles);click('#mail-gmail')
  WebDriverWait(d,10).until(lambda _:set(d.window_handles)-before);d.switch_to.window((set(d.window_handles)-before).pop())
  WebDriverWait(d,10).until(lambda _:d.find_element(By.ID,'login').is_displayed());d.find_element(By.ID,'login').click()
  [x for x in d.find_elements(By.TAG_NAME,'button') if x.text=='konto-a'][0].click();time.sleep(.8);d.switch_to.window(main)
  wait('.mail-account','konto-a');click('.mail-account button','Sök');wait('.mail-account','Komplett',30)
  upload('pris.csv',('Datum;Text;Belopp\n'+''.join(f'{now-datetime.timedelta(days=i*30)};SPOTIFY AVT-1001;-{155 if i==0 else 145}\n' for i in range(5))).encode())
  def monthly(kr):
   WebDriverWait(d,10).until(lambda _:re.search(r'([\d\s]+),00\s*kr/mån\s·',text('#mail-results')));assert re.search(r'([\d\s]+),00\s*kr/mån\s·',text('#mail-results'))[1].strip()==str(kr),text('#mail-results')[:900]
  wait('.mail-card','Räknas en gång');monthly(155)
  def choose(kind,account,relation):
   d.execute_script("""const s=n=>document.querySelector('select[aria-label="'+n+'"]');const set=(n,t)=>{const x=s(n);x.value=[...x.options].find(o=>o.textContent.startsWith(t)).value};
    set('Klassificering',arguments[0]);set('Konto enligt dig',arguments[1]);set('Hör ihop med mejl',arguments[2]);
    [...s('Klassificering').closest('details').querySelectorAll('button')].find(b=>b.textContent==='Spara för sessionen').click()""",kind,account,relation);time.sleep(.3)
  choose('Bekräfta','konto-a','Avgör');monthly(155);choose('Bekräfta','konto-a','Samma som');monthly(155);choose('Bekräfta','Ingen','Separat');monthly(300)
  s4.shutdown()
  print('WebKitGTK',d.capabilities['browserVersion'],'paket, nätspärr, modulfel, bank, minne, tvåsteg, förlängning, återkallelse och kopieringsspärr OK')
  for what in ['test_app','test_mail','test_upgrade','test_security_center','test_correction_browser','test_round3_browser','test_round4_browser','test_round5_browser']:print('INTE KÖRT · Playwrights WebKit ·',what)
 finally:
  d.quit();server.shutdown();server2.shutdown()
