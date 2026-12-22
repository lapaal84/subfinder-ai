// <shield> Källa: shield.js. tools/seal.py kopierar blocket till email.js och mail-worker.js.
// Lokalt integritetsfilter utan nätanrop. Kompletterar men ersätter aldrig
// fältlistor, kontoisolering, nätspärrar och bankOnly i memory.js.
const Shield=(()=>{
  const luhn=s=>{
    let sum=0;
    for(let i=s.length-1,twice=false;i>=0;i--,twice=!twice){
      let n=s.charCodeAt(i)-48;
      if(twice&&(n*=2)>9)n-=9;
      sum+=n;
    }
    return sum%10===0;
  };
  function iban(s){
    const clean=s.replace(/ /g,'');
    // Efterföljande versaler kan ha följt med. Prova kortare längder.
    for(let end=clean.length;end>=15;end--){
      let rest=0;
      for(const ch of clean.slice(4,end)+clean.slice(0,4)){
        for(const d of String(parseInt(ch,36)))rest=(rest*10+Number(d))%97;
      }
      if(rest!==1)continue;
      let at=0;
      for(let n=0;n<end;at++)if(s[at]!==' ')n++;
      return '…'+s.slice(at);
    }
    return s;
  }
  // Mönster med fast övre gräns. Inga nästlade obegränsade upprepningar.
  const card=/(?:^|[^\d])(\d{13,19}|\d{4}([ .-])\d{4}\2\d{4}\2\d{1,7}|\d{4}([ .-])\d{6}\3\d{4,5})(?!\d)/g;
  const account=/((?:kontonummer|kontonr|clearing(?:nummer|nr)?|account (?:number|no\.?))[^\n\d]{0,12})\d[\d ,.-]{4,22}/gi;
  const person=/(^|[^\d-])((?:19|20)?\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]|6[1-9]|[78]\d|9[01])[-+]?\d{4})(?!\d)/g;
  const mobile=/(^|[^\d])(?:\+46|0046|0)[ -]?(?:\(0\) ?)?7[02369](?:[ -]?\d){7}(?!\d)/g;
  const secret=/\b(?:ya29\.[\w-]{16,512}|AIza[\w-]{30,64}|gh[pousr]_\w{30,255}|github_pat_\w{30,255}|sk-[\w-]{20,255}|xox[abprs]-[\w-]{10,255}|AKIA[A-Z0-9]{16}|eyJ[\w-]{10,2048}\.[\w-]{10,2048}(?:\.[\w-]{0,2048})?)/g;
  // Maskera värden men behåll texten runt om. Används för bankrader, mappnamn och mejl.
  function mask(value){
    // Orimligt många IBAN-liknande följder maskeras utan kontrollräkning.
    let checks=0;
    return String(value).replace(secret,'…')
      .replace(/\b[A-Z]{2}\d\d(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g,m=>++checks>200?'…':iban(m))
      .replace(card,(all,number)=>all.replace(number,'…'))
      .replace(account,'$1…')
      .replace(person,(all,before,number)=>luhn(number.replace(/\D/g,'').slice(-10))?before+'…':all)
      .replace(mobile,'$1…');
  }
  const word=/\b(?:cvv|cvc|kortnummer|card number|pin|otp|2fa|mfa|token|reset|bankid)\b|password|lösenord|passcode|engångs(?:kod|lösen)|one.time (?:code|pin|pass)|säkerhetskod|verifieringskod|verification code|security code|recovery code|återställ|inloggningskod|sign.in code|leveransadress|fakturaadress|hemadress|(?:delivery|billing|shipping|home) address/i;
  const given=/(?:lösenord|password|passcode)[^\n:=]{0,20}[:=]\s*(?!https?:)\S|(?:\b(?:otp|pin|2fa|mfa|token)\b|bankid.?kod|engångs(?:kod|lösen)|one.time (?:code|pin|pass)|säkerhetskod|verifieringskod|(?:verification|security|recovery) code|återställningskod|inloggningskod|sign.in code)[^\n\d]{0,30}\d[\d -]{3,9}(?!\d)/i;
  // Normalisera osynliga tecken och sammansatta bokstäver så att filter inte kan kringgås.
  function tidy(value){
    return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u00ad\u034f\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'')
      .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g,' ').normalize('NFC');
  }
  // Långa blankstegsföljder ger annars kvadratisk tid i senare mönster.
  const squeeze=s=>s.replace(/\s{2,}/g,m=>m.includes('\n')?'\n':' ');
  // null betyder säkerhetsmeddelande: varken innehåll eller fält får analyseras.
  // Annars tas bara meningar med känsliga ord bort, så att ett kvitto med
  // "Glömt lösenord?" i sidfoten fortfarande kan granskas.
  function mail(subject,body){
    const head=squeeze(tidy(subject)),text=squeeze(tidy(body));
    if(word.test(head)||given.test(text))return null;
    const clean=text.replace(/https?:\/\/\S{0,2048}/gi,'https://')
      .replace(card,(all,number)=>all.replace(number,'\u0001'));
    const parts=clean.match(/[^\n.!?;|]*[\n.!?;|]?/g)||[];
    return {subject:mask(head),body:squeeze(mask(parts.filter(s=>!s.includes('\u0001')&&!word.test(s)).join('')))};
  }
  return Object.freeze({mask,mail,tidy});
})();
// </shield>
