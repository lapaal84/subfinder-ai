"""Lokal, offline DOM-mätning. Kör från projektroten med WORK eller 587813f."""
import subprocess,sys,os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ref=sys.argv[1]
def read(name):
    if ref=='WORK':return Path(name).read_text()
    return subprocess.check_output(['git','show',ref+':'+name]).decode()
html=read('index.html')
js=read('email.js').replace("  byId('mail-gmail').onclick=",'''  window.measure=n=>{
    const hits=new Map();
    for(let i=0;i<n;i+=10){
      const real=i%100===0;
      hits.set(i,{service:'Studio'+i,domain:'studio'+i+'.invalid',day:20000,time:1728000000000,
        folder:'Inkorg',event:'Bekräftelse',fields:{},detected:[],reason:'Test',sequence:i,
        blocked:!real,proof:real,kind:real?'Abonnemang':'Reklam'});
    }
    accounts.clear();accounts.add({name:'a',hits});
    const start=performance.now();
    renderMail();
    const count=results.querySelectorAll('.mail-card').length;
    void results.offsetHeight;
    return [Math.round(performance.now()-start),count,results.querySelectorAll('*').length];
  };
  byId('mail-gmail').onclick=''')
with sync_playwright() as pw:
    for engine in [pw.chromium,pw.webkit]:
        b=engine.launch(**({'executable_path':os.getenv('CHROMIUM','/usr/bin/chromium')} if engine==pw.chromium else {}))
        p=b.new_page(viewport={'width':390,'height':844})
        p.route('**/*',lambda r:r.abort())
        p.set_content(re.sub('<script.*','',html,flags=re.S))
        p.evaluate("()=>{"+html.split('<script>')[1].split('</script>')[0]+js+";startEmail({},'test')}")
        for n in [1000,6000,15000,50000]:
            print(engine.name,n,[p.evaluate('n=>measure(n)',n) for _ in range(3)],flush=True)
        b.close()
