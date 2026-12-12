'use strict';
// Samordnar bara tillstånd att hämta. Inga token, API-adresser eller mejl i kön.
function createMailQueue(now=Date.now, schedule=setTimeout, cancel=clearTimeout){
  const pending=new Map(), limits=new Map();
  let active=null,timer,globalNext=0,gmailNext=0;
  function pump(){
    cancel(timer);
    if(active)return;
    const time=now();
    let wake=Infinity;
    for(const [owner,item] of pending){
      const limit=limits.get(owner);
      const due=Math.max(globalNext,limit.next,item.cost?gmailNext:0);
      if(due>time){wake=Math.min(wake,due);continue}
      pending.delete(owner);
      active=owner;
      // 4 800 Gmail-enheter/minut per konto, 20 % marginal till 6 000.
      // Minst 110 ms mellan alla starter, även vid byte av konto.
      globalNext=time+110;
      limit.next=time+Math.max(110,item.cost*60000/4800)*limit.factor;
      owner.worker.postMessage({type:'permit',id:item.id});
      return;
    }
    if(Number.isFinite(wake))timer=schedule(pump,Math.min(wake-time,2147483647));
  }
  function release(owner){
    pending.delete(owner);
    if(active===owner)active=null;
    pump();
  }
  return {
    handle(owner,data){
      if(data.type==='enqueue'){
        if(!limits.has(owner))limits.set(owner,{next:0,factor:1});
        pending.set(owner,data);
        pump();
      }else if(data.type==='release'){
        if(active===owner){
          const limit=limits.get(owner);
          if(data.delay){
            limit.factor=Math.min(8,limit.factor*2);
            limit.next=Math.max(limit.next,now()+data.delay);
            if(data.project)gmailNext=Math.max(gmailNext,limit.next);
          }else if(data.success)limit.factor=Math.max(1,limit.factor*.95);
        }
        release(owner);
      }else return false;
      return true;
    },
    release,
    remove(owner){limits.delete(owner);release(owner)},
    transfer(previous,owner){
      const old=limits.get(previous);
      if(old)limits.set(owner,old);
      this.remove(previous);
    }
  };
}
createMailQueue.version='0.7.1';
