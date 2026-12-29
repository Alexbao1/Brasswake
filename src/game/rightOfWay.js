// Look ahead at the actual keels. The captain can change her own helm
// and canvas, never the guide's course or anybody's position. The coarse
// preview is disposable. Only the chosen controls enter the real integrator.
import {angle,coords,dist,clamp} from '../math.js';
import {seaHelm as pilotHelm} from '../sim/navalMotion.js';
import {clearanceAt,steerShip,keelGap} from './shiphandling.js';
import {pilotage,rigLimit,setCanvas} from './sailing.js';
import {passingOrder} from './passing.js';
export {checkStragglers} from './formationCalls.js';

const seconds=20;
const minimum=(s,t)=>(s.length+t.length)*.5;
function approaching(a,b,s,t){
 const dx=b.x-a.x,dz=b.z-a.z;
 const span=minimum(s,t),range=span+228;
 if(Math.abs(dx)>range||Math.abs(dz)>range)return false;
 const vx=(a.vx||0)-(b.vx||0),vz=(a.vz||0)-(b.vz||0);
 const urgent=dx*dx+dz*dz<(span+16)**2;
 if(urgent)return true;
 const dot=dx*vx+dz*vz;
 const curving=Math.abs(b.rudder||0)+Math.abs(a.rudder||0)>.009;
 if(curving&&dx*dx+dz*dz<(span+136)**2)return true;
 if(dot<Math.hypot(dx,dz)*.29)return false;
 const until=clamp(dot/(vx*vx+vz*vz||1),0,seconds);
 return (dx-vx*until)**2+(dz-vz*until)**2<(span+36)**2;
}
function forecast(v,j){
 const p=v.n.fleet[j],u={...p},s=v.info[j],list=[];
 const issued=j===0?v.lastOrder:v.orders[j];
 const order={speed:p.shaft??p.speed,helm:p.wheel||0,...issued,wind:v.wind};
 for(let i=1;i<=seconds;i++){
  if(Number.isFinite(order.aim))order.helm=pilotHelm(u,s,order.aim);
  else if(i>8)order.helm=0;
  steerShip(u,s,order,1,v.current);
  list.push({x:u.x,z:u.z,h:u.h});
 }
 return list;
}
function predict(v,i,j,path,choice){
 const s=v.info[i],t=v.info[j],u={...v.n.fleet[i]};
 const order={...choice,wind:v.wind};
 let min=1e6,when=0,gap=0,room=1e6;
 for(let k=0;k<path.length;k++){
  if(Number.isFinite(order.aim))order.helm=pilotHelm(u,s,order.aim);
  steerShip(u,s,order,1,v.current);
  gap=keelGap(u,path[k],s,t).gap;
  if(gap<min){min=gap;when=k+1}
  if(k%3===1){
   room=Math.min(room,clearanceAt(u)-s.length*.5);
   for(let m=0;m<v.n.fleet.length;m++)if(i!==m&&m!==j){
    const p=v.n.fleet[m];
    if(Math.abs(p.x-u.x)>360||Math.abs(p.z-u.z)>360)continue;
    const q={x:p.x+(p.vx||0)*(k+1),z:p.z+(p.vz||0)*(k+1),h:p.h};
    room=Math.min(room,keelGap(u,q,s,v.info[m]).gap);
   }
  }
 }
 const score=clamp(min,-12,28)*2+clamp(gap,-12,72)*.35+Math.min(0,room-12)*3.4;
 return {min,when,gap,room,score};
}
function choice(v,i,goal,rate,move,tender){
 const s=v.info[i],p=v.n.fleet[i],helm=pilotHelm(p,s,goal);
 return {...setCanvas(v,i,rate,helm,tender),aim:goal,move};
}
function counter(v,i,j,order){
 const a=v.n.fleet[i],b=v.n.fleet[j],s=v.info[i],t=v.info[j];
 const path=forecast(v,j);
 const base=predict(v,i,j,path,order);
 const now=keelGap(a,b,s,t).gap;
 const threshold=clamp((s.beam+t.beam)*.85,15,32);
 // Two long vessels already following each other at safe speed and
 // making no appreciable closure need not take turns waiting.
 if(base.min>=threshold||now<base.min+.4&&base.gap>now+8||
   now>5&&base.min>now-2&&Math.cos(a.h-b.h)>.925&&Math.abs(a.speed-b.speed)<.7)return null;
 // Turn into the clear sector, ease to pass astern, or keep enough way
 // to cross out of danger. Closing the throttle is unsafe when the guide
 // is about to drive through a stationary wing.
 const alongside=coords(a,b),away=alongside.r>0?-1:1;
 const tender=s.drive==='sail'&&pilotage(v,i),max=rigLimit(v,i);
 const hold=v.avoid[i];
 const options=[choice(v,i,a.h,0,'ease',tender),choice(v,i,a.h,max*.91,'ahead',tender)];
 for(const side of [away,-away]){
  const turn=angle(a.h+side*1.12),move=side>0?'right':'left';
  options.push(choice(v,i,turn,max*.82,move,tender));
  options.push(choice(v,i,turn,max*.37,move,tender));
 }
 if(s.drive!=='sail'&&alongside.f>0)options.push(choice(v,i,a.h,-max*.27,'back',false));
 let best=order,score=base.score;
 for(const option of options){
  const q=predict(v,i,j,path,option);
  const rank=q.score+(hold?.move===option.move?7:0);
  if(rank>score+.25){best=option;score=rank}
 }
 return {j,min:base.min,when:base.when,move:best.move||'hold',order:best};
}

function report(v,i,risk){
 const {n,lead}=v,p=n.fleet[i],at=n.time;
 if(n.path.length||n.anchor!=='up'||v.c.battle)return;
 const prior=v.radio[i];
 const same=prior&&at-prior.seen<6;
 const first=same?prior.first:at;
 const times=prior&&at-prior.seen<74?prior.times+(same?0:1):1;
 const ask=times>1||at-first>=13;
 const wasAsked=!!(same&&prior.ask);
 v.radio[i]={first,seen:at,times,ask};
 // A station report must never lock out a subsequent collision warning.
 const speaking=v.call&&at-v.call.at<6&&!['astern','upwind','caught'].includes(v.call.move);
 if(same&&(!ask||wasAsked)||speaking||
    v.lastVoice?.[i]>at-19&&!ask||v.lastVoice?.[i]>at-31&&ask&&v.lastAsk?.[i]>at-38)return;
 (v.lastVoice??=[])[i]=at;
 if(ask)(v.lastAsk??=[])[i]=at;
 const point=coords(lead,p);
 const side=Math.abs(point.r)<14?(point.f>0?'正前':'正后'):(point.r>0?'右':'左')+'舷'+(point.f>45?'前方':point.f< -45?'后方':'');
 v.call={at,i,side,move:risk.move,ask,urgent:risk.min<5&&risk.when<12,until:at+(ask?10:7),seconds:risk.when};
 v.alert=true;
}
export function keepClear(v,i,order){
 const {n,info}=v,p=n.fleet[i],s=info[i],old=v.avoid[i];
 if(n.anchor!=='up')return order;
 if(old&&old.until>n.time){
  const next={...old.order};
  if(Number.isFinite(next.aim))next.helm=pilotHelm(p,s,next.aim);
  return next;
 }
 order=passingOrder(v,i,order);
 // A member with lower serial in the sailing list stands on. Give way
 // to the guide first. Both captains may take emergency action up close.
 for(let j=0;j<n.fleet.length;j++){
  if(i===j)continue;
  const b=n.fleet[j],t=info[j];
  if(j>i){
   const gap=dist(p,b)-minimum(s,t);
   // A ship standing on still needs time to clear a turning bow. The
   // opposing ship may already be stopped or backing to avoid someone else.
   if(gap>9&&(gap>108||Math.cos(p.h-b.h)>.14||coords(p,b).f<=0))continue;
  }
  if(!approaching(p,b,s,t))continue;
  const risk=counter(v,i,j,order);
  if(!risk)continue;
  if(order.pass)risk.order.pass=order.pass;
  v.avoid[i]={...risk,until:n.time+(risk.when<6?1.15:2.3)};
  if(!j)report(v,i,risk);
  if(risk.min<5)v.closeUntil=n.time+2.6;
  return risk.order;
 }
 v.avoid[i]=null;
 return order;
}
