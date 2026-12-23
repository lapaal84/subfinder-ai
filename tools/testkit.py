"""Bygg det syntetiska enhetstestpaketet. Kör: python3 tools/testkit.py <tom målmapp>

app/     exakt kopia av appens filer, samma hashar som i sw.js
mejl/    samma app med SIMULERAD Gmail och Google-inloggning. Når aldrig Google.
data/    påhittade kontoutdrag (CSV, XLSX, ZIP)
Facit för data/ finns i FACIT nedan och prövas mot appen i tests/test_testkit.py."""
import base64,hashlib,io,re,shutil,sys,zipfile
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape

root=Path(__file__).resolve().parents[1]
FILES='index.html email.js memory.js mail-queue.js mail-worker.js oauth.html oauth.js sw.js manifest.webmanifest icon-192.png icon-512.png touch.png'.split()

def months(day,start,count):
 y,m=start
 return [date(y+(m-1+i)//12,(m-1+i)%12+1,day) for i in range(count)]
def rows():
 r=[]
 def add(dates,text,amount):r.extend((d,text,-amount) for d in dates)
 add(months(5,(2025,1),24),'NORDLJUS STREAM ABONNEMANG',119)
 add(months(12,(2025,3),1)+months(12,(2026,3),1),'FJÄLLKARTAN ÅRSABONNEMANG',499)
 add(months(8,(2025,1),14),'BOKVIK LJUDBOK PRENUMERATION',149)
 add(months(8,(2026,3),10),'BOKVIK LJUDBOK PRENUMERATION',169)
 add(months(21,(2025,1),15),'MOLNHYLLAN LAGRING ABONNEMANG',99)
 add(months(21,(2026,4),8),'MOLNHYLLAN LAGRING ABONNEMANG',79)
 add(months(3,(2025,1),24),'TONARK MEDIA ABONNEMANG',109)
 add(months(17,(2025,1),24),'TONARK MEDIA ABONNEMANG',59)
 add(months(10,(2025,1),17),'GYMHUSET MEDLEMSAVGIFT',299)
 add(months(14,(2025,7),18),'PAYPAL *PIXELVERKET',89)
 add(months(19,(2025,12),13),'KLARNA GLASHYTTAN',45)
 add([date(2025,6,18)],'KOPPARBODEN INREDNING',1290)
 add([date(2025,9,2),date(2026,2,25)],'VINTERVERKSTAN',640)
 add([date(2026,11,27)],'LYKTAN PRESENTER',349)
 # Möjliga dubbletter: exakt samma rad två gånger, och samma dag med en annan text.
 add([date(2026,10,5)],'NORDLJUS STREAM ABONNEMANG',119)
 add([date(2026,11,27)],'LYKTAN PRESENTER',349)
 # Ska aldrig bli abonnemang.
 add(months(25,(2024,12),24),'ÖVERFÖRING EGET SPARKONTO',1000)
 r.extend((d,'LÖN PÅHITTADE AB',25000) for d in months(24,(2024,12),24))
 return sorted(r,key=lambda x:(x[0],x[1]))

# (namn, status i listan, pris nu i kr, betalningar per år, räknas direkt)
FACIT=[
 ('NORDLJUS STREAM ABONNEMANG',119,12,True),
 ('FJÄLLKARTAN ÅRSABONNEMANG',499,1,True),
 ('BOKVIK LJUDBOK PRENUMERATION',169,12,True),
 ('MOLNHYLLAN LAGRING ABONNEMANG',79,12,True),
 ('TONARK MEDIA ABONNEMANG',109,12,True),
 ('TONARK MEDIA ABONNEMANG',59,12,True),
 ('GYMHUSET MEDLEMSAVGIFT',299,12,False),
 ('PAYPAL *PIXELVERKET',89,12,False),
 ('KLARNA GLASHYTTAN',45,12,False),
]
def csv(r):return 'Datum;Text;Belopp\r\n'+''.join(f'{d};{t};{a},00\r\n' for d,t,a in r)
def xlsx(r):
 cell=lambda ref,v:f'<c r="{ref}"><v>{v}</v></c>' if isinstance(v,int) else f'<c r="{ref}" t="inlineStr"><is><t>{escape(v)}</t></is></c>'
 table=[('Datum','Text','Belopp')]+[(str(d),t,a) for d,t,a in r]
 sheet=''.join(f'<row r="{i}">'+''.join(cell('ABC'[j]+str(i),v) for j,v in enumerate(x))+'</row>' for i,x in enumerate(table,1))
 head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';ns='http://schemas.openxmlformats.org/'
 rel=ns+'officeDocument/2006/relationships';pkg=ns+'package/2006/'
 files={
 '[Content_Types].xml':f'<Types xmlns="{pkg}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':f'<Relationships xmlns="{pkg}relationships"><Relationship Id="rId1" Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':f'<workbook xmlns="{ns}spreadsheetml/2006/main" xmlns:r="{rel}"><sheets><sheet name="Utdrag" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':f'<Relationships xmlns="{pkg}relationships"><Relationship Id="rId1" Type="{rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':f'<worksheet xmlns="{ns}spreadsheetml/2006/main"><sheetData>{sheet}</sheetData></worksheet>'}
 return archive({k:head+v for k,v in files.items()})
def archive(files):
 f=io.BytesIO()
 with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
  for name,data in files.items():z.writestr(zipfile.ZipInfo(name,(2026,1,1,0,0,0)),data,zipfile.ZIP_DEFLATED)
 return f.getvalue()
def digest(data):return base64.b64encode(hashlib.sha256(data).digest()).decode()

# Simulerad Gmail. Läggs före arbetarens kod och ersätter all nätåtkomst.
MOCK=r"""// SIMULERAD GMAIL. Endast för enhetstest. Når aldrig nätet.
{const now=Date.now(),paid='Ditt abonnemang har förnyats. Debiterat 145 kr per månad.';
const mail=(subject,body,short=0,sender='info@spotify.com')=>({subject,body,short,sender});
const boxes={
 'konto-a':[mail('Kvitto',paid+'\nAvtalsnummer: AVT-1001')],
 'konto-b':[mail('Kvitto',paid+'\nAvtalsnummer: AVT-1002')],
 'konto-c':[mail('Kvitto',paid+'\nAvtalsnummer: AVT-1003')],
 'konto-d':[mail('Kvitto',paid)],
 'reklam':[
  mail('Kvitto','Ditt abonnemang har förnyats. Debiterat 119 kr per månad.\nYour balance: 12 reward points.',0,'info@netflix.com'),
  mail('Kvitto','Ditt abonnemang har förnyats. Debiterat 99 kr per månad.\nDela upp nästa köp! Delbetalning 80 kr per månad.',0,'info@storytel.com'),
  mail('Kvitto','Ditt abonnemang har förnyats. Debiterat 200 kr per månad.\nDelbetalning 2 av 24',0,'info@viaplay.com')],
 'avkortat':[mail('Information','arton tecken ascii',2,'info@studio.example')]};
const answer=(data,status=200)=>new Response(JSON.stringify(data),{status});
self.fetch=async(input,opts)=>{
 const u=new URL(input),p=u.pathname;
 if(u.host==='oauth2.googleapis.com')return answer({});
 const token=opts.headers?.Authorization?.slice(7),box=boxes[token];
 if(!box)return answer({},401);
 await new Promise(r=>setTimeout(r,150));
 if(p.endsWith('/profile'))return answer({emailAddress:token+'@example.invalid',historyId:'1'});
 if(p.endsWith('/history'))return answer({historyId:'1'});
 if(p.endsWith('/labels'))return answer({labels:[]});
 if(p.endsWith('/messages'))return answer({messages:box.map((_,i)=>({id:String(i)})),resultSizeEstimate:box.length});
 const m=box[+p.split('/').pop()];if(!m)return answer({},404);
 const bytes=new TextEncoder().encode(m.body),data=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_');
 const full=u.searchParams.get('format')!=='metadata';
 return answer({internalDate:String(now),labelIds:['INBOX'],snippet:m.short?'':m.body.slice(0,120),payload:{mimeType:'text/plain',
  headers:[{name:'Subject',value:m.subject},{name:'From',value:m.sender}],...(full?{body:{size:bytes.length+m.short,data}}:{})}});
}}
"""
SDK=r"""// SIMULERAD INLOGGNING. Inget lösenord behövs eller får skrivas in.
window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient(c){
 return {requestAccessToken(){
  const done=name=>c.callback({access_token:name,expires_in:3600});
  if(c.login_hint)return done(c.login_hint.split('@')[0]);
  document.getElementById('login').hidden=true;
  document.getElementById('message').textContent='SIMULERAD INLOGGNING. Välj ett påhittat testkonto:';
  for(const name of ['konto-a','konto-b','konto-c','konto-d','reklam','avkortat']){
   const b=document.createElement('button');b.textContent=name;b.onclick=()=>setTimeout(done,200,name);document.body.append(b,' ');
  }
 }}}}}};
"""
START=r"""<!doctype html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>SubFinder AI · enhetstest</title><style>body{font:17px/1.5 system-ui;max-width:40rem;margin:auto;padding:1rem}a{display:block;padding:.7rem 0}</style>
<h1>Enhetstest 0.7.6-r5</h1><p><b>Testinstallation med påhittade uppgifter.</b> Importera inga egna kontoutdrag och anslut inget eget konto här. Följ TESTGUIDE. Tryck aldrig på + Gmail i appen under 1, eftersom den kan kontakta Google. Använd simuleringen under 2.</p>
<a href="./app/">1. Öppna appen (bankprov, installation, offline)</a><a href="./mejl/">2. Öppna mejlsimuleringen (når aldrig Google)</a>
<a href="./data/bank-syntetisk.csv" download>Bankfil CSV</a><a href="./data/bank-syntetisk.xlsx" download>Bankfil XLSX</a><a href="./data/bank-syntetisk.zip" download>Bankfil ZIP</a>
<a id="fresh" download="bank-mejlprov.csv" href="#">Bankfil för mejlprovet (skapas med dagens datum)</a>
<a id="price" download="bank-prisandring.csv" href="#">Bankfil för prisändring, 145 → 155 kr (skapas med dagens datum)</a>
<script>function file(id,text,prices){const out=['Datum;Text;Belopp'];prices.forEach((kr,i)=>out.push(new Date(Date.now()-i*30*864e5).toISOString().slice(0,10)+';'+text+';-'+kr+',00'));
document.getElementById(id).href=URL.createObjectURL(new Blob([out.join('\r\n')+'\r\n'],{type:'text/csv'}))}
file('fresh','SPOTIFY',[145,145,145,145,145]);file('price','SPOTIFY AVT-1001',[155,145,145,145,145]);</script></html>
"""
def build(target):
 target=Path(target)
 if target.exists() and any(target.iterdir()):raise SystemExit('Målmappen måste vara tom.')
 for name in ['app','mejl','data']:(target/name).mkdir(parents=True)
 for folder in ['app','mejl']:
  for f in FILES:shutil.copyfile(root/f,target/folder/f)
 m=target/'mejl'
 def edit(name,change):
  text=(m/name).read_text();new=change(text);assert new!=text,name;(m/name).write_text(new)
 edit('mail-worker.js',lambda t:MOCK+t)
 (m/'sdk.js').write_text(SDK)
 edit('oauth.js',lambda t:t.replace('https://accounts.google.com/gsi/client','./sdk.js'))
 edit('oauth.html',lambda t:re.sub(r'(integrity="sha256-)[^"]+',lambda x:x[1]+digest((m/'oauth.js').read_bytes()),t).replace(' https://accounts.google.com/gsi/client;',';'))
 edit('index.html',lambda t:re.sub(r'(gmail-client-id" content=")[^"]*',r'\1simulerat',t).replace('<title>','<title>SIMULERING · ').replace('<main','<h2>SIMULERAD GMAIL · endast påhittade mejl</h2><main',1))
 edit('manifest.webmanifest',lambda t:t.replace('"SubFinder AI"','"SubFinder SIMULERING"').replace('"short_name": "SubFinder"','"short_name": "SF SIMULERING"'))
 for name in ['mail-worker.js','index.html','manifest.webmanifest']:
  edit('sw.js',lambda t:re.sub("('"+re.escape(name)+"':')[^']+",lambda x:x[1]+digest((m/name).read_bytes()),t))
 r=rows();text=csv(r)
 (target/'data/bank-syntetisk.csv').write_bytes(text.encode('utf-8-sig'))
 (target/'data/bank-syntetisk.xlsx').write_bytes(xlsx(r))
 (target/'data/bank-syntetisk.zip').write_bytes(archive({'bank-syntetisk.csv':text}))
 (target/'index.html').write_text(START)
 guide=root/'ENHETSTEST-R5-GUIDE.md'
 if guide.exists():shutil.copyfile(guide,target/'TESTGUIDE.md')
 return target
if __name__=='__main__':
 if len(sys.argv)!=2:raise SystemExit(__doc__)
 print('Testpaket skapat i',build(sys.argv[1]),'·',len(rows()),'bankrader')
