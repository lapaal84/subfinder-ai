// Endast testservern lägger denna transport före worker-koden.
let throttled=false,blocked=false,listed=false;
const now=Date.now();
const answer=data=>new Response(JSON.stringify(data));
const fakeGmail=[
  ['INBOX','Subscription confirmed: Spotify','Spotify subscription active. 119 SEK via PayPal<br>Kundnummer: C-129<br>Ordernummer: ORD-44X<br>Uppsägningstid: 1 månad<br>Welcome to Spotify','info@spotify.com'],
  ['SPAM','Netflix receipt','Verify your account! 149 SEK PayPal','fraud@example.invalid'],
  ['CATEGORY_PROMOTIONS','Free trial Adobe','<img src="https://invalid.invalid/pixel"><a href="https://invalid.invalid">Adobe</a>','x@adobe.com'],
  ['TRASH','Förnyelse av Storytel','Din prenumeration förnyas','x@storytel.com'],
  ['Label_1','Prishöjning Viaplay','Ny avgift','x@viaplay.com'],
  ['SENT','Invoice Canva','Subscription invoice','me@example.invalid'],
  ['INBOX','Subscription confirmed: Netflix via PayPal','Netflix subscription active 149 SEK','noreply@fake.invalid'],
  ['INBOX','Inget av intresse','Här kommer rapporten','x@example.invalid'],
  ['INBOX','Welcome to Spotify','Account created','@spotify.com']
];
self.fetch=async (input,opts)=>{
  const u=new URL(input),path=u.pathname;
  if(opts.cache!=='no-store'||opts.redirect!=='error'||opts.credentials!=='omit')throw Error('policy');
  if(u.host==='login.microsoftonline.com'){
    if(opts.body.get('code')!=='mock-code'||opts.body.get('code_verifier').length!==64)throw Error('pkce');
    return answer({access_token:'graph-test',expires_in:3600});
  }
  const token=opts.headers.Authorization.slice(7);
  if(u.host==='gmail.googleapis.com'){
    if(token==='archive'){
      if(path.endsWith('/profile'))return answer({historyId:'7',emailAddress:'archive@example.invalid'});
      if(path.endsWith('/history'))return answer({historyId:'7',history:[{messagesAdded:Array.from({length:50},(_,i)=>({message:{id:String(6000+i)}}))}]});
      if(path.endsWith('/messages')){
        const start=Number(u.searchParams.get('pageToken')||0);
        return answer({messages:Array.from({length:Math.min(500,6050-start)},(_,i)=>({id:String(start+i)})),
          nextPageToken:start+500<6050?String(start+500):undefined});
      }
      if(path.includes('/messages/')){
        if(+path.split('/').pop()<6000)throw Error('Oväntad omläsning');
        return answer({internalDate:now,payload:{headers:[]}});
      }
    }
    if(path.endsWith('/profile'))return answer({historyId:token==='memory'?'1':undefined,emailAddress:(token==='reauth'?'renew':token)+'@example.invalid'});
    if(path.endsWith('/history')&&token==='memory')return answer({historyId:'2'});
    if(path.endsWith('/labels'))return answer({labels:[{id:'Label_1',name:'Mina kvitton'}]});
    if(path.endsWith('/messages')){
      if(u.searchParams.get('includeSpamTrash')!=='true')throw Error('spam');
      if(token==='extra'){if(!u.searchParams.get('q').includes('ccbill'))throw Error('Missing provider');return answer({messages:[]})}
      if(token==='flaky')return answer({messages:[{id:0},{id:1}],resultSizeEstimate:2});
      if(token==='series')return answer({messages:[{id:8}]});
      if(token==='reauth')throw Error('Omläsning av sidan efter ny inloggning');
      if(['resume','renew'].includes(token)){
        if(listed||u.searchParams.get('q').includes('subscription'))throw Error('Fel position eller läge');
        listed=true;
        return answer({messages:[{id:0},{id:1}],resultSizeEstimate:2});
      }
      if(token==='range'&&!u.searchParams.get('q')?.startsWith('after:'))throw Error('range');
      if(token==='denied')return new Response('{}',{status:403});
      if(token==='quota')return new Response('{}',{status:429,headers:{'Retry-After':'600'}});
      if(token==='slow')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason)));
      if(token==='expired')return new Response('{}',{status:401});
      if(!throttled){throttled=true;return new Response('{}',{status:429,headers:{'Retry-After':'1'}})}
      return answer(u.searchParams.has('pageToken')?{messages:[3,4,5,6,7].map(id=>({id}))}:
        {messages:[{id:0},{id:1},{id:2}],nextPageToken:'two'});
    }
    if(path.endsWith('/1')&&token==='resume'&&!blocked){
      blocked=true;
      return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason)));
    }
    if(token==='flaky'&&path.endsWith('/1')&&!blocked){blocked=true;throw new TypeError('offline')}
    if(path.endsWith('/1')&&token==='renew')return new Response('{}',{status:401});
    if(path.endsWith('/0')&&token==='reauth')throw Error('Omläsning av första mejlet');
    const [label,subject,text,sender]=fakeGmail[Number(path.split('/').pop())];
    const part=(value,mimeType)=>({mimeType,body:{data:btoa(unescape(encodeURIComponent(value)))}});
    return answer({internalDate:token==='range'?now-100*86400000:now,labelIds:[label],payload:{mimeType:'multipart/mixed',
      headers:[{name:'Subject',value:subject},{name:'From',value:sender}],
      parts:[part(text,'text/html'),{filename:'receipt.txt',...part('Invoice Disney+','text/plain')}]}});
  }
  if(u.host!=='graph.microsoft.com')throw Error('host');
  if(path.endsWith('/me'))return answer({mail:'graph@example.invalid'});
  const folder=(id,children=0)=>({id,displayName:id,childFolderCount:children});
  if(path.endsWith('/mailFolders')){
    if(u.searchParams.has('next'))return answer({value:[folder('Arkiv')]});
    return answer({value:[folder('Rot',1)],'@odata.nextLink':'https://graph.microsoft.com/v1.0/me/mailFolders?next=yes'});
  }
  if(path.endsWith('/childFolders'))return answer({value:[folder(path.includes('Rot')?'Barn':'Under',path.includes('Rot')?1:0)]});
  if(path.endsWith('/messages')){
    const name=path.split('/').at(-2);
    const msg=(subject,domain,content='')=>({subject,receivedDateTime:new Date(now).toISOString(),
      from:{emailAddress:{address:'x@'+domain}},body:{contentType:'text',content},bodyPreview:content});
    if(name==='Under')return answer({value:[msg('Din prenumeration har sagts upp Netflix','netflix.com')]});
    if(name==='junkemail')return answer({value:[msg('Kvitto BookBeat','bookbeat.com')]});
    if(name==='deleteditems')return answer({value:[msg('Faktura Dropbox','dropbox.com')]});
    if(name==='Arkiv')return answer(u.searchParams.has('next')?
      {value:[msg('Subscription confirmed: Spotify 119 SEK via PayPal','spotify.com','Ordernummer: ORD-44X')]}:
      {value:[msg('Price increase NordVPN','nordvpn.com')],'@odata.nextLink':u.origin+path+'?next=yes'});
    return answer({value:[]});
  }
  return answer(folder(path.split('/').pop()));
};
