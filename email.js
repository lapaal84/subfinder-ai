'use strict';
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
function startEmail(queue,release){
  const byId=id=>document.getElementById(id);
  const mailMemory=typeof SmartMemory!=='undefined'&&SmartMemory.allowMail===true;
  const accounts=new Set();
  const cacheInfo=new Map();
  const pending=new Set();
  const names={gmail:'Gmail',ms:'Microsoft'};
  const note=byId('mail-note');
  let changedStatus=()=>{};
  const results=byId('mail-results');
  let bank=[],series=[],bankIndex;
  // edits och splits gäller sessionen. kept är val som uttryckligen sparas i bankminnet.
  const edits=new Map(),splits=new Map(),kept=new Map();
  // Mejlkorten från senaste avstämningen. Används bara för att välja koppling.
  let mailGroups=new Map();
  // Kopplingar till ett borttaget konto försvinner. Valet Separat bygger inte på mejl och får stå kvar.
  function forgetLinks(account){
    for(const m of edits.values()){
      if(!account||m.account===account)m.account='';
      if(m.link?.id&&(!account||m.link.accounts.includes(account)))m.link='';
    }
  }
  function resetBank(){
    edits.clear();splits.clear();kept.clear();
    for(const a of accounts)if(a.targets)a.targets=[];
    for(const id of drafts.keys())if(id.startsWith('hunt:'))drafts.delete(id);
  }
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),
    b=>b.toString(16).padStart(2,'0')).join('');

  // Konto-ID:n är publika OAuth-klient-ID:n från installationens egna registreringar.
  function authorize(provider,expected=null){
    const clientId=byId(provider+'-id').content.trim();
    if(!clientId){
      note.textContent=names[provider]+' är inte konfigurerat. Ett registrerat klient-ID krävs. Se OAUTH.md.';
      return;
    }
    const diag=byId('diag-popup');
    if(!navigator.onLine){
      note.textContent='Anslut till internet för att logga in.';return;
    }
    let channel,slow,timer,received=false;
    function close(){
      clearTimeout(slow);
      clearTimeout(timer);
      channel?.close();
      pending.delete(close);
    }
    function problem(text){
      close();
      diag.textContent='Inloggningen startade inte eller avbröts';
      note.textContent=text;
    }
    try{
      const state=random(),verifier=random();
      channel=new BroadcastChannel('sf-'+state);
      pending.add(close);
      slow=setTimeout(()=>{
        diag.textContent='Inget svar från inloggningsfliken';
        note.textContent='Inget svar från inloggningsfliken. Tillåt popupfönster för webbplatsen i Safari och försök igen i samma webbläsare.';
      },7000);
      timer=setTimeout(()=>problem('Inloggningen tog för lång tid. Försök igen.'),300000);
      channel.onmessage=async({data})=>{
        if(!pending.has(close))return;
        if(data?.version!==release){
          problem('Inloggningsfliken har en annan version. Stäng den och öppna appen på nytt.');return;
        }
        try{
          if(data.type==='ready'){
            if(received)return;
            received=true;
            clearTimeout(slow);
            diag.textContent='Inloggningsflik '+release+' svarade';
            let challenge='';
            if(provider==='ms'){
              const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
              challenge=btoa(String.fromCharCode(...new Uint8Array(bytes)))
                .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
            }
            if(pending.has(close))channel.postMessage({provider,clientId,challenge,version:release,hint:expected?.name});
            return;
          }
          if(!received||data.type!==provider||!(provider==='ms'?data.code:data.access_token)){
            problem(data.type==='sdk-error'?'Googles inloggning kunde inte laddas. Kontrollera nätet och innehållsblockerare.':
              'Inloggningen avbröts eller saknar läsbehörighet. Tillåt popupfönster om Safari blockerade inloggningen.');
            return;
          }
          close();
          const grant=provider==='ms'?{clientId,verifier,code:data.code}:
            {access_token:data.access_token,expires_in:data.expires_in};
          // Pågående session får ny åtkomst utan att sökningen avbryts.
          if(provider==='gmail'&&expected?.ready&&accounts.has(expected))expected.worker.postMessage({type:'renew',grant});
          else connect(provider,grant,expected);
        }catch{problem('Kunde inte slutföra inloggningen. Öppna appen igen i Safari.')}
      };
      diag.textContent='Väntar på inloggningsfliken';
      note.textContent='Slutför inloggningen i den nya fliken. Öppnas ingen flik, tillåt popupfönster.';
      // Behåll användargesten i Safari. Med noopener kan null även betyda att öppningen lyckades.
      window.open('./oauth.html?v='+release+'#state='+state,'_blank','noopener,noreferrer');
    }catch{problem('Kunde inte öppna inloggningen. Kontrollera popupfönster och webbplatsbehörigheter i Safari.')}
  }

  function button(title,action){
    const b=el('button',title);
    b.type='button';b.onclick=action;return b;
  }

  let refresh,page=0,dirty=0;
  const partial=button('Visa senaste delresultat',()=>renderMail());
  partial.hidden=true;
  results.before(partial);
  function refreshSoon(){
    dirty++;
    partial.hidden=false;
    if(refresh)return;
    const many=[...accounts].some(a=>a.hits.size>=100);
    refresh=setTimeout(()=>{
      refresh=null;
      if(document.hidden||results.contains(document.activeElement))return;
      if(!many||dirty>=10)renderMail();
    },many?20000:3000);
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&dirty&&!results.contains(document.activeElement))renderMail();
  });
  const halt=a=>{for(const key of ['probe','retry','purge','limit'])clearTimeout(a[key])};
  // Googles kvot gäller per användare och projekt, inte per flik. Bara en flik i taget får läsa mejl.
  // Varje beviljat anrop rapporteras med tid och kvotvikt, aldrig konto. Nästa flik fortsätter
  // direkt om det finns kvot kvar i den rullande minuten och väntar annars bara så länge som behövs.
  const lockName='subfinder-gmail:'+location.pathname.replace(/index\.html$/,'');
  const usage=window.BroadcastChannel?new BroadcastChannel(lockName):null;
  const known=new Map(),self=random().slice(0,16);
  let turn='none',yieldTurn,request,uses=0;
  function learnUse([id,t,cost]){
    if(typeof id!=='string'||id.length>40||!Number.isFinite(t)||!Number.isFinite(cost)||known.has(id))return;
    known.set(id,[id,t,cost]);
    if(!id.startsWith(self))queue.foreign?.(t,cost);
  }
  function freshUses(){
    for(const [id,[,t]] of known)if(t<Date.now()-60000)known.delete(id);
    return [...known.values()].slice(-2000);
  }
  if(usage){
    queue.onUse=(t,cost)=>{
      const use=[self+':'+(++uses),t,cost];
      learnUse(use);usage.postMessage({uses:[use]});
      if(uses%200===0)freshUses();
    };
    usage.onmessage=({data})=>{
      if(data?.hello){const list=freshUses();if(list.length)usage.postMessage({uses:list});return}
      if(Array.isArray(data?.uses))for(const use of data.uses.slice(0,2000))if(Array.isArray(use))learnUse(use);
    };
    // En ny flik frågar öppna flikar om den senaste minutens förbrukning.
    usage.postMessage({hello:true});
  }
  const reading=()=>[...accounts].some(a=>a.busy&&a.provider==='gmail'&&!a.stopping);
  function claimQuota(){
    if(turn==='held'||turn==='waiting')return;
    if(!navigator.locks){turn='unsupported';queue.hold?.(0);return}
    const mine=new AbortController();
    request=mine;turn='waiting';queue.hold?.(Infinity);
    navigator.locks.request(lockName,{signal:mine.signal},()=>{
      // Sökningen kan ha stoppats medan fliken väntade. Lämna då låset direkt.
      if(request!==mine||!reading()){if(request===mine){turn='none';request=null}return}
      turn='held';
      usage?.postMessage({hello:true});
      // Ge andra flikar ett ögonblick att svara innan det första mejlet läses.
      queue.hold?.(Date.now()+200);
      return new Promise(resolve=>{yieldTurn=resolve});
    }).catch(error=>{
      if(request!==mine||error?.name==='AbortError')return;
      turn='unsupported';queue.hold?.(0);
    });
  }
  // Anropas så snart en sökning stoppas. Väntande begäran dras tillbaka och ett innehaft lås lämnas.
  function shareQuota(){
    if(reading())return;
    if(turn==='waiting'){turn='none';request?.abort();request=null}
    else if(turn==='held'){turn='none';request=null;yieldTurn?.();yieldTurn=null}
  }
  // Håll skärmen tänd under sökning. Safari pausar annars arbetet när skärmen släcks.
  let wake,asking=false;
  function stayAwake(){
    const busy=!document.hidden&&[...accounts].some(a=>a.busy);
    if(!busy){wake?.release().catch(()=>{});wake=null;return}
    if(wake||asking||!navigator.wakeLock)return;
    asking=true;
    navigator.wakeLock.request('screen').then(lock=>{wake=lock;lock.addEventListener('release',()=>{if(wake===lock)wake=null})})
      .catch(()=>{}).finally(()=>{asking=false});
  }
  // Fortsätt själv efter nätavbrott eller när Googles angivna väntetid har passerat.
  function retryLater(a,delay){
    clearTimeout(a.retry);
    a.retry=setTimeout(()=>{
      if(!accounts.has(a)||!a.ready||a.busy||a.resume.hidden)return;
      if(document.hidden||!navigator.onLine){retryLater(a,5000);return}
      a.tries=(a.tries||0)+1;start(a,true);
    },Math.min(delay,2147483647));
  }
  function revokeAccess(a){
    if(!accounts.has(a)||a.revoking)return;
    if(!confirm('Återkalla SubFinders läsbehörighet hos Google för '+a.name+' och rensa kontots uppgifter här? Andra flikar och enheter med SubFinder förlorar också åtkomsten.'))return;
    a.revoking=true;a.show('Återkallar åtkomsten …');
    a.worker.postMessage({type:'revoke'});
    a.limit=setTimeout(()=>finishRevoke(a,'unknown'),45000);
  }
  const disconnected=()=>{note.textContent='Frånkopplat här. Behörigheten hos Google är inte återkallad.'};
  function noteWithLink(text){
    const link=el('a','Öppna Googles sida för anslutna appar ↗');
    link.href='https://myaccount.google.com/connections';link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
    note.textContent=text+' ';note.append(link);
  }
  function finishRevoke(a,result){
    if(!accounts.has(a))return;
    remove(a);
    if(result==='confirmed'){note.textContent='Google har bekräftat återkallelsen. Kontots uppgifter är rensade i den här fliken.';return}
    noteWithLink('Kontots uppgifter är rensade i den här fliken. '+(({
      expired:'Åtkomsten hade redan gått ut lokalt. Det säger inget om ifall medgivandet finns kvar hos Google.',
      invalid:'Google uppger att åtkomsttoken var ogiltig. Det bekräftar inte att medgivandet är borttaget.'})[result]||
      'Status hos Google är okänd. Återkallelsen kunde inte bekräftas.')+' Kontrollera och ta bort SubFinder själv.');
  }
  function remove(a,preserve=false){
    if(mailMemory&&!preserve&&vault&&a.name&&a.provider==='gmail'){state(vault);schedule(true)}
    halt(a);a.worker.terminate();
    queue.remove(a);
    a.hits.clear();
    accounts.delete(a);
    shareQuota();
    if(!preserve){
      forgetLinks(a.name);
      drafts.clear();choices.clear();expanded.clear();resetFilters();
    }
    a.row.remove();
    renderMail();
  }
  let depth='1826';
  function investigate(targets){
    const gmail=[...accounts].filter(a=>a.provider==='gmail');
    const ready=gmail.filter(a=>a.ready);
    const message=byId('hunter-note');
    if(!ready.length){message.textContent='Anslut Gmail först.';message.scrollIntoView({block:'center'});return}
    if(gmail.length!==ready.length){message.textContent='Anslut frånkopplade Gmail-konton igen eller ta bort dem först.';return}
    if(ready.some(a=>a.busy||!a.resume.hidden)){
      message.textContent='Slutför eller återuppta pågående sökningar först.';return;
    }
    for(const a of ready)start(a,false,targets);
    byId('mail-accounts').scrollIntoView({block:'center'});
  }
  function choose(list){
    const available=list.filter(a=>a.ready&&!a.busy);
    if(!available.length)return;
    if(available.every(a=>!a.period)){
      for(const a of available)start(a);
      return;
    }
    const dialog=el('dialog','');
    const close=()=>{dialog.close();dialog.remove()};
    function action(label,fn){
      dialog.append(button(label,()=>{close();for(const a of available)if(accounts.has(a))fn(a)}));
    }
    dialog.append(el('h3','Tidigare sökning finns'),
      el('p','Fortsätt för att behålla pågående sökposition. En ny körning ersätter positionen direkt och resultaten först när den är komplett. Djupsökningens extra träffar kan då försvinna.'),
      el('p','Sök efter nya mejl listar om valt urval och återanvänder fullständiga analyser i Gmail. Omstart hämtar allt i valt läge igen.'));
    if(available.some(a=>!a.resume.hidden))action('Fortsätt tidigare sökning',a=>{if(!a.resume.hidden)start(a,true)});
    action('Sök efter nya mejl',a=>start(a));
    action('Starta om hela sökningen',a=>start(a,false,null,true));
    dialog.append(button('Avbryt',close));
    dialog.oncancel=()=>dialog.remove();
    document.body.append(dialog);dialog.showModal();
  }
  function start(a,resume=false,targets=null,force=false,saved=null){
    if(a.busy||!a.ready||a.revoking)return;
    clearTimeout(a.retry);
    const days=saved?.days??Number(targets?depth:byId('mail-period').value);
    const from=saved?.from??(days?Date.now()-days*86400000:0);
    const mode=saved?.mode||(targets?'deep':byId('mail-mode').value);
    if(!resume){
      a.targets=targets;a.spec={days,from,mode,total:targets?.length};a.remaining=[];
      a.incoming=targets?null:new Map();
      a.elapsed=0;a.reused=0;a.found=0;a.exact=false;a.metrics=null;a.screened=0;a.limited=0;a.unread=0;a.spent=0;a.left=undefined;a.tries=0;
      a.until=undefined;a.pauseUntil=0;
      a.count=0;a.estimate=0;a.skipped=0;
      a.period=saved?a.period:targets?(days?days+' dagar':'All historik'):byId('mail-period').selectedOptions[0].textContent;
      a.mode=targets?'Djupsökning':({fast:'Snabb',smart:'Balanserad'})[mode]||'Grundlig';
    }
    a.selection=resume?a.selection:days+':'+mode;
    a.stopping=false;a.started=Date.now();a.busy=true;a.partial=true;
    if(a.provider==='gmail')claimQuota();
    a.run.disabled=true;
    a.resume.hidden=true;
    a.stop.hidden=false;
    a.show('Söker …');
    renderMail();
    if(mailMemory)schedule(true);
    a.worker.postMessage(resume?{type:'resume'}:{type:'search',remember:mailMemory&&!!vault,from,mode,force,parallel:a.provider==='gmail'?2:1,providers:targets?.map(c=>descriptor(c.last.n).provider)});
  }
  function connect(provider,grant,expected){
    let worker;
    try{worker=new Worker('./mail-worker.js?v='+release)}
    catch{note.textContent='Det gick inte att starta e-postanalysen i webbläsaren.';return}
    const row=el('div',''),name=el('b',names[provider]),progress=el('p','Ansluter …');
    const meter=el('progress','');
    meter.setAttribute('aria-label','Sökförlopp');
    meter.hidden=true;
    row.className='mail-account';
    progress.setAttribute('role','status');
    const run=button('Sök',()=>choose([a]));
    const resume=button('Återuppta',()=>start(a,true));
    const stop=button('Avbryt',()=>{a.stopping=true;shareQuota();worker.postMessage({type:'cancel'});a.show('Avbryter …')});
    const reconnect=button('Återanslut och fortsätt',()=>authorize(provider,a));
    reconnect.hidden=true;
    const extend=button('Förläng åtkomsten utan avbrott',()=>authorize(provider,a));
    extend.hidden=true;
    const withdraw=button('Återkalla Google-åtkomst',()=>revokeAccess(a));
    withdraw.hidden=true;withdraw.className='secondary';
    const disconnect=button('Koppla från',()=>{remove(a);disconnected()});
    run.disabled=true;stop.hidden=resume.hidden=true;
    disconnect.className=stop.className='secondary';
    const a={worker,provider,run,stop,row,progress,resume,hits:new Map(),count:0};
    const detail=el('small','');
    a.tick=()=>{
      const access=a.ready&&a.expires?Math.floor((a.expires-Date.now())/60000):null;
      extend.hidden=provider!=='gmail'||access===null||access>=15||a.revoking===true;
      withdraw.hidden=provider!=='gmail'||!a.ready;
      if(!a.period)return;
      const seconds=Math.max(0,((a.elapsed||0)+(a.busy?Date.now()-a.started:0))/1000);
      const total=a.exact?a.found:Math.max(a.found||0,a.estimate||0);
      const remaining=Math.max(0,total-a.count-(a.skipped||0));
      const rate=seconds>0?a.count/seconds:0;
      const fields=['Hittade '+(a.found??'–')+(a.exact?'':' hittills'),
        'Nyanalyserade '+(a.count-(a.reused||0)),'Återanvända '+(a.reused||0),
        'Återstår '+(a.exact?remaining:a.estimate>a.count?'cirka '+remaining:'okänt'),
        'Aktiv körning '+Math.floor(seconds)+' s',rate.toFixed(2).replace('.',',')+' mejl/s'];
      if(a.limited)fields.push('Begränsat analyserade '+a.limited+(a.unread?' (varav '+a.unread+' utan tillgänglig fulltext)':''));
      if(a.screened)fields.push('varav via rubrik '+a.screened);
      // Prognosen bygger på återstående kvotarbete, eftersom rubriksvar går fortare än hela mejl.
      const minutes=a.left>=0&&a.spent>0&&seconds>5?Math.ceil(a.left/(a.spent/seconds)/60):remaining&&rate?Math.ceil(remaining/rate/60):0;
      if(a.busy&&remaining&&minutes&&a.count>=5&&Date.now()>(a.pauseUntil||0)){
        fields.push('Cirka '+minutes+' min kvar');
        if(access!==null&&minutes>access)fields.push('Åtkomsten räcker cirka '+Math.max(0,access)+' min. Förläng när knappen visas');
      }
      if(a.metrics)fields.push('Summerad kötid '+Math.round(a.metrics.wait/1000)+' s, API '+Math.round(a.metrics.network/1000)+' s (anrop kan överlappa)');
      if(a.busy&&provider==='gmail'&&turn==='waiting')fields.push('Väntar på en annan SubFinder-flik som använder samma Gmail-kvot');
      if(a.busy&&provider==='gmail'&&turn==='unsupported')fields.push('Använd bara en SubFinder-flik åt gången. Webbläsaren kan inte samordna kvoten');
      if(a.busy&&!navigator.onLine)fields.push('Nätet saknas. Återuppta vid behov när du är online.');
      detail.textContent=fields.join(' · ');
    };
    a.show=message=>{
      a.tick();
      const estimated=a.estimate>a.count&&a.partial?' av cirka '+a.estimate:'';
      const stats=a.period?a.period+' · '+a.count+' mejl lästa'+estimated+' · '+a.mode+
        (a.skipped?' · '+a.skipped+' delar hoppades över':''):'';
      progress.textContent=message+(stats?' · '+stats:'');
      meter.hidden=!a.period;
      if(!a.partial||a.estimate){
        meter.max=Math.max(1,a.estimate||0,a.partial?Math.ceil(a.count/0.99)+1:a.count);
        meter.value=a.partial?a.count:meter.max;
      }else meter.removeAttribute('value');
    };
    accounts.add(a);
    row.append(name,progress,meter,detail,run,resume,extend,stop,reconnect,withdraw,disconnect);
    byId('mail-accounts').append(row);
    note.textContent='';
    function update({data}){
      if(!accounts.has(a)||queue.handle(a,data))return;
      const {type,count,skipped,hit}=data;
      if(type==='cache-policy'){
        cacheInfo.set(data.method,data.value);
        byId('diag-policy').textContent=Array.from(cacheInfo,([k,v])=>k+' · '+v).join(' | ');
        return;
      }
      if(type==='revoked'){finishRevoke(a,data.result);return}
      if(a.revoking)return;
      if(type==='renewed'){
        if(data.ok){a.expires=data.expires;note.textContent='Åtkomsten är förlängd för '+a.name+'.';a.tick();return}
        note.textContent=({account:'Fel Gmail-konto valdes. Tidigare åtkomst gäller fortfarande. Välj '+a.name+'.',
          gone:'Åtkomsten hann gå ut. Välj Återanslut och fortsätt.'})[data.reason]||'Åtkomsten kunde inte förlängas. Försök igen.';
        return;
      }
      if(type==='ready'){
        if(vault&&provider==='gmail'&&!expected&&profiles.has(data.name)&&
           ![...accounts].some(b=>b!==a&&b.name===data.name&&b.provider===provider))offline(profiles.get(data.name));
        const previous=[...accounts].find(b=>b!==a&&b.provider===provider&&b.name===data.name);
        if(expected&&expected!==previous){
          remove(a,true);
          note.textContent='Fel Gmail-konto eller avslutad session. Inga uppgifter flyttades. Välj det tidigare kontot.';
          return;
        }
        a.name=data.name;a.ready=true;a.expires=data.expires;a.history=data.history;if(mailMemory)schedule();
        name.textContent=names[provider]+' · '+a.name;
        run.disabled=false;
        if(previous){
          if(previous.busy){
            remove(a,true);note.textContent='Kontot söker redan.';return;
          }
          if(previous.ready){
            remove(a,true);note.textContent='Kontot är redan anslutet.';return;
          }
          for(const key of ['history','synced','spec','remaining','count','estimate','mode','period','partial','skipped','selection','targets','incoming','metrics','started','elapsed','reused','found','exact','screened','spent','left','limited','unread'])a[key]=previous[key];
          a.hits=new Map(previous.hits);
          if(previous.checkpoint||previous.cache){
            worker.postMessage({type:'restore',job:previous.checkpoint,cache:previous.cache});
            resume.hidden=!previous.checkpoint;
          }
          queue.transfer(previous,a);
          remove(previous,true);
          if(expected&&previous.afterConnect!==undefined){
            const again=previous.afterConnect;expected=null;resumeStored(a,again);return;
          }
          if(expected&&!resume.hidden){expected=null;start(a,true);return}
          expected=null;
        }
        renderMail();
        run.textContent=a.period?'Ny sökning':'Sök';
        a.show(resume.hidden?(a.period&&!a.partial?'Ansluten · klar':'Ansluten'):'Ofullständig – återuppta samma sökning');
        return;
      }
      if(type==='snapshot'){
        for(const [id,h] of data.cache.summaries)remember(a,id,h);
        schedule(true);return;
      }
      if(type==='negative'){remember(a,data.id,null);a.hits.delete(data.id);return}
      if(type==='uncached'){
        if(vault){vault.records.get(a.name)?.delete(data.id);compact=true;schedule()}
        return;
      }
      if(type==='invalidate'){
        if(mailMemory){vault?.records.delete(a.name);compact=true}a.hits.clear();a.incoming?.clear();
        if(mailMemory)schedule();refreshSoon();return;
      }
      if(type==='deleted'){
        if(mailMemory&&vault){for(const id of data.ids)vault.records.get(a.name)?.delete(id);compact=true;schedule()}
        for(const id of data.ids){a.hits.delete(id);a.incoming?.delete(id)}
        refreshSoon();return;
      }
      if(type==='hit'){
        if(!data.incomplete&&(!data.cached||!vault?.records.get(a.name)?.has(hit.gmailId)))remember(a,hit.gmailId,hit);
        if(a.targets&&!a.targets.some(c=>(!c.manual?.account||c.manual.account===a.name)&&related(c,hit)))return;
        const id=hit.gmailId||JSON.stringify([hit.sequence,hit.kind,hit.service,hit.time,hit.cents,hit.event,hit.domain,hit.folder,hit.risk,hit.fields,hit.detected,hit.next,hit.period]);
        cleanHit(hit);
        a.incoming?.set(id,hit);
        a.hits.set(id,hit);
        refreshSoon();
        return;
      }
      if(data.remaining)a.remaining=data.remaining;
      if(type==='done'&&!skipped){a.history=data.history;a.synced=Date.now()}
      if(count!==undefined)Object.assign(a,{count,skipped,estimate:data.exact?data.found:data.estimate,reused:data.reused,found:data.found,exact:data.exact,screened:data.screened,limited:data.limited,unread:data.unread,spent:data.spent,left:data.left,
        metrics:{wait:data.wait,network:data.network}});
      if(type==='backoff'){
        a.until=new Date(data.until).toLocaleTimeString('sv-SE');
        a.pauseUntil=data.until;
        a.show((data.limited?'Kvotpaus':'API-paus')+' · tidigast '+a.until);return;
      }
      if(type==='progress'){a.tries=0;if(Date.now()>=(a.pauseUntil||0))a.show('Söker …');return}
      if(type==='permission'&&provider==='gmail'){
        remove(a);
        note.textContent='Gmail nekade åtkomst. Kontots session är rensad. Kontrollera dina behörigheter hos Google.';
        return;
      }
      if(type==='expired'||!a.ready){
        worker.terminate();a.ready=false;
        queue.release(a);
        a.checkpoint=data.checkpoint;a.cache=data.cache;
        reconnect.hidden=provider!=='gmail'||!a.name;
        if(type==='expired'&&data.early&&a.name){
          // Kan vara en återkallelse hos Google. Behåll inte uppgifterna på obestämd tid.
          a.purge=setTimeout(()=>{
            if(!accounts.has(a)||a.ready)return;
            remove(a);note.textContent='Google nekade åtkomsten i förtid och kontot återanslöts inte inom tio minuter. Kontots uppgifter är rensade.';
          },600000);
        }
      }
      if(a.busy)a.elapsed=(a.elapsed||0)+Date.now()-a.started;
      if(type==='done'&&!skipped&&a.incoming){a.hits=a.incoming;a.incoming=null}
      a.busy=a.stopping=false;run.disabled=!a.ready;stop.hidden=true;
      shareQuota();
      if(type!=='expired'||a.checkpoint)a.partial=type!=='done'||!!skipped;
      resume.hidden=!a.ready||type==='done';
      run.textContent='Ny sökning';
      const messages={
        done:skipped?'Ofullständig':'Klar',
        cancelled:'Avbruten · ofullständig · pausad',
        daily:'Daglig kvot nådd. Vänta till nästa kvotperiod innan du fortsätter.',
        quota:'API-gräns nådd · ofullständig · återuppta tidigast '+a.until,
        permission:'Ofullständig · kontrollera läsbehörigheten',
        expired:(data.early?'Åtkomsten har gått ut i förtid. Google kan ha återkallat den. Uppgifterna rensas om tio minuter om kontot inte återansluts.':
          'Åtkomsten har gått ut. Delresultaten finns kvar. Återanslut samma konto eller välj Koppla från för att rensa.')+(a.partial?' Ofullständig.':''),
        error:'Ofullständig · kontrollera anslutningen'
      };
      if(mailMemory)schedule(true);
      let message=messages[type]||messages.error;
      if(a.ready&&a.partial&&(a.tries||0)<3){
        if(type==='error'&&data.network){
          const wait=[8,20,60][a.tries||0];
          retryLater(a,wait*1000);message='Ofullständig · nätavbrott · nytt försök om '+wait+' s';
        }else if(type==='quota'&&a.pauseUntil){
          retryLater(a,Math.max(8000,a.pauseUntil-Date.now()+5000));message+=' · fortsätter automatiskt om appen är öppen';
        }
      }
      a.show(message);
      if(type==='done'&&!skipped)progress.textContent+=a.limited?' · Alla mejl behandlade, men '+a.limited+' lästes bara delvis':' · Komplett för valt läge';
      renderMail();
    }
    const diag=byId('diag-worker');
    diag.textContent='Kontrollerar version …';
    function failed(){
      clearTimeout(a.probe);
      if(!accounts.has(a))return;
      worker.terminate();
      a.ready=false;
      update({data:{type:'error'}});
      diag.textContent='Startfel eller versionsfel';
      note.textContent='E-postanalysen kunde inte startas eller avbröts. Kontrollera appversionen i Diagnostik och öppna appen igen.';
    }
    worker.onerror=failed;
    a.probe=setTimeout(failed,10000);
    worker.onmessage=({data})=>{
      if(data.type!=='version'||data.version!==release){failed();return}
      clearTimeout(a.probe);
      diag.textContent=release+' · startad';
      worker.onmessage=update;
      worker.postMessage({type:'connect',provider,grant});
    };
    worker.postMessage({type:'version'});
  }

  // Matchning sker här. Workern har aldrig tillgång till bankunderlaget.
  const drafts=new Map();
  const choices=new Map();
  const expanded=new Set();
  // Kontrollerar exakt den text som ska kopieras, omedelbart före skrivningen. Hittas något känsligt
  // kopieras ingenting. blocked får den maskerade texten.
  function copyButton(value,blocked){
    const label='Kopiera';
    const b=button(label,async()=>{
      const {text,found}=checkText(typeof value==='function'?value():value);
      if(found){
        b.textContent=blocked?'Kopierades inte · se förhandsvisning':'Kopierades inte · känsliga uppgifter';
        blocked?.(text);return;
      }
      blocked?.(null);
      try{
        await navigator.clipboard.writeText(text);
        b.textContent='Kopierat';
      }catch{b.textContent='Markera och kopiera manuellt'}
    });
    return b;
  }
  // Redigerbart utkast med samma skydd för mejlkort och bankkort. Omfattar knappen, tangentbord,
  // klipp ut och dra och släpp. Texten lämnar aldrig rutan omaskerad via appen.
  function draftEditor(id,initial){
    const area=el('textarea',''),preview=el('div','');
    area.spellcheck=false;area.autocomplete='off';area.value=initial;
    area.setAttribute('aria-label','Redigera uppsägningsmejl');
    preview.className='draft-preview';preview.hidden=true;preview.setAttribute('role','alert');
    function show(masked){
      preview.hidden=masked===null;
      if(masked===null){preview.replaceChildren();return}
      preview.replaceChildren(el('b','Utkastet innehåller känsliga uppgifter och har inte kopierats.'),
        el('small','Skicka aldrig lösenord, koder, kortnummer eller personnummer i en uppsägning. Så här ser texten ut utan dem:'),
        el('pre',masked),button('Använd den maskerade texten',()=>{area.value=masked;drafts.set(id,masked);show(null);copy.textContent='Kopiera'}));
    }
    area.oninput=()=>{
      drafts.set(id,area.value);
      copy.textContent='Kopiera';
      if(!preview.hidden){const r=checkText(area.value);show(r.found?r.text:null)}
    };
    const guard=event=>{const r=checkText(area.value);if(r.found){event.preventDefault();show(r.text)}};
    for(const type of ['copy','cut','dragstart'])area.addEventListener(type,guard);
    const copy=copyButton(()=>area.value,show);
    return {area,copy,preview};
  }
  function source({account,h}){
    return [account,h.folder,h.domain||'okänd domän',iso(h.day),h.event].join(' · ');
  }
  function panel(id,title){
    const box=el('details','');
    box.append(el('summary',title));
    box.open=expanded.has(id);
    box.ontoggle=()=>{
      if(box.isConnected)box.open?expanded.add(id):expanded.delete(id);
    };
    return box;
  }
  function assistant(card,id,entries){
    const service=entries[0].h.service;
    const box=panel(id+'help','Uppsägningshjälp och kunduppgifter');
    box.append(el('small','Uppgifter ur mejl är inte verifierade. Kontrollera mottagare och avtal på företagets egen webbplats. Kopierad text hamnar i enhetens urklipp.'));
    const safe=entries.filter(e=>!e.h.risk&&!e.h.blocked);
    const accounts=new Map();
    for(const entry of safe){
      const {account,h}=entry;
      if(!accounts.has(account))accounts.set(account,new Map());
      const fields=accounts.get(account);
      for(const [label,value] of Object.entries(h.fields)){
        if(!fields.has(label))fields.set(label,new Map());
        const options=fields.get(label);
        if(!options.has(value))options.set(value,entry);
      }
    }
    for(const entry of safe){
      for(const field of entry.h.conflicts||[])box.append(el('small','Motstridiga uppgifter · '+field+' · '+source(entry)));
    }
    const original=safe.filter(e=>e.h.registration).reverse();
    for(const entry of safe.filter(e=>e.h.paid).slice(0,3)){
      const h=entry.h;
      box.append(el('small','Möjligt kvitto eller betalningsbesked · '+source(entry)),
        buttonForSearch(h));
    }
    function buttonForSearch(h){
      const b=copyButton(nearMail(h));
      b.textContent='Kopiera Gmail-sökning';return b;
    }
    for(const e of original){
      box.append(el('p','Möjligt registreringsmejl · '+source(e)));
      const search=nearMail(e.h);
      box.append(el('small','Sök i Gmail nära mejlets datum · '+search),copyButton(search));
    }
    for(const [account,fields] of accounts){
      if(!fields.size)continue;
      box.append(el('h4','Från '+account));
      for(const [label,options] of fields){
        for(const [value,entry] of options){
          const line=el('div','');
          line.className='mail-field';
          line.append(el('span',label+' · '+value),copyButton(value));
          box.append(line,el('small',source(entry)));
        }
        if(options.size>1)box.append(el('small','Flera värden för '+label+'. Kontrollera vilket som gäller.'));
      }
    }
    box.append(el('h4','Hitta rätt konto'));
    box.append(el('p','Sök efter tjänstens domän i appen Lösenord eller i Inställningar → Lösenord. Saknas en sparad inloggning, välj Glömt lösenord på företagets egen inloggningssida. Dela aldrig koder här.'));
    if(entries.some(e=>e.h.links))box.append(el('small','Osäkra mejllänkar har blockerats. Endast förvalda webbplatser visas.'));
    if(service!=='Netflix')box.append(el('small','Ingen kontrollerad direktlänk till uppsägning. Använd kontot eller hjälpsidan.'));
    const destinations=new Set();
    function link(title,href){
      if(!href||destinations.has(href))return;
      destinations.add(href);
      const a=el('a',title+' · '+new URL(href).hostname+' ↗');
      a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
      box.append(a);
    }
    const providers=new Set(safe.map(e=>e.h.provider).filter(Boolean));
    for(const name of new Set([service,...providers])){
      const info=helpSites.get(name);
      if(info){
        box.append(el('p',info[0]));
        for(const [title,host,path] of info.slice(1))link((providers.has(name)?'Betalningsförmedlare · ':path==='/cancelplan'?'Direktlänk · ':'Tjänst · ')+title,officialLink(host,path));
      }else if(providers.has(name)){
        const guide=guides.find(([,label])=>label.toLowerCase()===name);
        if(guide&&new URL(guide[2]).protocol==='https:')link('Kontrollera betalningen hos '+guide[1],guide[2]);
      }
    }
    if(!helpSites.has(service))box.append(el('p','Gå till leverantörens officiella webbplats och öppna Konto → Abonnemang. Kontrollera bindnings- och uppsägningstid. Att stoppa betalningen räcker inte alltid.'));
    box.append(el('p','Spara bekräftelsen och sök igen efter uppsägningen. Kontrollera när tjänsten och debiteringen faktiskt upphör.'));
    if(safe.some(e=>mayDraft(e.h))){
      box.append(el('h4','Skapa uppsägningsmejl'),el('small','Välj källkonto. Endast entydiga uppgifter från det kontot fylls i. Granska texten själv. Inget skickas.'));
      const {area:draft,copy,preview}=draftEditor(id,safeText(drafts.get(id)||''));
      draft.rows=12;draft.hidden=copy.hidden=!drafts.has(id);
      for(const [account,fields] of accounts){
        if(!safe.some(e=>e.account===account&&mayDraft(e.h)))continue;
        box.append(button('Utkast · '+account,()=>{
          const values=draftFields(safe,account);
          draft.value=cancellationText(service,values);
          drafts.set(id,draft.value);
          draft.hidden=copy.hidden=false;preview.hidden=true;copy.textContent='Kopiera';
        }));
      }
      box.append(draft,preview,copy);
    }
    card.append(box);
  }
  const filters={};
  const titles={
    Aktivt:'Aktiva abonnemang',Sannolikt:'Sannolika abonnemang',Möjligt:'Möjliga abonnemang',
    Provperiod:'Provperioder',Förnyelse:'Kommande förnyelser',Avslutat:'Avslutade abonnemang',
    'Okänd betalning':'Okända betalningar',Avbetalning:'Avbetalningar',Kredit:'Krediter och lån',
    Konto:'Registrerade konton utan betalningsbevis',Kundklubb:'Kundklubbar',Bonusprogram:'Bonusprogram',
    'Gratis medlemskap':'Gratis medlemskap',Nyhetsbrev:'Nyhetsbrev',Förbrukning:'Förbrukningsbaserade avtal',
    Reklam:'Bortfiltrerad reklam och kampanjer',Engångsköp:'Engångsköp',Faktura:'Vanliga fakturor',
    Otillräckligt:'Övriga bortfiltrerade träffar'
  };
  function resetFilters(){page=0;for(const k of Object.keys(filters))delete filters[k]}
  function formatFee(cents,currency){
    return new Intl.NumberFormat('sv-SE',{style:'currency',currency}).format(cents/100);
  }
  function filterBar(rows){
    const bar=el('div','');
    bar.className='mail-filter';
    function select(name,label,options){
      const wrap=el('label',label);
      const input=el('select','');
      input.setAttribute('aria-label',label);
      for(const [k,v] of options){
        const o=el('option',v);
        o.value=k;
        input.append(o);
      }
      if(options.some(([k])=>k===filters[name]))input.value=filters[name];
      else delete filters[name];
      input.onchange=()=>{filters[name]=input.value;page=0;renderMail()};
      wrap.append(input);bar.append(wrap);
    }
    const list=parts=>[['','Alla'],...[...new Set(parts.filter(Boolean))].sort().map(v=>[v,v])];
    select('status','Status',[['','Alla'],...Object.entries(titles)]);
    select('sort','Sortera efter',['Tillförlitlighet','Status','Kostnad','Företagsnamn','Senaste aktivitet','Nästa förnyelse','Möjlig besparing','Gmail-konto','Betalningsförmedlare'].map(v=>[v,v]));
    select('account','Gmail-konto',list(rows.flatMap(r=>r.entries.map(e=>e.account))));
    select('provider','Betalningsförmedlare',list(rows.flatMap(r=>r.entries.map(e=>e.h.provider))));
    select('trust','Tillförlitlighet',list(rows.map(r=>r.trust)));
    select('cost','Kostnad',[['','Alla'],['known','Med årskostnad'],['unknown','Övriga']]);
    select('saving','Möjlig besparing',[['','Alla'],['yes','Med beräkning']]);
    select('company','Företagsnamn',list(rows.map(r=>r.service)));
    select('next','Nästa förnyelse',[['','Alla'],['yes','Med kommande datum']]);
    select('recent','Senaste aktivitet',[['','Alla'],['30','30 dagar'],['365','365 dagar']]);
    const more=panel('filters','Fler filter');
    more.append(...Array.from(bar.children).slice(2),button('Rensa filter',()=>{resetFilters();renderMail()}));
    bar.append(more);
    results.append(bar);
  }
  function overview(rows,unmatched){
    const count=k=>rows.filter(r=>r.status===k&&!r.group.twin).length;
    const overview=el('div','');
    overview.className='mail-overview';
    const counted=unmatched.filter(c=>c.countInOverview);
    const stats=[
      ['Unika abonnemangskort',count('Aktivt')+count('Sannolikt')+counted.length],
      ['Samordnade kort',rows.filter(r=>r.group.bank).length],
      ['Separata bankserier',unmatched.length],
      ['Anslutna Gmail-konton',[...accounts].filter(a=>a.provider==='gmail'&&a.ready).length],
      ['Gmail med analys',[...accounts].filter(a=>a.provider==='gmail'&&a.period).length],
      ['Pågående sökningar',[...accounts].filter(a=>a.busy).length],
      ['Klara sökningar',[...accounts].filter(a=>a.period&&!a.partial&&!a.busy).length],
      ['Lästa mejl',[...accounts].reduce((n,a)=>n+(a.count||0),0)],
      ['Aktiva och sannolika i mejl',count('Aktivt')+count('Sannolikt')],
      ['Osäkra kopior',rows.filter(r=>r.group.twin).length],
      ['Möjliga',count('Möjligt')],['Avslutade',count('Avslutat')],['Provperioder',count('Provperiod')],
      ['Förnyelser',count('Förnyelse')],['Okända betalningar',count('Okänd betalning')],
      ['Reklammejl',rows.filter(r=>r.status==='Reklam').reduce((n,r)=>n+r.entries.length,0)],
      ['Engångsköp',count('Engångsköp')],['Osäkra träffar',rows.filter(r=>r.trust==='Osäker').length],
      ['Kunduppgifter',rows.reduce((n,r)=>n+new Set(r.entries.flatMap(e=>Object.entries(e.h.fields).map(x=>JSON.stringify([e.account,...x])))).size,0)],
      ['Med uppsägningshjälp',rows.filter(r=>!r.filtered&&r.entries.some(e=>mayDraft(e.h))).length]
    ];
    for(const [label,n] of stats){
      const cell=el('div','');
      cell.append(el('b',String(n)),el('small',label));overview.append(cell);
    }
    results.append(el('h3','Gemensam abonnemangsöversikt'),overview,
      el('small','Lästa mejl är meddelanden. Unika kort avser aktiva och sannolika samt medräknade separata bankserier. En samordnad serie räknas en gång.'),
      el('small','Osäkra träffar omfattar filtrerade meddelanden och kort med svagt stöd. Kategorierna överlappar och ska inte summeras.'));
    for(const [currency,annual] of currencyTotals([...rows,...counted.map(c=>({currency:"SEK",annual:c.annual}))])){
      const total=el('p',formatFee(annual/12,currency)+'/mån · '+formatFee(annual,currency)+'/år');
      total.className='joint-total';results.append(total);
    }
    // Osäkra belopp blandas aldrig in i summan utan redovisas för sig.
    const doubtful=currencyTotals(rows.filter(r=>r.group.uncertainAnnual&&!inactiveChoice(r.choice)).map(r=>({currency:r.currency||'SEK',annual:r.group.uncertainAnnual})));
    for(const [currency,annual] of doubtful)results.append(el('p','Osäkert, ej medräknat · högst '+formatFee(annual,currency)+'/år om korten är egna avtal'));
    const anonymous=rows.filter(r=>r.annual&&!r.group.identity.length&&!r.group.bank&&r.choice!=='Aktivt').length;
    if(anonymous)results.append(el('small',anonymous+' medräknade mejlkort saknar avtalsnummer. Kostnaden är styrkt av kvitto, men identiteten är inte bekräftad.'));
    results.append(el('small','Belagda perioder per valuta. Bankanalysen nedan är en jämförelse och ingår redan där underlaget räcker.'),
      el('small','Osäker eller okänd kostnad · '+rows.filter(r=>!r.filtered&&!r.annual&&r.status!=='Avslutat').length+' utanför summan.'));
  }
  function manualPanel(c){
    const key=seriesId(c),id='hunt:'+key;
    const box=panel(id+'edit','Klassificera eller dela upp');
    const name=el('input','');name.maxLength=55;name.autocomplete='off';name.value=c.manual?.name||'';
    name.placeholder='Endast tjänstens namn';
    const status=el('select',''),account=el('select','');
    status.add(new Option('Automatisk',''));
    for(const kind of ['Sannolikt','Möjligt','Okänd','Hushåll','Försäkring','Elavtal','Boende','Lån och krediter','Avbetalning','Engångsköp','Historisk','Avslutat','Dolt'])
      status.add(new Option(kind==='Sannolikt'?'Bekräfta att det är ett abonnemang':kind,kind));
    account.add(new Option('Ingen kontokoppling',''));
    for(const a of accounts)if(a.ready&&a.provider==='gmail')account.add(new Option(a.name,a.name));
    status.value=c.manual?.kind||'';account.value=c.manual?.account||'';
    // Tre skilda val: är det ett abonnemang, vilket är det, eller är det ett eget.
    const relation=el('select',''),targets=[...mailGroups].filter(([,g])=>!g.entries[0].h.blocked&&(g.bank||g.result?.price||g.identity.length))
      .map(([gid,g])=>({gid,g,near:g.bank?.g===c.g||g.links?.some(e=>e.c.g===c.g)})).sort((x,y)=>!!y.near-!!x.near);
    relation.add(new Option('Avgör automatiskt',''));relation.add(new Option('Separat abonnemang, räknas för sig','separat'));
    for(const {gid,g} of targets)relation.add(new Option('Samma som '+g.entries[0].h.service+' · '+(g.identity[1]||'utan avtalsnummer')+' · '+g.accounts.join(', '),gid));
    const link=c.manual?.link;relation.value=link?.id||link||'';if(relation.selectedIndex<0)relation.value='';
    for(const [text,input] of [['Tjänst',name],['Klassificering',status],['Konto enligt dig',account],['Hör ihop med mejl',relation]]){
      const label=el('label',text);input.setAttribute('aria-label',text);label.append(input);box.append(label);
    }
    box.append(el('small','Att bekräfta ett abonnemang lägger inte till ett nytt vid sidan av mejlkortet. Välj Separat abonnemang om betalningarna gäller två olika avtal.'));
    const error=el('small','');
    const save=persist=>{
      const value=name.value.trim();
      if(value!==safeDescription(value)||/[@:/]|[0-9]{5}/.test(value)){
        error.textContent='Ange endast ett tjänstenamn utan nummer eller länkar.';name.value='';return;
      }
      const target=mailGroups.get(relation.value);
      if(target&&account.value&&!target.accounts.includes(account.value)){error.textContent='Det valda abonnemanget finns i ett annat konto. Ändra konto eller abonnemang.';return}
      const choice={name:value,kind:status.value,account:account.value,link:target?{id:relation.value,accounts:target.accounts}:relation.value};
      edits.set(key,choice);
      if(persist){kept.set(key,persistedChoice({...choice,persist:true}));schedule(true)}
      drafts.delete(id);renderMail();
    };
    box.append(error,button('Spara för sessionen',()=>save(false)));
    // Delserier finns bara i sessionen och kan därför inte sparas.
    if(vault&&mem('bank').checked&&!c.parent){
      box.append(button('Spara även i bankminnet',()=>save(true)),
        el('small',kept.has(key)?'Ett namn och en klassificering finns sparade i bankminnet. Ändringar för sessionen påverkar dem inte.':
          'Sessionsval försvinner vid låsning eller omladdning. Bankminnet sparar bara namn och klassificering, aldrig kopplingen till konto eller mejl.'));
    }
    box.append(button('Återställ bankserie',()=>{
      if(kept.delete(key))schedule(true);
      edits.delete(key);drafts.delete(id);
      if(c.parent){
        for(const child of splits.get(c.parent)){edits.delete(seriesId(child));drafts.delete('hunt:'+seriesId(child))}
        splits.delete(c.parent);
      }
      renderMail();
    }));
    if(!c.parent&&c.g.length>=2){
      const split=panel(id+'split','Välj betalningar för en egen delserie');
      const checks=c.g.map(x=>{
        const label=el('label',iso(x.t)+' · '+money(x.a));
        const check=el('input','');check.type='checkbox';label.prepend(check);split.append(label);return check;
      });
      const warning=el('small','');
      split.append(button('Dela serie',()=>{
        const groups=[true,false].map(flag=>c.g.filter((_,i)=>checks[i].checked===flag));
        if(groups.some(g=>!g.length)){warning.textContent='Välj minst en rad och lämna minst en omarkerad.';return}
        splits.set(key,groups.map((g,i)=>{
          const sub=classify(c.k,g,c.coverage);
          return {...(sub||{k:c.k,g,last:g[g.length-1],period:'Okänd period',rate:0,annual:0,category:2,reliable:false}),
            coverage:c.coverage,parent:key,part:i+1};
        }));
        renderMail();
      }),warning);
      box.append(split);
    }
    return box;
  }
  function bankHelp(c,id){
    const d=descriptor(c.last.n);
    const box=panel(id+'help','Hantera eller avsluta abonnemang');
    box.append(el('p','Kontrollera mottagare, kvitto och rätt konto i Lösenord. Att stoppa betalningen avslutar inte avtalet. Begär skriftligt slutdatum och kontrollera nästa utdrag.'));
    if(d.provider==='apple')box.append(el('p','Jämför ordernummer och datum för appar, spel, iCloud, Apple Music och TV+. Familjeköp och flera kvitton kan ha en gemensam debitering.'));
    const site=helpSites.get(d.provider);
    if(!site&&d.provider){
      const guide=guides.find(([pattern])=>pattern.test(d.provider));
      if(guide){
        const link=el('a','Förmedlarens hjälp · '+guide[1]);
        link.href=guide[2];link.rel='noopener noreferrer';link.target='_blank';link.referrerPolicy='no-referrer';
        box.append(link);
      }
    }
    if(site){
      box.append(el('small',site[0]));
      for(const [label,host,path] of site.slice(1)){
        const url=officialLink(host,path);
        if(!url)continue;
        const link=el('a',label+' · '+host);
        link.referrerPolicy='no-referrer';link.href=url;link.target='_blank';link.rel='noopener noreferrer';box.append(link);
      }
    }
    const draft=bankDraft(c);
    if(draft){
      const {area,copy,preview}=draftEditor(id,safeText(drafts.get(id)||draft));
      area.rows=9;
      box.append(el('p','Granska mottagare och utkast. Inget skickas.'),area,preview,copy);
    }else box.append(el('small','Identifiera först tjänsten. Ange namnet och bekräfta ett faktiskt abonnemang för ett utkast.'));
    return box;
  }
  function paymentCards(list,rows,today){
    const labels=[
      ['Aktiva och sannolika abonnemang',['Sannolikt']],
      ['Misstänkta bortglömda abonnemang',['Möjligt']],
      ['Okända återkommande betalningar',['Okänd']],
      ['Fasta hushållsutgifter',['Hushåll','Boende','Elavtal','Försäkring']],
      ['Historiska abonnemang och betalningar',['Historisk']],
      ['Avslutade abonnemang',['Avslutat']],
      ['Övrigt · lån, avbetalning och köp',['Lån och krediter','Avbetalning','Engångsköp']],
      ['Dolda bankserier',['Dolt']]
    ];
    const costs=el('div','');
    costs.className='bank-proof';
    const saving=currencyTotals([...rows.map(r=>({...r,annual:r.saving})),...list.filter(c=>c.countInOverview&&c.save).map(c=>({annual:c.annual,currency:'SEK'}))]);
    for(const [unit,value] of saving)costs.append(el('small','Möjlig besparing före avgifter · '+formatFee(value,unit)+'/år om alla berörda avtal kan avslutas'));
    results.append(costs);
    const hub=panel('hub','Uppsägningscentral');
    hub.append(el('small','Gå till kortet, kontrollera konto och öppna hjälpen. Spara själv bekräftelsen och jämför ett nytt utdrag efter slutdatum.'));
    results.append(hub);
    const jump=(title,card)=>hub.append(button(title,()=>{
      if(card.parentElement.tagName==='DETAILS')card.parentElement.open=true;
      card.scrollIntoView({block:'center'});card.tabIndex=-1;card.focus({preventScroll:true});
    }));
    for(const [title,kinds] of labels){
      const group=list.filter(c=>kinds.includes(c.kind)).sort((a,b)=>b.last.t-a.last.t);
      if(!group.length)continue;
      const section=panel(title,title+' ('+group.length+')');
      if(['Sannolikt','Möjligt','Okänd'].includes(kinds[0])&&!collapsed.has(title))section.open=true;
      section.addEventListener('toggle',()=>{if(section.isConnected)section.open?collapsed.delete(title):collapsed.add(title)});
      const subtotal=group.filter(c=>c.reliable&&c.rate&&c.g.length>=2&&!['Engångsköp','Lån och krediter','Avbetalning'].includes(expenseType(c.k))&&!['Äldre utdrag','Försenad'].includes(timeline(c,today))).reduce((n,c)=>n+c.annual,0);
      if(subtotal&&['Möjligt','Okänd','Hushåll','Historisk'].includes(kinds[0]))
        costs.append(el('span',title+' · separat uppskattning '+money(subtotal/12)+'/mån · '+money(subtotal)+'/år'));
      for(const c of group){
        const id='hunt:'+seriesId(c),d=descriptor(c.last.n);
        const title=c.manual?.name||d.seller||(d.provider?'Okänd tjänst':c.last.n);
        const label=title+(d.provider?' via '+d.provider:'')+(c.part?' · del '+c.part:'');
        const card=el('div','');card.className='hunter-card';
        const phase=c.rate?timeline(c,today):'För få betalningar';
        card.append(el('b',label),el('small',c.kind+' · '+phase+' · '+(c.manual?'Dina val'+(c.manual.account?' · '+c.manual.account:''):'Automatisk bedömning')),
          el('p',money(c.last.a)+' · '+iso(c.last.t)+' · '+c.period+' · '+c.g.length+' betalningar'));
        if(c.reliable&&c.rate&&!['Engångsköp','Avbetalning','Lån och krediter'].includes(c.kind)&&!['Engångsköp','Avbetalning','Lån och krediter'].includes(expenseType(c.k)))
          card.append(el('strong',(c.countInOverview?'Medräknad':c.kind==='Historisk'?'Tidigare takt':'Separat uppskattning')+' · '+money(c.annual/12)+'/mån · '+money(c.annual)+'/år'));
        else card.append(el('small','Okänd periodkostnad – otillräckligt underlag.'));
        if(c.joined)card.append(el('small','Ingår inte separat. Hör enligt ditt val till ett abonnemang som redan räknas.'));
        if(c.covered)card.append(el('small','Ingår inte separat. Avtal i mejlen täcker redan den här betalningen. Är det ett eget abonnemang, välj Separat abonnemang.'));
        if(c.manual?.link==='separat')card.append(el('small',c.countInOverview?'Räknas som separat abonnemang enligt ditt val.':'Vald som separat, men underlaget räcker inte för att räknas.'));
        const original=c.last.original||originalPrice(c.last.n);
        if(original)card.append(el('small','Bank · originalbelopp '+formatFee(original.cents,original.currency)+' · '+movement(c)));
        if(c.next)card.append(el('small','Beräknad nästa efter senaste betalning · '+c.next));
        if(phase!=='Aktuell')card.append(el('small','Senaste bankdatum '+iso(c.coverage)+'. Utebliven betalning bevisar ingen uppsägning.'));
        const history=panel(id+'details','Underlag och ledtrådar');
        history.append(el('small',(c.reliable?'Stabil period och prisnivå':'Osäkert mönster')+' · '+(c.reason||'Granska mottagaren')+' · '+movement(c)));
        if(d.hint||d.site)history.append(el('small','Textledtråd från banken · '+(d.hint||d.site)));
        for(const [key,value] of Object.entries(d.fields))history.append(el('small','Bank · '+key+' · '+value),copyButton(value));
        for(const x of c.g.slice().reverse())history.append(el('small',iso(x.t)+' · '+money(x.a)+' · '+x.n));
        if(list.some(x=>x!==c&&company(x.k)===company(c.k)&&x.rate===c.rate&&x.last.a===c.last.a))
          history.append(el('p','Möjlig dubblett. Jämför avtalsnummer och datum innan du döljer den ena serien.'));
        const clues=rows.filter(r=>r.group.links.some(edge=>edge.c.g===c.g&&(edge.direct||edge.reference||edge.dates)));
        for(const r of clues.slice(0,5))history.append(el('small','Möjligt mejl · '+r.service+' · '+source(r.entries[0])+' · kontrollera kontot'));
        card.append(history,manualPanel(c));
        if(!['Dolt','Engångsköp','Lån och krediter','Avbetalning'].includes(c.kind)){
          card.append(button('Identifiera abonnemang',()=>investigate([c])),bankHelp(c,id));
          jump(label,card);
        }
        section.append(card);
      }
      results.append(section);
    }
    return jump;
  }
  const collapsed=new Set();
  function renderMail(){
    queueMicrotask(()=>changedStatus());
    clearTimeout(refresh);refresh=null;dirty=0;partial.hidden=true;
    results.replaceChildren();
    const items=[];
    for(const a of accounts){
      for(const h of a.hits.values())items.push({h,account:a.name});
    }
    suggestMerchants(items);
    matchAll(items,bank,key,bankIndex);
    if([...accounts].some(a=>a.period&&a.partial))results.append(el('p','Delresultat · Minst ett konto är inte färdigsökt.'));
    const rows=[],hidden=[],today=Math.floor(Date.now()/86400000);
    const reviewed=series.flatMap(c=>splits.get(seriesId(c))||[c]).map(c=>applyReview(c,edits.get(seriesId(c)),today));
    const combined=reconcile(items,reviewed,today,choices);
    mailGroups=combined.groups;
    for(const [id,group] of combined.groups){
      const {entries,identity,result}=group;
      const latest=entries[0].h;
      const choice=choices.get(id);
      const status=choice||(latest.blocked?latest.kind:!group.bank&&entries.every(e=>e.h.kind==='Konto')?'Konto':result.status);
      const filtered=!['Aktivt','Sannolikt','Möjligt','Provperiod','Förnyelse','Avslutat'].includes(status);
      const set=value=>{
        if(value)choices.set(id,value);else choices.delete(id);if(mailMemory)schedule(true);
        if(['Reklam','Avbetalning','Engångsköp'].includes(value))drafts.delete(id);
        filters.status='';
        renderMail();
      };
      if(status==='Dolt'){
        hidden.push(button('Visa '+latest.service,()=>set(null)));
        continue;
      }
      const annual=['Aktivt','Sannolikt'].includes(status)?result.annual:0;
      const fee=result.fee||result.price?.h.fee;
      const upcoming=entries.find(e=>e.h.next&&e.h.next>=iso(today));
      const saving=annual&&!entries.some(e=>e.h.fields.Bindningstid||e.h.fields.Uppsägningsavgift)?annual:0;
      const trust=filtered?'Osäker':choice?'Manuell':group.bank||result.evidence?.match?'Bankmatchning':
        result.evidence?.h.proof?'Personligt underlag':'Osäker';
      rows.push({...result,group,id,entries,identity,latest,choice,set,status,filtered,annual,fee,saving,trust,
        service:latest.service,time:latest.time,upcoming,next:upcoming?.h.next||'',currency:fee?.currency||''});
    }
    const sync=byId('sync-feedback');
    const pending=[...accounts].some(a=>a.busy||a.partial);
    sync.textContent=bank.length?([...accounts].some(a=>a.period)?
      (pending?'Preliminärt samordnat':'Bank och e-post har samordnats')+' · '+rows.filter(r=>r.group.bank).length+' gemensamma kort.':
      'Bankanalys klar. Sök i Gmail för att samordna underlagen.'):'';
    if(!rows.length&&!hidden.length&&!accounts.size&&!series.length)return;
    overview(rows,combined.unmatched);
    if(series.length){
      const label=el('label','Djupsökning i Gmail ');
      const select=byId('mail-period').cloneNode(true);
      select.id='hunter-period';select.value=depth;select.onchange=()=>depth=select.value;
      const info=el('p','');info.id='hunter-note';info.setAttribute('role','status');
      label.append(select);
      results.append(label,el('small','Söker i alla anslutna Gmail-konton med fasta ord för kvitton och avtal samt kända förmedlarnamn. Belopp, datum och referenser jämförs lokalt. Träffar läggs till. Räknaren visar senaste körningen inklusive återanvända mejl.'),info);
      const unknown=combined.unmatched.filter(c=>['Okänd','Möjligt','Historisk'].includes(c.kind)&&!expenseType(c.k)&&c.g.length>1).sort((a,b)=>b.last.t-a.last.t);
      if(unknown.length)results.append(button('Undersök alla okända betalningar',()=>investigate(unknown)));
    }
    const jump=paymentCards(combined.unmatched,rows,today);
    if(hidden.length){
      const box=panel('hidden','Dolda ('+hidden.length+')');
      box.append(...hidden);
      results.append(box);
    }
    filterBar(rows);
    const visible=rows.filter(r=>(!filters.status||r.status===filters.status)&&(!filters.trust||filters.trust===r.trust)&&
      (!filters.company||r.service===filters.company)&&(!filters.saving||r.saving)&&(!filters.next||r.next)&&
      (!filters.recent||today-r.latest.day<=+filters.recent)&&(!filters.cost||(filters.cost==='known')===!!r.annual)&&
      r.entries.some(e=>(!filters.account||e.account===filters.account)&&(!filters.provider||e.h.provider===filters.provider)));
    const cmp=(a,b)=>String(a).localeCompare(String(b),'sv');
    const order=(a,b)=>{
      switch(filters.sort){
        case 'Kostnad':return cmp(a.currency||'zzz',b.currency||'zzz')||b.annual-a.annual;
        case 'Möjlig besparing':return cmp(a.currency||'zzz',b.currency||'zzz')||b.saving-a.saving;
        case 'Företagsnamn':return cmp(a.service,b.service);
        case 'Senaste aktivitet':return b.time-a.time;
        case 'Nästa förnyelse':return cmp(a.next||'9999',b.next||'9999');
        case 'Gmail-konto':return cmp(a.entries[0].account,b.entries[0].account);
        case 'Betalningsförmedlare':return cmp(a.latest.provider||'',b.latest.provider||'');
        case 'Status':return cmp(a.status,b.status);
        default:{
          const levels=['Bankmatchning','Personligt underlag','Manuell','Osäker'];
          return levels.indexOf(a.trust)-levels.indexOf(b.trust)||b.time-a.time;
        }
      }
    };
    visible.sort(order);
    results.append(el('small',visible.length+' träffar efter filter. Dina markeringar gäller bara i appen.'));
    function draw(row){
      const {id,entries,identity,latest,choice,set,status,evidence,fee,level,annual,saving,upcoming,filtered}=row;
      const card=el('div','');
      card.className=filtered?'mail-review':'mail-card';
      card.dataset.status=status;
      card.append(el('b',latest.service+' · '+status),el('small',choice?'Status vald av dig':row.trust+' · '+latest.reason));
      card.append(el('small',latest.detected.join(' · ')+' · '+iso(latest.day)+(latest.provider?' · via '+latest.provider:'')));
      if(row.group.bank){
        const c=row.group.bank,signal=row.group.signal;
        const proof=el('div','');
        proof.className='bank-proof';
        proof.append(el('b','Bank + e-post · '+c.period),el('span','Senaste betalning · '+iso(c.last.t)+' · '+money(c.last.a)),
          el('span','Beräknad nästa efter utdraget · '+c.next));
        const previous=c.g.slice(0,-1).reverse().find(x=>x.a!==c.last.a);
        if(movement(c))proof.append(el('small',movement(c)));
        if(previous)proof.append(el('span',(previous.a<c.last.a?'Högre':'Lägre')+' än '+money(previous.a)+' den '+iso(previous.t)));
        proof.append(el('small',(signal.linked?'Kopplad till mejlkortet':signal.reference?'Gemensam betalningsreferens':signal.changed?'Prisändring på samma avtal enligt betalningshistoriken':signal.dates?'Datum och belopp stämmer med serien':'Tjänstens namn eller domän stämmer med serien')+
          '. Kopplingen gäller tjänsten. Kontrollera själv vilket konto som betalar.'));
        const history=panel(id+'series','Visa bankunderlag ('+c.g.length+')');
        for(const x of c.g.slice().reverse())history.append(el('small',iso(x.t)+' · '+money(x.a)+' · '+x.n));
        if(c.manual)proof.append(el('small','Manuell bankuppgift · '+[c.manual.name,c.manual.account,c.manual.kind].filter(Boolean).join(' · ')));
        proof.append(el('small',costNote(row.group,annual,combined.unmatched)));
        if(signal.linked)proof.append(el('small','Kopplingen är vald av dig.'));
        card.append(proof,history,manualPanel(c));
        if(bankDraft(c)&&!entries.some(e=>mayDraft(e.h)))card.append(bankHelp(c,'hunt:'+seriesId(c)));
      }else if(row.group.links.length){
        const possible=panel(id+'links','Möjliga bankkopplingar · kontrollera avtal');
        for(const edge of row.group.links){
          possible.append(el('p',edge.c.last.n+' · '+edge.c.period+' · '+iso(edge.c.last.t)),
            el('small',edge.conflict?'Motstridiga priser eller intervall':edge.ambiguous?'Flera konton eller identiteter':'Ingen entydig matchning med aktiv serie'));
        }
        card.append(possible);
        const note=costNote(row.group,annual,combined.unmatched);
        if(note)card.append(el('small',note));
      }
      if(row.group.bank&&row.group.result.evidence?.h.fee?.factor){
        const original=row.group.result.evidence;
        const stated=original.h.fee;
        card.append(el('small','Mejl · '+formatFee(stated.cents,stated.currency)+' per '+stated.label+' · '+source(original)+' · ej summerat separat'));
      }
      if(!filtered&&!choice&&!row.group.bank){
        card.append(el('small',status==='Aktivt'?'Aktuellt avtalsbesked med prisperiod eller betalningsstöd.':
          status==='Sannolikt'?'Personligt avtalsunderlag med period eller avtalsnummer.':
          status==='Möjligt'?'Tillräckligt stöd för aktuell debitering saknas.':'Kontrollera datum och villkor i källan.'));
      }
      if(entries[0].hint)card.append(el('small','Möjlig säljare enligt gemensam referens · '+entries[0].hint));
      if(filtered&&status!=='Konto'&&latest.fields&&Object.keys(latest.fields).length){
        const info=panel(id+'info','Obekräftade uppgifter · '+source(entries[0]));
        for(const [k,v] of Object.entries(latest.fields))info.append(el('p',k+' · '+v),copyButton(v));
        card.append(info);
      }
      if(identity.length){
        const owner=entries.find(e=>identity[0]==='avtal'?e.contract:e.address);
        card.append(el('small',(row.group.type||identity[0])+' · '+identity[1]+' · '+source(owner||entries[0])));
      }
      if(!filtered){
        if(evidence?.match&&!row.group.bank)card.append(el('small','Bankmatchning · '+evidence.match.n+' · '+money(evidence.match.a)+' · '+iso(evidence.match.t)+(evidence.repeated?' · återkommande intervall':'')));
        if(status!=='Avslutat'){
          card.append(el('p',fee?formatFee(fee.cents,fee.currency)+' per '+fee.label+' · '+level:'Okänd kostnad – otillräckligt underlag.'));
          if(fee&&!row.group.bank)card.append(el('small','Belopp och period · '+source(row.price)));
          if(annual){
            const cost=el('div','');
            cost.className='mail-cost';
            cost.append(el('span',formatFee(annual,fee.currency)+'/år'),el('span',saving?'Möjlig besparing upp till '+formatFee(saving,fee.currency)+'/år':'Kontrollera bindningstid och avgifter först.'));
            card.append(cost);
          }
          if(upcoming)card.append(el('p',(status==='Provperiod'?'Provperiod till ':'Kommande förnyelse · ')+upcoming.h.next),el('small',source(upcoming)));
        }else card.append(el('small','Kontrollera faktiskt slutdatum i avtalet.'));
      }
      if(row.group.twin)card.append(el('small','Osäker kostnad · '+formatFee(row.group.uncertainAnnual,fee?.currency||'SEK')+'/år ingår inte i summan. Kan vara samma avtal som ett annat kort ('+row.group.twin+'), men ingen säker gemensam referens finns. Välj Bekräfta om det är ett eget avtal.'));
      if(row.group.unclear)card.append(el('small','Samma avtalsnummer finns med motstridiga uppgifter i flera konton. Korten hålls isär.'));
      if(entries.some(e=>e.h.limited))card.append(el('small','Begränsat analyserat · minst ett mejl var för långt eller saknade fullständig text i svaret från e-posttjänsten. Kontrollera originalet.'));
      const actions=el('div','');
      actions.className='mail-tools';
      if(!filtered)actions.append(button('Bekräfta',()=>set('Aktivt')),button('Markera avslutat',()=>set('Avslutat')));
      else actions.append(button('Återställ som möjlig',()=>set('Möjligt')));
      actions.append(button('Dölj',()=>set('Dolt')));
      if(choice)actions.append(button('Återställ status',()=>set(null)));
      card.append(actions);
      const classify=panel(id+'class','Ändra klassificering');
      for(const type of ['Reklam','Engångsköp','Avbetalning'])classify.append(button(type,()=>set(type)));
      card.append(classify);
      if((!filtered||status==='Konto')&&!latest.blocked)assistant(card,id,entries);
      if(latest.links&&latest.blocked)card.append(el('small','Osäkra mejllänkar blockerade.'));
      const why=panel(id+'sources','Visa källor och skäl');
      const more=panel(id+'more','Visa samtliga källor ('+entries.length+')');
      const appendSource=(entry,i)=>{
        const h=entry.h;
        (i<5?why:more).append(el('p',source(entry)),el('small',h.detected.join(' · ')+' · '+h.reason));
      };
      entries.slice(0,5).forEach(appendSource);
      if(entries.length>5){
        const fill=()=>{
          if(!more.open||more.childElementCount>1)return;
          entries.slice(5).forEach(e=>appendSource(e,5));
        };
        more.addEventListener('toggle',fill);why.append(more);fill();
      }
      if(row.group.bank)card.append(button('Identifiera abonnemang',()=>investigate([row.group.bank])));
      card.append(why);
      return card;
    }
    const headings=['Aktiva och sannolika abonnemang','Misstänkta bortglömda abonnemang','Provperioder och kommande förnyelser','Avslutade abonnemang'];
    let last='';
    const cards=visible.filter(r=>!r.filtered),pages=Math.ceil(cards.length/25);
    page=Math.max(0,Math.min(page,pages-1));
    if(pages>1){
      const nav=el('div','');
      nav.className='mail-tools';
      const move=step=>{page+=step;renderMail();byId('mail-pages').scrollIntoView({block:'center'})};
      nav.id='mail-pages';
      const back=button('Föregående kort',()=>move(-1)),forward=button('Nästa kort',()=>move(1));
      back.disabled=!page;forward.disabled=page+1>=pages;
      nav.append(back,el('span','E-postkort och genvägar · sida '+(page+1)+' av '+pages),forward);
      results.append(nav);
    }
    for(const r of cards.slice(page*25,page*25+25)){
      const heading=headings[r.status==='Avslutat'?3:['Provperiod','Förnyelse'].includes(r.status)?2:r.status==='Möjligt'?1:0];
      if(last!==heading)results.append(el('h3',heading+' · e-post'));
      last=heading;
      const card=draw(r);
      results.append(card);
      if(r.status!=='Avslutat')jump(r.service,card);
    }
    if(visible.some(r=>r.filtered))results.append(el('h3','Granska bortfiltrerade träffar'));
    for(const [status,label] of Object.entries(titles)){
      const subset=visible.filter(r=>r.filtered&&r.status===status);
      if(!subset.length)continue;
      const box=panel('review'+status,label+' ('+subset.length+')');
      if(filters.status===status)box.open=true;
      let shown=0;
      const more=button('Visa fler',show);
      function show(){
        more.remove();
        for(const row of subset.slice(shown,shown+25))box.append(draw(row));
        shown+=25;
        if(shown<subset.length)box.append(more);
      }
      show();
      results.append(box);
    }
  }
  window.addEventListener('bank-analysis',e=>{if(!e.detail.series.length)resetBank();bank=e.detail.transactions;bankIndex=indexBank(bank);series=e.detail.series;if(vault&&mem('bank').checked)schedule(true);renderMail()});
  function clear(){
    document.querySelectorAll('dialog').forEach(d=>d.remove());
    choices.clear();expanded.clear();resetFilters();drafts.clear();
    forgetLinks();
    for(const close of pending)close();
    clearTimeout(refresh);refresh=null;
    for(const a of accounts){halt(a);a.worker.terminate();queue.remove(a);a.hits.clear();a.row.remove()}
    accounts.clear();cacheInfo.clear();shareQuota();
    if(byId('diag-policy'))byId('diag-policy').textContent='Inga svar';
    note.textContent='';
    renderMail();
  }
  byId('mail-gmail').onclick=()=>authorize('gmail');
  byId('mail-ms').onclick=()=>authorize('ms');
  byId('mail-all').onclick=()=>choose([...accounts]);
  setInterval(()=>{stayAwake();shareQuota();if(!document.hidden)for(const a of accounts)a.tick?.()},1000);
  byId('mail-clear').onclick=clear;
  byId('clear').addEventListener('click',clear);
  window.addEventListener('pagehide',clear);
  // Endast färdiga analyser och ID:n lämnar den flyktiga arbetsytan.
  let vault,revision,writeTimer,writing,changed=false,compact=false,failedSave=false;
  let lastSaved;
  let updates=[],lastActivity=Date.now(),opening=false;
  const mem=id=>byId('mem-'+id);
  const stamp=t=>t?new Date(t).toLocaleString('sv-SE'):'–';
  const profiles=new Map();
  function showMemory(){
    queueMicrotask(()=>changedStatus());
    const owners=mem('owner'),selected=owners.value;
    owners.replaceChildren();
    mem('entry').hidden=!!vault;
    mem('active').hidden=!vault;
    mem('open').hidden=mem('delete').hidden=!revision;
    mem('import').hidden=mem('create').hidden=!!revision;
    mem('create').disabled=false;
    const all=vault?.meta.accounts||[];
    for(const a of all)owners.add(new Option(a.name,a.name));
    if(all.some(a=>a.name===selected))owners.value=selected;
    const count=all.reduce((n,a)=>n+a.size,0);
    mem('state').textContent=failedSave?'Sparning avbruten. Senaste ändringar kan saknas.':vault?
      'Aktiverat · upplåst · '+count+' sparade analyser · '+all.length+' konton · '+all.filter(a=>a.partial).length+' ofullständiga sökningar · sparat '+stamp(vault.meta.saved)+' · cirka '+Math.ceil(vault.bytes/1024)+' kB':
      revision?'Krypterat analysminne finns · låst':'Avaktiverat · endast denna session';
    if(vault&&!mailMemory)mem('state').textContent=failedSave?'Sparning avbruten. Senaste ändringar kan saknas.':
      'Bankminne · upplåst · '+vault.meta.bank.length+' serier · sparat '+stamp(vault.meta.saved)+' · cirka '+Math.ceil(vault.bytes/1024)+' kB';
    mem('info').textContent=all.map(a=>a.name+' · '+(a.mode||'Ingen sökning')+' '+(a.period||'')+' · '+(a.partial?'ofullständig':'')+' · senaste Gmail-synkronisering '+stamp(a.synced)).join(' | ');
    for(const id of ['continue','sync','forget'])mem(id).disabled=!all.length;
  }
  function remember(a,id,hit){
    if(!mailMemory||!vault||!id||a.provider!=='gmail')return;
    if(!vault.records.has(a.name))vault.records.set(a.name,new Map());
    const map=vault.records.get(a.name);
    if(map.has(id)&&map.get(id)===hit)return;
    const record=SmartMemory.minimal(hit);
    map.set(id,record);
    updates.push([a.name,id,record]);
    schedule(updates.length>=100);
  }
  function schedule(now=false){
    if(!vault||failedSave)return;
    changed=true;
    if(now)clearTimeout(writeTimer);
    if(now||!writeTimer)writeTimer=setTimeout(flush,now?0:6000);
  }
  // Uppdelningar gäller sessionen. Bankminnet får alltid den ursprungliga serien.
  const bankRows=()=>series.filter(c=>c.g.length>=2);
  const manualBank=c=>kept.get(seriesId(c));
  function state(s){
    const keep=mem('bank').checked,list=keep?bankRows():[];
    for(const a of accounts){
      if(!mailMemory||a.provider!=='gmail'||!a.name)continue;
      const {name,count,partial,history,synced,mode,period,spec,remaining}=a;
      const map=s.records.get(name);
      const targets=a.targets?.map(t=>list.findIndex(c=>seriesId(t)===seriesId(c)));
      profiles.set(name,{name,count,partial,history,synced,mode,period,spec,remaining,targets,
        size:map?.size||0,visible:[...a.hits.keys()].filter(id=>map?.get(id))});
    }
    const bank=list.map(c=>({k:safeDescription(c.k).replace(/\d(?:[^\p{L}\d]{0,3}\d){12,40}/gu,'…'),coverage:c.coverage,
      g:c.g.map(({t,a})=>({t,a})),manual:manualBank(c)}));
    return {accounts:mailMemory?[...profiles.values()]:[],choices:mailMemory?[...choices]:[],bank,keep,delay:mem('delay').value};
  }
  async function flush(){
    clearTimeout(writeTimer);writeTimer=null;
    if(writing){await writing;return flush()}
    const s=vault;
    if(!s||!changed||failedSave)return;
    const replace=compact;
    const rows=replace?[...s.records].flatMap(([name,map])=>Array.from(map,([id,h])=>[name,id,h])):updates;
    updates=[];changed=compact=false;
    writing=(async()=>{
      try{
        await SmartMemory.save(s,state(s),rows,replace,()=>vault===s);
        if(vault===s){revision=s.rev;lastSaved=s.meta.saved;showMemory()}
      }catch(e){
        if(vault===s){
          failedSave=true;showMemory();mem('controls').open=true;
          mem('error').textContent=e.message==='conflict'?'Minnet ändrades i en annan flik. Lås och ladda om.':
            'Sparningen misslyckades. Kontrollera ledigt utrymme. Lås och ladda om för att öppna senaste säkra position.';
        }
      }
    })();
    await writing;writing=null;
  }
  function lock(){
    vault=null;updates=[];failedSave=changed=compact=false;profiles.clear();
    clearTimeout(writeTimer);writeTimer=null;
    mem('pass').value='';mem('bank').checked=false;mem('error').textContent='';
    clear();reset();showMemory();
  }
  function offline(profile){
    const {name,visible,history}=profile;
    const summaries=vault.records.get(name)||new Map();
    const row=el('div','');row.className='mail-account';
    const a={...profile,provider:'gmail',row,worker:{terminate(){}},cache:{history,summaries},
      hits:new Map(visible.map(id=>[id,summaries.get(id)])),targets:profile.targets?.map(i=>series[i]).filter(Boolean)};
    accounts.add(a);
    row.append(el('b','Gmail · '+name),el('p','Sparat · '+(a.mode||'')+' '+(a.period||'')+' · '+a.count+' lästa'+(a.partial?' · ofullständig':'')),
      button('Återanslut Gmail',()=>authorize('gmail',a)),button('Koppla från',()=>remove(a)));
    byId('mail-accounts').append(row);
  }
  function resumeStored(a,again){
    const spec=a.spec;
    if(!spec){note.textContent='Välj sökläge och starta en sökning.';return}
    if(spec.mode==='deep'&&(!a.targets?.length||a.targets.length!==spec.total)){
      mem('error').textContent='Importera utdraget och välj samma serier i Payment Hunter igen. Redan analyserade mejl återanvänds.';return;
    }
    if(!mailMemory)return;
    if(!a.ready){a.afterConnect=again;authorize('gmail',a);return}
    if(!again&&!a.resume.hidden)start(a,true);
    else start(a,false,a.targets,false,{...spec,from:again?undefined:spec.from});
  }
  async function enter(action,file){
    if(opening||vault)return;
    const phrase=mem('pass').value;mem('pass').value='';mem('error').textContent='';
    if(phrase.length<12){mem('error').textContent='Ange minst 12 tecken.';return}
    if(action!=='create'&&(accounts.size||pending.size||series.length||bank.length)){
      mem('error').textContent='Rensa arbetsvyn innan du låser upp eller importerar.';return;
    }
    opening=true;
    try{
      const persistence=action==='open'?navigator.storage?.persisted?.():navigator.storage?.persist?.();
      persistence?.then(ok=>mem('storage').textContent=ok?'Beständig lagring beviljad. Säkerhetskopiera ändå.':'Beständig lagring saknas. Spara en säkerhetskopia.').catch(()=>{});
      let s;
      if(action==='create'){
        s=await SmartMemory.create(phrase);
        await SmartMemory.save(s,{accounts:[],choices:[],bank:[]},[]);
      }else if(file){
        if(file.size>(mailMemory?128:16)*1024*1024)throw Error();
        s=await SmartMemory.restore(JSON.parse(await file.text()),phrase);
      }else s=await SmartMemory.unlock(await SmartMemory.read(),phrase);
      if(action!=='create'&&(accounts.size||pending.size||series.length||bank.length))throw Error();
      revision=s.rev;vault=s;lastSaved=s.meta.saved;lastActivity=Date.now();
      mem('delay').value=s.meta.delay||'15';mem('bank').checked=!!s.meta.keep;
      if(action==='create'){
        for(const a of accounts)if(mailMemory&&a.provider==='gmail'&&a.name){
          if(a.ready)a.worker.postMessage({type:'remember'});
          else for(const [id,h] of a.cache?.summaries||[])remember(a,id,h);
        }
        schedule(true);
      }else{
        series=s.meta.bank.map(({k,g,coverage,manual})=>{
          const rows=g.map(x=>({...x,n:k}));
          const c={...(classify(k,rows,coverage)||{k,g:rows,last:rows.at(-1),period:'Okänd period',rate:0,annual:0,category:2,reliable:false}),coverage};
          if(manual){edits.set(seriesId(c),manual);kept.set(seriesId(c),{name:manual.name,kind:manual.kind})}
          return c;
        });
        bank=series.flatMap(c=>c.g.map(x=>({...x,k:c.k})));bankIndex=indexBank(bank);
        for(const [k,v] of s.meta.choices)choices.set(k,v);
        for(const a of s.meta.accounts){profiles.set(a.name,a);offline(a)}
        renderMail();
      }
      showMemory();
    }catch(e){
      if(vault)lock();
      mem('error').textContent=e.message==='version'?'Äldre eller inkompatibelt minne blockerat. Gmail-kopior kan inte öppnas. Radera det gamla minnet med knappen nedan och eventuella filer separat.':
        'Kunde inte öppna eller skapa minnet. Kontrollera lösenfras, fil, lagring och andra flikar.';
    }finally{opening=false}
  }
  function setupMemory(){
    if(!mem('state'))return;
    const unavailable=()=>mem('state').textContent='Lokalt minne saknas eller är blockerat. Använd sessionsläget.';
    if(typeof SmartMemory==='undefined'||!crypto.subtle){unavailable();return}
    mem('gmail').hidden=!mailMemory;
    const changes=new BroadcastChannel('smart:'+location.pathname.replace(/index\.html$/,''));
    changes.onmessage=()=>{if(vault)lock();probe()};
    const probe=()=>SmartMemory.inspect().then(id=>{if(!vault){revision=id;showMemory()}}).catch(unavailable);
    probe();
    mem('create').onclick=()=>enter('create');
    mem('open').onclick=()=>enter('open');
    mem('file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)enter('import',file)};
    mem('bank').onchange=mem('delay').onchange=()=>schedule(true);
    mem('lock').onclick=async()=>{
      mem('active').hidden=true;
      for(const a of accounts)a.worker.terminate();
      await flush();lock();probe();
    };
    mem('delete').onclick=async()=>{
      if(!confirm('Radera hela minnet på enheten och tömma arbetsvyn? Kopior i Filer påverkas inte.'))return;
      try{await flush();await SmartMemory.erase(revision);revision=undefined;lastSaved=undefined;lock();changes.postMessage('erase');mem('error').textContent='Minnet är raderat.'}
      catch{mem('error').textContent='Radering misslyckades. Kontrollera andra flikar och ladda om.'}
    };
    mem('forget').onclick=async()=>{
      const name=mem('owner').value;
      if(!name||!confirm('Radera analyser för '+name+' och återställa gemensamma manuella e-postval?'))return;
      for(const a of accounts)if(a.name===name)remove(a);
      profiles.delete(name);vault.records.delete(name);choices.clear();
      forgetLinks(name);
      compact=changed=true;await flush();if(!failedSave)changes.postMessage('erase');
    };
    for(const id of ['continue','sync'])mem(id).onclick=()=>{
      const a=[...accounts].find(a=>a.provider==='gmail'&&a.name===mem('owner').value);
      if(a&&!a.busy)resumeStored(a,id==='sync');
      else mem('error').textContent='Vänta på pågående sökning eller lås och öppna minnet igen.';
    };
    mem('export').onclick=async()=>{
      const s=vault;
      try{
        await flush();const data=await SmartMemory.read();
        if(!s||s!==vault||failedSave||(!mailMemory&&data.parts.length)||data.head.id!==revision||data.parts.length!==s.meta.ids.length)throw Error();
        const link=el('a','');link.download='SubFinder.sfm';
        link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/octet-stream'}));
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      }catch{mem('error').textContent='Kunde inte skapa en komplett kopia.'}
    };
    function checkTime(){
      if(vault&&Date.now()-lastActivity>=Number(mem('delay').value)*60000)lock();
    }
    for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,()=>{checkTime();lastActivity=Date.now()},true);
    setInterval(checkTime,5000);
    // Fånga även sparade delresultat när statusraden uppdateras glest.
    setInterval(()=>{if(mailMemory&&vault&&[...accounts].some(a=>a.busy&&a.provider==='gmail'))schedule(true)},15000);
    document.addEventListener('visibilitychange',()=>{checkTime();if(document.hidden)flush();else probe()});
    window.addEventListener('pagehide',()=>{if(vault)lock();mem('pass').value=''});
    window.addEventListener('pageshow',probe);
  }
  setupMemory();

  // Säkerhetscenter. Visar enbart tillstånd och antal, aldrig mejl, belopp eller adresser.
  const sec=id=>byId('sec-'+id);
  function securityStatus(){
    const gmail=[...accounts].filter(a=>a.provider==='gmail');
    const ready=gmail.filter(a=>a.ready).length;
    const rows={
      version:release+' · offlinepaket '+byId('diag-cache').textContent,
      memory:revision||vault?'Aktiverat och krypterat (AES-256-GCM)':'Avaktiverat',
      lock:vault?'Upplåst · låses efter '+mem('delay').value+' minuters inaktivitet':revision?'Låst':'Inget sparat minne',
      gmail:ready+' anslutna'+(gmail.length>ready?' · '+(gmail.length-ready)+' utan giltig åtkomst':''),
      scope:gmail.length?'Gmail, endast läsning. Inget kan skickas, ändras eller raderas i brevlådan':'Ingen behörighet används',
      types:'Härledda bankserier samt egna namn och klassificeringar, bara om du väljer det. Aldrig mejl, konton, token eller kontoutdrag',
      mail:mailMemory?'PÅ · endast för testmiljö':'Avstängd i programkoden',
      saved:lastSaved?stamp(lastSaved):'Ingen sparning i denna session'
    };
    for(const [id,text] of Object.entries(rows))if(sec(id).textContent!==text)sec(id).textContent=text;
    sec('lock-now').disabled=!vault;sec('export').disabled=!vault;sec('delete').disabled=!revision;
    sec('revoke').disabled=sec('disconnect').disabled=!gmail.length;
    sec('clear').disabled=!accounts.size;
  }
  const sessionTests=['Säker kontext','Sidans nätspärr','E-postarbetarens nätspärr','Integritetsfilter i e-postdelen','Integritetsfilter i bankdelen','Kryptofunktioner med testdata',
    'Spärr mot Gmail-data i lagringen','Öppen webbläsarlagring är tom','Bankminnets format','Bankminnets kryptering','Offlinepaketets filer och hashar'];
  async function selfTest(){
    const {verified,failed,unknown,untested}=securityStates,out=sec('results');
    out.replaceChildren();
    async function run(label,check){
      let state,detail='';
      try{const r=await check();[state,detail='']=Array.isArray(r)?r:[r]}catch{state=unknown;detail='kontrollen avbröts'}
      if(!Object.values(securityStates).includes(state))state=unknown;
      out.append(el('li',state+' · '+label+(detail?' · '+detail:'')));
    }
    const yes=ok=>ok===true?verified:failed;
    await run(sessionTests[0],()=>yes(isSecureContext));
    await run(sessionTests[1],async()=>{
      let violation=false,resolved=false;
      const note=e=>{if(/connect-src|default-src/.test(e.effectiveDirective||e.violatedDirective||''))violation=true};
      document.addEventListener('securitypolicyviolation',note);
      try{await fetch('./manifest.webmanifest',{cache:'no-store'});resolved=true}catch{}
      await new Promise(resolve=>setTimeout(resolve,150));
      document.removeEventListener('securitypolicyviolation',note);
      const state=networkVerdict({resolved,violation});
      return [state,state===unknown?'anropet misslyckades men webbläsaren angav ingen orsak':''];
    });
    await run(sessionTests[2],()=>new Promise(resolve=>{
      if(!navigator.serviceWorker?.controller){resolve([untested,'offlinepaketet styr inte fliken']);return}
      const probe=new Worker('./mail-worker.js?v='+release);
      const end=value=>{clearTimeout(timer);probe.terminate();resolve(value)};
      const timer=setTimeout(()=>end([unknown,'inget svar']),5000);
      probe.onerror=()=>end([unknown,'arbetaren startade inte']);
      probe.onmessage=({data})=>{
        if(data.type!=='policy')return;
        const state=networkVerdict(data);
        end([state,state===unknown?'anropet nekades men webbläsaren angav ingen orsak':'']);
      };
      probe.postMessage({type:'policy-test'});
    }));
    await run(sessionTests[3],()=>yes(Shield.healthy()));
    await run(sessionTests[4],()=>typeof BankShield==='undefined'?failed:yes(BankShield.healthy()));
    await run(sessionTests[5],async()=>{
      const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      const part=await SmartMemory.seal(key,['test']);
      if((await SmartMemory.open(key,part))[0]!=='test'||key.extractable)return failed;
      const first=part.data[0]==='A'?'B':'A';
      return SmartMemory.open(key,{...part,data:first+part.data.slice(1)}).then(()=>failed,()=>verified);
    });
    await run(sessionTests[6],async()=>{
      if(SmartMemory.allowMail!==false)return failed;
      // Avvisas före databasen. Inget skrivs.
      return SmartMemory.save({},{accounts:[],choices:[],bank:[]},[['test','test',null]]).then(()=>failed,e=>e.message==='invalid'?verified:unknown);
    });
    await run(sessionTests[7],()=>yes(openStorageEmpty()));
    let bundle;
    await run(sessionTests[8],async()=>{
      if(!revision)return [untested,'inget sparat minne'];
      bundle=await SmartMemory.read();
      const {head,parts}=bundle;
      return [yes(head.format==='SF-BANK-1'&&!parts.length&&Object.keys(head).every(k=>['id','iv','data','salt','format'].includes(k))),'visar bara strukturen'];
    });
    await run(sessionTests[9],async()=>{
      if(!revision)return [untested,'inget sparat minne'];
      if(!vault)return [untested,'lås upp minnet för att prova'];
      if(!bundle||bundle.head.id!==vault.rev)return [unknown,'minnet ändras just nu'];
      return SmartMemory.open(vault.key,bundle.head).then(()=>[verified,'autentiserad dekryptering lyckades'],()=>failed);
    });
    await run(sessionTests[10],async()=>{
      const controller=navigator.serviceWorker?.controller;
      if(!('caches' in window)||!controller)return [untested,'offlinepaketet styr inte fliken'];
      const expected=await new Promise(resolve=>{
        const channel=new MessageChannel(),timer=setTimeout(()=>resolve(null),4000);
        channel.port1.onmessage=({data})=>{clearTimeout(timer);resolve(data.version===release?data.files:null)};
        controller.postMessage({type:'files'},[channel.port2]);
      });
      const actual={},base=new URL('./',location.href).href;
      for(const name of await caches.keys()){
        if(!name.startsWith('subfinder:'+base+':'))continue;
        const cache=await caches.open(name);
        for(const request of await cache.keys()){
          const file=request.url.split('?')[0].slice(base.length);
          const digest=await crypto.subtle.digest('SHA-256',await (await cache.match(request)).arrayBuffer());
          actual[Object.hasOwn(actual,file)?name+file:file]=btoa(String.fromCharCode(...new Uint8Array(digest)));
        }
      }
      // Sidans egna SRI-värden är ett andra underlag, oberoende av service workern.
      const scripts=[...document.querySelectorAll('script[integrity]')];
      const agree=expected&&scripts.length===3&&scripts.every(e=>'sha256-'+expected[e.getAttribute('src').split('?')[0].slice(2)]===e.integrity);
      if(expected&&!agree)return [failed,'service worker och sida anger olika hashar'];
      return [cacheVerdict(expected,actual),Object.keys(actual).length+' filer kontrollerade'];
    });
    out.append(el('li','Kontrollerna gäller appens egna skydd på den här enheten. De visar inte att enheten, webbläsaren eller andra tillägg är säkra.'));
  }
  if(sec('version')){
    const proxy=(id,target)=>{sec(id).onclick=()=>{mem('controls').open=true;mem(target).click()}};
    proxy('lock-now','lock');proxy('export','export');proxy('delete','delete');
    sec('clear').onclick=clear;
    sec('disconnect').onclick=()=>{for(const a of accounts)if(a.provider==='gmail')remove(a);disconnected()};
    sec('revoke').onclick=()=>{
      const list=[...accounts].filter(a=>a.provider==='gmail');
      if(!list.some(a=>a.ready)){noteWithLink('Inget konto har giltig åtkomst att återkalla härifrån.');note.scrollIntoView({block:'center'});return}
      for(const a of list)if(a.ready)revokeAccess(a);
    };
    sec('results').replaceChildren(...sessionTests.map(label=>el('li',securityStates.untested+' · '+label)));
    sec('test').onclick=async()=>{sec('test').disabled=true;try{await selfTest()}finally{sec('test').disabled=false}};
    sec('note').textContent='';
    changedStatus=securityStatus;securityStatus();
    setInterval(()=>{if(!document.hidden)securityStatus()},1500);
  }
}
startEmail.version='0.7.6';
// Fyra skilda lägen. Ett misslyckat prov utan känd orsak är aldrig ett godkännande.
var securityStates=Object.freeze({verified:'Verifierat',failed:'Underkänt',unknown:'Kunde inte verifieras',untested:'Inte testat'});
function networkVerdict({resolved,violation}){
  return resolved?securityStates.failed:violation?securityStates.verified:securityStates.unknown;
}
function cacheVerdict(expected,actual){
  if(!expected||!Object.keys(expected).length)return securityStates.unknown;
  const names=Object.keys(expected);
  return Object.keys(actual).length===names.length&&names.every(n=>actual[n]===expected[n])?securityStates.verified:securityStates.failed;
}
// Endast fasta destinationer. Ingen del av en URL hämtas ur ett meddelande.
const helpSites=new Map([
  ['ccbill',['Kontrollera säljaren hos CCBill. Leta efter kundsupport och sökning efter köp.',
    ['Identifiera betalning · support','support.ccbill.com','/'],['Kundtjänst · Manage Order','ccbill.com','/consumers']]],
  ['verotel',['Kontrollera betalningen hos Verotels faktureringssupport. Att stoppa en betalning avslutar inte i sig avtalet med säljaren.',
    ['Faktureringshjälp','www.vtsup.com','/en/']]],
  ['epoch',['Sök efter faktureringshjälp hos Epoch. Kontrollera uppsägningen hos säljaren även om betalningen stoppas.',
    ['Startsida','epoch.com','/']]],
  ['TIDAL',['Kontrollera abonnemanget i ditt konto och välj rätt betalningskanal.',
    ['Konto','account.tidal.com','/'],['Kundtjänst','support.tidal.com','/']]],
  ['Deezer',['Öppna Hantera abonnemang och kontrollera om en partner tar betalt.',
    ['Kundtjänst','support.deezer.com','/']]],
  ['Proton',['Granska plan och lagringsutrymme innan du byter till en kostnadsfri plan.',
    ['Logga in','account.proton.me','/'],['Hjälp','proton.me','/support']]],
  ['segpay',['Kontrollera transaktionen och identifiera säljaren innan du kontaktar supporten.',
    ['Startsida · sök support','segpay.com','/']]],
  ['Viaplay',['Öppna Mitt konto och välj ditt paket. Kontrollera om paketet betalas via en operatör.',
    ['Mitt konto','viaplay.se','/account'],['Kundtjänst','help.viaplay.com','/sv/']]],
  ['Storytel',['Logga in på webbplatsen och öppna kontots abonnemang. Kontrollera vem som står för faktureringen.',
    ['Logga in','www.storytel.com','/se'],['Kundtjänst','support.storytel.com','/hc/sv']]],
  ['BookBeat',['Öppna ditt konto på webben och välj abonnemang. Kontrollera eventuella extraprofilers avgifter.',
    ['Konto och hjälp','www.bookbeat.com','/se']]],
  ['TV4 Play',['Öppna Mitt konto och kontrollera vilket paket som är aktivt. Kontakta operatören om den fakturerar paketet.',
    ['Logga in','www.tv4play.se','/']]],
  ['Frisktandvård',['Kontakta kliniken som tecknade avtalet. Kontrollera avtalstid och vilket tandvårdsskydd som upphör.',
    ['Hitta klinik hos 1177','www.1177.se','/hitta-vard/']]],
  ['Disney+',['Öppna Konto och välj abonnemanget under Prenumeration. Om en partner fakturerar dig hanteras avslutet där.',
    ['Konto','www.disneyplus.com','/account'],['Kundtjänst','help.disneyplus.com','/']]],
  ['Spotify',['Öppna din plan, välj Ändra plan och avsluta Premium. Visas en partner behöver du kontakta den.',
    ['Hantera plan','www.spotify.com','/account/subscription/'],
    ['Logga in','accounts.spotify.com','/sv/login'],
    ['Återställ lösenord','www.spotify.com','/se/password-reset/'],
    ['Uppsägningshjälp','support.spotify.com','/se/article/cancel-premium/']]],
  ['Netflix',['Välj Avsluta medlemskap och slutför bekräftelsen. Kontrollera nästa faktureringsdag.',
    ['Avsluta medlemskap','www.netflix.com','/cancelplan'],
    ['Konto','www.netflix.com','/YourAccount'],
    ['Logga in','www.netflix.com','/login'],
    ['Återställ lösenord','www.netflix.com','/loginhelp'],
    ['Kundtjänst','help.netflix.com','/sv/contactus']]],
  ['Adobe',['Välj Hantera plan och Avsluta plan. Kontrollera eventuell avgift för återstående bindningstid.',
    ['Hantera plan','account.adobe.com','/plans'],['Kundtjänst','helpx.adobe.com','/se/contact.html']]],
  ['ChatGPT',['Öppna Inställningar och hantera din prenumeration. För appköp använder du motsvarande appbutik.',
    ['Logga in','chatgpt.com','/'],['Kundtjänst','help.openai.com','/']]],
  ['YouTube Premium',['Öppna betalda medlemskap och välj Hantera medlemskap för rätt Google-konto.',
    ['Betalda medlemskap','www.youtube.com','/paid_memberships']]],
  ['iCloud',['Kontrollera lagringsutrymme och säkerhetskopior innan du byter till en mindre plan.',
    ['Apple-konto','account.apple.com','/'],['Återställ lösenord','iforgot.apple.com','/']]],
  ['Dropbox',['Öppna kontots plan och välj att nedgradera. Kontrollera lagringsgränsen.',
    ['Konto','www.dropbox.com','/account/plan'],['Återställ lösenord','www.dropbox.com','/forgot']]],
  ['apple',['Öppna Inställningar på iPhone eller iPad, tryck på ditt namn och sedan Abonnemang.',
    ['Köphistorik','support.apple.com','/sv-se/118212'],['Hantera abonnemang · vägledning','support.apple.com','/sv-se/118428']]],
  ['google',['Välj rätt Google-konto under Betalningar och prenumerationer i Google Play.',
    ['Hjälp med prenumerationer','support.google.com','/googleplay/answer/7018481?hl=sv'],['Prenumerationer','play.google.com','/store/account/subscriptions']]],
  ['paypal',['Kontrollera säljaren under automatiska betalningar. Säg även upp avtalet hos säljaren.',
    ['Automatiska betalningar','www.paypal.com','/myaccount/autopay/']]]
]);
function officialLink(host,path){
  const u=new URL('https://'+host+path);
  return u.protocol==='https:'&&u.host===host&&!u.username&&!u.password&&
    [...helpSites.values()].some(([, ...links])=>links.some(([,h,p])=>h===host&&p===path))?u.href:null;
}
function cancellationText(service,fields){
  const allowed=['Användarnamn','Registrerad e-post','Kundnummer','Prenumerationsnummer','Medlemsnummer','Avtalsnummer','Ordernummer'];
  const values=allowed.filter(k=>fields[k]&&!Shield.unsafe(fields[k])).map(k=>k+': '+fields[k]);
  // Tjänstenamnet kommer också från mejl eller egen inmatning.
  service=Shield.unsafe(service)?'[tjänstens namn]':service;
  return safeText(['Ämne: Uppsägning av '+service,'','Hej,','',
    'Jag säger härmed upp mitt abonnemang på '+service+' till tidigast möjliga slutdatum.',
    'Stoppa framtida återkommande debiteringar när avtalet upphör.',
    'Bekräfta skriftligen att ni tagit emot uppsägningen samt vilket slutdatum och eventuell slutbetalning som gäller.',
    '',...values,'','Med vänlig hälsning','[Ditt namn]'].join('\n'));
}
function assess(entries,today){
  const safe=entries.filter(e=>!e.h.risk&&!e.h.blocked);
  const evidence=safe.find(({h})=>h.kind==='Avslutat'||h.event==='Avslut'||h.proof||h.detected.includes('Bekräftelse'));
  let status='Möjligt',price,annual=0,level='Okänd kostnad – otillräckligt underlag.';
  if(evidence){
    const {h,match}=evidence;
    const age=today-h.day;
    const fresh=age>=0&&age<=({1:370,4:100,52:12}[h.fee?.factor]||(h.period===12?370:45));
    if(h.event==='Avslut')status='Avslutat';
    else if(h.kind==='Provperiod')status=h.next&&h.next<new Date(today*86400000).toISOString().slice(0,10)?'Möjligt':'Provperiod';
    else if(h.kind==='Förnyelse')status='Förnyelse';
    else if(fresh&&(match||h.aligned&&h.period&&h.event==='Bekräftelse'||h.paid&&h.aligned&&h.fee?.factor))status='Aktivt';
    else if(fresh&&h.proof&&(h.fee?.factor||h.fields.Prenumerationsnummer||h.fields.Avtalsnummer))status='Sannolikt';
    // Ett tidigare kvitto måste självt innehålla både period och pris.
    // Ett nyare avtal utan ID, med annat konto eller prisändring får inte låna det.
    const contract=h.fields.Prenumerationsnummer||h.fields.Avtalsnummer?contractOf(h.fields):'';
    const previous=contract&&!h.fee&&h.kind==='Abonnemang'&&fresh&&
      !h.detected.includes('Prishöjning')&&safe.find(e=>{
        const old=e.h;
        return e.account===evidence.account&&old.day<=h.day&&old.kind==='Abonnemang'&&
          contractOf(old.fields)===contract&&
          old.paid&&old.fee?.factor&&!old.fee.future&&
          (!h.period||h.period*old.fee.factor===12)&&
          today-old.day<=({52:12,12:45,4:100,1:370}[old.fee.factor]);
      });
    const fee=h.fee||previous?.h?.fee;
    if(fee?.factor&&fresh&&status!=='Avslutat'){
      price=previous||evidence;
      level=price.match?'Bankbekräftad kostnad':fee.future?'Uppskattad framtida kostnad':'Personligt abonnemangsunderlag';
      if(!fee.future&&['Aktivt','Sannolikt'].includes(status))annual=fee.cents*fee.factor;
    }
  }
  return {evidence,price,cycle:price,annual,status,level};
}

// Avtalets identitet består av tjänst, typ och värde. Samma värde av olika typ är inte samma avtal.
const contractTypes=['Prenumerationsnummer','Avtalsnummer','Medlemsnummer'];
// Referenser till en enskild betalning. De växlar mellan kvitton och är därför inget avtal i sig.
const paymentRefs=['Transaktionsnummer','Ordernummer','Fakturanummer'];
const contractOf=fields=>{const type=contractTypes.find(t=>fields[t]);return type?JSON.stringify([type,fields[type]]):''};
const emailOf=fields=>fields['Registrerad e-post']?.toLowerCase();
const conflicting=(a,b,types)=>types.some(t=>a[t]&&b[t]&&a[t]!==b[t]);
// Två kvitton är samma betalning om de delar en stark referens och inget annat talar emot.
function samePayment(a,b){
  if(conflicting(a,b,contractTypes)||conflicting(a,b,paymentRefs))return false;
  const one=emailOf(a),two=emailOf(b);
  return !(one&&two&&one!==two)&&paymentRefs.some(t=>a[t]&&a[t]===b[t]&&a[t].length>=5);
}
// Slå ihop noder som är länkade. Innehåller en sammanhängande grupp en konflikt är det oklart vem som
// hör till vem. Då hålls alla isär i stället för att ordningen får avgöra.
function resolve(nodes,linked,conflict){
  // Noden passar ihop med två andra som inte kan höra ihop.
  const undecided=(node,set)=>{const fits=set.filter(x=>x!==node&&!conflict(node,x));return fits.some((a,i)=>fits.slice(0,i).some(b=>conflict(a,b)))};
  const parent=nodes.map((_,i)=>i),root=i=>parent[i]===i?i:parent[i]=root(parent[i]);
  for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++)if(linked(nodes[i],nodes[j]))parent[root(i)]=root(j);
  const sets=new Map();
  nodes.forEach((node,i)=>{const r=root(i);if(!sets.has(r))sets.set(r,[]);sets.get(r).push(node)});
  return [...sets.values()].flatMap(set=>{
    const split=set.some((a,i)=>set.slice(0,i).some(b=>conflict(a,b)));
    return split?set.map(node=>({nodes:[node],unclear:undecided(node,set)})):[{nodes:set,unclear:false}];
  });
}
// Alla kort för en tjänst i en brevlåda. Mejl utan avtalsnummer hör bara till ett avtal om det är det enda.
function mailboxCells(entries){
  const tuples=new Map(),rest=[];
  for(const e of entries){
    const fields=Object.fromEntries(contractTypes.filter(t=>e.h.fields[t]).map(t=>[t,e.h.fields[t]]));
    if(!Object.keys(fields).length){rest.push(e);continue}
    const id=JSON.stringify(contractTypes.map(t=>fields[t]||''));
    if(!tuples.has(id))tuples.set(id,{fields,entries:[]});
    tuples.get(id).entries.push(e);
  }
  const cells=resolve([...tuples.values()],(a,b)=>contractTypes.some(t=>a.fields[t]&&a.fields[t]===b.fields[t]),(a,b)=>conflicting(a.fields,b.fields,contractTypes))
    .map(({nodes})=>({fields:Object.assign({},...nodes.map(n=>n.fields)),entries:nodes.flatMap(n=>n.entries)}));
  const all=new Set(entries.map(e=>emailOf(e.h.fields)).filter(Boolean));
  if(cells.length===1&&all.size<=1)cells[0].entries.push(...rest);
  else if(rest.length){
    const byEmail=new Map();
    for(const e of rest){
      const email=emailOf(e.h.fields)||(all.size===1?[...all][0]:'');
      if(!byEmail.has(email))byEmail.set(email,{fields:{},entries:[]});
      byEmail.get(email).entries.push(e);
    }
    cells.push(...byEmail.values());
  }
  for(const cell of cells){
    cell.account=entries[0].account;
    cell.emails=new Set(cell.entries.map(e=>emailOf(e.h.fields)).filter(Boolean));
    if(!Object.keys(cell.fields).length&&!cell.emails.size&&all.size===1&&cells.length===1)cell.emails=all;
  }
  return cells;
}
const newestFirst=(a,b)=>b.h.time-a.h.time||(a.sortKey<b.sortKey?-1:a.sortKey>b.sortKey?1:0);
// Gruppera avtal över flera brevlådor. Koppla aldrig ett oidentifierat mejl till ett
// namngivet avtal i en annan brevlåda. Resultatet är oberoende av ordningen på underlaget.
function groupSubscriptions(items){
  const groups=new Map(),services=new Map(),place=new Map();
  for(const entry of items){
    entry.sortKey=JSON.stringify([entry.account,entry.h.gmailId||'',entry.h.service,entry.h.cents||0,entry.h.event||'',Object.entries(entry.h.fields||{}).sort()]);
    if(entry.h.blocked)continue;
    entry.service=entry.h.service.toLowerCase();
    if(!services.has(entry.service))services.set(entry.service,new Map());
    const boxes=services.get(entry.service);
    if(!boxes.has(entry.account))boxes.set(entry.account,[]);
    boxes.get(entry.account).push(entry);
  }
  for(const [service,boxes] of services){
    const cells=[...boxes.values()].flatMap(mailboxCells);
    // Index över betalningsreferenser så att stora brevlådor inte jämförs parvis.
    const refs=new Map();
    for(const cell of cells){
      cell.paired=new Set();
      for(const e of cell.entries){
        if(e.h.risk)continue;
        for(const t of paymentRefs){
          const v=e.h.fields[t];if(!(v?.length>=5))continue;
          const id=t+':'+v;if(!refs.has(id))refs.set(id,[]);refs.get(id).push([cell,e]);
        }
      }
    }
    for(const list of refs.values())for(const [cell,e] of list.slice(0,200))for(const [other,o] of list.slice(0,200))
      if(other!==cell&&other.account!==cell.account&&samePayment(e.h.fields,o.h.fields)){cell.paired.add(other);other.paired.add(cell)}
    const disjoint=(a,b)=>a.emails.size&&b.emails.size&&![...a.emails].some(x=>b.emails.has(x));
    const bare=c=>!Object.keys(c.fields).length;
    const linked=(a,b)=>a.account!==b.account&&(a.paired.has(b)||contractTypes.some(t=>a.fields[t]?.length>=4&&a.fields[t]===b.fields[t])||
      bare(a)&&bare(b)&&[...a.emails].some(x=>b.emails.has(x)));
    const conflict=(a,b)=>conflicting(a.fields,b.fields,contractTypes)||!!disjoint(a,b)||a.account===b.account;
    for(const {nodes,unclear} of resolve(cells,linked,conflict)){
      const accounts=[...new Set(nodes.map(n=>n.account))].sort();
      const fields=Object.assign({},...nodes.map(n=>n.fields)),emails=[...new Set(nodes.flatMap(n=>[...n.emails]))].sort();
      const type=contractTypes.find(t=>fields[t]);
      const entries=nodes.flatMap(n=>n.entries);
      const shared=type||emails.length||accounts.length<2?'':[...refs].filter(([,list])=>new Set(list.filter(([c])=>nodes.includes(c)).map(([c])=>c.account)).size>1).map(([id])=>id).sort()[0];
      const identity=type?['avtal',fields[type]]:emails.length?['e-post',emails[0]]:[];
      const base=[service,...(type?['avtal',type,fields[type]]:emails.length?['e-post',emails[0]]:shared?['referens',shared]:['konto',accounts[0]])];
      let key=JSON.stringify(base);
      // Avtal som inte kunde slås ihop trots samma nummer får nyckeln kompletterad med konto.
      if(type&&cells.some(c=>!nodes.includes(c)&&c.fields[type]===fields[type])||emails.length&&!type&&cells.some(c=>!nodes.includes(c)&&bare(c)&&c.emails.has(emails[0])))key=JSON.stringify([...base,'konto',...accounts]);
      while(groups.has(key))key=JSON.stringify([key,contractTypes.map(t=>fields[t]||''),emails]);
      for(const e of entries){e.contract=type?JSON.stringify([type,fields[type]]):'';e.address=emails[0]||'';place.set(e,key)}
      groups.set(key,{entries,identity,type:type||'',fields,accounts,unclear});
    }
  }
  for(const entry of items)if(entry.h.blocked){
    const id=JSON.stringify(['review',entry.account,entry.h.gmailId,entry.h.time,entry.h.service,entry.h.kind,entry.h.folder,entry.h.sequence]);
    groups.set(id,{entries:[entry],identity:[],accounts:[entry.account]});place.set(entry,id);
  }
  // Visa grupperna i samma ordning som underlaget, men låt inget annat bero på den.
  const ordered=new Map();
  for(const entry of items){const key=place.get(entry);if(!ordered.has(key))ordered.set(key,groups.get(key))}
  return ordered;
}
// Kostnad per tjänst och valuta. Kort jämförs när de har, eller har haft, samma årsbelopp. Först räknas alla styrkta avtal. Därefter bedöms
// kort med oklar identitet: de kan vara kopior av ett styrkt avtal eller av varandra.
// Egna val går före. Ett dolt kort räknas inte och tränger inte undan något annat.
const inactiveChoice=choice=>!!choice&&!['Aktivt','Sannolikt'].includes(choice);
function settleCosts(groups,choices=new Map()){
  const buckets=new Map();
  for(const [id,group] of groups){
    delete group.twin;delete group.uncertainAnnual;
    const e=group.entries[0],price=group.result?.price?.h.fee||group.result?.fee,choice=choices.get(id);
    if(e.h.blocked||!group.result?.annual||!price)continue;
    const key=JSON.stringify([e.h.service.toLowerCase(),price.currency]);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push({id,group,choice,known:!!group.bank||choice==='Aktivt'||!!group.identity.length&&!group.unclear});
  }
  for(const bucket of buckets.values()){
    bucket.sort((a,b)=>a.id<b.id?-1:1);
    const off=x=>{x.group.result={...x.group.result,annual:0}};
    const doubt=(x,other)=>{x.group.twin=other.group.entries[0].account;x.group.uncertainAnnual=x.group.result.annual;off(x)};
    const prices=x=>x.group.prices||new Set([x.group.result.annual]);
    const alike=x=>y=>[...prices(x)].some(n=>prices(y).has(n));
    const live=bucket.filter(x=>!inactiveChoice(x.choice)),ended=bucket.filter(x=>x.choice==='Avslutat');
    for(const x of bucket)if(inactiveChoice(x.choice))x.group.silent=true;
    // Samma nummer angivet som olika typ i två brevlådor kan vara samma avtal. Räkna ett av dem.
    const strong=[];
    for(const x of live.filter(x=>x.known)){
      const same=x.choice==='Aktivt'||x.group.bank?null:strong.find(y=>alike(x)(y)&&y.group.type&&x.group.type&&y.group.type!==x.group.type&&
        !conflicting(x.group.fields,y.group.fields,contractTypes)&&Object.values(x.group.fields).some(v=>Object.values(y.group.fields).includes(v)));
      if(same)doubt(x,same);else strong.push(x);
    }
    const anchors=[...strong,...ended];
    for(const x of live.filter(x=>!x.known)){
      const anchor=anchors.find(alike(x));
      if(anchor)doubt(x,anchor);else anchors.push(x);
    }
    for(const x of bucket)if(x.group.silent){off(x);delete x.group.silent}
  }
}
function matchPayment(h,index,normalize){
  if(h.risk||h.blocked||!h.cents||h.fee?.future||h.fee?.currency!=='SEK')return null;
  const refs=['Transaktionsnummer','Betalningsreferens','Ordernummer'].map(k=>h.fields[k]).filter(x=>x?.length>=5);
  const vendor=h.domain.split('.').at(-2);
  const options=[];
  for(let d=h.day-4;d<=h.day+4;d++){
    for(const row of index.get(d+':'+h.cents)||[]){
      const words=' '+row.k+' ';
      const has=s=>s&&words.includes(' '+normalize(s)+' ');
      const reference=refs.some(has);
      const direct=has(h.service)||(!h.processor&&vendor?.length>=4&&has(vendor));
      const via=has(h.provider);
      if(reference||direct||via&&h.proof)options.push({row,score:reference?3:direct?2:1});
    }
  }
  options.sort((a,b)=>b.score-a.score);
  if(!options.length||options[0].score===options[1]?.score)return null;
  return options[0].row;
}
function indexBank(bank){
  const index=new Map(),history=new Map();
  for(const row of bank){
    const id=row.t+':'+row.a;
    if(!index.has(id))index.set(id,[]);
    index.get(id).push(row);
    if(!history.has(row.k))history.set(row.k,[]);
    history.get(row.k).push(row);
  }
  return {index,history};
}
function matchAll(items,bank,normalize,prepared){
  const {index,history}=prepared||indexBank(bank),claimed=new Map();
  for(const e of items){
    const h=e.h;
    e.match=matchPayment(h,index,normalize);
    if(!e.match)continue;
    if(!claimed.has(e.match))claimed.set(e.match,new Set());
    claimed.get(e.match).add(JSON.stringify([h.service,contractOf(h.fields)||h.fields['Registrerad e-post']]));
  }
  for(const e of items){
    if(!e.match)continue;
    if(claimed.get(e.match).size>1){e.match=null;continue}
    const factor=e.h.fee.factor;
    e.repeated=!!factor&&history.get(e.match.k).some(row=>row!==e.match&&
      Math.abs(Math.abs(row.t-e.match.t)-365/factor)<= (factor===52?1:6)&&
      Math.abs(row.a/e.match.a-1)<0.25);
  }
}
function mayDraft(h){
  return !h.blocked&&!h.generic&&!h.risk&&!h.unresolved&&h.proof&&['Abonnemang','Provperiod','Förnyelse'].includes(h.kind);
}
function draftFields(entries,account){
  const values={},known={},conflicts=new Set();
  for(const e of entries){
    if(e.account!==account||e.h.risk||e.h.blocked)continue;
    for(const key of e.h.conflicts||[])conflicts.add(key);
    for(const [key,value] of Object.entries(e.h.fields)){
      if(Shield.unsafe(value)){conflicts.add(key);continue}
      if(known[key]&&known[key]!==value)conflicts.add(key);
      known[key]=value;
      if(mayDraft(e.h))values[key]=value;
    }
  }
  for(const key of conflicts)delete values[key];
  return values;
}

function currencyTotals(rows){
  const sums=new Map();
  for(const row of rows){
    if(row.annual>0&&!row.filtered)sums.set(row.currency,(sums.get(row.currency)||0)+row.annual);
  }
  return sums;
}

// En referens får bara peka ut en möjlig säljare i samma brevlåda.
// Den ändrar inte status eller kostnad för den okända betalningen.
function suggestMerchants(items){
  const sellers=new Map();
  function refs({h,account}){
    return ['Transaktionsnummer','Betalningsreferens','Ordernummer','Avtalsnummer','Prenumerationsnummer']
      .filter(k=>h.fields[k]?.length>=5).map(k=>JSON.stringify([account,k,h.fields[k]]));
  }
  for(const entry of items){
    const h=entry.h;
    if(h.risk||h.unresolved||(!h.aligned&&!h.processor)||(!h.proof&&!h.registration))continue;
    for(const ref of refs(entry)){
      if(!sellers.has(ref))sellers.set(ref,new Set());
      sellers.get(ref).add(h.service);
    }
  }
  for(const entry of items){
    if(!entry.h.unresolved||entry.h.risk)continue;
    const names=new Set(refs(entry).flatMap(ref=>[...(sellers.get(ref)||[])]));
    if(names.size===1)entry.hint=[...names][0];
  }
}

// Lokal avstämning. Behåll betalningsseriens egna period och belopp tillsammans.
const seriesPeriods={52:'vecka',12:'månad',4:'kvartal',1:'år'};
function canon(value){
  return String(value||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
    .replace(/\+/g,' plus ').replace(/[^a-z0-9]+/g,' ').trim();
}
function company(value){
  return canon(value).replace(/^(?:kortkop|autogiro|betalning|card purchase) /,'')
    .replace(/ (?:ab|ltd|inc|llc|se|com|net|org|io|invalid)$/,'').replace(/ /g,'');
}
// "SPOTIFY AVT-1001" är tjänsten följd av ett nummer. Har kvittot ett annat nummer av samma slag är det
// ett annat avtal, och då behålls hela texten så att de inte kopplas ihop.
function withoutNumber(text,fields){
  const plain=canon(text),tail=plain.match(/ ((?:(?:avt|avtal|ref|referens|kund|order|nr|id|abonnemang|prenumeration) )*\d{4,12})$/)?.[1];
  if(!tail)return text;
  const shape=x=>x.replace(/\d/g,'9');
  const own=[fields.Avtalsnummer,fields.Prenumerationsnummer].filter(Boolean).map(canon);
  if(own.some(x=>x!==tail&&(' '+shape(tail)).endsWith(' '+shape(x))&&!(' '+tail).endsWith(' '+x)))return text;
  return plain.slice(0,-tail.length-1);
}
function seriesId(c){
  return JSON.stringify([c.k,c.part,c.g.map(x=>[x.t,x.a,x.n])]);
}
function seriesEvidence(c,entries){
  const words=c.words||' '+canon(c.k)+' ';
  const dates=new Set(),accounts=new Set(),identities=new Set();
  let direct=false,via=false,reference=false,conflict=false,changed=false,apart=false,backed=false;
  for(const {h,account} of entries){
    if(h.risk||h.blocked||h.unresolved||h.generic)continue;
    if(h.provider==='apple'&&!h.recurring&&!h.registration)continue;
    const provider=canon(h.provider);
    const d=c.description||descriptor(c.last.n);
    const mediated=provider&&(d.provider===provider||words.includes(' '+provider+' '));
    if(d.contract&&[h.fields.Prenumerationsnummer,h.fields.Avtalsnummer].some(id=>id&&canon(id)!==canon(d.contract)))conflict=true;
    const target=company(d.seller||(mediated?words.replace(' '+provider+' ',' '):withoutNumber(c.k,h.fields)));
    const domain=h.domain.replace(/^(?:billing|info|news|mail|noreply|account|notifications)\./,'');
    const exact=[h.service,...(h.processor?[]:[domain])].some(name=>{
      const id=company(name);
      return id.length>=4&&id===target&&!/^(?:paypal|klarna|stripe|apple|google|epoch|verotel|paddle|segpay|ccbill|adyen|fastspring|2checkout|cleverbridge|xsolla|digitalriver|qliro|probiller|gmail|outlook|hotmail|payment|support)$/.test(id);
    });
    const refs=['Avtalsnummer','Prenumerationsnummer','Transaktionsnummer','Betalningsreferens','Ordernummer']
      .map(k=>canon(h.fields[k])).filter(x=>x.replace(/ /g,'').length>=5);
    const ref=refs.some(x=>c.g.some(row=>(' '+canon(row.n)+' ').includes(' '+x+' ')));
    // Användarens eget tjänstenamn identifierar betalningen på samma sätt som banktexten.
    const named=!!c.manual?.name&&company(c.manual.name)===company(h.service);
    if(!exact&&!named&&!mediated&&!ref)continue;
    direct||=exact||named;
    via||=!!mediated;
    reference||=ref;
    // Ett gemensamt nummer räcker när serien också nämner tjänsten eller har haft kvittots pris.
    const label=canon(h.service);
    if(ref&&(label.length>=4&&words.includes(' '+label+' ')||h.fee?.currency==='SEK'&&h.fee.factor===c.rate&&c.g.some(x=>x.a===h.fee.cents)))backed=true;
    accounts.add(account);
    const identity=h.fields['Registrerad e-post']||h.fields.Användarnamn;
    if(identity)identities.add(identity.toLowerCase());
    if(h.fee&&!h.fee.future){
      if(h.fee.factor&&h.fee.factor!==c.rate)conflict=true;
      const near=c.g.filter(x=>Math.abs(x.t-h.day)<=4);
      if(h.fee.currency!=='SEK'){
        const row=near.find(x=>{
          const price=x.original||originalPrice(x.n);
          return price&&price.currency===h.fee.currency&&price.cents===h.fee.cents;
        });
        if(row)dates.add(row.t);
      }
      if(h.fee.currency==='SEK'&&near.length){
        const row=near.find(x=>x.a===h.fee.cents);
        if(row)dates.add(row.t);
        else if(h.paid){
          // Samma dag men annat belopp. Var kvittots pris det närmast före eller efter i serien är det en
          // prisändring på samma avtal. Annars är det två olika betalningar tills en referens visar motsatsen.
          if(near.some(x=>{const i=c.g.indexOf(x);return [c.g[i-1],c.g[i+1]].some(y=>y?.a===h.fee.cents)}))changed=true;
          else apart=true;
        }
      }
    }
  }
  if(!direct&&!via&&!reference)return null;
  if(apart&&!reference)conflict=true;
  const ambiguous=identities.size>1||accounts.size>1&&!entries.every(e=>e.contract&&e.contract===entries[0].contract);
  const score=reference&&(direct||via||dates.size||backed)?4:dates.size>=2?3:direct&&dates.size?2:direct?1:0;
  return {score:conflict||ambiguous?0:score,reference,ambiguous,conflict,direct,changed,apart,dates:dates.size};
}
function recentSeries(c,today){
  const age=today-c.last.t;
  return age>=-1&&age<=({52:12,12:55,4:155,1:410}[c.rate]||0);
}
// Användarens val för en bankserie: 'separat', ett befintligt mejlkort eller inget.
function linkOf(c,groups){
  const link=c.manual?.link;
  return link==='separat'?link:link?.id&&groups.get(link.id)||null;
}
// Hur kortets kostnad har räknats. Texten bygger på utfallet, inte på vad som var tänkt.
function costNote(group,annual,unmatched){
  const kr=cents=>new Intl.NumberFormat('sv-SE',{style:'currency',currency:'SEK'}).format(cents/100).replace(/\s/g,' ');
  if(group.bank){
    if(!annual)return 'Ingår inte i summan. Bankserien hör till det här kortet och räknas inte heller.';
    return 'Räknas en gång · '+kr(group.result.fee.cents)+' per '+seriesPeriods[group.bank.rate]+' enligt '+
      (group.newer?'nyare kvitto än bankutdraget.':'senaste bankbetalningen.');
  }
  if(!group.overlap)return '';
  const other=unmatched.some(c=>c.countInOverview&&group.links.some(edge=>edge.c.g===c.g&&edge.c.part===c.part));
  if(annual)return other?'Räknas som eget avtal. En bankserie med annat pris räknas också, som ett separat abonnemang.':
    'Räknas som eget avtal. Bankserien räknas inte en gång till.';
  if(group.uncertainAnnual)return 'Osäker kostnad ingår inte i summan. Betalningen kan vara samma som bankserien. Välj Bekräfta om det är ett eget avtal.';
  return other?'Räknas redan via bankserien. Är betalningarna två olika abonnemang, välj Separat abonnemang på bankserien.':'Ingår inte i summan.';
}
function reconcile(items,series,today,choices){
  const groups=groupSubscriptions(items);
  const options=new Map(),claimed=new Set(),joined=new Set();
  const candidates=[...new Map(series.map(c=>[seriesId(c),c])).values()];
  for(const group of groups.values()){
    const {entries}=group;
    entries.sort(newestFirst);
    group.result=assess(entries,today);
    group.links=[];
    if(entries[0].h.blocked)continue;
    for(const c of candidates){
      const link=linkOf(c,groups);
      if(link==='separat'){
        // Användaren har sagt att betalningen är ett eget abonnemang. Då är den inget stöd för mejlkortet.
        if(entries.some(e=>e.match&&c.g.some(x=>x.t===e.match.t&&x.a===e.match.a&&x.n===e.match.n)))
          group.result=assess(entries.map(e=>({...e,match:null})),today);
        continue;
      }
      const linked=link&&link===group;
      const signal=seriesEvidence(c,entries);
      if(!signal&&!linked)continue;
      const edge={c,group,...signal,linked};
      if(linked)edge.score=9;
      // Ett uttryckligt val av abonnemang eller konto går före appens egen rangordning.
      else if(link||c.manual?.account&&!group.entries.some(e=>e.account===c.manual.account))edge.score=0;
      group.links.push(edge);
      if(!options.has(c))options.set(c,[]);
      options.get(c).push(edge);
    }
  }
  // Kort från olika brevlådor som pekar på samma serie är inte entydiga.
  for(const edges of options.values()){
    if(new Set(edges.map(e=>e.group.entries[0].account)).size<2)continue;
    for(const edge of edges)if(!edge.reference)edge.ambiguous=true;
  }
  // Ett entydigt bästa alternativ krävs i båda riktningarna. Vid lika
  // underlag lämnas kostnaden på banksidan, utan koppling till användarnamn.
  function best(edges){
    const sorted=edges.slice().sort((a,b)=>b.score-a.score||b.c.last.t-a.c.last.t);
    if(sorted[0]?.linked)return sorted[0];
    return sorted[0]?.score&&sorted[0].score!==sorted[1]?.score?sorted[0]:null;
  }
  for(const group of groups.values()){
    const edge=best(group.links);
    if(!edge||best(options.get(edge.c))!==edge)continue;
    const {c}=edge;
    const {result}=group;
    if(!canJoin(c,group.entries,today)||!c.reliable||c.old||!recentSeries(c,today)||c.state==='ended'||c.state==='hidden'||c.g.length<2||
       ['Avslutat','Provperiod'].includes(result.status))continue;
    if(!c.initial&&!c.include&&!edge.linked&&!edge.reference&&edge.dates<2&&!(edge.direct&&result.evidence?.h.proof))continue;
    if(c.initial&&!c.include)continue;
    claimed.add(c);
    group.bank=c;
    group.signal=edge;
    // Andra delserier som användaren har kopplat till samma abonnemang ingår i det.
    for(const other of group.links)if(other.linked&&other.c!==c)joined.add(other.c);
    group.links=[];
    // Senaste styrkta pris. Banken avgör, utom när ett betalt kvitto är nyare än vad utdraget täcker.
    const stated=result.price?.h,newer=!!stated?.paid&&!stated.fee.future&&stated.fee.currency==='SEK'&&
      stated.fee.factor===c.rate&&stated.day-4>(c.coverage??c.last.t);
    group.newer=newer;
    const cents=newer?stated.fee.cents:c.last.a;
    // Alla priser som avtalet har haft. En osäker kopia med ett äldre pris får inte räknas en gång till.
    group.prices=new Set([result.annual,...c.g.map(x=>x.a*c.rate)]);
    const fee={currency:'SEK',cents,factor:c.rate,label:seriesPeriods[c.rate]};
    group.result={...result,fee,annual:cents*c.rate,status:edge.linked||edge.reference||edge.dates||edge.changed?'Aktivt':'Sannolikt',
      level:'Bankserie · '+c.g.length+' betalningar'};
  }
  for(const group of groups.values()){
    if(!group.links.length)continue;
    const overlap=group.links.some(edge=>edge.linked||edge.direct||edge.reference||edge.dates||edge.changed);
    if(overlap){
      group.overlap=true;
      // En tidigare enradsträff får inte övertrumfa motstridiga serieuppgifter.
      group.result=assess(group.entries.map(e=>({...e,match:null})),today);
      group.mailAnnual=group.result.annual;
      group.result.annual=0;
    }
  }
  const countable=c=>c.countInOverview??(c.include&&c.reliable&&!c.old&&recentSeries(c,today));
  // En bankserie som passar flera styrkta avtal visar bara att minst ett av dem betalas. Den får inte
  // nolla de andra. Finns fler styrkta avtal än serier räknas avtalen och serien blir jämförelse.
  const covered=new Set(),visited=new Set(),uncertain=[];
  for(const [startId,start] of groups){
    if(!start.links?.length||visited.has(start))continue;
    const part=new Set([start]),rows=new Set(),queue=[start];visited.add(start);
    while(queue.length)for(const {c} of queue.pop().links){
      if(rows.has(c))continue;
      rows.add(c);
      for(const {group} of options.get(c))if(!visited.has(group)&&!group.bank){visited.add(group);part.add(group);queue.push(group)}
    }
    // Styrkta avtal och kort som användaren har bekräftat som egna deltar på samma villkor.
    const own=([id,g])=>g.identity.length&&!g.unclear||choices?.get(id)==='Aktivt';
    const overlapping=[...groups].filter(([id,g])=>part.has(g)&&g.overlap&&g.mailAnnual&&!inactiveChoice(choices?.get(id)));
    const known=overlapping.filter(own);
    for(const row of overlapping)if(!own(row))uncertain.push(row[1]);
    // Att bekräfta en serie säger att den är ett abonnemang, inte att den är ett till. Den räknas bara vid
    // sidan av avtalen om underlaget visar två betalningar: samma dag, tydligt olika pris och ingen
    // gemensam prishistorik eller referens. I övriga fall krävs valet Separat abonnemang.
    const separate=c=>c.manual?.kind==='Sannolikt'&&known.every(([,g])=>{
      const edge=g.links.find(x=>x.c===c);
      return !edge||edge.apart&&!edge.reference&&!edge.linked&&!c.g.some(x=>x.a*c.rate===g.mailAnnual)&&
        Math.abs(c.annual/g.mailAnnual-1)>=.25;
    });
    const counted=[...rows].filter(c=>!claimed.has(c)&&c.state!=='hidden'&&c.state!=='ended'&&countable(c)&&!separate(c));
    // Avtalen och serierna kan avse samma betalningar. Räkna därför bara den ena sidan, den som styrker
    // mest. Vid lika går banken före. Med olika valuta jämförs antalet.
    const sek=known.every(([,g])=>g.result.price?.h.fee.currency==='SEK');
    const sum=list=>list.reduce((n,x)=>n+x,0);
    if(sek?sum(known.map(([,g])=>g.mailAnnual))<=sum(counted.map(c=>c.annual)):known.length<=counted.length)continue;
    for(const [,g] of known)g.result={...g.result,annual:g.mailAnnual};
    for(const c of counted)covered.add(c);
  }
  settleCosts(groups,choices);
  for(const g of uncertain)if(!g.result.annual)g.uncertainAnnual=g.mailAnnual;
  const unmatched=candidates.filter(c=>!claimed.has(c)&&c.state!=='hidden'&&c.state!=='ended')
    .map(c=>joined.has(c)?{...c,countInOverview:false,joined:true}:covered.has(c)?{...c,countInOverview:false,covered:true}:{...c,countInOverview:countable(c)});
  return {groups,unmatched};
}

// Tid räknas från utdragets slut. Ett gammalt utdrag visar inte dagens status.
function timeline(c,today){
  const end=c.coverage??today,days=365.25/c.rate;
  const late=end-c.last.t-days;
  if(late>days*2)return 'Historisk';
  if(late>days*.65)return 'Möjligen avslutad';
  if(late>Math.max(3,days*.2))return 'Försenad';
  if(today-end>Math.min(45,days)||today<end-1)return 'Äldre utdrag';
  return 'Aktuell';
}
function originalPrice(n){
  const m=n.match(/\b(?:(USD|EUR|GBP)\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(USD|EUR|GBP))\b/i);
  return m&&{currency:(m[1]||m[4]).toUpperCase(),cents:Math.round(100*Number((m[2]||m[3]).replace(',','.')))};
}
function movement(c){
  if(c.g.length<2)return '';
  const prev=c.g[c.g.length-2],a=prev.original||originalPrice(prev.n),b=c.last.original||originalPrice(c.last.n);
  if(a&&b&&a.currency===b.currency&&a.cents!==b.cents)return b.cents>a.cents?'Högre originalpris':'Lägre originalpris';
  if(prev.a===c.last.a)return '';
  if(a||b||prev.fx||c.last.fx)return 'Möjlig valutaeffekt';
  return prev.a<c.last.a?'Möjlig prishöjning':'Lägre belopp';
}
function expenseType(k){
  for(const [re,type] of [
    [/avbetalning|delbetalning|installment/,'Avbetalning'],
    [/\b(lan|bolan|kredit|amortering|loan|credit|bolaneranta)\b/,'Lån och krediter'],
    [/forsakring|insurance/,'Försäkring'],
    [/elnat|elhandel|elavtal|elrakning|elenergi|electricity/,'Elavtal'],
    [/\b(hyra|hyran|brf|hyresavgift|bostadsratt\w*|boendekostnad|fastighetsavgift)\b/,'Boende'],
    [/fjarrvarme|sophamtning|vattenavgift|renhallning/,'Hushåll'],
    [/engangskop|one time purchase/,'Engångsköp']
  ])if(re.test(canon(k)))return type;
}
function bankKind(c,today){
  if(!c.rate)return 'Okänd';
  const phase=timeline(c,today);
  const type=expenseType(c.k);
  if(c.state==='ended')return 'Avslutat';
  if(phase==='Historisk'||phase==='Möjligen avslutad'||c.old)return 'Historisk';
  if(type)return type;
  if(c.topic==='Försäkringar')return 'Försäkring';
  if(c.include&&c.reliable&&phase==='Aktuell'&&!descriptor(c.last.n).provider)return 'Sannolikt';
  if(descriptor(c.last.n).provider&&!descriptor(c.last.n).seller&&!/subscription|abonnemang|prenumeration/i.test(c.k))return 'Okänd';
  if(c.category<2||c.include||c.reliable&&c.g.length>=5&&c.g.every(x=>x.a===c.last.a))return 'Möjligt';
  return 'Okänd';
}

function safeDescription(value){return Shield.describe(value)}
// Andra lagret i huvudfliken. Arbetarens resultat kontrolleras på nytt före lagring i minnet och visning.
function cleanHit(h){
  for(const key of ['service','provider','domain','folder'])if(typeof h[key]==='string')h[key]=Shield.describe(h[key]);
  h.fields=Object.fromEntries(Object.entries(h.fields||{}).filter(([,value])=>!Shield.unsafe(value)));
  return h;
}
// Sista lagret för text som användaren ser, redigerar eller kopierar. Samma kontroll för alla utkast.
function checkText(text){return Shield.check(text)}
function safeText(text){return Shield.check(text).text}
const nearMail=h=>'in:anywhere from:'+h.domain+' after:'+new Date((h.day-1)*86400000).toISOString().slice(0,10).replaceAll('-','/')+
  ' before:'+new Date((h.day+2)*86400000).toISOString().slice(0,10).replaceAll('-','/');
// Bara ett uttryckligt val får följa med till bankminnet. Kontokopplingen följer aldrig med.
function persistedChoice(value){
  return value?.persist===true?{name:value.name,kind:value.kind}:undefined;
}
function descriptor(raw){
  const n=safeDescription(raw);
  const known=n.match(/\b(cc\s?bill|verotel|vtsup|epoch|segpay|apple|itunes|google|paypal|klarna|stripe|paddle|adyen|fast\s?spring|fstspring|fsprg|2checkout|2co\.com|cleverbridge|xsolla|digital\s?river|qliro|probiller)\b/i);
  const provider=known?known[0].toLowerCase().replace(/\s/g,'').replace('vtsup','verotel').replace('itunes','apple').replace(/^(fsprg|fstspring)$/,'fastspring').replace('2co.com','2checkout'):
    /(?:processor|betalningsförmedlare|processed by)\s*[:= ]/i.test(n)?'okänd förmedlare':'';
  const fields={};
  const parts=n.replace(/\b(order|transaction|transaktion|ref|subscription|avtal|prenumeration|contract)(?:nummer|nr| id)?\s*[:=#-]\s*([a-z0-9-]{4,40})\b/gi,(_,label,id)=>{
    fields[label.toLowerCase()]=id;return ' ';
  });
  const site=parts.match(/\b[a-z0-9-]+\.(?:se|com|net|org|io|co|invalid)\b/i)?.[0]||'';
  const seller=parts.match(/(?:seller|merchant|säljare|produkt|product|service|tjänst)\s*[:=]\s*([\p{L}\d +.-]{2,45})/iu)?.[1]?.trim()||'';
  const hint=known?parts.slice(known.index+known[0].length).replace(/^(?:\.com(?:\/bill)?|\.net)?\s*[*: ]*/i,'').trim():'';
  return {provider,site,seller,hint,fields,contract:fields.contract||fields.avtal||fields.subscription||fields.prenumeration||'',parts};
}

function related(c,h){
  const d=descriptor(c.last.n);
  const signal=seriesEvidence(c,[{h:{...h,risk:false,blocked:false,unresolved:false,generic:false},account:''}]);
  if(signal?.reference||signal?.direct||signal?.dates)return true;
  const text=canon([h.provider,h.service,h.domain,...Object.values(h.fields)].join(' '));
  const names=[c.manual?.name,d.seller,d.hint,d.provider?'':d.site,d.provider?'':c.k].map(canon).filter(x=>x.length>=4);
  if(signal?.via&&(!d.seller&&!d.hint||h.registration||h.event==='Avslut'))return true;
  if(names.some(x=>(' '+text+' ').includes(' '+x+' ')))return true;
  return c.g.some(x=>{
    const f=x.original||originalPrice(x.n);
    return Math.abs(x.t-h.day)<=4&&h.fee&&
      (h.fee.currency==='SEK'&&x.a===h.fee.cents||f&&f.currency===h.fee.currency&&f.cents===h.fee.cents);
  });
}

function bankDraft(c){
  if(!c.eligible||!c.manual?.name||company(c.manual.name)===company(descriptor(c.last.n).provider)||c.manual.kind!=='Sannolikt'||expenseType(c.k)||c.old||c.g.length<2)return '';
  return cancellationText(c.manual.name,{});
}

function applyReview(c,manual,today){
  const item={...c,manual,description:descriptor(c.last.n),words:' '+canon(c.k)+' '};
  const automatic=bankKind(c,today);
  const kind=manual?.kind||(manual?.link?'Sannolikt':automatic);
  const eligible=!expenseType(c.k)&&c.topic!=='Försäkringar'&&!c.old&&timeline(c,today)==='Aktuell'&&c.reliable&&recentSeries(c,today);
  item.kind=kind;
  item.eligible=eligible;
  item.countInOverview=eligible&&kind==='Sannolikt';
  return item;
}
function canJoin(c,entries,today){
  if(c.coverage==null)return true;
  if(!c.eligible||!['Sannolikt','Möjligt','Okänd'].includes(c.kind))return false;
  const m=c.manual;
  // En uttrycklig koppling till just det här abonnemanget behöver inget stöd av konto eller namn.
  if(m?.link&&m.link!=='separat'&&m.link.accounts?.some(x=>entries.some(e=>e.account===x)))return timeline(c,today)==='Aktuell';
  if(m?.account&&!entries.some(e=>e.account===m.account))return false;
  if(m?.name&&entries.every(e=>company(e.h.service)!==company(m.name)))return false;
  return timeline(c,today)==='Aktuell';
}
