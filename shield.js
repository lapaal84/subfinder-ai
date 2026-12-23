// <shield> Källa: shield.js. tools/seal.py kopierar blocket till index.html, email.js och mail-worker.js.
// Lokalt integritetsfilter utan nätanrop. Varje miljö har en egen kopia så att ett fel i en modul
// inte tar bort skyddet i en annan. Kompletterar fältlistor, kontoisolering och nätspärrar.
var Shield=(()=>{
  const luhn=s=>{
    let sum=0;
    for(let i=s.length-1,twice=false;i>=0;i--,twice=!twice){
      let n=s.charCodeAt(i)-48;
      if(twice&&(n*=2)>9)n-=9;
      sum+=n;
    }
    return sum%10===0;
  };
  function mod97(clean,end){
    let rest=0;
    for(const ch of clean.slice(4,end)+clean.slice(0,4)){
      for(const d of String(parseInt(ch,36)))rest=(rest*10+Number(d))%97;
    }
    return rest===1;
  }
  function iban(s){
    const clean=s.replace(/[^A-Z0-9]/g,'');
    // Efterföljande versaler kan ha följt med. Prova kortare längder.
    for(let end=clean.length;end>=15;end--){
      if(!mod97(clean,end))continue;
      let at=0;
      for(let n=0;n<end;at++)if(/[A-Z0-9]/.test(s[at]))n++;
      return '…'+s.slice(at);
    }
    return s;
  }
  const SEP="[ ./_·\\-]";
  // Mönster med fast övre gräns. Inga nästlade obegränsade upprepningar.
  const card=/(?:^|[^\d])(\d{13,19}|\d{4}([ .-])\d{4}\2\d{4}\2\d{1,7}|\d{4}([ .-])\d{6}\3\d{4,5})(?!\d)/g;
  // Alla andra grupperingar. Kräver giltig kontrollsiffra eftersom datum och belopp kan stå intill.
  const loose=new RegExp('\\d(?:'+SEP+'{0,3}\\d){12,40}','g');
  function looseCard(run){
    const parts=[...run.matchAll(/\d+/g)];
    for(let i=0;i<parts.length;i++){
      let digits='';
      for(let j=i;j<parts.length&&digits.length<19;j++){
        digits+=parts[j][0];
        if(digits.length>=13&&digits.length<=19&&/^[2-6]/.test(digits)&&luhn(digits)){
          const end=parts[j].index+parts[j][0].length;
          return run.slice(0,parts[i].index)+'…'+looseCard(run.slice(end));
        }
      }
    }
    return run;
  }
  const account=new RegExp('((?:^|[^\\p{L}])(?:(?:bank|spar|löne|privat|mottagar|avsändar)?konto(?:nummer|nr)?|clearing(?:nummer|nr)?|account(?: (?:number|nr|no))?|acct|iban|personnummer|personnr|pers\\.?nr|samordningsnummer|social security(?: number)?|ssn)(?![\\p{L}])[ .:#=]{0,6}(?:(?:nr|nummer|no)[ .:#=]{1,4})?)\\d(?:[ .,/_·\\-]{0,3}\\d){5,26}','giu');
  const person=new RegExp('(^|[^\\d])((?:19|20)?\\d\\d'+SEP+'?(?:0[1-9]|1[0-2])'+SEP+'?(?:0[1-9]|[12]\\d|3[01]|6[1-9]|[78]\\d|9[01])([ ./_·+\\-]{0,3})\\d{4})(?!\\d)','g');
  const mobile=/(^|[^\d])(?:\+46|0046|0)[ ./_-]?(?:\(0\) ?)?7[02369](?:[ ./_-]{0,2}\d){7}(?!\d)/g;
  const secret=/\b(?:ya29\.[\w-]{16,512}|AIza[\w-]{30,64}|gh[pousr]_\w{30,255}|github_pat_\w{30,255}|sk-[\w-]{20,255}|xox[abprs]-[\w-]{10,255}|AKIA[A-Z0-9]{16}|eyJ[\w-]{10,2048}\.[\w-]{10,2048}(?:\.[\w-]{0,2048})?)/g;
  // Alla decimalsiffror i Unicode skrivs om till 0–9. Varje block börjar med tecknets nolla.
  const isDigit=n=>/\p{Nd}/u.test(String.fromCodePoint(n));
  function digitOf(ch){
    const simple=ch.normalize('NFKC');
    if(/^\d$/.test(simple))return simple;
    const code=ch.codePointAt(0);
    let zero=code;
    while(code-zero<9&&isDigit(zero-1))zero--;
    return String(code-zero);
  }
  // Andra skrivsätt för samma siffror och bindestreck får inte kringgå mönstren.
  const plainDigits=s=>s.replace(/[^\x00-\x7f]/gu,c=>/\p{Nd}/u.test(c)?digitOf(c):c)
    .replace(/(\d ?)[\p{Pd}\u2212](?= ?\d)/gu,'$1-');
  // Maskera värden men behåll texten runt om. Används för bankrader, mappnamn och mejl.
  function mask(value){
    // Orimligt många IBAN-liknande följder maskeras utan kontrollräkning.
    let checks=0;
    return plainDigits(String(value)).replace(secret,'…')
      .replace(/(^|[^A-Za-z0-9])([A-Z]{2}\d\d(?:[ .-]?[A-Z0-9]{4}){2,7}(?:[ .-]?[A-Z0-9]{1,3})?)(?![A-Za-z0-9])/g,(all,before,m)=>before+(++checks>200?'…':iban(m)))
      .replace(account,'$1…')
      .replace(card,(all,number)=>all.replace(number,'…'))
      .replace(loose,looseCard)
      .replace(person,(all,before,number,gap)=>{
        const digits=number.replace(/\D/g,'');
        // Ett datum följt av ett fristående tal är oftast datum och belopp.
        if(digits.length===12&&/^\d{4}\D/.test(number)&&!/[-+]/.test(gap))return all;
        return luhn(digits.slice(-10))?before+'…':all;
      })
      .replace(mobile,'$1…');
  }
  // Strängare regel för en enskild identifierare. Skiljetecken, bokstäver och prefix ignoreras helt.
  // Hellre ett tomt fält än ett känsligt nummer i ett uppsägningsutkast.
  function unsafe(value){
    const text=plainDigits(String(value)),digits=text.replace(/\D/g,'');
    if(digits.length>=13||/\p{Nd}/u.test(text.replace(/\d/g,'')))return true;
    if(mask(text)!==text)return true;
    for(const size of [10,12])for(let i=0;i+size<=digits.length;i++){
      const part=digits.slice(i,i+size),short=part.slice(-10);
      if((size===10||/^(?:19|20)/.test(part))&&/^\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]|6[1-9]|[78]\d|9[01])/.test(short)&&luhn(short))return true;
    }
    if(/(?:46|0)7[02369]\d{7}$/.test(digits))return true;
    const clean=text.toUpperCase().replace(/[^A-Z0-9]/g,'');
    for(let i=0;i+15<=clean.length;i++)if(/^[A-Z]{2}\d\d/.test(clean.slice(i,i+4))){
      const rest=clean.slice(i,i+34);
      for(let end=rest.length;end>=15;end--)if(mod97(rest,end))return true;
    }
    return false;
  }
  // Text som visas eller kopieras: varje sammanhängande sifferföljd granskas lika strängt som ett fält.
  const run=/\d(?:[ ,./_·+()\-]{0,3}\d){8,60}/g;
  const strict=value=>mask(value).replace(run,m=>unsafe(m)?'…':m);
  const codeWords='(?:cvv2?|cvc2?|otp|2fa|mfa|totp|pin(?:[- ]?kod(?:en)?|[- ]?code)?|token)(?![\\p{L}])|engångs(?:kod|lösen)|(?:verifierings|verifikations|säkerhets|inloggnings|aktiverings|autentiserings|kontroll|återställnings|bekräftelse|bankid)[- ]?kod|(?:verification|security|recovery|activation|authentication|login|sign.in|access|one.time) (?:code|pin|pass)';
  const passWords='password|passwd|pwd|passcode|passphrase|lösenord|lösenfras|(?:pass|lösen)(?![\\p{L}])';
  const START='(?:^|[^\\p{L}\\d])';
  const word=new RegExp(START+'(?:'+codeWords+'|(?:kortnummer|card number|reset|bankid)(?![\\p{L}]))|'+START+'(?:pass|lösen)\\s{0,2}[:=]|password|passwd|passcode|passphrase|lösenord|lösenfras|återställ|leveransadress|fakturaadress|hemadress|(?:delivery|billing|shipping|home) address','iu');
  // Ett faktiskt värde efter ordet gör hela mejlet till ett säkerhetsmeddelande.
  const given=new RegExp([
    START+'(?:'+passWords+')[^\\n:=]{0,20}[:=]\\s{0,4}(?!https?:)\\S',
    '(?:lösenord|lösenordet|lösenfras|password|passcode|passphrase)\\s(?:är|blir|is|was)\\s{0,2}:?\\s{0,2}(?!(?:inte|nu|ej|personligt|ändrat|uppdaterat|återställt|giltigt|minst|skyddat|viktigt|not|now|required|changed|updated|reset|protected|personal|important)(?=[.,;!?]?(?:\\s|$)))\\S',
    START+'(?:'+codeWords+')[^\\n\\d]{0,30}\\d[\\d -]{3,9}(?!\\d)',
    START+'(?:'+codeWords+')\\s{0,3}[:=]?\\s{0,2}\\n\\s{0,3}\\d[\\d -]{3,8}(?:\\n|$)',
    START+'(?:'+codeWords+')\\s{0,2}[:=]\\s{0,4}(?=[A-Z-]{0,11}\\d)[A-Z0-9-]{4,12}(?![\\p{L}])',
    START+'(?:kod|koden|code)\\s{0,2}(?:är|is|:)\\s{0,2}:?\\s{0,2}\\d[\\d -]{3,8}(?!\\d)'
  ].join('|'),'iu');
  const cut=new RegExp('(?:'+word.source+'|'+given.source+').*','isu');
  // Korta etiketter: mappnamn och banktext. Allt från det känsliga ordet och framåt tas bort.
  function describe(value){
    return strict(tidy(String(value))).replace(/(?:\d[ -]?){13,19}/g,'…').replace(cut,m=>(/[\s…]/.test(m[0])?m[0]:'')+'…');
  }
  // Normalisera osynliga tecken och sammansatta bokstäver så att filter inte kan kringgås.
  function tidy(value){
    return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u034f\u115f\u1160\u17b4\u17b5\u3164\ufe00-\ufe0f\uffa0]|\p{Cf}/gu,'')
      .replace(/[\u2028\u2029]/g,'\n').replace(/\p{Zs}/gu,' ').normalize('NFC');
  }
  // Långa blankstegsföljder ger annars kvadratisk tid i senare mönster.
  const squeeze=s=>s.replace(/\s{2,}/g,m=>m.includes('\n')?'\n':' ');
  // null betyder säkerhetsmeddelande: varken innehåll eller fält får analyseras.
  // Annars tas bara meningar med känsliga ord bort, så att ett kvitto med
  // "Glömt lösenord?" i sidfoten fortfarande kan granskas.
  function mail(subject,body){
    // Adresser tas bort först. Parametrar som token= är inga koder i mejltexten.
    const head=squeeze(tidy(subject)),text=squeeze(tidy(body)).replace(/https?:\/\/\S{0,2048}/gi,'https://');
    if(word.test(head)||given.test(text))return null;
    const clean=text.replace(card,(all,number)=>all.replace(number,'\u0001'));
    const parts=clean.match(/[^\n.!?;|]*[\n.!?;|]?/g)||[];
    return {subject:mask(head),body:squeeze(mask(parts.filter(s=>!s.includes('\u0001')&&!word.test(s)).join('')))};
  }
  // Slutkontroll av text som användaren ser, redigerar eller kopierar. Här tas det känsliga värdet
  // bort, inte hela meningen, så att en egen formulering om till exempel ett glömt lösenord består.
  const END='(?![\\p{L}\\d])';
  const secretName='(?:lösenord(?:et)?|lösenfras(?:en)?|lösen|kodord(?:et)?|password|passwd|pwd|passcode|passphrase|pass|api[- ]?(?:nyckel(?:n)?|key)|hemlig nyckel|(?:client |access |refresh |auth )?(?:secret|token))'+END;
  const codeName='(?:(?:'+codeWords+')(?:en)?|kod(?:en)?|code|pass[- ]?kod(?:en)?|bankid[- ]?kod(?:en)?)'+END;
  // Undantag prövas mot hela värdet, aldrig mot dess första ord. Allt annat räknas som ett lösenord.
  const STOP='(?=[.,;!?]?(?:\\s|$))';
  // Hela påståenden som kan stå i ett uttryckligt fält.
  const statement=/^(?:(?:jag )?har glömt(?: det| mitt| bort det)?|glömt(?: bort)?|bortglömt|borttappat|saknas|okänt|i (?:have )?forg[oe]t(?:ten)?(?: it)?|forgotten|forgot|missing|unknown)[.!?]?$/iu;
  const question=/^(?:hur|vad|när|varför|var|vem|kan|how|what|when|why|where|can)(?: \p{L}+,?){2,20}\?$/iu;
  // Beskrivning av lösenordets tillstånd i löpande text: "är borttappat", "är inte giltigt längre".
  const condition=new RegExp('^(?:(?:nu|now|redan|already|fortfarande|still|också) )?(?:(?:inte|ej|not|no longer|aldrig|för|too|väldigt|very) \\p{L}+|personligt|privat|hemligt|ogiltigt|giltigt|skyddat|viktigt|borttappat|bortglömt|glömt|fel|felaktigt|spärrat|blockerat|låst|gammalt|ändrat|bytt|uppdaterat|återställt|okänt|minst|lost|forgotten|wrong|invalid|expired|locked|blocked|unknown|missing|changed|updated|reset|protected|personal|private|important|required)'+STOP,'iu');
  // "ändrat till X" anger det nya värdet.
  const newValue=/^\S+(?: \S+)? (?:till|to) \S/iu;
  const link=/^https?:\/\/(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.){1,8}[a-z]{2,24}(?:[/?][\w\-./?=&%~+]{0,2048})?$/i;
  // "Lösenord för kontot: …" men inte "glömt lösenord, ordernummer: …".
  const target='(?: (?:för|till|på|hos|for|to|on) [^\\n:=.,;]{1,30}?)?';
  const field=[
    new RegExp(START+secretName+target+'\\s{0,3}(?:[:=]|->|=>)\\s{0,4}(?=\\S)','giu'),
    new RegExp(START+secretName+' {1,3}\\p{Pd} {1,3}(?=\\S)','giu')
  ];
  const clause=new RegExp(START+secretName+target+'\\s{1,3}(?:(?:har |has been |was )?(?:ändrats|bytts|changed) (?:till|to)|är|blir|blev|var|is|was|became)\\s{0,3}:?\\s{0,3}(?=\\S)','giu');
  // Går vidare direkt efter etiketten, så att ett ofarligt första påstående inte döljer nästa.
  function dropValues(text,pattern,harmlessValue){
    let out='',at=0,m;
    pattern.lastIndex=0;
    while((m=pattern.exec(text))){
      const from=m.index+m[0].length;
      let end=text.indexOf('\n',from);
      if(end<0)end=text.length;
      const value=text.slice(from,end).trim();
      if(value===removed||harmlessValue(value)){pattern.lastIndex=from;continue}
      out+=text.slice(at,from)+removed;at=pattern.lastIndex=end;
    }
    return out+text.slice(at);
  }
  const removed='[borttaget]';
  const fieldValue=v=>statement.test(v)||question.test(v)||link.test(v);
  const clauseValue=v=>fieldValue(v)||condition.test(v)&&!newValue.test(v);
  const rules=[
    // Utan skiljetecken krävs att värdet ser ut som ett lösenord.
    [new RegExp('('+START+secretName+'\\s{1,3})(?=["“”\'«][^\\s]|\\S{0,40}[\\d!@#$%&*_+])(?!https?:)\\S{3,80}','giu'),0],
    // Engångskoder, PIN och kortens säkerhetskod.
    [new RegExp('('+START+codeName+'[^\\n\\d:=]{0,30}[:=]?\\s{0,4})\\d(?:[ -]{0,2}\\d){2,11}(?!\\d)','giu'),1],
    [new RegExp('('+START+codeName+'\\s{0,3}(?:[:=]|är|is)\\s{0,4})(?=[A-Z\\d-]*\\d)[A-Z\\d]{2,12}(?:-[A-Z\\d]{2,12}){0,5}(?![\\p{L}\\d])','giu'),1]
  ];
  // Koder med bara versaler. Utan skiftlägesokänslighet, annars träffas vanliga ord.
  const capitals=new RegExp('((?:^|[^\\p{L}\\d])[\\p{L} -]{0,24}(?:[Kk]od(?:en)?|KOD|[Cc]ode|CODE|OTP|TOTP|PIN)\\s{0,3}[:=]\\s{0,4})[A-Z]{3,12}(?:-[A-Z]{3,12}){0,5}(?![\\p{L}\\d])','gu');
  // En ensam rabatt-, kampanj- eller postkod är ingen hemlighet.
  const harmless=/(?:rabatt|kampanj|erbjudande|värde|post|lands|valuta|promo|discount|zip|country|voucher)[- ]?(?:kod|code)/iu;
  const spread=/\d(?:[^\p{L}\d]{0,3}\d){8,60}/gu;
  function check(input){
    const base=plainDigits(tidy(String(input)));
    let text=base;
    for(const pattern of field)text=dropValues(text,pattern,fieldValue);
    text=dropValues(text,clause,clauseValue);
    for(const [pattern] of rules)text=text.replace(pattern,(all,before)=>harmless.test(before)||all.includes(removed)?all:before+removed);
    text=text.replace(capitals,(all,before)=>harmless.test(before)?all:before+removed);
    text=text.split('\n').map(line=>{
      const pair=line.match(/^([^:]{2,40}:\s*)(.+)$/);
      return pair&&!/^ämne/i.test(line)&&!pair[2].includes('[borttaget')&&!/^https?:/i.test(pair[2])&&/\d/.test(pair[2])&&!/\p{L}{3,} /u.test(pair[2])&&unsafe(pair[2])?pair[1]+removed:line;
    }).join('\n');
    // Siffror kan vara uppdelade med valfria tecken eller radbrytningar.
    text=strict(text).replace(spread,m=>unsafe(m.replace(/[^\p{L}\d]+/gu,'-'))?'…':m);
    return {text,found:text!==base};
  }
  // Självtest inför bankimport. Ett skadat filter ska stoppa visningen, inte släppa igenom råtext.
  function healthy(){
    try{
      return mask('4111 1111 1111 1111')==='…'&&describe('A SE45 5000 0000 0583 9825 7466')==='A …'&&
        unsafe('DEMO-8112289874')&&check('Lösenord:\u00a0Nu!2345').found&&!check('Lösenord: glömt').found&&check('Ref 4111\u00a01111\u00a01111\u00a01111').found&&!unsafe('C-129')&&describe('Studio 99')==='Studio 99'&&mail('A','Din engångskod är 123456')===null;
    }catch{return false}
  }
  return Object.freeze({mask,strict,check,mail,tidy,unsafe,describe,healthy});
})();
// </shield>
