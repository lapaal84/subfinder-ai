"""SMART_TEST=1 python tests/test_mail.py. Endast lokala syntetiska data."""
from playwright.sync_api import expect
from uuid import uuid4

def exercise(p,engine,add):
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
    p.reload()
    expect(m('state')).to_contain_text('låst')
    expand()
    m('pass').fill(str(uuid4()))
    m('open').click()
    expect(m('error')).to_contain_text('lösenfras')
    unlock()
    expect(p.locator('#mail-results')).to_contain_text('Spotify')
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
    m('delete').click()
    expect(m('state')).to_contain_text('Avaktiverat')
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
          await m.erase(s.rev);
          return [v.bytes,Math.round(end-start),Math.round(finish-end),performance.memory?.usedJSHeapSize];
        }""",n),flush=True)
