const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const worker={self:{location:{href:'https://example.invalid/mail-worker.js'}},URL};
vm.runInNewContext(fs.readFileSync(__dirname+'/../mail-worker.js','utf8'),worker);
const read=(body,sender='billing@spotify.com',subject='Spotify')=>
  worker.analyse({date:Date.now(),folder:'Inkorg',subject,sender,body});
test('Engångsköp trots känt namn och förmedlare',()=>{
  assert.equal(read('Receipt for one-time purchase PayPal 300 SEK'),undefined);
  assert.equal(read('Kvitto engångsköp'),undefined);
  assert.equal(read('Kvitto 99 kr').recurring,false);
});
test('Ny avgift, förnyelsedatum och årsperiod',()=>{
  const h=read('Prishöjning från 990 kr till 1 199 kr per år. Förnyas 2028-04-15');
  assert.equal(h.period,12);
  assert.equal(h.cents,119900);
  assert.equal(h.next,'2028-04-15');
  assert.ok(h.detected.includes('Förnyelse'));
});
test('Gratis provperiod, månadspris och ogiltigt datum',()=>{
  const h=read('Free trial ends 2027-02-29. Monthly subscription 109 SEK');
  assert.equal(h.event,'Provperiod');
  assert.equal(h.next,'');
  assert.equal(h.period,1);
});
test('En instruktion om uppsägning är inte en bekräftelse',()=>{
  assert.notEqual(read('Din prenumeration förnyas. Ditt abonnemang avslutas om du väljer att säga upp.').event,'Avslut');
  assert.equal(read('Cancellation confirmed').event,'Avslut');
});
test('Märkt handlare går före andra omnämnanden',()=>{
  const h=read('Merchant: Testtjänst AB\nAnnual subscription 149 SEK. Netflix','a@segpay.com','Receipt');
  assert.equal(h.service,'Testtjänst AB');
  assert.equal(h.provider,'segpay');
});
test('Tolkar endast namngivna uppgifter från registrering',()=>{
  const h=read('Welcome to Spotify\nUsername: alice\nRegistered email: a@example.invalid\nCustomer ID: C-101\nOrder # X-45\nSubscription ID: S99\nMember number: M31\nTransaction ID: 714\nContract number: 44\nBindningstid: 12 månader\nNotice period: 30 days\nSupport: help@example.invalid\nTelefon: +46 123 4567');
  assert.equal(h.registration,true);
  assert.equal(Object.keys(h.fields).length,12);
  assert.equal(h.fields.Kundnummer,'C-101');
  assert.equal(h.fields.Prenumerationsnummer,'S99');
  assert.equal(h.fields['Registrerad e-post'],'a@example.invalid');
  assert.equal(h.fields.Uppsägningstid,'30 days');
});
test('Lösenordsmejl, koder och återställningstoken lämnar inte analysen',()=>{
  for(const word of ['Lösenord','Reset token','Verification code','Engångskod','OTP','Password']){
    assert.equal(read('Subscription active\nCustomer ID: C55\n'+word+': 123456'),undefined);
  }
  const h=read('Subscription active\nKundnummer: https://example.invalid/?secret=abc\nOrdernummer: <script>');
  assert.equal(h.links,true);
  assert.equal(Object.keys(h.fields).length,0);
  assert.ok(!JSON.stringify(h).includes('secret'));
});
test('Skräppost och förfalskad avsändare ger inga kunduppgifter',()=>{
  const body='Subscription active\nKundnummer: 100';
  assert.equal(read(body,'x@spotify.com.example.invalid').fields.Kundnummer,undefined);
  assert.equal(worker.analyse({date:Date.now(),folder:'Spam',risk:true,subject:'Spotify',
    sender:'x@spotify.com',body}).fields.Kundnummer,undefined);
});
const ui={URL};
vm.runInNewContext(fs.readFileSync(__dirname+'/../email.js','utf8'),ui);
test('Bara fasta domäner och exakta vägar i hjälpen',()=>{
  assert.equal(ui.officialLink('www.netflix.com','/cancelplan'),'https://www.netflix.com/cancelplan');
  for(const domain of ['www.netflix.com.evil.invalid','www.netflix.com@evil.invalid','evil.invalid']){
    assert.equal(ui.officialLink(domain,'/cancelplan'),null);
  }
  assert.equal(ui.officialLink('www.netflix.com','/cancelplan?url=https://evil.invalid'),null);
});
test('Utkast inkluderar inte obehöriga fält',()=>{
  const text=ui.cancellationText('Spotify',{Kundnummer:'C99',Kundtjänst:'fake@example.invalid',Password:'secret'});
  assert.match(text,/C99/);
  assert.doesNotMatch(text,/secret|fake/);
});
test('Period, uppskattning och senaste säkra händelse',()=>{
  const active=worker.reviewMessage({date:Date.now(),folder:'Inkorg',subject:'Spotify',sender:'billing@spotify.com',body:'Subscription confirmed. Monthly 129 SEK'});
  const end=read('Cancellation confirmed');
  const assess=(...events)=>ui.assess(events.map(h=>({h})),active.day);
  assert.equal(assess(active).annual,154800);
  assert.equal(assess(active).status,'Aktivt');
  assert.equal(assess(end,active).status,'Avslutat');
  assert.equal(assess({...end,risk:true},active).status,'Aktivt');
  assert.equal(ui.assess([{h:active}],active.day+46).status,'Möjligt');
  assert.equal(assess(read('Renewal reminder annual subscription 899 SEK')).status,'Möjligt');
});
test('Två brevlådor, dubbla kvitton och separata avtal',()=>{
  const entry=(id,account)=>({account,h:read('Subscription confirmed\nSubscription ID: '+id)});
  const groups=ui.groupSubscriptions([entry('SUB1','a'),entry('SUB2','a'),entry('SUB1','b'),
    {account:'a',h:read('Cancellation confirmed')}]);
  assert.deepEqual([...groups.values()].map(g=>g.entries.length),[2,1,1]);
  const first={account:'a',h:read('Subscription confirmed\nRegistered email: one@example.invalid')};
  const second={account:'b',h:read('Subscription confirmed\nRegistered email: two@example.invalid')};
  assert.equal(ui.groupSubscriptions([first,second]).size,2);
});
test('Nekad uppsägning och okänt intervall',()=>{
  assert.notEqual(read('Your subscription has not been cancelled. Renewal 139 SEK').event,'Avslut');
  assert.equal(read('Annual subscription 900 SEK').period,12);
  const a=read('Subscription confirmed 99 SEK');
  assert.equal(ui.assess([{h:a}],a.day).annual,0);
});
test('Två syntetiska Gmail-konton med kort och lång historik',()=>{
  const day=86400000,now=Date.now();
  const mail=[];
  for(const account of ['a','b']){
    for(let i=0;i<365;i++){
      mail.push({account,date:now-day*i,subject:'Nyhetsbrev',body:'Veckans erbjudande',sender:'post@example.invalid'});
      if(i%30===0)mail.push({account,date:now-day*i,subject:'Spotify',
        body:'Subscription confirmed. Monthly 129 SEK\nSubscription ID: S-300',sender:'x@spotify.com'});
      if(i%7===0)mail.push({account,date:now-day*i,subject:'Receipt',
        body:'One-time purchase 399 SEK',sender:'x@paypal.com'});
    }
  }
  mail.push({account:'a',date:now-day*160,subject:'Netflix',body:'Annual subscription confirmed 900 SEK',sender:'a@netflix.com'});
  mail.push({account:'a',date:now-day*95,subject:'Netflix',body:'Cancellation confirmed',sender:'a@netflix.com'});
  for(const days of [30,365]){
    const data=mail.filter(m=>m.date>now-day*days);
    const entries=data.map(m=>({account:m.account,h:worker.analyse({...m,folder:'Arkiv'})})).filter(e=>e.h);
    const groups=ui.groupSubscriptions(entries);
    const statuses=[...groups.values()].map(({entries})=>ui.assess(entries.sort((a,b)=>b.h.time-a.h.time),Math.floor(now/day)).status);
    assert.deepEqual(statuses,days===30?['Aktivt']:['Aktivt','Avslutat']);
    console.log(days,'dagar',data.length,'mejl',statuses.length,'grupper');
  }
});
