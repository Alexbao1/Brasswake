import {channel,secondsLeft} from '../sim/officers.js';
import {STEP} from '../sim/world.js';

// "预计最迟收到" describes the chosen signal, not the slowest ship in
// the squadron. Repeated orders retain their existing receipt deadline.
export function signalPreview(w,ships,order,target=0){
 const id=order==='focus'?target:0;
 if(!ships.length||order==='focus'&&!id)return {enabled:false,label:'—'};
 let fresh=0,pending=0,time=0,echo=false;
 for(const u of ships){
  const post=u.watch,next=post.pending||post;
  const tactic=order==='resume'?post.standing:order;
  if(next.tactic===tactic&&next.target===id){
   if(post.pending){
    pending++;time=Math.max(time,secondsLeft(w,next));
    if(next.via)echo=true;
   }
   continue;
  }
  const path=channel(w,u,tactic);
  fresh++;time=Math.max(time,path.ticks*STEP);
  if(path.via)echo=true;
 }
 const delay=(Math.ceil(time*10-1e-5)/10).toFixed(1)+' 秒';
 const label=fresh?(echo?'回声 · ':'')+delay:pending?'在途 · '+delay:'已执行';
 return {enabled:fresh>0,label,time,fresh,pending,echo};
}
