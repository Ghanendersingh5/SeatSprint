// The browser-only edition uses one read/write transaction for each action.
const storeReady=new Promise((resolve,reject)=>{
 const req=indexedDB.open('SeatSprintLocalV2',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('trips');
 req.onsuccess=()=>resolve(req.result);
 req.onerror=()=>reject(req.error);
});
async function localRequest(url,options){
 const db=await storeReady;
 const [, ,part,action]=url.split('/');
 const id=options.headers['X-Rider'];
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('trips','readwrite'),store=tx.objectStore('trips');
  const read=store.get('demo');
  let result;
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(tx.error);
  read.onsuccess=()=>{
   const all=read.result||[],now=Math.floor(Date.now()/1000);
   const active=x=>x.state==='held'||x.state==='paid';
   let changed=false,detail='';
   for(const x of all)if(x.state==='held'&&x.deadline<=now){x.state='expired';changed=true}
   if(part==='hold'){
    const {seat,ref}=JSON.parse(options.body);
    if(all.some(x=>active(x)&&x.seat===seat||x.id===id&&x.state==='held'))detail='Seat unavailable or you already have a hold.';
    else{all.unshift({seat,ref,id,state:'held',deadline:now+90});changed=true}
   }else if(action){
    const x=all.find(item=>item.id===id&&item.ref===part);
    const [from,to]={pay:['held','paid'],release:['held','released'],refund:['paid','refunded']}[action];
    if(!x||x.state!==from)detail='Booking changed. Please refresh.';
    else{x.state=to;changed=true}
   }
   if(changed)store.put(all,'demo');
   const seats=Object.fromEntries(all.filter(active).map(x=>[x.seat,x.state]));
   const mine=all.filter(x=>x.id===id&&(active(x)||x.state==='refunded'));
   result={ok:!detail,json:async()=>({detail,now,seats,mine,ttl:90})};
  };
 });
}
