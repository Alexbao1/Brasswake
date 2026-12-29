// A berth is a continuous fender face between the round pilings. An
// escort may wait in the pool or steer clear, never move its station or
// the flagship. All orders still go through steerShip and keel contacts.
import {angle,clamp,PI,coords} from '../math.js';
import {pilotHelm} from '../sim/navalMotion.js';
import {shores,localPoint,QUAY_EDGE} from './archipelago.js';
import {localLand} from './shiphandling.js';

function quayAt(p){
 const post=localLand(p).find(b=>b.jetty);
 if(!post)return;
 const land=shores[post.port],q=localPoint(land,p);
 const off=q.z-land.r-QUAY_EDGE;
 if(Math.abs(q.x)>435||off>338||off< -180)return;
 return {land,x:q.x,off};
}

// A ship tied alongside starts inshore of its own afterguard. There is
// no reason for that escort to turn back across the pier to close a gap
// that the departing flagship is already closing for her.
export function waitInPool(v,i,mark){
 const {n,lead,info}=v,p=n.fleet[i];
 if(n.path[0]?.gate!=='out')return false;
 const place=quayAt(p);
 if(!place||place.off<94)return false;
 const {land,x}=place,q=localPoint(land,mark);
 const dir=Math.sign(Math.cos(lead.h-land.yaw));
 return Math.abs(x)<280&&Math.abs(q.x)<260&&(q.x-x)*dir<-.52*info[i].length&&
  q.z-land.r-QUAY_EDGE<place.off-15;
}

// Start the turn while a loaded hull still answers the rudder. Lock one
// side during the approach rather than alternating at every bollard.
export function roundQuay(v,i,request){
 const p=v.n.fleet[i],s=v.info[i],place=quayAt(p);
 if(!place||request.speed<=0)return;
 const {land,x,off}=place,theta=p.h-land.yaw,cos=Math.cos(theta),sin=Math.sin(theta);
 const reach=.5*s.length+7.5*s.speed+5.4*Math.max(0,p.speed);
 // An approach parallel to the wall can otherwise run straight into
 // its end. Stay outside the shoulder until there is room to turn in.
 if(Math.abs(x)>76&&cos*Math.sign(x)<-.12){
  const toEnd=Math.max(0,(Math.abs(x)-103)/Math.abs(cos));
  if(toEnd<reach+38&&off<89&&off+sin*toEnd<68){
   request.aim=angle(land.yaw+(x>0?PI-1.17:1.17));
   request.speed=Math.min(request.speed,s.speed*.54);
   return;
  }
 }
 if(off<0||sin>=-.055)return;
 const along=off/-sin;
 if(along>reach||Math.abs(x+cos*along)>108+s.beam)return;
 const previous=v.orders[i]?.quaySide;
 const side=previous===-1||previous===1?previous:Math.abs(cos)>.17?Math.sign(cos):Math.sign(x)||1;
 request.quaySide=side;
 request.aim=angle(land.yaw+(side>0?.37:PI-.37));
 const space=Math.max(0,along-.53*s.length);
 request.speed=Math.min(request.speed,s.speed*clamp(.23+space/275,.23,.66));
}

function sternFree(v,i){
 const p=v.n.fleet[i],s=v.info[i];
 const length=s.length*.5+34;
 for(const land of localLand(p)){
  const {f,r}=coords(p,land);
  if(f>=0)continue;
  if(Math.hypot(Math.min(0,f+length),r)<land.r+s.beam*.5+2)return false;
 }
 for(let j=0;j<v.n.fleet.length;j++){
  if(i===j)continue;
  const {f,r}=coords(p,v.n.fleet[j]),other=v.info[j];
  if(f<0&&f> -length-other.length*.5-10&&Math.abs(r)<s.beam+other.length*.5+6)return false;
 }
 return true;
}

// A save can resume with an escort already pinned against the fenders.
// Require sustained failed headway and a safe stern corridor before
// paying out one line. The launch only pulls on its own ship. As on
// the bridge the crew spends three seconds at either end of the haul.
export function freeBow(v,i,order,old){
 const {n}=v,p=n.fleet[i],s=v.info[i],t=n.time;
 if(s.drive!=='sail')return order;
 p.warp=0;
 if(!n.path.length||n.anchor!=='up'||n.job)return order;
 if(old?.retry>t)order.retry=old.retry;
 let end=old?.haulEnd,aim=old?.releaseAim;
 if(!(end+27>t&&Number.isFinite(aim))){
  if(order.retry||Math.abs(p.speed)>.67||order.speed<=0||v.avoid[i])return order;
  const place=quayAt(p);
  if(!place)return order;
  const {land,x,off}=place,a=p.h-land.yaw,against=-Math.sin(a);
  const nose=off-against*(s.length-s.beam)*.5-s.beam*.5;
  if(against<.41||Math.abs(x)>112||off< -34||nose>2.8)return order;
  // Ease the canvas while confirming the grounding. Do not spend the
  // observation period repeatedly driving the bow against the berth.
  order.speed=0;order.towSpeed=0;
  order.pinned=old?.pinned??t;
  if(t-order.pinned<6||!sternFree(v,i))return order;
  end=t+32;
  // If equally close to either side, turn towards the wind: backing
  // the jib helps pay off the bow before the full cloth can fill again.
  const side=Math.abs(Math.cos(a))>.36?Math.cos(a):-Math.cos(v.wind-land.yaw);
  aim=angle(land.yaw+(side>0?.42:PI-.42));
  order.retry=t+138;
 }
 if(v.avoid[i]||t<end&&!sternFree(v,i))return order;
 const memo={retry:order.retry,haulEnd:end,releaseAim:aim};
 if(t<end){
  p.warp=clamp(end-t,0,32);
  return {...memo,speed:0,helm:0,lock:true,warp:1.1*clamp(Math.min(32-p.warp,p.warp)/3)};
 }
 if(Math.abs(angle(aim-p.h))<.19)return order;
 return {...memo,speed:2.35,tender:true,towSpeed:2.35,helm:pilotHelm(p,s,aim),aim};
}
