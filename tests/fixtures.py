from openpyxl import Workbook
from zipfile import ZipFile, ZIP_DEFLATED
from datetime import date
import csv
header=['Bokföringsdag','Transaktionsdag','Referens','Text','Belopp','Saldo']
rows=[]
for month in range(1,7):
 for name,cost in [('Spotify',-119),('ICA Nära',-119),('Kafé Ån',-49.5),('Lön',30000),('Okänd tjänst',-199),('Coop',-50*month),('Netflix',-159)]:
  d=date(2024,month,28)
  rows.append([d,d,'123',name,cost,1500])
book=Workbook()
for row in [header]+rows: book.active.append(row)
book.save('bank.xlsx')
for sep,enc,file in [(';','cp1252','bank.csv'),(',','utf-8-sig','komma.csv'),('\t','utf-16','tab.csv')]:
 with open(file,'w',encoding=enc,newline='') as f:
  w=csv.writer(f,delimiter=sep)
  w.writerow(['Kontoutdrag'])
  w.writerow(header)
  for d,t,r,n,c,b in rows:w.writerow([d,t,r,n,str(c).replace('.',','),b])
for file in ['bank.csv','bank.xlsx']:
 with ZipFile(file+'.zip','w',ZIP_DEFLATED) as z:z.write(file)
import xlsxwriter
with xlsxwriter.Workbook('extra.xlsx',{'date_1904':True}) as w:
 w.add_worksheet().write(0,0,'Sammandrag')
 sheet=w.add_worksheet()
 sheet.write_row(2,0,['Transaktionsdatum','Bokföringsdatum','Referens','Text','Belopp','Saldo'])
 for i,row in enumerate(rows):sheet.write_row(i+3,0,row)
with ZipFile('multi.zip','w') as z:
 z.write('bank.csv')
 z.write('bank.xlsx')
with ZipFile('crc.zip','w') as z:z.write('bank.csv')
from pathlib import Path
p=Path('crc.zip')
p.write_bytes(p.read_bytes().replace(b'Spotify',b'Spotifx',1))
