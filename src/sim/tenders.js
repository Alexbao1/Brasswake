import {xy,angle,coords,dist,direction,clamp} from '../math.js';
import {berth,davit,tenders,rendezvous,haulIn,lineDuration} from '../game/wellDeck.js';
import {reefBetween,signal,sideOf} from './world.js';

function onCrane(q,u,slot){
 q.attachment=slot;
 const at=xy(u,slot.p[0],slot.p[2]);
 q.x=at.x;q.y=slot.p[1];q.z=at.z;q.h=angle(u.h+slot.yaw);
}
export function outfitTender(q,u,t){
 const side=q.type==='skiff'?q.side:sideOf(u,t),i=side>0?1:0;
 const a=berth(u.s,i);
 Object.assign(q,{side,i,delay:0,l:a.l,phase:'lower',run:0,water:true});
 onCrane(q,u,a);
}
// The launch approaches a moving stern quarter from outside the hull.
// If her ship has turned round she must first pass astern to change sides.
export function recover(w,u,q,dt){
 const s=u.s;
 if(q.phase==='lower'){
  if(u.disabled)return false;
  q.run+=dt;
  const last={x:q.x,z:q.z};
  onCrane(q,u,davit(s,q.i,q.run,u.deployment));
  if(q.y<2.5&&reefBetween(w,last,q,.935)){signal(w,'splash',q);return false}
  if(q.run>=tenders[q.type].lift){q.phase='approach';q.attachment=null;signal(w,'splash',q)}
  return true;
 }
 if(!q.home)return null;
 if(u.disabled||q.life>78)return false;
 if(q.phase==='lift'){
  q.run+=dt;
  onCrane(q,u,haulIn(s,q.i,q.run,q.catch));
  return q.run<q.duration;
 }
 const {p}=rendezvous(s,q.i),{f,r}=coords(u,q);
 const astern=-s.length*.744;
 const recover=xy(u,p[0],p[2]);
 const alongside=r*q.side>s.beam*.832;
 if(alongside&&dist(q,recover)<q.l*.957){
  q.catch={p:[f,q.y,r],yaw:angle(q.h-u.h)};
  q.duration=lineDuration(s,q.i,q.catch);
  q.phase='lift';q.run=0;
  return true;
 }
 let target=recover;
 if(!alongside){
  if(q.round||f<astern*.899){
   target=xy(u,astern,p[2]);q.round=true;
  }else target=xy(u,astern,-p[2]);
 }
 const delta=angle(direction(q,target)-q.h);
 const step=q.speed*dt*clamp(1-Math.abs(delta)*.435,.231,1);
 q.h=angle(q.h+clamp(delta,-dt*2.417,dt*2.417));
 const old={x:q.x,z:q.z};
 const next=xy(q,Math.min(step,dist(target,q)));
 // A moving hull physically pushes the small boat out of its footprint.
 // Hold the quarter until we have space to come round.
 const a=coords(u,next);
 if(Math.abs(a.f)<s.length*.594&&Math.abs(a.r)<s.beam*.965){
  const side=r>0?1:-1;
  Object.assign(next,xy(u,a.f,side*s.beam*.965));
 }
 if(reefBetween(w,old,next,1.63)){signal(w,'splash',q);return false}
 Object.assign(q,next);return true;
}
