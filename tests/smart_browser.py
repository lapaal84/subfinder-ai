"""SMART_TEST=1 python tests/test_mail.py. Endast lokala syntetiska data."""
from playwright.sync_api import expect
from uuid import uuid4

def exercise(p,engine,add,set_account):
    phrase=str(uuid4())
    p.set_default_timeout(15000)
    def m(key):return p.locator('#mem-'+key)
    def expand():p.locator('#mem-controls summary').click()
    def unlock():
        m('pass').fill(phrase)
        m('open').click()
        expect(m('state')).to_contain_text('upplåst')
    expand()
    m('pass').fill(phrase)
    m('create').click()
    expect(m('state')).to_contain_text('upplåst')
    row=add('gmail','memory')
    row.get_by_text('Sök',exact=True).click()
    expect(row).to_contain_text('Komplett',timeout=30000)
    expect(m('state')).to_contain_text('8 sparade')
    # En syntetisk härledd serie, utan uppladdning av kontoutdrag.
    p.evaluate("""()=>{
      const end=Math.floor(Date.now()/86400000);
      const g=[-60,-30,0].map(x=>({t:end+x,a:9900,n:'DemoStudio'}));
      const c=classify('demostudio',g,end);
      window.dispatchEvent(new CustomEvent('bank-analysis',{detail:{series:[{...c,coverage:end}],transactions:[]}}));
    }""")
    m('bank').check()
    p.wait_for_function("async secret=>(await SmartMemory.unlock(await SmartMemory.read(),secret)).meta.bank.length===1",arg=phrase)
    p.reload()
    expect(m('state')).to_contain_text('låst')
    expand()
    m('pass').fill(str(uuid4()))
    m('open').click()
    expect(m('error')).to_contain_text('lösenfras')
    unlock()
    expect(p.locator('#mail-results')).to_contain_text('Spotify')
    assert m('bank').is_checked()
    with p.expect_popup() as popup:m('sync').click()
    popup.value.locator('#login').tap()
    expect(row).to_contain_text('Återanvända 8',timeout=30000)
    expect(row).to_contain_text('Komplett')
    with p.expect_download() as dl:m('export').click()
    backup=dl.value.path().read_bytes()
    assert all(t.encode() not in backup for t in (phrase,'example.invalid','Spotify'))
    p.on('dialog',lambda dialog:dialog.accept())
    m('forget').click()
    expect(m('state')).to_contain_text('0 sparade')
    m('delete').click()
    expect(m('state')).to_contain_text('Avaktiverat')
    m('pass').fill(phrase)
    m('file').set_input_files(dict(name='test.sfm',mimeType='application/octet-stream',buffer=backup))
    expect(m('state')).to_contain_text('8 sparade')
    m('lock').click()
    expect(m('active')).to_be_hidden()
    assert 'example.invalid' not in p.locator('body').text_content()
    unlock()
    other=p.context.new_page()
    other.goto(p.url)
    other.locator('#mem-controls summary').click()
    other.locator('#mem-pass').fill(phrase)
    other.locator('#mem-open').click()
    expect(other.locator('#mem-state')).to_contain_text('upplåst')
    p.evaluate("()=>{const t=Date.now();Date.now=()=>t+3600001;document.dispatchEvent(new Event('visibilitychange'))}")
    expect(m('active')).to_be_hidden()
    m('delete').click()
    expect(m('state')).to_contain_text('Avaktiverat')
    expect(other.locator('#mem-active')).to_be_hidden()
    other.close()
    print(engine,'sparning, omladdning, synkronisering, lås, kopia och radering OK',flush=True)
    for n in (1000,6000,15000,50000):
        print(engine,n,p.evaluate("""async n=>{
          const m=SmartMemory,phrase=crypto.randomUUID(),s=await m.create(phrase);
          const state={accounts:[{name:'a',visible:[]},{name:'b',visible:[]}],choices:[],bank:[]};
          const rows=Array.from({length:n},(_,i)=>[i%2?'a':'b',String(i>>1).padStart(16,'0'),null]);
          const start=performance.now();
          for(let i=0;i<n;i+=500)await m.save(s,state,rows.slice(i,i+500));
          const end=performance.now(),bundle=await m.read(),v=await m.unlock(bundle,phrase);
          const finish=performance.now();
          if(v.records.get('a').size!==n/2||v.records.get('b').size!==n/2)throw Error('accounts');
          await m.save(s,state,[]);
          try{await m.save(v,state,[]);throw Error('stale')}catch(e){if(e.message!=='conflict')throw e}
          const put=IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put=function(){this.transaction.abort()};
          let aborted=false;
          try{await m.save(s,state,rows.slice(0,1))}catch{aborted=true}
          IDBObjectStore.prototype.put=put;
          if(!aborted||(await m.read()).parts.length!==bundle.parts.length)throw Error('atomic');
          IDBObjectStore.prototype.put=function(){throw new DOMException('full','QuotaExceededError')};
          try{await m.save(s,state,[]);throw Error('quota')}catch(e){if(e.name!=='QuotaExceededError')throw e}
          IDBObjectStore.prototype.put=put;
          if(await m.inspect()!==s.rev)throw Error('quota overwrite');
          await m.erase(s.rev);
          return [v.bytes,Math.round(end-start),Math.round(finish-end),performance.memory?.usedJSHeapSize];
        }""",n),flush=True)

    # Stäng hela fliken med 6 000 färdiga ID:n. Behåll webbläsarprofilen.
    p.evaluate("""async phrase=>{
      const s=await SmartMemory.create(phrase),name='archive@example.invalid';
      const profile={name,history:'6',visible:[],count:6000,size:6000,mode:'Grundlig',period:'All historik',
        partial:true,spec:{days:0,mode:'full',from:0}};
      await SmartMemory.save(s,{accounts:[profile],choices:[],bank:[]},Array.from({length:6000},(_,i)=>[name,String(i),null]));
    }""",phrase)
    url=p.url
    ctx=p.context
    p.close()
    p=ctx.new_page()
    p.goto(url)
    expand()
    unlock()
    # Byt identitet i den syntetiska OAuth-transporten innan popupen öppnas.
    set_account('archive')
    with p.expect_popup() as popup:m('continue').click()
    popup.value.locator('#login').tap()
    expect(p.locator('.mail-account').filter(has_text='Komplett')).to_have_count(1,timeout=90000)
    expect(p.locator('.mail-account')).to_contain_text('Nyanalyserade 50')
    expect(p.locator('.mail-account')).to_contain_text('Återanvända 6000')
    expect(m('state')).to_contain_text('6050 sparade')
    print(engine,'stängd flik, 6000 återanvända + 50 nya OK',flush=True)
