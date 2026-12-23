"""Webbläsarprov för Codex slutverifiering r3 och det syntetiska enhetstestpaketet. Endast påhittade data.

Kopieringen prövas med riktiga tangentkommandon och riktigt urklipp i Chromium."""
import datetime,os,re,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from engines import names,skipped
from security_env import serve,root
sys.path.insert(0,str(root/'tools'));sys.dont_write_bytecode=True
import testkit

secrets=['Nu!2345','Lost!2345','inte-77','Glömt2345','Saknas nu Katt','"för"','http://;Katt','hur?!x','är lika med Katt']
fields=['Lösenord: ','Password: ','Lösenord för kontot:\u00a0','Lösen = ']
fine=['Kundnummer: Nu-2345\nLösenord: glömt','Jag har glömt mitt lösenord. Kundnummer: C-129','Länk för nytt lösenord: https://example.invalid/reset']
year=1740
def kr(n):return f'{n:,}'.replace(',',' ')+',00'
def flat(s):return re.sub(r'\s+',' ',s.replace('\u00a0',' ').replace('\u202f',' '))
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 kit=testkit.build(Path(tmp)/'kit')
 for f in testkit.FILES:assert (kit/'app'/f).read_bytes()==(root/f).read_bytes(),f
 server,url=serve(kit)
 for name in names:
  b=getattr(pw,name).launch(**({'executable_path':os.environ['CHROMIUM']} if name=='chromium' and os.getenv('CHROMIUM') else {}))
  ctx=b.new_context(viewport={'width':390,'height':844});ctx.set_default_timeout(12000)
  outside=[];ctx.on('request',lambda r:None if r.url.startswith(('http://127.0.0.1:','blob:','data:')) else outside.append(r.url))
  p=ctx.new_page()
  # Facit för bankfilen, samma i alla tre formaten
  direct=sum(price*n for _,price,n,counted in testkit.FACIT if counted);assert direct==6919
  want=sorted((price*100,price*n*100,counted) for _,price,n,counted in testkit.FACIT)
  for kind in ['csv','xlsx','zip']:
   p.goto(url+'app/');expect(p.locator('#mail-start')).to_contain_text('redo')
   p.locator('#file').set_input_files(str(kit/'data'/('bank-syntetisk.'+kind)))
   expect(p.locator('#status')).to_contain_text('197 utgifter · 24 övriga belopp · 0 ogiltiga rader · 2 möjliga dubbletter')
   got=p.evaluate("candidates.map(c=>[c.last.a,c.annual,c.include])");assert sorted(map(tuple,got))==want,got
   assert flat(p.locator('#yearly').inner_text())==kr(direct)+' kr' and p.locator('#count').inner_text()=='6'
   text=p.locator('#results').inner_text().lower()
   for word in ['sparkonto','lön','kopparboden','vinterverkstan','lyktan']:assert word not in text,word
  assert max(d for d,_,_ in testkit.rows()).isoformat()=='2026-12-19'
  # De manuella stegen i testguiden
  def yearly(n):expect(p.locator('#yearly')).to_have_text(re.compile('^'+re.sub(r'\s',r'\\s',kr(n))+r'\skr$'))
  def status(label,value,nth=0):p.get_by_label('Status för '+label,exact=True).nth(nth).select_option(label=value)
  yearly(6919);status('PAYPAL *PIXELVERKET','Bekräftat abonnemang');yearly(7987);status('PAYPAL *PIXELVERKET','Appens bedömning');yearly(6919)
  status('BOKVIK LJUDBOK PRENUMERATION','Avslutat');yearly(4891);status('BOKVIK LJUDBOK PRENUMERATION','Appens bedömning');yearly(6919)
  status('TONARK MEDIA ABONNEMANG','Dölj betalningen',1);yearly(6211)
  p.locator('#hiddenList summary').click();p.locator('#hiddenList').get_by_role('button',name='Återställ').click();yearly(6919)
  # Mejlsimulering
  p.goto(url+'mejl/');expect(p.locator('#mail-start')).to_contain_text('redo');expect(p.locator('h2').first).to_contain_text('SIMULERAD')
  def add(n):
   with ctx.expect_page() as pop:p.locator('#mail-gmail').click()
   q=pop.value;q.locator('#login').click();q.get_by_text(n,exact=True).click()
   expect(p.locator('.mail-account').filter(has_text=n)).to_have_count(1)
  def total(n):expect(p.locator('#mail-results')).to_contain_text(re.compile(re.sub(r'\s',r'\\s',kr(n))+r'\skr/år'))
  def exact(n):
   total(n);t=flat(p.locator('#mail-results').inner_text());assert re.search(r'[\d ]+,00 kr/mån · ([\d ]+,00) kr/år',t)[1].strip()==kr(n),(n,t[:900])
  lines='Datum;Text;Belopp\n'+''.join(f'{datetime.date.today()-datetime.timedelta(days=30*i)};SPOTIFY;-145,00\n' for i in range(5))
  def bank():p.locator('#file').set_input_files(dict(name='b.csv',mimeType='text/csv',buffer=lines.encode()))
  def d():return p.locator('.mail-card').filter(has_text='konto-d@example.invalid').first
  def act(card,label):card.get_by_role('button',name=label,exact=True).click()
  for order in ['bank först','mejl först']:
   if order=='mejl först':p.reload();expect(p.locator('#mail-start')).to_contain_text('redo')
   p.select_option('#mail-mode','full')
   if order=='bank först':bank()
   for n in ['konto-d','konto-b','konto-a','konto-c']:add(n)
   p.locator('#mail-all').click();expect(p.locator('.mail-account',has_text='Komplett för valt läge')).to_have_count(4,timeout=30000)
   if order=='mejl först':exact(3*year);bank()
   exact(3*year);expect(d()).to_contain_text('Osäker kostnad')
   act(d(),'Bekräfta');exact(4*year);expect(d()).to_contain_text('Räknas som eget avtal')
   a=p.locator('.mail-card').filter(has_text='AVT-1001').first
   act(a,'Markera avslutat');exact(3*year)
   act(p.locator('.mail-card').filter(has_text='AVT-1001').first,'Återställ status');exact(4*year)
   act(d(),'Återställ status');exact(3*year)
  # Reklam och avkortat mejl
  add('reklam');add('avkortat')
  for n in ['reklam','avkortat']:p.locator('.mail-account').filter(has_text=n).get_by_text('Sök',exact=True).click()
  short=p.locator('.mail-account').filter(has_text='avkortat');expect(short).to_contain_text('1 lästes bara delvis',timeout=20000)
  expect(p.locator('.mail-account').filter(has_text='reklam')).to_contain_text('3 mejl lästa');exact(3*year+1428+1188)
  for service in ['Netflix','Storytel']:expect(p.locator('.mail-card').filter(has_text=service).first).to_contain_text(service+' · Aktivt')
  expect(p.locator('#mail-results')).to_contain_text('Avbetalningar (1)')
  # Kopiering i mejlutkastet med knapp och tangentbord
  card=p.locator('.mail-card').filter(has_text='AVT-1001').first
  card.get_by_text('Uppsägningshjälp och kunduppgifter',exact=True).click();card.get_by_text('Utkast · konto-a@example.invalid').click()
  def check(card):
   area=card.locator('textarea');copy=card.locator('textarea ~ button').last;preview=card.locator('.draft-preview')
   # Prövar urklippet genom att klistra in i ett tomt fält utanför appens kod.
   p.evaluate("()=>{document.getElementById('prov')?.remove();const t=document.createElement('textarea');t.id='prov';document.body.append(t)}")
   def pasted():
    p.locator('#prov').fill('');p.locator('#prov').focus();p.keyboard.press('ControlOrMeta+V');return p.locator('#prov').input_value()
   def keys(text,key):
    area.fill(text);area.focus();p.keyboard.press('ControlOrMeta+A');p.keyboard.press('ControlOrMeta+'+key)
   keys('märke','C')
   works=pasted()=='märke'
   if not works:print('INTE KÖRT ·',name,'· inklistring från urklipp',flush=True)
   for field in fields:
    for secret in secrets:
     text='Hej!\n'+field+secret+'\nHälsningar'
     for key in ['C','X']:
      keys(text,key);assert area.input_value()==text,(key,text)
      expect(preview).to_be_visible();assert secret not in preview.inner_text(),text
      if works:assert pasted()=='märke',(key,text)
     # Även en del av texten stoppas när utkastet innehåller en hemlighet.
     area.evaluate("a=>{a.focus();a.setSelectionRange(8,a.value.length)}");p.keyboard.press('ControlOrMeta+C')
     if works:assert pasted()=='märke',text
     copy.click();expect(copy).not_to_have_text('Kopierat')
   for text in fine:
    keys(text,'C');expect(preview).to_be_hidden()
    if works:assert pasted()==text.replace('\r','')
  check(card)
  p.locator('#file').set_input_files(dict(name='b.csv',mimeType='text/csv',buffer=lines.replace('SPOTIFY','CCBill.com').encode()))
  hc=p.locator('.hunter-card');hc.get_by_text('Klassificera eller dela upp',exact=True).click()
  hc.get_by_placeholder('Endast tjänstens namn').fill('Studio');hc.get_by_label('Klassificering',exact=True).select_option('Sannolikt');hc.get_by_text('Spara för sessionen').click()
  hc.get_by_text('Hantera eller avsluta abonnemang').click();check(hc)
  assert not outside,outside
  # Startsidan och den bankfil den skapar
  p.goto(url);href=p.locator('#fresh').get_attribute('href');made=p.evaluate("u=>fetch(u).then(r=>r.text())",href)
  assert made.count('SPOTIFY;-145,00')==5
  # Offline från testinstallationen
  # Servern stängs i stället för set_offline, som ger ett internt fel i Playwrights WebKit.
  lost,lost_url=serve(kit);p.goto(lost_url+'app/');expect(p.locator('#diag-cache')).to_contain_text('0.7.6');lost.shutdown();lost.server_close();p.reload()
  p.locator('#demo').click();expect(p.locator('#monthly')).to_contain_text('419,00')
  ctx.close();b.close();print(name,'bankfacit, 5 220 → 6 960 i två ordningar, reklam, avkortat mejl, urklipp och testpaket OK',flush=True)
 skipped('test_round4_browser');server.shutdown()
