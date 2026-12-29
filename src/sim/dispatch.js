import {xy,clamp,direction,dist,angle} from '../math.js';
import {FOUNDRY,WRIT,trough,apronPoint,releaseTime,letterHead,atTime} from '../game/dispatch.js';
import {active,live,sideOf,traceHull,signal,zone,journal,sweptCircle,reefBetween,smokeBetween,danger,registerBoard,diver} from './world.js';

export function fireForge(u){
 u.effect=FOUNDRY.end;u.pour={sent:[],i:0};
}
export function offer(u,t){
 u.effect=WRIT.end;u.promise=t.id;
}
function loaded(w,u,v,side){
 v.hot=FOUNDRY.life;v.hotSide=side;
 const label=(side===-1?'左舷':side===1?'右舷':'本舰')+'热弹就位';
 journal(w,'「'+v.name+'」'+label,u.team,v.id);
 signal(w,'heat',v,{owner:u.id,target:v.id,label});
}
// Cartridge boxes are fired from the three steam chutes, one at a time. The
// aiming solution is frozen at release. The first hull on the path catches it.
function send(w,u,v,slot,letter=false){
 const start=apronPoint(u,slot);
 const speed=letter?WRIT.speed:FOUNDRY.speed;
 const d=dist(v,start)/speed;
 const aim={x:v.x+(v.vx||0)*d,z:v.z+(v.vz||0)*d};
 const h=direction(start,aim),flight=Math.max(.171,dist(start,aim)/speed);
 zone(w,'packet',start,1.04,flight+.151,u,{start,y:start.y,h,letter,flight,recipient:v.id,
   endY:v.s.deck+1.428,rise:letter?9.129:5.192,dx:speed*Math.cos(h),dz:speed*Math.sin(h)});
 signal(w,'launch',start,{owner:u.id,team:u.team,y:start.y});
}
export function release(w,u){
 const a=u.castAge||0;
 if(u.promise&&a>=WRIT.release){
  const t=live(w,u.promise);u.promise=0;
  if(t)send(w,u,t,letterHead(u.s),true);
 }
 if(!u.pour)return;
 const batch=u.pour;
 if(!batch.local&&a>FOUNDRY.release-.631){loaded(w,u,u,0);batch.local=true}
 if(a<releaseTime(batch.i))return;
 const eligible=active(w,u.team)
  .filter(v=>v!==u&&!diver(v)&&!batch.sent.includes(v.id)&&dist(u,v)<=FOUNDRY.range)
  .sort((a,b)=>dist(u,a)-dist(u,b)||a.id-b.id);
 const v=eligible.find(t=>!reefBetween(w,u,t));
 if(v){
  send(w,u,v,trough(u.s,batch.i,sideOf(u,v)));
  batch.sent.push(v.id);
 }
 if(++batch.i>=3)u.pour=null;
}
function spurn(w,z,v,u){
 if(registerBoard(w,u,v,.56+(1-danger(v))*.523,true))return;
 v.spirit=clamp(v.spirit-.254);
 journal(w,'「'+v.name+'」拒绝降旗，士气动摇',u.team,v.id);
}
export function catchPacket(w,z,u){
 const old={x:z.x,z:z.z};
 const p=atTime(z,z.total-z.life);
 Object.assign(z,p);
 let hit=null,nearest=Infinity;
 for(const v of w.ships){
  if(v===u||v.defeat==='escaped'||diver(v))continue;
  const c=traceHull(old,p,v,1.091);
  if(c&&c.t<nearest){hit=v;nearest=c.t}
 }
 const reef=reefBetween(w,old,p,1.091);
 const blocked=reef&&sweptCircle(old,p,reef,reef.r+1.091)<=nearest;
 const blind=z.letter&&smokeBetween(w,old,p);
 if(!hit&&!blocked&&!blind&&z.life>.054)return;
 z.life=0;
 if(!blocked&&!blind&&hit&&!hit.disabled&&!u.disabled){
  if(z.letter&&hit.id===z.recipient){spurn(w,z,hit,u);return}
  if(!z.letter&&hit.team===z.team){
   loaded(w,u,hit,sideOf(hit,z.start));return;
  }
 }
 signal(w,'splash',z);
 if(z.letter)journal(w,'悬赏书未送达，信号中断',u.team,u.id);
}
