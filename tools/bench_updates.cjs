// Återspela träffar med oförändrad takt i båda versionernas refreshSoon.
const vm=require('node:vm'),git=require('node:child_process'),fs=require('node:fs');
for(const version of ['587813f','WORK']){
  const code=version==='WORK'?fs.readFileSync('email.js','utf8'):git.execFileSync('git',['show',version+':email.js'],{encoding:'utf8'});
  for(const size of [1000,6000,15000,50000]){
    let count=0,time=0,next;
    const a={hits:new Map()};
    const scope={accounts:[a],results:{contains:()=>false},document:{hidden:false},partial:{},
      setTimeout(fn,ms){return next={at:time+ms,fn}},
      renderMail(){count++;vm.runInContext('dirty=0;refresh=null',scope)}};
    vm.createContext(scope);
    const start=code.indexOf('  function refreshSoon(');
    vm.runInContext('let dirty=0,refresh;'+code.slice(start,code.indexOf('\n  }',start)+4),scope);
    for(let i=0;i<size;i+=10){
      if(next&&next.at<=i*750){const t=next;next=null;t.fn()}
      time=i*750;a.hits.set(i,1);scope.refreshSoon();
    }
    console.log(version,size,count+1);
  }
}
