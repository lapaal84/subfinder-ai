'use strict';
// Bara biljetter och kvotvikter. Inga adresser eller token.
// Varje konto flyttas sist efter beviljad biljett.
function createMailQueue(now=Date.now,schedule=setTimeout,cancel=clearTimeout,ceiling=2){
  const pending=new Map(),limits=new Map();
  let active=0,timer,next=0,gmailNext=0,gate=0;
  function pump(){
    cancel(timer);
    if(active>=8)return;
    const time=now();
    let wake=Infinity;
    for(const [owner,list] of pending){
      const limit=limits.get(owner),item=list[0];
      // Fulla svar begränsas av kvoten. Lätta rubriksvar behöver fler samtidiga
      // anrop för att nå samma kvottakt, eftersom svarstiden då är flaskhalsen.
      if(limit.live.size>=(item.cost>20?Math.min(limit.width,ceiling):limit.width))continue;
      const due=Math.max(next,limit.next,item.cost?gmailNext:0,item.cost>=5?gate:0);
      if(due>time){wake=Math.min(wake,due);continue}
      pending.delete(owner);
      list.shift();
      if(list.length)pending.set(owner,list);
      limit.live.set(item.id,time);active++;
      // 60 enheter var 640 ms ger högst 94 fullsvar per minut.
      // 40 ms globalt ger högst 90 000 enheter/minut för den här fliken.
      next=time+40;
      limit.next=time+Math.max(item.cost?40:110,item.cost*(item.parallel?640:750)/60)*limit.factor;
      owner.worker.postMessage({type:'permit',id:item.id});
      if(pending.size)timer=schedule(pump,40);
      return;
    }
    if(Number.isFinite(wake))timer=schedule(pump,Math.min(wake-time,2147483647));
  }
  function release(owner){
    pending.delete(owner);
    const limit=limits.get(owner);
    if(limit){active-=limit.live.size;limit.live.clear()}
    pump();
  }
  return {
    // Flera flikar delar kvot. Profil, etiketter och historik (högst 2 enheter) får passera.
    hold(until){gate=until;pump()},
    handle(owner,data){
      if(data.type==='enqueue'){
        if(!limits.has(owner))limits.set(owner,{next:0,factor:1,live:new Map(),width:1,good:0});
        if(!pending.has(owner))pending.set(owner,[]);
        pending.get(owner).push(data);
      }else if(data.type==='release'){
        const limit=limits.get(owner);
        if(!limit)return true;
        const id=data.id??limit.live.keys().next().value;
        const list=pending.get(owner);
        if(list){
          const index=list.findIndex(x=>x.id===id);
          if(index>=0)list.splice(index,1);
          if(!list.length)pending.delete(owner);
        }
        if(limit.live.has(id)){
          const slow=now()-limit.live.get(id)>2500;
          limit.live.delete(id);active--;
          if(!data.success||slow||data.delay){
            limit.width=1;limit.good=0;
            if(data.delay||slow||data.network)limit.factor=Math.min(8,limit.factor*1.5);
            limit.next=Math.max(limit.next,now()+(data.delay||0));
            if(data.project)gmailNext=Math.max(gmailNext,limit.next);
          }else{
            limit.factor=Math.max(1,limit.factor*.95);
            if(++limit.good>=6){limit.width=Math.min(ceiling*2,limit.width+1);limit.good=0}
          }
        }
      }else return false;
      pump();
      return true;
    },
    release,
    remove(owner){release(owner);limits.delete(owner)},
    transfer(previous,owner){
      const old=limits.get(previous);
      this.remove(previous);
      if(old)limits.set(owner,old);
    }
  };
}
createMailQueue.version='0.7.6';
