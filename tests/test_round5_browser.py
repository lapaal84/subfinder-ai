"""Webbläsarprov för Codex fynd E4: prisändring, användarens tre val och förklaringarna. Endast påhittade data."""
import datetime,os,re,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from engines import names,skipped
from security_env import serve,root
sys.path.insert(0,str(root/'tools'));sys.dont_write_bytecode=True
import testkit

def flat(s):return re.sub(r'\s+',' ',s)
def csv(prices,text='SPOTIFY AVT-1001'):
 return ('Datum;Text;Belopp\n'+''.join(f'{datetime.date.today()-datetime.timedelta(days=30*i)};{text};-{kr},00\n' for i,kr in enumerate(prices))).encode()
UP,DOWN=[155,145,145,145,145],[135,145,145,145,145]
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 kit=testkit.build(Path(tmp)/'kit');server,url=serve(kit)
 for name in names:
  b=getattr(pw,name).launch(**({'executable_path':os.environ['CHROMIUM']} if name=='chromium' and os.getenv('CHROMIUM') else {}))
  ctx=b.new_context(service_workers='block',viewport={'width':390,'height':844});ctx.set_default_timeout(12000);p=ctx.new_page()
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  result=p.locator('#mail-results')
  def start():
   p.goto(url+'mejl/');expect(p.locator('#mail-start')).to_contain_text('redo');p.select_option('#mail-mode','full')
  def add(*accounts):
   for n in accounts:
    with ctx.expect_page() as pop:p.locator('#mail-gmail').click()
    q=pop.value;q.locator('#login').click();q.get_by_text(n,exact=True).click()
    row=p.locator('.mail-account').filter(has_text=n);row.get_by_text('Sök',exact=True).click();expect(row).to_contain_text('Komplett för valt läge',timeout=20000)
  def bank(data):p.locator('#file').set_input_files(dict(name='b.csv',mimeType='text/csv',buffer=data))
  def exact(month):
   want=f"{month},00 kr/mån · {format(month*12,',').replace(',',' ')},00 kr/år"
   expect(result).to_contain_text(re.compile(r'\s'.join(map(re.escape,want.split(' ')))))
   first=re.search(r'([\d ]+,00) kr/mån · ([\d ]+,00) kr/år',flat(result.inner_text()));assert first[0].strip()==want,(want,first[0])
  def card():return p.locator('.mail-card').filter(has_text='AVT-1001').first
  def host():return p.locator('.mail-card,.hunter-card').filter(has=p.get_by_label('Hör ihop med mejl',exact=True)).first
  def choose(kind=None,account=None,relation=None):
   h=host();rel=h.get_by_label('Hör ihop med mejl',exact=True)
   if not rel.is_visible():h.get_by_text('Klassificera eller dela upp',exact=True).click()
   if kind is not None:h.get_by_label('Klassificering',exact=True).select_option(kind)
   if account is not None:h.get_by_label('Konto enligt dig',exact=True).select_option(account)
   if relation is not None:
    options=rel.locator('option').all_inner_texts();rel.select_option(label=next(o for o in options if o.startswith(relation)))
   h.get_by_text('Spara för sessionen').click()
  def reset():
   # Dolda serier ligger i en hopfälld sektion.
   h=host();h.evaluate("e=>{for(let x=e.parentElement;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true}")
   if not h.get_by_text('Återställ bankserie').is_visible():h.get_by_text('Klassificera eller dela upp',exact=True).click()
   h.get_by_text('Återställ bankserie').click()
  a='konto-a@example.invalid'
  for first in ['mejl','bank']:
   for prices,text in [(UP,'SPOTIFY AVT-1001'),(UP,'SPOTIFY'),(DOWN,'SPOTIFY AVT-1001')]:
    new=prices[0];start()
    if first=='mejl':add('konto-a');exact(145);bank(csv(prices,text))
    else:bank(csv(prices,text));add('konto-a')
    exact(new);expect(card()).to_contain_text(re.compile(rf'Räknas en gång · {new},00\skr per månad enligt senaste bankbetalningen'))
    # 1. Bekräfta att det är ett abonnemang, utan och med konto. Detta var E4.
    choose(kind='Sannolikt');exact(new);choose(kind='Sannolikt',account=a);exact(new)
    expect(card()).to_contain_text('Räknas en gång');expect(result).not_to_contain_text('Räknas som eget avtal')
    # 2. Uttryckligt samma abonnemang
    choose(relation='Samma som Spotify · AVT-1001');exact(new);expect(card()).to_contain_text('Kopplingen är vald av dig')
    # 3. Uttryckligt separat abonnemang
    choose(relation='Separat abonnemang');exact(new+145)
    expect(p.locator('.hunter-card')).to_contain_text('Räknas som separat abonnemang enligt ditt val');expect(card()).not_to_contain_text('Räknas en gång')
    # Döljning och återställning av den separata serien
    choose(kind='Dolt');exact(145);reset();exact(new)
    card().get_by_role('button',name='Markera avslutat',exact=True).click();expect(result).not_to_contain_text(re.compile(rf'{new},00\skr/mån ·'))
    expect(p.locator('.mail-card').filter(has_text='AVT-1001').first).to_contain_text('Ingår inte i summan')
    card().get_by_role('button',name='Återställ status',exact=True).click();exact(new)
    card().get_by_role('button',name='Dölj',exact=True).click();expect(card()).to_have_count(0);assert not re.search(r'\d kr/mån ·',flat(result.inner_text()))
    p.get_by_text('Dolda (1)').click();p.get_by_role('button',name='Visa Spotify').click();exact(new)
  # Två verkliga avtal, ett höjt. Fel konto för valt abonnemang stoppas, och frånkoppling tar bort kopplingen.
  start();add('konto-a','konto-b');bank(csv(UP,'SPOTIFY'));exact(290)
  expect(p.locator('.mail-card').filter(has_text='AVT-1002').first).to_contain_text('Bankserien räknas inte en gång till')
  choose(account=a,relation='Samma som Spotify · AVT-1002');expect(host()).to_contain_text('finns i ett annat konto')
  choose(account='',relation='Samma som Spotify · AVT-1002');exact(300)
  p.once('dialog',lambda d:d.accept());p.locator('.mail-account').filter(has_text='konto-b').get_by_text('Koppla från',exact=True).click()
  expect(p.locator('.mail-account')).to_have_count(1);exact(155)
  for width in [320,820]:
   p.set_viewport_size(dict(width=width,height=890));assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  # Startsidans bankfil är samma fall
  p.goto(url);made=p.evaluate("u=>fetch(u).then(r=>r.text())",p.locator('#price').get_attribute('href'))
  assert made.count('SPOTIFY AVT-1001;-145,00')==4 and made.count('SPOTIFY AVT-1001;-155,00')==1
  assert not errors,errors
  ctx.close();b.close();print(name,'E4: prisändring 145 → 155 och 135, tre val, två ordningar, döljning, avslut och förklaringar OK',flush=True)
 skipped('test_round5_browser');server.shutdown()
