"""Webbläsarprov för Codex-fynden H1, H2, M2, M3, M6 och samordning mellan flikar. Endast syntetiska data."""
import datetime,os,re,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from engines import names,skipped
from security_env import deploy,serve,sdk,digest,root

card='4111 1111 1111 1111'
bank='Datum;Text;Belopp\n'+''.join(f'2026-{m:02}-05;SPOTIFY {card};-99\n' for m in range(1,8))
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 site=Path(tmp)/'a';site.mkdir();deploy(site);server,url=serve(site)
 # Skadat bankfilter: samma app, men maskeringen släpper igenom allt. CSP-hashen är omräknad.
 bad=Path(tmp)/'b';bad.mkdir();deploy(bad)
 html=bad/'index.html';t=html.read_text()
 assert t.count('function mask(value){')==1
 t=t.replace('function mask(value){','function mask(value){return String(value);')
 code=t.split('<script>')[1].split('</script>')[0].encode()
 html.write_text(re.sub(r"(script-src [^;]*?'sha256-)[^']+",lambda m:m[1]+digest(code),t))
 server2,url2=serve(bad)
 for name in names:
  engine=getattr(pw,name)
  b=engine.launch(**({'executable_path':os.environ['CHROMIUM']} if name=='chromium' and os.getenv('CHROMIUM') else {}))
  def fresh(base=url):
   ctx=b.new_context(service_workers='block',viewport={'width':390,'height':844});ctx.set_default_timeout(9000)
   ctx.route('https://accounts.google.com/gsi/client',lambda r:r.fulfill(content_type='application/javascript',body=sdk.replace('TOKEN',repr(login[0])).replace('EXPIRES','3600')))
   p=ctx.new_page();p.on('dialog',lambda d:d.accept());return ctx,p,base
  login=['short']
  def load(p,text=bank):
   p.locator('#file').set_input_files(dict(name=f'utdrag {card}.csv',mimeType='text/csv',buffer=text.encode()))
  # H2: blockerad, saknad, skadad och felaktig e-postmodul
  for case in ['normal','blockerad','saknad','skadad','kraschar','minne saknas','kö saknas']:
   ctx,p,base=fresh()
   target='memory.js' if case=='minne saknas' else 'mail-queue.js' if case=='kö saknas' else 'email.js'
   if case!='normal':
    p.route('**/'+target+'?*',lambda r,case=case:r.abort() if case in('blockerad','minne saknas','kö saknas') else r.fulfill(status=404,body='') if case=='saknad' else
      r.fulfill(content_type='text/javascript',body='function (' if case=='skadad' else "throw Error('x')"))
   p.goto(base);load(p)
   expect(p.locator('#results')).to_contain_text('SPOTIFY')
   seen=p.evaluate("document.querySelector('main').innerHTML")
   assert '4111' not in seen,(name,case)
   assert '4111' not in p.evaluate("JSON.stringify([rows.length,candidates,source])"),case
   ctx.close()
  # H2: om själva filtret är skadat stoppas bankdelen helt
  ctx,p,base=fresh(url2);p.goto(base);load(p)
  expect(p.locator('#status')).to_contain_text('Bankanalysen är stoppad')
  assert '4111' not in p.evaluate("document.querySelector('main').innerHTML") and p.locator('#mapping').is_hidden()
  p.locator('#sec-test').click();expect(p.locator('#sec-test')).to_be_enabled(timeout=15000)
  assert 'Underkänt · Integritetsfilter i bankdelen' in p.locator('#sec-results').inner_text()
  ctx.close()
  # M6: sessionsval stannar i sessionen, bankval kräver egen knapp
  ctx,p,base=fresh();p.goto(base)
  p.locator('#mem-controls summary').click();p.locator('#mem-pass').fill('syntetisk fras 321');p.locator('#mem-create').click()
  expect(p.locator('#mem-state')).to_contain_text('upplåst')
  today=datetime.date.today()
  load(p,'Datum;Text;Belopp\n'+''.join(f'{today-datetime.timedelta(days=30*i)};CCBill.com;-99\n' for i in range(6)))
  p.locator('#mem-bank').check()
  def stored():
   p.wait_for_timeout(700)
   return p.evaluate("async f=>(await SmartMemory.unlock(await SmartMemory.read(),f)).meta.bank",'syntetisk fras 321')
  assert len(stored())==1
  hc=p.locator('.hunter-card')
  def choose(value,button):
   if not hc.get_by_placeholder('Endast tjänstens namn').is_visible():hc.get_by_text('Klassificera eller dela upp',exact=True).click()
   hc.get_by_placeholder('Endast tjänstens namn').fill(value)
   hc.get_by_label('Klassificering',exact=True).select_option('Sannolikt')
   hc.get_by_text(button,exact=True).click();expect(hc).to_contain_text(value)
  choose('Sessionsnamn','Spara för sessionen')
  p.locator('#mem-delay').select_option('5')
  assert 'manual' not in stored()[0]
  choose('Banknamn','Spara även i bankminnet');assert stored()[0]['manual']=={'name':'Banknamn','kind':'Sannolikt'}
  choose('Tillfälligt','Spara för sessionen');p.locator('#mem-delay').select_option('15')
  assert stored()[0]['manual']['name']=='Banknamn'
  # Delning gäller sessionen. Bankminnet behåller originalserien.
  hc.get_by_text('Välj betalningar för en egen delserie').click()
  for i in range(3):hc.locator('[type=checkbox]').nth(i).check()
  hc.get_by_text('Dela serie').click();expect(hc).to_have_count(2);p.locator('#mem-delay').select_option('5')
  saved=stored();assert len(saved)==1 and len(saved[0]['g'])==6,saved
  p.locator('#mem-lock').click();expect(p.locator('#mem-state')).to_contain_text('låst')
  p.locator('#mem-pass').fill('syntetisk fras 321');p.locator('#mem-open').click()
  expect(hc).to_contain_text('Banknamn');assert 'Tillfälligt' not in p.locator('main').inner_html()
  # H1: sista kontrollen vid kopiering av egen inmatning
  p.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.copied=t}},configurable:true})")
  hc.get_by_text('Hantera eller avsluta abonnemang').click()
  hc.locator('textarea').fill('Kundnummer: DEMO-4111-11111111-1111\nHej 811228-9874')
  hc.get_by_text('Kopiera',exact=True).last.click();expect(hc).to_contain_text('har inte kopierats')
  # Fynd A: inget kopieras förrän användaren har godtagit den maskerade texten.
  assert p.evaluate('window.copied')is None
  hc.get_by_text('Använd den maskerade texten').click();hc.get_by_text('Kopiera',exact=True).last.click();expect(hc).to_contain_text('Kopierat')
  assert '4111' not in p.evaluate('window.copied') and '9874' not in p.evaluate('window.copied')
  ctx.close()
  # Flera flikar: den andra väntar på kvoten och tar över när den första stängs
  ctx,p,base=fresh();p.goto(base)
  q=ctx.new_page();q.goto(base)
  def add(page,token):
   login[0]=token
   with ctx.expect_page() as pop:page.locator('#mail-gmail').click()
   pop.value.locator('#login').click()
   row=page.locator('.mail-account').filter(has_text=token+'@example.invalid');expect(row).to_have_count(1);return row
  first=add(p,'slow');second=add(q,'bulk')
  p.bring_to_front();first.get_by_text('Sök',exact=True).click();p.wait_for_timeout(1500)
  q.bring_to_front();q.select_option('#mail-mode','smart');second.get_by_text('Sök',exact=True).click()
  expect(second).to_contain_text('Väntar på en annan SubFinder-flik',timeout=5000)
  q.wait_for_timeout(2500);assert 'Komplett' not in second.inner_text()
  assert q.evaluate("async()=>(await navigator.locks.query()).held.length")==1
  p.close()
  # Fynd F: den första fliken använde nästan ingen kvot. Då behövs ingen väntan.
  expect(second).to_contain_text('Komplett',timeout=12000)
  ctx.close();b.close()
  print(name,'modulfel, sessionsval, kopieringsspärr och flera flikar OK',flush=True)
 skipped('test_correction_browser')
 server.shutdown();server2.shutdown()
