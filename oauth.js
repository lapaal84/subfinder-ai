'use strict';
const version='0.7.6';
// Separat flik utan opener. Microsofts kod och OAuth-state kommer i fragmentet.
const params=new URLSearchParams(location.hash.slice(1));
history.replaceState(null,'',location.pathname);
const state=params.get('state');
if(/^[a-f0-9]{64}$/.test(state)){
  const channel=new BroadcastChannel('sf-'+state);
  const message=document.getElementById('message');
  function finish(data){
    channel.postMessage({...data,version});
    message.textContent='Gå tillbaka till SubFinder och kontrollera anslutningen.';
    channel.close();
    window.close();
  }
  if(params.has('code')||params.has('error')){
    finish({type:'ms',code:params.get('code')});
  }else{
    channel.onmessage=({data})=>{
      channel.onmessage=null;
      if(data?.version!==version){finish({type:'error'});return}
      if(data.provider==='ms'){
        const query=new URLSearchParams({
          client_id:data.clientId,response_type:'code',response_mode:'fragment',
          redirect_uri:new URL('./oauth.html',location.href).href,
          scope:'https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read',
          state,code_challenge:data.challenge,code_challenge_method:'S256',prompt:'select_account'
        });
        location.replace('https://login.microsoftonline.com/common/oauth2/v2.0/authorize?'+query);
      }else if(data.provider==='gmail'){
        const sdk=document.createElement('script');
        sdk.src='https://accounts.google.com/gsi/client';
        sdk.onerror=()=>finish({type:'sdk-error'});
        sdk.onload=()=>{try{
          const scope='https://www.googleapis.com/auth/gmail.readonly';
          const client=google.accounts.oauth2.initTokenClient({
            client_id:data.clientId,scope,include_granted_scopes:false,state,
            // Vid förlängning föreslås samma konto. Arbetaren kontrollerar ändå kontot.
            ...(typeof data.hint==='string'&&/^[^\s@]{1,64}@[^\s@]{1,255}$/.test(data.hint)?{prompt:'',login_hint:data.hint}:{prompt:'select_account'}),
            callback:r=>{
              if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,scope)){
                finish({type:'error'});return;
              }
              finish({type:'gmail',access_token:r.access_token,expires_in:r.expires_in});
            },
            error_callback:()=>finish({type:'error'})
          });
          message.textContent='Välj konto och godkänn läsning av Gmail. Inga ändringar görs.';
          const button=document.getElementById('login');
          button.hidden=false;
          button.onclick=()=>{try{client.requestAccessToken()}catch{finish({type:'error'})}};
        }catch{finish({type:'sdk-error'})}
        };
        document.head.append(sdk);
      }
    };
    channel.postMessage({type:'ready',version});
  }
}
