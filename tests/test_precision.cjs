const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const w={URL,self:{location:{href:'https://example.invalid/mail-worker.js'}}},ui={URL};
for(const [file,scope] of [['mail-worker',w],['email',ui]]){
  vm.runInNewContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),scope);
}
function msg(body,sender='billing@studio.invalid',folder='Inkorg',subject=''){
  return {body,sender,subject,folder,date:Date.now()};
}
for(const [name,text,folder,expected] of [
  ['01 månadsreklam','Skaffa Premium för 99 kr/månad','Inkorg',true],
  ['02 årsreklam','Special offer annual subscription 190 EUR','Inkorg',true],
  ['03 gratiserbjudande','Få tre månader gratis','Inkorg',true],
  ['11 Klarna-reklam','Klarna kampanj. Uppgradera ditt konto','Kampanjer',true],
  ['17 bekräftelse i kampanjer','Subscription confirmed. Monthly 129 SEK','Kampanjer',false],
  ['18 nyhetsbrev i inkorg','Nyhetsbrev med personlig rabatt','Inkorg',true],
  ['19 kvitto i kampanjer','Kvitto för ditt abonnemang','Kampanjer',false],
  ['40 verklig betalning med reklam','Ditt abonnemang har förnyats. Uppgradera till Premium','Kampanjer',false]
])test(name,()=>assert.equal(w.contextOf(text,folder).marketing,expected));
const read=(...args)=>w.reviewMessage(msg(...args));
for(const [name,text,kind] of [
 ['04 provperiod','Din provperiod avslutas den 15 januari','Provperiod'],
 ['05 förnyelse','Ditt abonnemang förnyas 2029-01-02','Förnyelse'],
 ['08 avslut','Uppsägningsbekräftelse för din prenumeration','Avslutat'],
 ['10 engångsköp','Kvitto engångsköp','Engångsköp'],
 ['12 lån','Erbjudande om lån med låg ränta','Kredit'],
 ['13 delbetalning','Avbetalningsplan 299 kr/månad','Avbetalning'],
 ['14 kreditgräns','Kreditgräns 9876 SEK. Månadsavgift','Kredit'],
 ['36 okänd tjänst','Din prenumeration har förnyats för 120 kr','Abonnemang'],
 ['39 villkor','Om du startar ett abonnemang förnyas det månadsvis','Otillräckligt']
])test(name,()=>assert.equal(read(text).kind,kind));
test('15 märkta säljare hos tio förmedlare',()=>{
  for(const name of 'paypal klarna stripe ccbill segpay apple google adyen fastspring paddle'.split(' ')){
    const h=read('Subscription confirmed\nProduct: Studio Plus\nMonthly 59 SEK','@'+name+'.com');
    assert.equal(h.service,'Studio Plus');
    assert.equal(h.kind,'Abonnemang');
  }
});
test('16 okänd säljare',()=>assert.equal(read('Receipt monthly subscription 90 SEK','@paypal.com').kind,'Okänd betalning'));
const assess=(...hits)=>ui.assess(hits.map(h=>({h,account:'a'})),hits[0].day);
test('06 månad och veckopris',()=>{
  assert.equal(assess(read('Subscription confirmed. Monthly 129 SEK')).annual,154800);
  assert.equal(assess(read('Subscription confirmed. Weekly 9 EUR')).annual,46800);
});
test('07 år och kvartal',()=>{
  assert.equal(assess(read('Annual subscription confirmed 189 SEK')).annual,18900);
  assert.equal(assess(read('Quarterly subscription confirmed 90 GBP')).annual,36000);
});
test('09 nytt pris är inte redan debiterat',()=>{
  const h=read('Din prenumeration. Prishöjning från 90 kr till 120 kr per månad');
  assert.equal(h.fee.cents,12000);
  assert.equal(assess(h).annual,0);
});
test('20 endast reklampris',()=>assert.equal(assess(read('Skaffa Premium för 79 kr/månad')).annual,0));
test('21 flera belopp, skilj avgift och total',()=>{
  const h=read('Subscription confirmed. Charged 99 SEK monthly. Totalt 799 kr. Spara 40 kr');
  assert.equal(h.cents,9900);
  assert.equal(read('Subscription confirmed monthly 99 SEK 599 SEK').cents,0);
});
test('22 period får inte lånas',()=>{
  assert.equal(assess(read('Subscription confirmed 99 SEK'),read('Annual subscription confirmed')).annual,0);
});
test('33 datum, referens, SEK och intervall',()=>{
  const h=read('Subscription confirmed monthly 99 SEK\nTransaction ID: TESTX');
  const items=[{h}];
  const rows=[{a:9900,t:h.day-2,k:'testx'},{a:9400,t:h.day-33,k:'testx'}];
  ui.matchAll(items,rows,s=>s.toLowerCase());
  assert.equal(items[0].match,rows[0]);
  assert.ok(items[0].repeated);
});
test('34 samma belopp, två handlare och en förmedlare',()=>{
  const items=['Studio','Salon'].map(name=>({h:read('Merchant: '+name+'\nSubscription confirmed monthly 99 SEK','@paypal.com')}));
  ui.matchAll(items,[{a:9900,t:items[0].h.day,k:'paypal'}],s=>s.toLowerCase());
  assert.ok(items.every(e=>!e.match));
  ui.matchAll(items,[{a:9900,t:items[0].h.day,k:'annan'}],s=>s.toLowerCase());
  assert.ok(items.every(e=>!e.match));
});
test('37 EUR matchar inte SEK',()=>{
  const h=read('Subscription confirmed monthly 19 EUR');
  assert.equal(h.fee.currency,'EUR');
  const items=[{h}];
  ui.matchAll(items,[{a:1900,t:h.day,k:'studio'}],s=>s);
  assert.ok(!items[0].match);
});
test('25 HTML-kundnummer',()=>assert.equal(read(w.plain('<p>Subscription confirmed</p><table><tr><th>Kund-ID</th><td>TEST-A</td></tr></table>')).fields.Kundnummer,'TEST-A'));
test('26 ordernummer i kvitto',()=>assert.equal(read(w.plain('<p>Kvitto</p><tr><td>Beställningsnummer:</td><td>TEST-B</td></tr>')).fields.Ordernummer,'TEST-B'));
test('27 motstridiga uppgifter tas inte med',()=>{
  const h=read('Subscription confirmed\nKundnummer: TEST-A\nKundnummer: TEST-B');
  assert.ok(h.conflicts.includes('Kundnummer'));
  assert.ok(!h.fields.Kundnummer);
});
test('28 misstänkt avsändare',()=>assert.ok(read('Spotify subscription confirmed','x@spotify.com.fake.invalid').risk));
test('29 nätfiske',()=>assert.ok(!ui.mayDraft(read('Verify your account. Subscription confirmed'))));
test('30 falsk länk',()=>assert.equal(ui.officialLink('www.netflix.com.bad.invalid','/cancelplan'),null));
test('31 korrekta fält bara från valt konto',()=>{
  const items=['a','b'].map(account=>({account,h:read('Subscription confirmed\nUsername: test-'+account+'\nFakturanummer: INV-X\nUppsägningsavgift: 45 SEK')}));
  const text=ui.cancellationText('Studio',ui.draftFields(items,'a'));
  assert.match(text,/test-a/);
  assert.match(text,/Stoppa framtida/);
  assert.doesNotMatch(text,/test-b|INV-X/);
  assert.equal(items[0].h.fields.Uppsägningsavgift,'45 SEK');
});
test('32 inget utkast vid avbetalning',()=>assert.ok(!ui.mayDraft(read('Din prenumeration. Avbetalning 90 kr'))));
function entry(id,account){
  return {account,h:read('Subscription confirmed monthly 59 EUR\nSubscription ID: '+id)};
}
test('23 markeringar avgränsas per avtal',()=>{
  const keys=[...ui.groupSubscriptions([entry('SUB-A','a'),entry('SUB-B','a')]).keys()];
  assert.equal(keys.length,2);
  assert.notEqual(keys[0],keys[1]);
});
test('24 samma avtal i två konton',()=>{
  const groups=ui.groupSubscriptions([entry('SUB-A','a'),entry('SUB-A','b')]);
  assert.equal(groups.size,1);
  assert.equal([...groups.values()][0].entries.length,2);
});
test('35 gemensam bankrad och två källor ger bara ett årsbelopp',()=>{
  const entries=['a','b'].map(account=>({account,h:read('Subscription confirmed monthly 59 SEK\nSubscription ID: SUB-X')}));
  ui.matchAll(entries,[{a:5900,t:entries[0].h.day,k:'studio'}],s=>s);
  assert.ok(entries.every(e=>e.match));
  const rows=[...ui.groupSubscriptions(entries).values()].map(g=>({...ui.assess(g.entries,entries[0].h.day),currency:'SEK'}));
  const totals=ui.currencyTotals([...rows,{currency:'EUR',annual:3000}]);
  assert.equal(totals.get('SEK'),70800);
  assert.equal(totals.get('EUR'),3000);
});
test('38 filtrerade erbjudanden har egna granskningsnycklar',()=>{
  const items=[1,2].map(sequence=>({account:'a',h:{...read('Skaffa premium för 75 kr/mån'),sequence}}));
  assert.equal(ui.groupSubscriptions(items).size,2);
  assert.ok(items.every(e=>e.h.blocked&&!e.h.fee));
});
test('Fristående kampanjpris efter avtalsbekräftelse får ingen kostnad',()=>{
  const h=read('Subscription confirmed\nUppgradera ditt konto\nMonthly 379 SEK');
  assert.equal(assess(h).annual,0);
  assert.equal(assess(read('Din prenumeration. Månadsavgift 475 kr')).annual,0);
  const mixed=read('Din prenumeration förnyats för 120 kr per månad. Uppgradera ditt konto. Monthly 399 SEK');
  assert.equal(assess(mixed).annual,144000);
});
test('En enda referens ger bara en ledtråd inom samma konto',()=>{
  const a=read('Subscription confirmed\nOrder ID: TEST-REF','@spotify.com');
  const b=read('Receipt\nOrder ID: TEST-REF','@paypal.com');
  const items=[{account:'a',h:a},{account:'a',h:b},{account:'b',h:b}];
  ui.suggestMerchants(items);
  assert.equal(items[1].hint,'Spotify');
  assert.ok(!items[2].hint);
  assert.ok(b.blocked&&!ui.mayDraft(b));
});
test('Skrivet provdatum och skenbart förmedlarnamn',()=>{
  assert.equal(w.writtenDate('Din provperiod avslutas den 15 januari',Date.UTC(2026,11,1)),'2027-01-15');
  assert.equal(read('Subscription confirmed monthly 99 EUR','@paypal.net').risk,true);
});
