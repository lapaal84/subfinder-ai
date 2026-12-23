'use strict';
// En separat worker per konto. Inga bankrader passerar detta gränssnitt.
const GMAIL='https://gmail.googleapis.com/gmail/v1/users/me';
const GRAPH='https://graph.microsoft.com/v1.0/me';
const REVOKE='https://oauth2.googleapis.com/revoke';
const TOKEN='https://login.microsoftonline.com/common/oauth2/v2.0/token';
const scopes='https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read';
const fail=message=>{throw new Error(message)};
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
// Bara kostnad och löpnummer går till den gemensamma kön i huvudfliken.
let ticket=0;
const waiting=new Map();
function permit(cost,signal){
  signal.throwIfAborted();
  const id=++ticket;
  return new Promise((resolve,reject)=>{
    const stop=()=>{
      waiting.delete(id);
      postMessage({type:'release',id});
      reject(signal.reason);
    };
    signal.addEventListener('abort',stop,{once:true});
    waiting.set(id,()=>{signal.removeEventListener('abort',stop);waiting.delete(id);resolve(id)});
    postMessage({type:'enqueue',cost,id,parallel:!!job?.parallel});
  });
}
function quotaUnits(u){
  if(u.origin!=='https://gmail.googleapis.com')return 0;
  if(u.pathname.endsWith('/history'))return 2;
  if(u.pathname.endsWith('/messages'))return 5;
  if(u.pathname.includes('/messages/'))return ['metadata','minimal'].includes(u.searchParams.get('format'))?20:60;
  return 1;
}
function retryPolicy(status,error,header,attempt){
  const reasons=[error?.status,error?.message,...(error?.errors||[]).map(x=>x.reason)].join(' ');
  const limited=status===429||status===403&&
    /rate.?limit|quota|resource_exhausted|daily.?limit|too many requests/i.test(reasons);
  if(!limited&&![500,502,503,504].includes(status))return null;
  const retry=header?(Number.isFinite(+header)?Number(header)*1000:Date.parse(header)-Date.now()):0;
  const backoff=Math.min(64000,1000*2**attempt)+Math.random()*800;
  const delay=Math.max(retry||0,backoff);
  return {delay:Math.ceil(delay),limited,project:limited&&
    !/user.?rate|per user/i.test(reasons)&&/rateLimitExceeded|per project|dailyLimitExceeded/i.test(reasons)};
}
// Endast kända direktiv från lyckade svar. Skicka aldrig URL, ID eller råa huvuden.
const cachePolicy=new Map();
function inspectCachePolicy(u,response){
  if(u.origin!=='https://gmail.googleapis.com'||!response.headers?.get)return;
  const method=u.pathname.includes('/messages/')?'messages.get':
    u.pathname.endsWith('/messages')?'messages.list':
    u.pathname.endsWith('/profile')?'getProfile':
    u.pathname.endsWith('/history')?'history.list':'labels.list';
  const header=response.headers.get('Cache-Control');
  const flags=(header||'').toLowerCase().split(',').map(x=>x.trim())
    .filter(x=>/^(?:no-store|no-cache|private|public|must-revalidate|max-age=\d{1,10})$/.test(x));
  const value=flags.join(', ')||(header?'övriga direktiv':'saknas eller ej synligt');
  if(cachePolicy.get(method)===value)return;
  cachePolicy.set(method,value);
  postMessage({type:'cache-policy',method,value});
}
async function request(account,url,signal,options={}){
  const u=new URL(url);
  const base=account.provider==='gmail'?GMAIL:GRAPH;
  if(options.body ? url!==TOKEN||account.provider!=='ms' :
     !(u.href===base||u.href.startsWith(base+'/')||u.href.startsWith(base+'?')) )
    fail('address');
  for(let attempt=0;;attempt++){
    if(!options.body && Date.now()>=account.expires)fail('expired');
    const queued=Date.now();
    const id=await permit(quotaUnits(u),signal);
    const sent=Date.now();
    if(job){job.wait+=sent-queued;if(u.pathname.includes('/messages/'))job.spent+=quotaUnits(u)}
    const release={type:'release',id};
    // Även en hängande anslutning måste lämna tillbaka den gemensamma platsen.
    const network=new AbortController();
    const abort=()=>network.abort();
    signal.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,45000);
    try{
      signal.throwIfAborted();
      if(!options.body&&Date.now()>=account.expires)fail('expired');
      const response=await fetch(u,{...options,signal:network.signal,cache:'no-store',credentials:'omit',
        redirect:'error',referrerPolicy:'no-referrer',headers:options.body?{}:{
          Authorization:'Bearer '+account.token,
          ...(account.provider==='ms'?{Prefer:'outlook.body-content-type="text"'}:{})
        }});
      if(response.ok){
        inspectCachePolicy(u,response);
        const result=await response.json();
        release.success=true;
        return result;
      }
      if(response.status===401){
        // Google skiljer inte utgången från återkallad åtkomst i svaret. Klockan gör det delvis.
        account.early=Date.now()<account.expires-120000;
        fail('expired');
      }
      if(response.status===404)fail('missing');
      const error=await response.json().catch(()=>({}));
      if(response.status===403&&/daily.?limit/i.test(JSON.stringify(error))){
        release.project=true;release.delay=60000;fail('daily');
      }
      const policy=retryPolicy(response.status,error.error,response.headers.get('Retry-After'),attempt);
      if(!policy||options.body)fail(response.status===403?'permission':'api');
      release.delay=policy.delay;
      release.project=account.provider==='gmail'&&policy.project;
      const until=Date.now()+policy.delay;
      postMessage({type:'backoff',until,limited:policy.limited,...stats()});
      if(attempt>=5||policy.delay>120000)fail(policy.limited?'quota':'api');
      // Nästa försök går sist i kön. Andra konton slipper vänta på detta konto.
    }catch(error){
      if(!signal.aborted&&(network.signal.aborted||error.name==='TypeError'))release.network=true;
      throw error;
    }finally{
      if(job)job.network+=Date.now()-sent;
      clearTimeout(timeout);
      signal.removeEventListener('abort',abort);
      postMessage(release);
    }
  }
}

// Ingen HTML-tolk eller DOM. Extrahera text utan att ladda resurser.
// Alla steg är linjära i textens längd. Avsändaren styr innehållet.
const entities={nbsp:' ',amp:'&',quot:'"',apos:"'",lt:' ',gt:' ',aring:'å',auml:'ä',ouml:'ö',Aring:'Å',Auml:'Ä',Ouml:'Ö',
  eacute:'é',Eacute:'É',egrave:'è',uuml:'ü',Uuml:'Ü',oslash:'ø',Oslash:'Ø',aelig:'æ',AElig:'Æ',szlig:'ß',
  euro:'€',pound:'£',copy:'©',reg:'®',trade:'™',hellip:'…',middot:'·',bull:'·',ndash:'–',mdash:'–',minus:'-',
  rsquo:"'",lsquo:"'",rdquo:'"',ldquo:'"',shy:'',zwnj:'',zwj:'',ensp:' ',emsp:' ',thinsp:' '};
function dropComments(s){
  let out='',at=0;
  for(;;){
    const from=s.indexOf('<!--',at);
    if(from<0)return out+s.slice(at);
    out+=s.slice(at,from)+' ';
    const end=s.indexOf('-->',from+4);
    if(end<0)return out;
    at=end+3;
  }
}
function plain(html){
  return dropComments(html.slice(0,200000)).split(/<\/?(?:script|style)\b[^<>]{0,2048}>/i)
    .filter((_,i)=>i%2===0).join(' ')
    // Korta blanksteg först. Annars blir sökningen runt celler kvadratisk.
    .replace(/\s{2,}/g,m=>m.includes('\n')?'\n':' ')
    .replace(/:?\s?<\/t[hd]>\s?<t[hd]\b[^<>]{0,200}>/gi,': ')
    .replace(/<(?:br\b[^<>]{0,80}|\/(?:div|p|tr|li|h[1-6]|table))>/gi,'\n')
    .replace(/<[^<>]{0,2048}>/g,' ')
    .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi,(all,dec,hex,name)=>{
      if(name)return Object.hasOwn(entities,name)?entities[name]:all;
      const code=dec?Number(dec):parseInt(hex,16);
      return code<32||code===60||code===62||code>0x10ffff||code>=0xd800&&code<=0xdfff?' ':String.fromCodePoint(code);
    });
}
// Gmail uppger normalt UTF-8. Faller tillbaka på angiven teckenkodning ur en fast lista.
function decodeText(bytes,headers){
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes,{stream:true})}catch{}
  const type=headers?.find(h=>h.name.toLowerCase()==='content-type')?.value||'';
  const charset=type.match(/charset\s?=\s?"?([a-z0-9-]{3,20})/i)?.[1].toLowerCase();
  return new TextDecoder(['iso-8859-2','iso-8859-15','windows-1250','windows-1251','koi8-r'].includes(charset)?charset:'windows-1252').decode(bytes);
}
// Behåll början och slutet av långa texter. Kvittouppgifter ligger ofta sist.
function clip(text,limit){
  if(text.length<=limit)return text;
  const tail=Math.floor(limit/4);
  return text.slice(0,limit-tail-1)+'\n'+text.slice(-tail);
}
// En faktisk bilaga har filnamn eller anger det själv. Attachment-ID räcker inte, eftersom
// Gmail även lagrar långa meddelandetexter separat.
const isAttachment=part=>!!part.filename||!!part.headers?.some(h=>
  h.name.toLowerCase()==='content-disposition'&&/^\s*attachment/i.test(h.value));
const readable=type=>['text/plain','text/html'].includes(type);
// flags.limited: allt innehåll är inte läst. flags.missing: en textdel saknas helt i svaret.
function gmailBody(part,depth=0,flags={}){
  flags.left??=480000;
  if(depth>12||flags.left<=0){flags.limited=true;return ''}
  if(isAttachment(part))return '';
  if(part.mimeType?.startsWith('multipart/')){
    if(part.parts?.length>100)flags.limited=true;
    const parts=(part.parts||[]).slice(0,100);
    const cap=text=>{if(text.length>100000)flags.limited=true;return clip(text,100000)};
    if(part.mimeType==='multipart/alternative'){
      // Alternativen visar samma innehåll. Det räcker att ett av dem är fullständigt läst.
      // En kort textversion är ofta bara en hänvisning till HTML-versionen.
      const plainFirst=parts.filter(p=>p.mimeType==='text/plain').concat(parts.filter(p=>p.mimeType!=='text/plain'));
      const texts=[],seen={};
      for(const p of plainFirst){
        const own={left:flags.left},body=gmailBody(p,depth+1,own);
        flags.left=own.left;flags.links||=own.links;flags.unsupported||=own.unsupported;
        if(body.trim().length>=160&&!own.limited)return cap(body);
        seen.limited||=own.limited;seen.missing||=own.missing;
        texts.push(body);
      }
      if(seen.limited)flags.limited=true;
      if(seen.missing)flags.missing=true;
      return cap(texts.join('\n'));
    }
    return cap(parts.map(p=>gmailBody(p,depth+1,flags)).join('\n'));
  }
  if(!readable(part.mimeType)){
    // Andra textformat, till exempel kalenderinbjudningar, tolkas inte. Märk skillnaden mot ett tomt mejl.
    if(/^text\//i.test(part.mimeType||'')&&(Number(part.body?.size)>0||part.body?.data))flags.unsupported=true;
    return '';
  }
  const size=Number(part.body?.size)||0;
  if(!part.body?.data||part.body.attachmentId){
    // Hämta inte texten separat. Markera i stället att den inte är läst.
    if(size>0||part.body?.attachmentId)flags.limited=flags.missing=true;
    return '';
  }
  if(part.body.data.length>240000)flags.limited=true;
  const data=part.body.data.slice(0,240000).replace(/-/g,'+').replace(/_/g,'/');
  flags.left-=data.length;
  const binary=atob(data),bytes=new Uint8Array(binary.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
  // Gmail anger den avkodade delens storlek i byte. Varje saknad byte betyder att något inte är läst.
  // Större innehåll än angivet är inget tecken på förlust.
  if(size>bytes.length)flags.limited=true;
  const raw=decodeText(bytes,part.headers);
  if(part.mimeType==='text/html'&&/<a\b/i.test(raw))flags.links=true;
  return part.mimeType==='text/html'?plain(raw):raw;
}
const unreadStates=['förhandsvisning','otillgänglig','format stöds inte'];
// Vad analysen faktiskt bygger på. Bara fulltext och ett tomt mejl är fullständigt granskade.
function contentState(body,snippet,flags){
  if(body.trim())return flags.limited?'avkortad':'fulltext';
  if(snippet.trim())return 'förhandsvisning';
  return flags.limited||flags.incomplete?'otillgänglig':flags.unsupported?'format stöds inte':'tom';
}

const labels={INBOX:'Inkorg',SPAM:'Skräppost',TRASH:'Papperskorg',SENT:'Skickat',
  CATEGORY_PROMOTIONS:'Kampanjer'};
// Gmail söker på hela ord. Vanliga svenska sammansättningar måste därför anges separat.
const wideWords='subscription subscriptions subscribe subscribed membership member recurring renewal renewals renewed renews receipt receipts invoice invoices trial '+
  'billing billed charged cancellation cancelled canceled "price increase" "price change" "new price" "payment processed" "payment received" "order confirmation" '+
  '"welcome to" "next billing" "cancellation confirmation" "thank you for subscribing" '+
  'abonnemang abonnemanget abonnemangs prenumeration prenumerationen prenumerationer medlemskap medlemskapet medlemsavgift månadsabonnemang årsabonnemang mobilabonnemang '+
  'förnyelse förnyas förnyats förnyat kvitto kvittot kvittens faktura fakturan fakturor provperiod provperioden gratisperiod uppsägning uppsägningen uppsagd '+
  'prishöjning prisändring "nytt pris" månadsavgift årsavgift månadsbetalning autogiro debitering debiterat debiterats "betalning mottagen" "tack för din betalning" '+
  'betalningsbekräftelse orderbekräftelse avtalsbekräftelse "sagts upp" "välkommen till" segpay epoch verotel ccbill paddle fastspring';
// Domäner med mycket övrig post (Apple, Google, Microsoft, Amazon, GitHub) fångas av orden.
const wideSenders=()=>brands.map(([,host])=>host)
  .filter(host=>!['apple.com','youtube.com','microsoft.com','amazon.com','github.com'].includes(host)).map(host=>'from:'+host).join(' ');
const targeted=()=>'{'+wideWords+' '+wideSenders()+'}';
// Delar av ord räcker här. Används på ämnesrad och förhandstext i tvåstegsläget.
const clue=/abonnem|prenumer|medlem|subscri|member|renew|förny|receipt|kvitt|invoice|faktur|betal|payment|\bpaid\b|charge|debiter|dragits|billing|autogiro|\btrial\b|provperiod|prova (?:på|gratis)|uppsäg|sagts upp|avslut|cancel|avtal|contract|avgift|\bfee\b|prishöj|prisänd|\bprice\b|\bpris(?:et|er)?\b|\bplan\b|premium|\border|beställ|köp|purchase|transa[kc]tion|licen[sc]|välkommen|welcome|konto|account|\d\s?(?:kr|sek|eur|usd|gbp|€)(?:\W|$)|[€$£]\s?\d/i;
// Endast fasta termer får bli Gmail-frågor. Inga bankfält interpoleras.
const summaries=new Map();
// Mejl där bara rubrik och förhandstext granskats. Räknas aldrig som fullständig analys.
// Domänen sparas så att bortvalet kan omprövas när ny kunskap tillkommer.
const screened=new Map();
// Mejl utan träff där bara en del av innehållet kunde analyseras.
// Värdet anger om fulltexten saknades helt (true) eller bara var avkortad.
const limited=new Map();
// Domäner med verkliga träffar i den här sessionen.
const trusted=new Set();
const learn=hit=>{if(hit&&!hit.blocked&&!hit.risk&&hit.domain)trusted.add(hit.domain)};
function hunterQuery(names){
  const allowed='ccbill verotel vtsup epoch segpay apple google paypal klarna stripe paddle adyen fastspring '+
    '2checkout cleverbridge xsolla digitalriver qliro probiller';
  const list=allowed.split(' ');
  const terms=list.filter(n=>names.includes(n)||n==='vtsup'&&names.includes('verotel'));
  const keywords='{subscription membership "payment receipt" "billing confirmation" welcome "account registration" "order confirmation" "recurring payment" "transaction ID" "cancellation confirmation" renewal cancelled prenumeration abonnemang medlemskap betalningsbekräftelse registrering kvitto uppsägning välkommen förnyelse receipt invoice}';
  return terms.length&&!names.some(n=>!list.includes(n))?'{'+terms.join(' ')+'} '+keywords:keywords;
}
function checkCursor(job,url){
  if(job.urls.has(url))fail('pagination');
}
// Varje worker ägs av ett konto. Ändrade etiketter kan ändra risknivån.
// Lista alltid om urvalet. Återanvänd bara fullständiga, oförändrade analyser.
async function changes(a,signal,task){
  if(!a.history||!summaries.size&&!screened.size)return;
  const params=new URLSearchParams({startHistoryId:a.history,maxResults:500,
    fields:'nextPageToken,historyId,history(messages/id,messagesDeleted/message/id,messagesAdded/message/id,labelsAdded/message/id,labelsRemoved/message/id)'});
  const pages=new Set();
  try{
    for(;;){
      const page=await request(a,GMAIL+'/history?'+params,signal);
      const deleted=new Set();
      for(const row of page.history||[]){
        for(const {message} of row.messagesDeleted||[])deleted.add(String(message.id));
        for(const m of row.messages||[])deleted.add(String(m.id));
        for(const field of ['messagesAdded','labelsAdded','labelsRemoved'])
          for(const change of row[field]||[])deleted.add(String(change.message.id));
      }
      for(const id of deleted){summaries.delete(id);screened.delete(id);limited.delete(id)}
      if(deleted.size)postMessage({type:'deleted',ids:[...deleted]});
      if(!page.nextPageToken){task.nextHistory=page.historyId||a.history;return}
      if(pages.has(page.nextPageToken))fail('pagination');
      pages.add(page.nextPageToken);params.set('pageToken',page.nextPageToken);
    }
  }catch(e){
    if(e.message!=='missing')throw e;
    summaries.clear();screened.clear();limited.clear();trusted.clear();
    postMessage({type:'invalidate'});
    task.nextHistory=(await request(a,GMAIL+'/profile',signal)).historyId;
  }
}
function listUrl(job,terms){
  const query=[];
  if(job.from)query.push('after:'+Math.floor((job.from-1000)/1000));
  query.push('in:anywhere','-in:drafts',...terms);
  return GMAIL+'/messages?'+new URLSearchParams({includeSpamTrash:'true',maxResults:'500',q:query.join(' '),
    fields:'messages/id,nextPageToken,resultSizeEstimate'});
}
const headerOf=(m,name)=>m.payload?.headers?.find(h=>h.name.toLowerCase()===name)?.value||'';
// Läs ett helt mejl eller återanvänd en fullständig analys från samma session.
async function readFull(a,job,id,signal,visit,progress){
  if(!job.force&&summaries.has(id)){
    const hit=summaries.get(id);
    if(hit&&hit.time>=job.from)postMessage({type:'hit',hit,cached:true});
    if(!hit||hit.time>=job.from){job.count++;job.reused++;if(hit?.limited){job.limited++;if(unreadStates.includes(hit.content))job.unread++}}
    job.seen.add(id);
    if(job.reused%100===0){
      progress();
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    return;
  }
  if(!job.force&&limited.has(id)){
    // Samma gränser gäller vid ny läsning. Återanvänd bedömningen men fortsätt varna.
    job.count++;job.reused++;job.limited++;if(limited.get(id))job.unread++;
    job.seen.add(id);
    return;
  }
  let m;
  try{
    m=await request(a,GMAIL+'/messages/'+encodeURIComponent(id)+'?format=full&fields=internalDate,labelIds,snippet,payload',signal);
  }catch(e){if(e.message!=='missing')throw e;job.skipped++}
  if(m){
    const ids=m.labelIds||[];
    if(!ids.includes('DRAFT')&&+m.internalDate>=job.from){
      const header=name=>headerOf(m,name);
      const folders=ids.filter(id=>labels[id]||id.startsWith('Label_')).map(id=>labels[id]||a.labels.get(id)||id);
      if(!ids.some(id=>['INBOX','SPAM','TRASH','SENT'].includes(id)))folders.unshift('Arkiv');
      let body='';
      const flags={};
      try{body=gmailBody(m.payload,0,flags)}catch{job.skipped++;flags.incomplete=true}
      const snippet=m.snippet||'',content=contentState(body,snippet,flags);
      visit({incomplete:flags.incomplete,content,limited:!['fulltext','tom'].includes(content),gmailId:id,links:flags.links,date:+m.internalDate,subject:header('subject'),sender:header('from'),body:body.trim()?body:snippet,
        folder:folders.join(' / '),risk:ids.some(id=>['SPAM','TRASH','SENT'].includes(id))||
        /(?:dmarc|spf|dkim)=(?:fail|softfail)/i.test(header('authentication-results'))});
    }
  }
  job.seen.add(id);
}
const relevantDomain=domain=>!domain||trusted.has(domain)||processorHost(domain)||
  brands.some(([,host])=>domain===host||domain.endsWith('.'+host));
// Vid minsta tvekan läses hela mejlet. Saknad förhandstext räcker som skäl.
function worthReading(m,job){
  if(typeof m.snippet!=='string'||m.snippet.trim().length<12)return true;
  if(relevantDomain(domainOf(headerOf(m,'from'))))return true;
  return clue.test(Shield.tidy(headerOf(m,'subject').slice(0,512)+'\n'+m.snippet.slice(0,1000)));
}
async function screen(a,job,id,signal,visit,progress){
  if(!job.force&&(summaries.has(id)||limited.has(id)||screened.has(id)&&relevantDomain(screened.get(id)))||job.direct)return readFull(a,job,id,signal,visit,progress);
  if(!job.force&&screened.has(id)){
    job.dropped.set(id,screened.get(id));
    job.seen.add(id);job.count++;job.reused++;job.screened++;
    if(job.reused%100===0){progress();await new Promise(resolve=>setTimeout(resolve,0))}
    return;
  }
  let m;
  try{
    m=await request(a,GMAIL+'/messages/'+encodeURIComponent(id)+'?format=metadata&metadataHeaders=Subject&metadataHeaders=From&fields=internalDate,labelIds,snippet,payload/headers',signal);
  }catch(e){if(e.message!=='missing')throw e;job.skipped++;job.seen.add(id);return}
  if((m.labelIds||[]).includes('DRAFT')||+m.internalDate<job.from){job.seen.add(id);return}
  job.tried++;
  if(worthReading(m,job)){
    // Över två tredjedelar i steg två kostar mer kvot än att läsa allt direkt.
    if(++job.worth>job.tried*2/3&&job.tried>=60)job.direct=true;
    return readFull(a,job,id,signal,visit,progress);
  }
  const domain=domainOf(headerOf(m,'from'));
  screened.set(id,domain);job.dropped.set(id,domain);
  job.seen.add(id);job.count++;job.screened++;
  if(job.count%20===0)progress();
}
// Vid avbrott är seen facit, även om senare svar levererades före ett tidigare.
async function lanes(job,ids,width,signal,read){
  const batch=new AbortController();
  const stop=()=>batch.abort();
  signal.throwIfAborted();
  signal.addEventListener('abort',stop,{once:true});
  let failure,next=0;
  const reserved=new Set();
  async function lane(){
    while(!batch.signal.aborted&&next<ids.length){
      const id=ids[next++];
      if(job.seen.has(id)||reserved.has(id))continue;
      reserved.add(id);
      try{await read(id,batch.signal)}
      catch(e){failure??=e;stop();return}
    }
  }
  try{
    await Promise.all(Array.from({length:Math.min(width,8)},lane));
    if(failure||signal.aborted)throw failure||signal.reason;
  }finally{signal.removeEventListener('abort',stop)}
}
// Tvåstegsläget. Hela listan ger exakt antal. Gmails egen textsökning pekar ut
// möjliga träffar, som läses först. Övriga granskas via ämnesrad, avsändare och förhandstext.
async function planned(a,job,signal,visit,progress){
  if(!job.plan){
    await changes(a,signal,job);
    job.plan={step:0,all:new Set(),wide:new Set(),url:'',first:[],rest:[]};
  }
  const plan=job.plan;
  if(!a.labels)a.labels=new Map((await request(a,GMAIL+'/labels',signal)).labels.map(l=>[l.id,l.name]));
  while(plan.step<2){
    plan.url||=listUrl(job,plan.step?[targeted()]:[]);
    checkCursor(job,plan.url);
    const page=await request(a,plan.url,signal);
    job.urls.add(plan.url);
    for(const {id} of page.messages||[]){plan.all.add(String(id));if(plan.step)plan.wide.add(String(id))}
    if(job.urls.size===1)job.estimate=page.resultSizeEstimate;
    job.found=plan.all.size;
    if(page.nextPageToken){
      const url=new URL(plan.url);url.searchParams.set('pageToken',page.nextPageToken);plan.url=url.href;
    }else{plan.step++;plan.url=''}
    progress();
  }
  if(plan.step===2){
    for(const id of plan.all)(plan.wide.has(id)?plan.first:plan.rest).push(id);
    plan.all.clear();plan.wide.clear();
    job.exact=true;plan.step=3;progress();
  }
  if(plan.again)await lanes(job,plan.again,job.parallel,signal,(id,s)=>readFull(a,job,id,s,visit,progress));
  await lanes(job,plan.first,job.parallel,signal,(id,s)=>readFull(a,job,id,s,visit,progress));
  await lanes(job,plan.rest,job.parallel*2,signal,(id,s)=>screen(a,job,id,s,visit,progress));
  // En träff sent i körningen kan ge skäl att läsa tidigare bortval från samma domän.
  for(;;){
    const again=[...job.dropped].filter(([,domain])=>relevantDomain(domain)).map(([id])=>id);
    if(!again.length)break;
    for(const id of again){
      job.dropped.delete(id);screened.delete(id);
      job.seen.delete(id);job.count--;job.screened--;
      plan.again??=[];plan.again.push(id);
    }
    await lanes(job,plan.again,job.parallel,signal,(id,s)=>readFull(a,job,id,s,visit,progress));
  }
}
async function gmail(a,job,signal,visit,progress){
  if(job.mode==='smart')return planned(a,job,signal,visit,progress);
  if(!job.url)await changes(a,signal,job);
  if(!a.labels)a.labels=new Map((await request(a,GMAIL+'/labels',signal)).labels.map(l=>[l.id,l.name]));
  if(!job.url)job.url=listUrl(job,job.mode==='deep'?[hunterQuery(job.providers)]:job.mode==='fast'?[targeted()]:[]);
  while(job.url){
    if(!job.page){
      checkCursor(job,job.url);
      const page=await request(a,job.url,signal);
      job.urls.add(job.url);
      job.page=[...new Set((page.messages||[]).map(x=>String(x.id)))].filter(id=>!job.seen.has(id));
      job.found=job.seen.size+job.page.length;
      job.exact=!page.nextPageToken;
      job.next=page.nextPageToken;
      if(job.urls.size===1)job.estimate=page.resultSizeEstimate;
      progress();
    }
    // Behåll sidan tills alla ID:n är klara.
    await lanes(job,job.page,job.parallel,signal,(id,s)=>readFull(a,job,id,s,visit,progress));
    if(!job.next)break;
    const url=new URL(job.url);
    url.searchParams.set('pageToken',job.next);
    job.url=url.href;
    job.page=null;
  }
}

function graphTasks(){
  const url=GRAPH+'/mailFolders';
  return [{kind:'folders',url:url+'?includeHiddenFolders=true&$select=id,displayName,childFolderCount&$top=100',path:''},
    ...['junkemail','deleteditems','sentitems','drafts'].map(key=>({kind:'system',key,
      url:url+'/'+key+'?$select=id,displayName,childFolderCount'}))];
}
async function graph(a,job,signal,visit,progress){
  // Spara bara nästa sidlänk och mappkön. En hel Graph-sida behandlas synkront.
  const systemNames={junkemail:'Skräppost',deleteditems:'Papperskorg',sentitems:'Skickat',drafts:'Utkast'};
  if(!job.tasks){
    job.tasks=graphTasks();job.special=new Map();job.folders=new Set();
  }
  const tasks=job.tasks;
  while(tasks.length){
    const task=tasks[tasks.length-1];
    if(task.kind==='folder'){
      tasks.pop();
      const {f,path,risk}=task;
      if(job.folders.has(f.id))continue;
      job.folders.add(f.id);
      const system=job.special.get(f.id);
      const folder=path+(systemNames[system]||f.displayName);
      const unsafe=risk||!!system;
      const url=GRAPH+'/mailFolders/'+encodeURIComponent(f.id);
      if(f.childFolderCount)tasks.push({kind:'folders',path:folder+' / ',risk:unsafe,
        url:url+'/childFolders?includeHiddenFolders=true&$select=id,displayName,childFolderCount&$top=100'});
      if(system!=='drafts'){
        const params=new URLSearchParams({'$select':'id,subject,from,receivedDateTime,isDraft,'+
          (job.mode==='fast'?'bodyPreview':'body'),'$top':job.mode==='fast'?'100':'25'});
        if(job.from)params.set('$filter','receivedDateTime ge '+new Date(job.from).toISOString());
        tasks.push({kind:'messages',folder,risk:unsafe,url:url+'/messages?'+params});
      }
      continue;
    }
    checkCursor(job,task.url);
    let page;
    try{page=await request(a,task.url,signal)}
    catch(e){
      if(e.message!=='missing')throw e;
      job.skipped++;tasks.pop();continue;
    }
    tasks.pop();job.urls.add(task.url);
    if(task.kind==='system'){
      job.special.set(page.id,task.key);
      // Lägg reservmappar underst så att alla system-ID:n blir kända först.
      tasks.unshift({kind:'folder',f:page,path:''});
    }else{
      const next=page['@odata.nextLink'];
      if(next)tasks.push({...task,url:next});
      if(task.kind==='folders'){
        for(const f of page.value)tasks.push({kind:'folder',f,path:task.path,risk:task.risk});
      }else{
        for(const m of page.value){
          if(m.isDraft||Date.parse(m.receivedDateTime)<job.from||m.id&&job.seen.has(m.id))continue;
          const body=m.body?.content||'';
          visit({...(job.mode==='fast'?{content:'förhandsvisning',limited:true}:{}),date:Date.parse(m.receivedDateTime),subject:m.subject||'',
            sender:m.from?.emailAddress?.address||'',folder:task.folder,risk:task.risk,
            body:job.mode==='fast'?m.bodyPreview||'':m.body?.contentType?.toLowerCase()==='html'?plain(body):body});
          if(m.id)job.seen.add(m.id);
        }
      }
    }
    progress();
  }
}
// Endast leverantörer som har en officiell, implementerad adapter kan väljas.
const adapters={
  gmail:{scan:gmail,identity:async(a,s)=>{
    const profile=await request(a,GMAIL+'/profile',s);
    a.history=profile.historyId;
    return profile.emailAddress;
  }},
  ms:{scan:graph,identity:async(a,s)=>{
    const me=await request(a,GRAPH+'?$select=mail,userPrincipalName',s);
    return me.mail||me.userPrincipalName;
  }}
};

function signals(text){
  const monthly=/månads(?:vis|avgift|betalning|abonnemang)|per månad|\/mån|monthly|per month|\/month/i.test(text);
  const annual=/års(?:vis|avgift|betalning|abonnemang|prenumeration)|per år|\/år|annually|annual\b|yearly|per year|\/year/i.test(text);
  const period=annual===monthly?0:annual?12:1;
  const upcoming=text.match(/(?:förnyas|nästa (?:debitering|betalning|förnyelse)|renews?|next (?:billing|payment|renewal)|trial ends|provperioden (?:slutar|upphör|löper ut))[^0-9]{0,24}(\d{4}-\d\d-\d\d|\d\d[/.]\d\d[/.]\d{4})/i);
  const raw=upcoming?.[1].split(/[/.]/).reverse().join('-');
  const next=raw&&Number.isFinite(Date.parse(raw))&&new Date(raw).toISOString().startsWith(raw)?raw:'';
  return {period,next};
}
function amount(text){
  const cleaned=text.replace(/(\d) (?=\d{3}(?:[.,]\d{1,2})? (?:kr|sek)\b)/gi,'$1');
  const match=cleaned.match(/(?:\b(?:SEK|kr)\s*(\d{1,7}(?:[.,]\d{1,2})?)|(\d{1,7}(?:[.,]\d{1,2})?)\s*(?:kr|SEK)\b)/i);
  return match?Math.round(Number((match[1]||match[2]).replace(',','.'))*100):0;
}

const events=[
 ['Avslut',/cancellation confirmed|uppsägning mottagen|uppsägningsbekräftelse|bekräftelse på (?:din )?uppsägning|uppsägning bekräftad|uppsägningen är bekräftad|har sagts upp|(?:abonnemang|prenumeration|medlemskap).{0,32}(?:avslutats|avslutat|uppsagt|har upphört)|(?:subscription|membership|plan).{0,32}(?:cancel[l]?ed|ended|expired)|cancellation confirmation|you.{0,8}ve cancel[l]?ed/i],
 ['Prishöjning',/prishöjning|priset höjs|nytt pris|prisändring|price is increasing|price (?:change|increase|update)|new price/i],
 ['Provperiod',/provperiod|prova gratis|gratisperiod|free trial|trial (?:ends|started)/i],
 ['Förnyelse',/förnyelse|förnyas|förnyat|renewal|renewed|renews|next billing|nästa debitering/i],
 ['Bekräftelse',/välkommen till din prenumeration|prenumerationsbekräftelse|abonnemangsbekräftelse|bekräftelse på (?:din |ditt )?(?:prenumeration|abonnemang)|(?:abonnemang|prenumeration|medlemskap).{0,32}(?:aktiv|bekräft|starta)|(?:subscription|membership).{0,32}(?:active|confirm|started)|thank you for subscribing|tack för (?:att du prenumererar|din prenumeration)/i],
 ['Registrering',/välkommen till|welcome to|account (?:created|registration)|konto (?:har skapats|skapat)/i],
 ['Faktura',/faktura|invoice/i],
 ['Kvitto',/kvitto|receipt|payment received|betalning mottagen/i],
 ['Betalningsplan',/månadsavgift|årsavgift|månadsabonnemang|årsabonnemang|(?:monthly|annual|yearly) (?:membership|subscription|plan)/i]
];
const brands=[
 ['Spotify','spotify.com'],['Netflix','netflix.com'],['Disney+','disneyplus.com'],
 ['Viaplay','viaplay.com'],['Storytel','storytel.com'],['BookBeat','bookbeat.com'],
 ['Nextory','nextory.se'],['TV4 Play','tv4.se'],['Microsoft 365','microsoft.com'],
 ['Adobe','adobe.com'],['YouTube Premium','youtube.com'],['iCloud','apple.com'],
 ['Dropbox','dropbox.com'],['ChatGPT','openai.com'],['Canva','canva.com'],
 ['NordVPN','nordvpn.com'],['Patreon','patreon.com'],['HBO Max','max.com'],
  ['Frisktandvård','folktandvarden.se'],['Readly','readly.com'],['Podme','podme.com'],
  ['Hallon','hallon.se'],['Vimla','vimla.se'],['Telia','telia.se'],['Tele2','tele2.se'],
  ['Dagens Nyheter','dn.se'],['Svenska Dagbladet','svd.se'],['Audible','audible.com'],
  ['Amazon Prime','amazon.com'],['GitHub Copilot','github.com'],['Notion','notion.so'],
  ['Duolingo','duolingo.com'],['1Password','1password.com'],['Strava','strava.com']
];
const providers=/\b(paypal|klarna|stripe|paddle|ccbill|adyen|segpay|fastspring|epoch|verotel|apple|google|2checkout|cleverbridge|xsolla|digitalriver|qliro|probiller)\b/i;
const processorHosts=['paypal.com','klarna.com','klarna.se','stripe.com','paddle.com','paddle.net','ccbill.com','segpay.com','segpay.eu','adyen.com',
  'fastspring.com','epoch.com','verotel.com','vtsup.com','apple.com','google.com','2checkout.com','cleverbridge.com','xsolla.com','digitalriver.com','qliro.com','probiller.com'];
const processorHost=domain=>processorHosts.some(host=>domain===host||domain.endsWith('.'+host));
const domainOf=sender=>(sender.match(/@([a-z0-9.-]+)>?\s*$/i)?.[1]||'').toLowerCase();
// Positiv lista över fältnamn och värdeformat. Inget fritt textutdrag till huvudfliken.
const identifiers=[
  ['Användarnamn',/^(?:användarnamn|username|user name|login name|inloggningsnamn|account name|user id)$/i],
  ['Registrerad e-post',/^(?:registrerad e-post(?:adress)?|registered (?:email|e-mail)(?: address)?|account email|kontots e-post)$/i],
  ['Kundnummer',/^(?:kund|customer|client|kunden|subscriber)$/i],
  ['Ordernummer',/^(?:order|beställnings|bestell)$/i],
  ['Prenumerationsnummer',/^(?:prenumerations?|abonnemangs?|subscription)$/i],
  ['Medlemsnummer',/^(?:medlems?|member|membership)$/i],
  ['Transaktionsnummer',/^(?:transaktions?|transaction|payment|purchase)$/i],
  ['Avtalsnummer',/^(?:avtals?|contract|agreement|avtalsreferens)$/i],
  ['Bindningstid',/^(?:bindningstid|commitment period|minimum term)$/i],
  ['Uppsägningstid',/^(?:uppsägningstid|notice period)$/i],
  ['Kundtjänst',/^(?:kundtjänst|support|customer service|kontakt|contact)(?: email| e-post)?$/i],
  ['Fakturanummer',/^(?:faktura|invoice|rechnung)$/i],
  ['Betalningsreferens',/^(?:betalningsreferens|payment reference|ocr|referens)$/i],
  ['Avtalets slutdatum',/^(?:avtalets slutdatum|slutdatum|contract end date|end date)$/i],
  ['Nästa förnyelsedatum',/^(?:nästa förnyelsedatum|nästa förnyelse|next renewal date|next billing date)$/i],
  ['Uppsägningsavgift',/^(?:uppsägningsavgift|cancellation fee|termination fee)$/i],
  ['Telefon',/^(?:telefon(?:nummer)?|tel|phone|support phone)$/i]
];
// Uppmaningar som ofta används i nätfiske. Vanliga sidfötter om konto och betalning räcker inte.
const phishing=/verify (?:your )?(?:account|identity)|verifiera (?:ditt )?(?:konto|bankid)|(?:bekräfta|verifiera|identifiera dig|legitimera dig|logga in) med (?:mobilt )?bankid|bankid.{0,40}(?:spärr|upphör|löper ut|går ut)|bitcoin|(?:pay|send).{0,30}gift card|(?:betala|skicka).{0,30}presentkort|urgent action|omedelbar åtgärd/i;
const tooLong=m=>m.subject.length>512||m.body.length>80000;
function shielded(m){
  if(m.shielded)return m;
  const subject=m.subject.slice(0,512),body=clip(m.body,80000);
  const safe=Shield.mail(subject,body);
  return safe&&{...m,...safe,shielded:true,folder:Shield.describe(m.folder.slice(0,350)),limited:!!m.limited||tooLong(m),
    suspicious:phishing.test(Shield.tidy(subject+'\n'+body)),links:m.links||/https?:\/\/|www\./i.test(body)};
}
function detailsFrom(body,conflicts=[]){
  const values={};
  for(const line of body.slice(0,32000).split(/[\r\n|;]+/).slice(0,500)){
    if(line.length>160)continue;
    const pair=line.match(/^\s*([\p{L} -]{2,44}?)\s*([:#])\s*(.{2,90}?)\s*$/u);
    if(!pair)continue;
    const label=pair[1].trim().replace(/[- ]+(id|nummer|nr|number)$/i,' $1');
    const stem=label.replace(/\s*(?:nummer|nr|number|id|no)$/i,'');
    const field=identifiers.find(([,re])=>re.test(label)||re.test(stem))?.[0];
    if(!field||conflicts.includes(field))continue;
    const value=pair[3];
    // Kassera hela uppgiften om någon del kan vara ett känsligt nummer.
    if(Shield.unsafe(value)){conflicts.push(field);delete values[field];continue}
    if(field.endsWith('nummer')&&label===stem&&pair[2]!=='#')continue;
    const email=/^[a-z0-9._+-]{1,60}@[a-z0-9.-]{1,60}\.[a-z]{2,20}$/i.test(value);
    const valid=field.endsWith('datum')?/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().startsWith(value):
      field==='Uppsägningsavgift'?/^\d{1,6}(?:[.,]\d\d)?\s*(?:kr|sek|eur|usd|gbp)$/i.test(value):
      field.endsWith('tid')?/^(?:ingen|none|\d{1,3}\s*(?:dag(?:ar)?|mån(?:ad(?:er)?)?|veck(?:a|or)|år|days?|weeks?|months?|years?))$/i.test(value):
      field==='Telefon'?/^\+?[\d ()-]{7,24}$/.test(value):
      field==='Kundtjänst'||field==='Registrerad e-post'?email:
      field==='Användarnamn'&&email||/^[\p{L}\d][\p{L}\d._-]{1,39}$/u.test(value);
    if(!valid)continue;
    if(values[field]&&values[field]!==value){delete values[field];conflicts.push(field)}
    else values[field]=value;
  }
  return values;
}

// Sista kontrollen innan ett resultat lämnar arbetaren. Oberoende av hur fälten togs fram.
function cleanHit(h){
  if(!h)return h;
  for(const key of ['service','provider','domain','folder'])if(typeof h[key]==='string')h[key]=Shield.describe(h[key]);
  h.fields=Object.fromEntries(Object.entries(h.fields||{}).filter(([,value])=>!Shield.unsafe(value)));
  return h;
}
function analyse(m){
  if(!Number.isFinite(m.date)||m.date<0||m.date>Date.now()+86400000)return;
  m=shielded(m);
  if(!m)return;
  const raw=m.subject+'\n'+m.body;
  const context=contextOf(raw,m.folder);
  const text=context.usable.join(' ').replace(/\s+/g,' ');
  const detected=events.filter(([,re])=>re.test(text)).map(([label])=>label);
  if(detected.includes('Avslut')&&/\b(?:not|never|unless|will be|if|inte|ej|om du)\b.{0,14}(?:cancel[l]?ed|expired|uppsagt|sagts upp|avslutats)/i.test(text)){
    detected.splice(detected.indexOf('Avslut'),1);
  }
  const event=detected[0]||(context.conditional?'Villkor':'');
  if(!event&&!context.conditional)return;
  const domain=domainOf(m.sender);
  const contains=(s,name)=>(' '+s.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu,' ')+' ').includes(' '+name.toLowerCase()+' ');
  const subject=m.subject.slice(0,512);
  const normalized=' '+text.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu,' ')+' ';
  let brand=brands.find(([name])=>contains(subject,name))||
    brands.find(([name])=>normalized.includes(' '+name.toLowerCase()+' '))||
    brands.find(([,host])=>domain===host||domain.endsWith('.'+host));
  const provider=(domain+' '+text).match(providers)?.[1].toLowerCase();
  const processor=provider&&processorHost(domain);
  // Acceptera korta leverantörsnamn med tydlig fältetikett från en känd förmedlare.
  const seller=processor&&raw.slice(0,6500).match(/(?:merchant|säljare|leverantör|service name)\s*:\s*([\p{L}\p{N}][\p{L}\p{N} +&-]{1,39})(?=\s*(?:[|;,\n]|$))/iu)?.[1]?.trim();
  if(seller)brand=brands.find(([name])=>contains(seller,name));
  const service=brand?.[0]||seller||domain||'Okänd avsändare';
  const {period,next}=signals(text);
  const recurring=!!period||/abonnemang|prenumeration|medlemskap|subscription|membership|recurring|autogiro/i.test(text);
  const receipt=['Kvitto','Faktura'].includes(event);
  const registration=detected.includes('Registrering');
  if(once.test(text)&&(!planEvidence(context)||supported(context,'Engångsköp').size))return;
  if(receipt&&!brand&&!recurring&&!provider)return;
  if(event==='Registrering'&&!brand&&!recurring&&!seller)return;
  const price=detected.includes('Prishöjning')&&text.match(/(?:\btill\b|\bto\b|nytt pris|new price)\s*:?\s*((?:SEK\s*)?\d[\d .,]{0,12}(?:kr|SEK)?)/i);
  const cents=(price&&amount(price[1]))||amount(text);
  const aligned=brand&&(domain===brand[1]||domain.endsWith('.'+brand[1]));
  const risk=!!(m.risk||m.suspicious||!domain||(brand||provider)&&!aligned&&!processor);
  // Avsändarfält och mappar är ledtrådar, aldrig ett identitetsbevis.
  return {service,provider,domain,event,cents,time:m.date,day:Math.floor(m.date/86400000),
    folder:m.folder.slice(0,350),risk,aligned:!!aligned,recurring,period,next,
    receipt,registration,detected,processor:!!processor,
    fields:risk?{}:detailsFrom(raw),links:!!m.links};
}

let account,controller,expiry;
function sessionState(){
  // Avsiktligt bara analysdata och historikmarkör, aldrig kontots åtkomst.
  return {summaries,screened,limited,history:account?.history};
}
function forget(){
  clearTimeout(expiry);
  controller?.abort();
  if(account)account.token='';
  account=null;
}
function arm(){
  clearTimeout(expiry);
  expiry=setTimeout(()=>{
    if(controller){controller.abort();account.token='';account.expires=0;return}
    const cache=sessionState();forget();
    postMessage({type:'expired',...stats(),checkpoint:job,cache});
  },Math.min(2147483647,Math.max(0,account.expires-Date.now())));
}
const lifetime=seconds=>Date.now()+Math.min(Number(seconds),86400)*1000;
// Byt åtkomst under pågående sökning. Kontot verifieras innan den nya används.
async function renew(grant){
  const current=account;
  const reply=(ok,reason)=>postMessage({type:'renewed',ok,reason,expires:account?.expires});
  if(!current?.token||current.provider!=='gmail'||!grant?.access_token||!(Number(grant.expires_in)>0))return reply(false,'gone');
  const next={provider:'gmail',token:grant.access_token,expires:lifetime(grant.expires_in)};
  try{
    const profile=await request(next,GMAIL+'/profile',new AbortController().signal);
    if(String(profile.emailAddress).toLowerCase()!==current.name.toLowerCase())return reply(false,'account');
    if(account!==current||!current.token)return reply(false,'gone');
    current.token=next.token;current.expires=next.expires;arm();
    reply(true);
  }catch{reply(false,'error')}finally{next.token=''}
}
// Åtkomsten lämnar aldrig arbetaren. Bara ett läsbart framgångssvar från Googles
// återkallelsetjänst räknas som bekräftelse. Nätfel, oläsbara svar, utgången tid och
// ogiltig token säger inget säkert om medgivandet hos Google.
async function revoke(){
  const a=account;
  let result='expired',token=a?.token;
  if(a?.provider==='gmail'&&token&&Date.now()<a.expires){
    result='unknown';
    controller?.abort();
    const limit=new AbortController(),timer=setTimeout(()=>limit.abort(),30000);
    try{
      const response=await fetch(REVOKE,{method:'POST',body:new URLSearchParams({token}),mode:'cors',cache:'no-store',
        credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:limit.signal});
      if(response.ok===true)result='confirmed';
      else if(response.status===400&&(await response.json().catch(()=>({}))).error==='invalid_token')result='invalid';
    }catch{}finally{clearTimeout(timer);token=''}
  }
  token='';job=null;forget();
  summaries.clear();screened.clear();limited.clear();trusted.clear();
  postMessage({type:'revoked',result});
}
async function connect(data,signal){
  const {provider,grant}=data;
  if(!Object.hasOwn(adapters,provider))fail('provider');
  const a={provider};
  let result=grant;
  if(provider==='ms'){
    const body=new URLSearchParams({client_id:grant.clientId,grant_type:'authorization_code',
      code:grant.code,redirect_uri:new URL('./oauth.html',self.location.href).href,
      code_verifier:grant.verifier,scope:scopes});
    result=await request(a,TOKEN,signal,{method:'POST',body});
  }
  if(provider==='ms'&&result.scope){
    const granted=result.scope.toLowerCase().split(/\s+/).map(s=>s.split('/').pop());
    if(granted.some(s=>!['mail.read','user.read','openid','profile','email'].includes(s)))fail('scope');
  }
  if(!result.access_token||!(Number(result.expires_in)>0))fail('expired');
  a.token=result.access_token;
  a.expires=lifetime(result.expires_in);
  const name=await adapters[provider].identity(a,signal);
  if(!name)fail('identity');
  a.name=name;account=a;arm();
  postMessage({type:'ready',name,history:a.history,expires:a.expires});
}
let job;
// Återstående arbete i kvotenheter. Rubriksvar kostar en tredjedel av fulla svar.
function outlook(){
  const total=job.exact?job.found:Math.max(job.found||0,job.estimate||0);
  const plan=job.plan;
  if(!plan)return Math.max(0,total-job.seen.size)*60;
  if(plan.step<3)return;
  const first=Math.max(0,plan.first.length-job.seen.size);
  const rest=Math.min(plan.rest.length,total-job.seen.size);
  return first*60+Math.max(0,rest)*(job.direct?60:20+60*(job.tried>=20?job.worth/job.tried:.25));
}
function stats(){
  return job?{count:job.count,reused:job.reused,estimate:job.estimate,skipped:job.skipped,screened:job.screened,limited:job.limited,unread:job.unread,
    remaining:job.remember?(job.plan?[...job.plan.first,...job.plan.rest]:job.page)?.filter(id=>!job.seen.has(id)):undefined,
    found:job.found,exact:job.exact,wait:job.wait,network:job.network,spent:job.spent,left:outlook()}:{};
}
async function search(data,signal){
  if(data.type==='search'){
    job={remember:data.remember,force:!!data.force,reused:0,screened:0,tried:0,worth:0,spent:0,dropped:new Map(),limited:0,unread:0,parallel:data.parallel||1,network:0,wait:0,providers:data.providers||[],mode:data.mode,from:data.from,count:0,skipped:0,seen:new Set(),urls:new Set()};
  }else if(!job)fail('missing');
  const progress=()=>postMessage({type:'progress',...stats()});
  const visit=m=>{
    const part=!!m.limited||tooLong(m);
    const hit=cleanHit(reviewMessage(m));
    if(hit&&part){hit.limited=true;hit.content=m.content&&m.content!=='fulltext'?m.content:'avkortad'}
    if(part){job.limited++;if(unreadStates.includes(m.content))job.unread++}
    if(m.gmailId){
      if(hit)hit.gmailId=m.gmailId;
      if(!m.incomplete&&!hit&&part)limited.set(m.gmailId,unreadStates.includes(m.content));
      else if(!m.incomplete)summaries.set(m.gmailId,hit||null);
      else{
        summaries.delete(m.gmailId);
        if(job.remember)postMessage({type:'uncached',id:m.gmailId});
      }
      if(job.remember&&!hit&&!m.incomplete)postMessage({type:'negative',id:m.gmailId});
    }
    job.count++;
    learn(hit);
    if(hit){hit.sequence=job.count;postMessage({type:'hit',hit,incomplete:m.incomplete})}
    if(job.count===1||job.count%20===0||Date.now()-(job.progressAt||0)>=4500){job.progressAt=Date.now();progress()}
  };
  // Träffar från tidigare sökningar i sessionen ger också domänkunskap.
  for(const hit of summaries.values())learn(hit);
  await adapters[account.provider].scan(account,job,signal,visit,progress);
  if(!job.skipped&&job.nextHistory)account.history=job.nextHistory;
  postMessage({type:'done',history:account.history,...stats()});
  job=null;
}
// Provar nätspärren mot appens egen fil, som finns på servern och annars hade laddats.
async function policyTest(){
  let violation=false,resolved=false;
  const note=e=>{if(/connect-src|default-src/.test(e.effectiveDirective||e.violatedDirective||''))violation=true};
  self.addEventListener('securitypolicyviolation',note);
  try{await fetch('./manifest.webmanifest',{cache:'no-store',credentials:'omit'});resolved=true}catch{}
  await new Promise(resolve=>setTimeout(resolve,150));
  self.removeEventListener('securitypolicyviolation',note);
  postMessage({type:'policy',violation,resolved});
}
self.onmessage=async({data})=>{
  if(data.type==='policy-test'){await policyTest();return}
  if(data.type==='version'){postMessage({type:'version',version:'0.7.6'});return}
  if(data.type==='permit'){
    waiting.get(data.id)?.();
    return;
  }
  if(data.type==='remember'&&account?.provider==='gmail'){
    if(job)job.remember=true;
    postMessage({type:'snapshot',cache:sessionState()});return;
  }
  if(data.type==='cancel'){controller?.abort();return}
  if(data.type==='renew'){await renew(data.grant);return}
  if(data.type==='revoke'){await revoke();return}
  if(controller)return;
  controller=new AbortController();
  const {signal}=controller;
  try{
    if(data.type==='connect')await connect(data,signal);
    else if(data.type==='restore'&&account){
      job=data.job;
      if(data.cache){
        for(const [id,hit] of data.cache.summaries)summaries.set(id,hit);
        for(const [id,domain] of data.cache.screened||[])screened.set(id,domain);
        for(const [id,unread] of data.cache.limited||[])limited.set(id,unread);
        account.history=data.cache.history||account.history;
      }
    }
    else if(['search','resume'].includes(data.type)&&account)await search(data,signal);
    else fail('expired');
  }catch(error){
    const expired=error.message==='expired'||account?.expires===0||(!account&&!!job);
    const early=expired&&!!account?.early;
    const network=!expired&&!signal.aborted&&['TypeError','AbortError'].includes(error.name);
    const cache=expired?sessionState():undefined;
    if(expired)forget();
    postMessage({type:expired?'expired':signal.aborted?'cancelled':
      ['quota','permission','daily'].includes(error.message)?error.message:'error',
      ...stats(),cache,early,network,checkpoint:expired?job:undefined});
  }finally{controller=null}
};

// Bedöm delar av mejlet var för sig så att ett erbjudande i sidfoten
// varken prissätter eller tar bort en riktig bekräftelse.
const advert=/limited offer|erbjuds|kampanjpris|upp till \d|bjuder på|skaffa nu|bli medlem|teckna (?:nu|ett|en)|nyhetsbrev|newsletter|rabatt|kampanj|erbjudande|special offer|discount|skaffa|uppgradera|upgrade (?:your|to)|sign up|subscribe now|prova gratis|testa gratis|få .{0,26}gratis|start (?:your |a )?free trial|try .{0,20}free|limited time|just nu|spara \d|% off|ordinarie pris/i;
const conditional=/\b(?:om du|om ditt|om din|skulle|kan du|kan komma|inte|ej|inget|ingen|if you|if your|could|might|not|never|unless|would|no active)\b/i;
const personal=/din[a]? (?:pågående )?(?:provperiod|prenumeration|årsavgift|månadsavgift)|ditt .{0,22}(?:abonnemang|medlemskap)|your .{0,20}(?:subscription|membership|trial)|subscription (?:is )?(?:active|confirmed|started|renewed)|(?:abonnemang|prenumeration).{0,20}(?:förnyats|bekräftat|startat)|trial (?:has )?started|provperiod.{0,12}startat|debiterat|charged|payment received|betalning mottagen|tack för din betalning|uppsägningsbekräftelse|cancellation confirm|har sagts upp|prenumerationsbekräftelse|abonnemangsbekräftelse/i;
function contextOf(raw,folder){
  const lines=raw.replace(/[ \t]+/g,' ').split(/[\n\r]+/).map(line=>line.split(/[!?;]+|[.]\s+|\s+(?:men|but)\s+/i).map(s=>s.trim()).filter(Boolean)).filter(line=>line.length);
  const parts=lines.flat();
  const promo=parts.some(s=>advert.test(s));
  const usable=parts.filter(s=>!conditional.test(s)&&!advert.test(s));
  const proof=usable.some(s=>personal.test(s));
  const category=folder.includes('Kampanjer');
  const transactional=usable.some(s=>/kvitto|receipt|payment|faktura|invoice|bekräftelse|confirmation|förnyats|renewed/i.test(s));
  const marketing=(promo&&!proof&&!transactional)||(category&&!proof&&!transactional&&/gratis|premium|free trial|prova|offer/i.test(raw));
  return {lines,marketing,proof,category,transactional,usable,promo,conditional:parts.some(s=>conditional.test(s))};
}

const instalment=/delbetal|avbetal|pay in \d|instal+ment|köp nu.{0,12}betala sen/i;
const credit=/kredit(?:gräns|belopp|utrymme|kort|erbjudande|limit)?\b|kreditavtal|låne|(?:^|\s)lån\b|total skuld|credit (?:limit|offer|balance)|\bloan\b|ränta|skuldsaldo/i;
const once=/engångsköp|engångsbetalning|one[- ]time (?:purchase|payment)|non[- ]recurring|ej återkommande/i;
const freeText=/gratis (?:medlemskap|medlem)|kostnadsfritt medlemskap|free membership|membership is free|avgiftsfritt|utan medlemsavgift/i;
// Ett ord som "kreditkort" eller "lån" säger inget om den aktuella betalningen. När mejlet har en
// egen abonnemangsbetalning krävs därför en mening där krediten själv är debiterad eller där
// användarens egen skuld eller kreditgräns anges. Reklam behöver då inte kännas igen på sin formulering.
const chargedVerb=/debiter(?:at|ats|ad|as)\b|dragits|dras\b|har betalats|du har betalat|betalning(?:en)? (?:är |har )?mottagen|\bcharged\b|\bpaid\b|payment received|was collected/i;
const planWord=/abonnemang|prenumeration|medlemskap|subscription|membership/i;
const loanWord=/(?:^|[^\p{L}])(?:\p{L}{0,12}lån(?:et|en)?|låne\p{L}{1,20}|kredit(?!kort)\p{L}{0,14}|kreditkorts(?:faktura|avgift|räkning|skuld)\p{L}{0,3}|amortering(?:en|ar)?|loan|mortgage|credit card (?:bill|statement|fee|debt))(?!\p{L})/iu;
// Ett belopp måste ha valuta. "12 reward points" är varken en skuld eller en betalning.
const money='(?:(?:SEK|EUR|USD|GBP|kr|[€£$])\\s?(?=\\d*[1-9])\\d[\\d ,.]{0,14}|(?=[\\d ,.]*[1-9])\\d[\\d ,.]{0,14}\\s?(?:kr|sek|eur|usd|gbp|€|£|\\$)(?!\\p{L}))';
// Ordet balance eller saldo räcker inte. Det används även för poäng, presentkort och tillgodohavanden.
const ownDebt=new RegExp('(?:^|[^\\p{L}])(?:(?:din|ditt|er|aktuell|kvarvarande|återstående|utestående|total|your|current|remaining|outstanding)\\s(?:\\p{L}{2,14}\\s)?(?:kreditgräns|kreditutrymme|kreditbelopp|kreditlimit|skuld|skuldsaldo|restskuld|låneskuld|credit limit|credit balance|loan balance|debt)|outstanding balance|balance (?:due|owed))\\s?(?::|är|is)?\\s?'+money,'iu');
const partWord=/(?:del|av)betalning(?:en|splan)?|instal+ments?|installment payment/i;
const partCount=/(?:del|av)betalning(?:en)?\s(?:nr\s?|nummer\s)?\d{1,3}\s?(?:av|\/)\s?\d{1,3}|instal+ment\s\d{1,3}\s?(?:of|\/)\s?\d{1,3}/i;
const partLabel='(?:(?:del|av)betalning(?:en)?|instal+ment(?: payment)?)\\s?(?::|är|på|of|is)?\\s?'+money;
const partAmount=new RegExp('(?:^|[^\\p{L}])'+partLabel,'iu');
const ownPart=new RegExp('(?:^|[^\\p{L}])(?:din|er|månadens|your|this month\'s)\\s'+partLabel,'iu');
const thisOnce=/(?:detta|det här|köpet|betalningen|this|payment)\s(?:är|var|is|was)\s(?:ett |en |a )?(?:engångsköp|engångsbetalning|one[- ]time (?:purchase|payment))|non[- ]recurring|ej återkommande|(?:^|[^\p{L}])(?:kvitto(?: för| på)?|receipt(?: for)?)\s(?:ett |en |a )?(?:engångsköp|engångsbetalning|one[- ]time (?:purchase|payment))/iu;
// Genomförd debitering. "kan debiteras" och "can be paid" beskriver något som inte har hänt.
const possible=/(?:^|[^\p{L}])(?:kan|kunna|kommer|ska|skulle|blir|can|could|may|will|would)(?!\p{L})/iu;
const completed=s=>chargedVerb.test(s)&&!possible.test(s);
// Mening om ett framtida eller valfritt köp.
const prospect=/(?:^|[^\p{L}])(?:nästa (?:köp|beställning|telefon|resa)|(?:på|vid|för) (?:din|ditt|er|ett|dina)? ?(?:nästa|nytt|framtida|kommande)|framtida|kommande köp|när du (?:handlar|köper)|vid köp|dela upp|ansök\p{L}*|om du|next (?:purchase|order)|future|when you (?:shop|buy)|split (?:your|the)|apply|eligible|pre-?approved)(?!\p{L})/iu;
// Bedöm varje mening tillsammans med sin rad och en eventuell rubrik omedelbart före.
// Resultatet är de meningar som visar att kategorin gäller en verklig betalning eller skuld.
function supported(ctx,name){
  ctx.support??={};
  if(ctx.support[name])return ctx.support[name];
  // En mening som själv anger abonnemangets genomförda debitering och belopp.
  const direct=ctx.usable.some(s=>completed(s)&&figures(s).some(f=>f.cents>0)&&!loanWord.test(s)&&!partWord.test(s)&&!once.test(s));
  const found=new Set();
  let before='';
  for(const line of ctx.lines){
    const ahead=line.some(s=>prospect.test(s))||prospect.test(before)&&!planWord.test(before);
    for(const s of line){
      if(!ctx.usable.includes(s))continue;
      const past=completed(s)&&!planWord.test(s);
      const match={
        // Bara etikett och belopp är svagt. Det räcker inte bredvid abonnemangets egen debitering.
        Avbetalning:()=>partWord.test(s)&&past||!ahead&&(partCount.test(s)||ownPart.test(s)||!direct&&partAmount.test(s)),
        Kredit:()=>ownDebt.test(s)&&!line.some(x=>prospect.test(x)||possible.test(x)&&ownDebt.test(x))||loanWord.test(s)&&past,
        Engångsköp:()=>thisOnce.test(s)&&!ahead||once.test(s)&&past
      }[name];
      if(match())found.add(s);
    }
    before=line.at(-1)||before;
  }
  return ctx.support[name]=found;
}
const supportsAny=(ctx,s)=>['Avbetalning','Kredit','Engångsköp'].some(name=>supported(ctx,name).has(s));
// Personlig betalning eller bekräftelse av ett abonnemang i mejlet.
const planEvidence=ctx=>{
  const clean=ctx.usable.join('\n');
  return ctx.proof&&/abonnemang|prenumeration|medlemskap|medlemsavgift|subscription|membership|recurring|förnyats|betalningsplan för premium/i.test(clean)&&
    /debiterat|dragits|charged|payment received|betalning mottagen|du har betalat|paid\b|förnyats|renewed|kvitto|receipt|avtalsbekräftelse|confirm|bekräft|förnyas|nästa debitering|renews|next billing|next renewal|active|aktiv/i.test(clean);
};
const excluded=['Kundklubb','Bonusprogram','Gratis medlemskap','Nyhetsbrev','Förbrukning','Reklam','Engångsköp','Avbetalning','Kredit','Faktura','Okänd betalning','Otillräckligt'];
function reviewMessage(m){
  if(!Number.isFinite(m.date)||m.date<0||m.date>Date.now()+86400000)return;
  m=shielded(m);
  if(!m)return;
  const raw=m.subject+'\n'+m.body;
  const ctx=contextOf(raw,m.folder);
  const domain=domainOf(m.sender);
  const hostCandidate=domain.match(/(?:^|\.)(paypal|klarna|stripe|paddle|ccbill|segpay|adyen|vtsup|fastspring|epoch|verotel|apple|google|2checkout|cleverbridge|xsolla|digitalriver|qliro|probiller)\.(?:com|net|eu|se)$/)?.[1];
  const host=hostCandidate&&processorHost(domain)?hostCandidate:null;
  const generic=raw.match(/(?:^|\n)\s*(?:payment processor|payment processed by|betalningsförmedlare|betalningen hanteras av)\s*:?\s*([\p{L}\d][\p{L}\d &-]{1,34})(?=\s*(?:[|;,\n]|$))/imu)?.[1]?.trim();
  const free=freeText.test(raw);
  const club=/kundklubb|customer club/i.test(raw);
  const bonus=/bonusprogram|bonuspoäng|loyalty (?:program|points)|rewards program/i.test(raw);
  const usage=/elfaktura|elavtal|elhandel|elnät|förbrukningsbaserad|elförbrukning|electricity (?:bill|usage)|\bkwh\b|vattenförbrukning/i.test(raw);
  const signup=/welcome to|välkommen till|account (?:created|registration)|konto (?:har skapats|skapat)/i.test(raw);
  const clean=ctx.usable.join('\n');
  const base=analyse(m);
  if(!base&&!free&&!club&&!bonus&&!usage&&!signup&&!generic&&!ctx.marketing&&!once.test(raw)&&!credit.test(raw)&&!instalment.test(raw)&&
     !/subscription|abonnemang|prenumeration|medlemskap|receipt|kvitto|invoice|faktura|debiterat|charged|betalning|bekräftelse|order confirmation|förnyat|avtal|trial|provperiod/i.test(raw))return;
  const h=base||{domain,service:domain||'Okänd avsändare',time:m.date,day:Math.floor(m.date/86400000),
    folder:m.folder.slice(0,350),risk:!!(m.risk||!domain||m.suspicious),
    detected:[],fields:{},event:'Övrigt',next:'',period:0,cents:0,links:!!m.links};
  h.provider=host==='vtsup'?'verotel':host||generic||h.provider;
  h.generic=!!generic&&!host;
  h.registration=!!(h.registration||signup);
  h.processor=!!host;
  const merchant=clean.match(/(?:^|[\n|;])\s*(?:merchant|seller|säljare|leverantör|service name|produkt(?:namn)?|product(?: name)?|företag|butik|tjänst(?:eleverantör)?)\s*:\s*([\p{L}\d][\p{L}\d +&-]{1,39})(?=\s*(?:[|;,\n]|$))/imu)?.[1]?.trim();
  if(hostCandidate&&!host)h.risk=true;
  const own=host&&new RegExp('\\b'+host+' (?:plus|premium|one|music|tv\\+|membership|abonnemang)\\b','i').exec(clean);
  if(h.generic){
    h.service=merchant||'Okänd betalning via '+generic;
    h.unresolved=!merchant;
  }else if(host){
    const named=brands.find(([name])=>(merchant||m.subject).toLowerCase().includes(name.toLowerCase()));
    h.service=merchant||own?.[0]||named?.[0]||('Okänd betalning via '+host);
    h.unresolved=!merchant&&!own&&!named;
  }else if(merchant&&!h.aligned)h.service=merchant;
  const recurring=/abonnemang|prenumeration|medlemskap|medlemsavgift|subscription|membership|recurring|förnyats|betalningsplan för premium/i.test(clean);
  h.conflicts=[];
  const fields=h.risk?{}:detailsFrom(clean,h.conflicts);
  if(fields['Nästa förnyelsedatum'])h.next=fields['Nästa förnyelsedatum'];
  if(merchant&&!h.risk)fields['Tjänsteleverantör']=merchant;
  const contract=fields.Prenumerationsnummer||fields.Avtalsnummer||fields.Medlemsnummer;
  if(!host&&brands.some(([name,root])=>name.toLowerCase()===h.service.toLowerCase()&&domain!==root&&!domain.endsWith('.'+root)))h.risk=true;
  const paid=/debiterat|dragits|charged|payment received|betalning mottagen|du har betalat|paid\b|förnyats|renewed|kvitto|receipt/i.test(clean);
  const upcoming=/förnyas|nästa debitering|renews|next billing|next renewal/i.test(clean);
  const trial=/din (?:gratis )?provperiod|provperiod(?:en)? (?:har )?(?:startat|avslutas|slutar)|your (?:free )?trial|trial (?:has )?(?:started|ends)/i.test(clean);
  const ended=h.event==='Avslut';
  const confirmed=h.detected.includes('Bekräftelse')||/avtalsbekräftelse|subscription confirmation|membership confirmed/i.test(clean);
  const proof=!!(trial||ended||contract||confirmed||paid&&recurring||
    ctx.proof&&(upcoming||/förnyat|prishöjning|nytt pris|price (?:change|increase)|aktivt? abonnemang|active subscription/i.test(clean)));
  if(!h.next&&(trial||upcoming))h.next=writtenDate(clean,m.date);
  const paidPlan=paid&&/betalt medlemskap|medlemsavgift|paid membership|subscription (?:fee|payment)|abonnemangsavgift/i.test(clean);
  const settled=planEvidence(ctx);
  // Ett belopp större än noll i betalningsmeningen utesluter gratis medlemskap och ren klubbinformation.
  const billed=settled&&ctx.usable.some(s=>(chargedVerb.test(s)||billingPeriod(s)&&planWord.test(s)||/förnyats|renewed/i.test(s))&&figures(s).some(f=>f.cents>0));
  const is=(name,pattern)=>settled?supported(ctx,name).size>0:pattern.test(raw);
  h.settled=settled;
  let kind,reason;
  if(is('Avbetalning',instalment)) [kind,reason]=['Avbetalning','Delbetalning eller avbetalningsplan'];
  else if(is('Kredit',credit)) [kind,reason]=['Kredit','Kredit, lån eller skuld'];
  else if(is('Engångsköp',once)) [kind,reason]=['Engångsköp','Uttryckligen ett enstaka köp'];
  else if(settled?ctx.usable.some(s=>/\d\s?kwh\b|din (?:el|vatten)?förbrukning|(?:elavtal|elhandel|elnät|elfaktura)/i.test(s)&&(chargedVerb.test(s)||/\d\s?kwh\b/i.test(s))):usage) [kind,reason]=['Förbrukning','Förbrukningsberoende belopp ger ingen fast abonnemangsavgift'];
  else if(free&&!billed&&!trial) [kind,reason]=['Gratis medlemskap','Avgiftsfritt medlemskap'];
  else if(club&&!billed&&!paidPlan) [kind,reason]=['Kundklubb','Kundklubb utan styrkt abonnemangsavgift'];
  else if(bonus&&!billed&&!paidPlan) [kind,reason]=['Bonusprogram','Bonusinformation utan styrkt avgift'];
  else if(/nyhetsbrev|newsletter/i.test(raw)&&!paid&&!confirmed&&!ended) [kind,reason]=['Nyhetsbrev','Nyhetsbrev utan betalningsbesked'];
  else if(ctx.marketing) [kind,reason]=['Reklam','Erbjudande utan personlig bekräftelse'];
  else if(h.unresolved) [kind,reason]=['Okänd betalning','Förmedlare utan identifierad säljare'];
  else if(ended) [kind,reason]=['Avslutat','Uppsägningsbesked'];
  else if(trial) [kind,reason]=['Provperiod','Personlig provperiod med start eller slut'];
  else if(upcoming&&proof&&!paid) [kind,reason]=['Förnyelse','Personligt förnyelsebesked'];
  else if(/medlemskap|membership|medlemsavgift/i.test(clean)&&!paid&&!/paid membership|betalt medlemskap/i.test(clean)&&!figures(clean).length) [kind,reason]=['Konto','Medlemskap utan belagd avgift'];
  else if((recurring||contract)&&proof) [kind,reason]=['Abonnemang',paid?'Betalning med abonnemangssignal':'Personlig abonnemangssignal'];
  else if(!recurring&&/faktura|invoice/i.test(clean)) [kind,reason]=['Faktura','Faktura utan återkommande avtal'];
  else if(!recurring&&paid) [kind,reason]=['Okänd betalning','Kvitto utan abonnemangsstöd'];
  else if(h.registration) [kind,reason]=['Konto','Registrering utan bevis på betalt avtal'];
  else if(!ctx.conditional&&(h.event==='Prishöjning'||recurring&&h.period)) [kind,reason]=['Möjligt','Indikation utan styrkt avtal'];
  else [kind,reason]=['Otillräckligt','Villkor, nekande eller för få signaler'];
  if(host==='apple'){
    const products=clean.match(/(?:^|\n)\s*(?:product|produkt|app|item)\s*:/gim)||[];
    if(products.length>1||/family sharing|familjedelning|combined (?:charge|payment)|samlingsdebitering|flera köp/i.test(clean)){
      h.unresolved=true;h.service='Apple · flera möjliga köp';
      [kind,reason]=['Okänd betalning','Kontrollera delade eller samlade köp i köphistoriken'];
    }else if(!recurring&&/in.app purchase|game purchase|spelköp|köp i app/i.test(clean)){
      [kind,reason]=['Engångsköp','App- eller spelköp utan abonnemangsstöd'];
    }
  }
  if(h.risk)[kind,reason]=['Otillräckligt','Osäker källa'];
  const blocked=excluded.includes(kind);
  if(kind==='Konto'){h.registration=true;h.event='Registrering'}
  Object.assign(h,{kind,reason:reason+(ctx.category?' · Gmail Kampanjer':''),blocked,proof:proof&&kind!=='Konto',paid,recurring,
    fields:blocked&&!['Faktura','Okänd betalning'].includes(kind)?{}:fields,detected:h.detected.length?h.detected:[kind]});
  h.fee=pricing(ctx,h);
  delete h.settled;
  h.cents=h.fee?.cents||0;
  if(blocked)Object.assign(h,{period:0,next:''});
  return h;
}

function billingPeriod(s){
  const cycles=[
    [52,'vecka',/veckovis|veckoavgift|per vecka|\/vecka|weekly|per week|\/week/i],
    [4,'kvartal',/kvartalsvis|kvartalsavgift|per kvartal|\/kvartal|quarterly|every three months/i],
    [12,'månad',/månads(?:vis|avgift|betalning|abonnemang)|per månad|varje månad|\/mån|monthly|per month|\/month/i],
    [1,'år',/års(?:vis|avgift|betalning|abonnemang|prenumeration)|per år|varje år|\/år|annually|annual\b|yearly|per year|\/year/i]
  ].filter(([, ,re])=>re.test(s));
  if(cycles.length===1)return {factor:cycles[0][0],label:cycles[0][1]};
}
function figures(line){
  const out=[];
  if(/\d[.,]\d{3}(?:[.,]\d{2})?\s*(?:kr|sek|eur|usd|gbp|nok|dkk)/i.test(line))return out;
  const cleaned=line.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?:[.,]\d\d)?\s*(?:kr|sek|eur|usd|gbp|nok|dkk)\b)/gi,'$1');
  for(const m of cleaned.matchAll(/(?:\b(SEK|EUR|GBP|USD|DKK|NOK)|([€£]))\s*(\d{1,7}(?:[.,]\d{1,2})?)(?![\d.,]\d)|(?:^|[^\d.,])(\d{1,7}(?:[.,]\d{1,2})?)\s*(kr|SEK|EUR|GBP|USD|DKK|NOK|€|£)(?!\w)/gi)){
    const unit=(m[1]||m[2]||m[5]).toUpperCase();
    const currency=({KR:'SEK','€':'EUR','£':'GBP'})[unit]||unit;
    out.push({currency,cents:Math.round(Number((m[3]||m[4]).replace(',','.'))*100)});
  }
  return out;
}
function pricing(ctx,h){
  if(h.blocked||h.generic||!h.proof||h.risk||['Avslutat','Provperiod'].includes(h.kind))return;
  const charges=[],other=[];
  // Finns en mening som både beskriver debiteringen och anger ett belopp styr den priset.
  // Meningar utan debitering eller abonnemangsord kan då varken ändra eller upphäva det.
  const direct=h.settled&&ctx.usable.some(s=>completed(s)&&!supportsAny(ctx,s)&&figures(s).length===1);
  for(const part of ctx.usable){
    if(direct&&!completed(part)&&!planWord.test(part))continue;
    // Belopp i meningar om kredit, delbetalning eller engångsköp hör inte till abonnemanget.
    // Undantag: samma mening beskriver debiteringen och krediten bara är betalsättet.
    if(h.settled&&(credit.test(part)||/kreditkort|credit card/i.test(part)||loanWord.test(part)||partWord.test(part)||once.test(part))&&
       (!completed(part)||supportsAny(ctx,part)))continue;
    if(/faktura(?:belopp|total)|totalt|total due|balance|skuld|avgift för uppsägning|uppsägningsavgift|cancellation fee|ordinarie|regular price|sparar|discount|rabatt|från endast|up to|upp till|frakt|moms|tax\b/i.test(part))continue;
    const change=/prishöjning|priset höjs|nytt pris|price (?:increase|change)|new price/i.test(part);
    const line=change?part.split(/\s(?:till|to)\s/i).at(-1):part;
    const nums=figures(line);
    if(!nums.length)continue;
    if(nums.length!==1)return;
    const cycle=billingPeriod(line);
    const charge=/debiterat|paid\b|charged|dragits|betalning mottagen|subscription fee|abonnemangsavgift|månadsavgift|årsavgift|förnyats/i.test(line);
    if(!cycle&&!charge&&!h.paid&&!h.detected.includes('Bekräftelse'))continue;
    if((ctx.promo||ctx.conditional)&&!(/debiterat|charged|dragits|betalning mottagen|förnyats|renewed|payment received/i.test(line)))continue;
    if(/(^|\s)(?:saldo|utrymme|beloppsgräns|fakturans totalbelopp|total|subtotal|kvar att betala|att betala|skuld)\b/i.test(line))continue;
    const fee={...nums[0],...cycle,charge,future:change||h.kind==='Förnyelse'||/kommer att|will be|nästa pris/i.test(line)};
    (charge?charges:other).push(fee);
  }
  const options=charges.length?charges:other;
  if(options.length!==1||!options[0].cents)return;
  return options[0];
}

function writtenDate(text,time){
  const months='januari februari mars april maj juni juli augusti september oktober november december'.split(' ');
  const match=text.toLowerCase().match(/(?:förnyas|avslutas|slutar|upphör|löper ut|nästa debitering)\s+(?:den )?(\d\d?)\s+([a-z]+)(?:\s+(\d{4}))?/);
  if(!match)return '';
  const month=months.indexOf(match[2]);
  if(month<0)return '';
  const y=Number(match[3])||new Date(time).getUTCFullYear();
  const day=Number(match[1]);
  const date=new Date(Date.UTC(y,month,day));
  if(!match[3]&&date.getTime()+86400000<time)date.setUTCFullYear(y+1);
  return date.getUTCMonth()===month&&date.getUTCDate()===day?date.toISOString().slice(0,10):'';
}
