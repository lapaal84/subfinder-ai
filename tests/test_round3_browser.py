"""Webbläsarprov för Codex slutgranskning: A kopiering och F flikar. Endast syntetiska data."""
import datetime,os,tempfile,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from engines import names,skipped
from security_env import deploy,serve,sdk

bad=['Referens 4111 1111 1111 1111','Referens 4111\u00a01111\u00a01111\u00a01111','4111\n1111\n1111\n1111','٤١١١ ١١١١ ١١١١ ١١١١','Verifieringskod: 123456','Lösenord: EXEMPEL','Lösenord:\u00a0EXEMPEL','Personnr 811228-9874']
good=['Kundnummer: C-129\nJag har glömt mitt lösenord och vill säga upp avtalet.','Skicka en länk för lösenordsåterställning: https://example.invalid/reset']
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 site=Path(tmp);deploy(site);server,url=serve(site)
 for name in names:
  b=getattr(pw,name).launch(**({'executable_path':os.environ['CHROMIUM']} if name=='chromium' and os.getenv('CHROMIUM') else {}))
  ctx=b.new_context(service_workers='block',viewport={'width':390,'height':844});ctx.set_default_timeout(9000)
  token=['']
  ctx.route('https://accounts.google.com/gsi/client',lambda r:r.fulfill(content_type='application/javascript',body=sdk.replace('TOKEN',repr(token[0])).replace('EXPIRES','3600')))
  ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.copied=t}},configurable:true})")
  def page():
   p=ctx.new_page();p.goto(url);return p
  def add(p,name):
   token[0]=name;p.bring_to_front()
   with ctx.expect_page() as pop:p.locator('#mail-gmail').click()
   pop.value.locator('#login').click()
   row=p.locator('.mail-account').filter(has_text=name+'@example.invalid');expect(row).to_have_count(1);return row
  # A · samma prov på båda utkasttyperna och alla vägar ut ur rutan
  def check_draft(card):
   area=card.locator('textarea');copy=card.locator('textarea ~ button').last;preview=card.locator('.draft-preview')
   def event(kind):
    return area.evaluate("(a,k)=>{a.focus();a.select();const e=new Event(k,{bubbles:true,cancelable:true});a.dispatchEvent(e);return e.defaultPrevented}",kind)
   for text in bad:
    p.evaluate('window.copied=null');area.fill(text);copy.click()
    expect(preview).to_contain_text('har inte kopierats');assert p.evaluate('window.copied')is None,text
    shown=preview.locator('pre').inner_text()
    assert not any(x in shown for x in ['1111','١١١١','123456','EXEMPEL','9874']),(text,shown)
    for kind in ['copy','cut','dragstart']:assert event(kind),(kind,text)
    preview.get_by_text('Använd den maskerade texten').click();expect(preview).to_be_hidden()
    copy.click();expect(copy).to_have_text('Kopierat');assert p.evaluate('window.copied')==area.input_value()
   for text in good:
    area.fill(text);copy.click();expect(copy).to_have_text('Kopierat')
    assert p.evaluate('window.copied')==text and preview.is_hidden() and not event('copy')
   # Förhandsvisningen försvinner när användaren själv rättar texten.
   area.fill(bad[0]);copy.click();expect(preview).to_be_visible();area.fill(good[0]);expect(preview).to_be_hidden()
  p=page();today=datetime.date.today()
  p.locator('#file').set_input_files(dict(name='b.csv',mimeType='text/csv',buffer=('Datum;Text;Belopp\n'+''.join(f'{today-datetime.timedelta(days=30*i)};CCBill.com;-99\n' for i in range(6))).encode()))
  hc=p.locator('.hunter-card');hc.get_by_text('Klassificera eller dela upp',exact=True).click()
  hc.get_by_placeholder('Endast tjänstens namn').fill('Studio');hc.get_by_label('Klassificering',exact=True).select_option('Sannolikt');hc.get_by_text('Spara för sessionen').click()
  hc.get_by_text('Hantera eller avsluta abonnemang').click();check_draft(hc)
  p.locator('#clear').click()
  p.select_option('#mail-period','0');one=add(p,'one');one.get_by_text('Sök',exact=True).click();expect(one).to_contain_text('Komplett',timeout=30000)
  mc=p.locator('.mail-card').filter(has_text='Spotify').first
  mc.get_by_text('Uppsägningshjälp och kunduppgifter',exact=True).click();mc.get_by_text('Utkast · one@example.invalid').click();check_draft(mc)
  p.close()
  # F · tre flikar
  held="async()=>{const q=await navigator.locks.query();return [q.held.length,q.pending.length]}"
  a,c,d=page(),page(),page()
  slow=add(a,'slow');r2=add(c,'bulk');r3=add(d,'flaky')
  a.bring_to_front();slow.get_by_text('Sök',exact=True).click();a.wait_for_timeout(600)
  for tab,row in [(c,r2),(d,r3)]:
   tab.bring_to_front();row.get_by_text('Sök',exact=True).click();expect(row).to_contain_text('Väntar på en annan SubFinder-flik')
  assert a.evaluate(held)==[1,2]
  # Upprepade avbrott i en väntande flik lämnar aldrig kvar någon köplats.
  c.bring_to_front()
  for _ in range(4):
   r2.get_by_text('Avbryt',exact=True).click();expect(r2).to_contain_text('Avbruten')
   assert a.evaluate(held)==[1,1]
   r2.get_by_text('Återuppta',exact=True).click();expect(r2).to_contain_text('Väntar på en annan SubFinder-flik');assert a.evaluate(held)==[1,2]
  r2.get_by_text('Avbryt',exact=True).click();expect(r2).to_contain_text('Avbruten')
  # Låset går till den flik som fortfarande söker och lämnas när arbetet är klart.
  d.bring_to_front();a.close();expect(r3).to_contain_text('2 mejl lästa',timeout=25000)
  expect(r3).to_contain_text('Komplett',timeout=25000)
  d.wait_for_timeout(300);assert d.evaluate(held)==[0,0]
  # Den avbrutna fliken har aldrig tagit låset. Nu kan den fortsätta direkt.
  c.bring_to_front();r2.get_by_text('Återuppta',exact=True).click();expect(r2).to_contain_text('Komplett',timeout=12000)
  assert c.evaluate(held)==[0,0]
  # En sent öppnad flik frågar öppna flikar om förbrukningen och håller även inloggningen inom kvoten.
  full="""age=>{const x=new BroadcastChannel('subfinder-gmail:/'),t=Date.now()-age,k=Math.random();
    x.postMessage({uses:Array.from({length:100},(_,i)=>[('p'+k).slice(0,12)+':'+i,t+i,60])})}"""
  d.evaluate(full,52000);e=page();token[0]='bulk';e.bring_to_front()
  with ctx.expect_page() as pop:e.locator('#mail-gmail').click()
  pop.value.locator('#login').click();e.wait_for_timeout(1500)
  assert 'bulk@' not in e.locator('#mail-accounts').inner_text()
  row=e.locator('.mail-account').filter(has_text='bulk@example.invalid');expect(row).to_have_count(1,timeout=20000)
  # Pausen under en sökning varar bara tills den rapporterade förbrukningen har lämnat minuten.
  d.evaluate(full,53000);row.get_by_text('Sök',exact=True).click();start=time.time();e.wait_for_timeout(2500)
  assert 'Komplett' not in row.inner_text()
  expect(row).to_contain_text('Komplett',timeout=20000);waited=time.time()-start
  assert 6<waited<16,waited
  # Stängning mitt i en sökning och stängning av en väntande flik släpper allt.
  s2=add(d,'slow');s2.get_by_text('Sök',exact=True).click();d.wait_for_timeout(500);d.close()
  e.wait_for_timeout(500);assert e.evaluate(held)==[0,0]
  ctx.close();b.close();print(name,'kopieringsvägar, tre flikar, avbrott och kvotpaus OK',flush=True)
 skipped('test_round3_browser');server.shutdown()
