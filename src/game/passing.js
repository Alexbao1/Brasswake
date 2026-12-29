// A captain chasing a forward station must leave the slower ship's wake.
// Stay alongside until the stern has cleared her bow, then resume ordinary
// station keeping. The signed index lives with the helm order, so saving
// halfway through the manoeuvre preserves the chosen side.
import {angle,clamp,coords,xy} from '../math.js';
import {seaHelm as pilotHelm} from '../sim/navalMotion.js';
import {CLOSE_HAUL,windAngle} from './propulsion.js';
import {clearanceAt} from './shiphandling.js';
import {reach,setCanvas} from './sailing.js';

function passingSide(v,i,j,rel,room){
 const {n,lead,info}=v,b=n.fleet[j],s=info[i];
 const flank=coords(lead,b).r;
 let side=0,best=-Infinity;
 for(const hand of [1,-1]){
  const goal=xy(b,0,hand*room,lead.h);
  if(clearanceAt(goal)<s.length+65)continue;
  if(s.drive==='sail'&&Math.abs(windAngle(lead.h+hand*.55,v.wind))<CLOSE_HAUL)continue;
  // Prefer a clear outer flank and avoid crossing a wake twice.
  let score=hand===Math.sign(flank)?7:0;
  score+=hand*clamp(rel.r,-24,24);
  for(let k=0;k<n.fleet.length;k++){
   if(k===i||k===j)continue;
   const other=coords(b,n.fleet[k],lead.h);
   if(other.f<rel.f-60||other.f>180)continue;
   score-=Math.max(0,room-Math.abs(other.r-hand*room));
  }
  if(score>best){best=score;side=hand}
 }
 return side;
}
export function passingOrder(v,i,order){
 const {n,lead,info}=v,p=n.fleet[i],s=info[i],last=v.orders[i];
 if(n.approach||order.anchor||order.quaySide||order.speed<0||lead.speed<1.6||
    Math.abs(lead.rudder)>.014||Math.cos(p.h-lead.h)<.58)return order;
 const held=last?.form===n.form&&Number.isInteger(last.pass)?last.pass:0;
 const mark=v.station(i);
 if(!held){
  const error=coords(p,mark,lead.h);
  if(error.f<115||Math.abs(error.r)>n.pitch*.48||Math.cos(p.h-lead.h)<.92)return order;
 }
 if(clearanceAt(p)<s.length+150)return order;
 let j=-1,gap=Infinity,relative;
 for(let k=0;k<i;k++){
  const b=n.fleet[k],locked=Math.abs(held)===k+1;
  if(held&&!locked||b.speed<1.2||Math.abs(b.rudder)>.016||Math.cos(b.h-lead.h)<.97)continue;
  const rel=coords(b,p,lead.h),span=(s.length+info[k].length)*.5;
  if(locked?rel.f>span+28||rel.f< -440||Math.abs(rel.r)>n.pitch*.88:
     rel.f> -span*.67||rel.f< -span-208||Math.abs(rel.r)>n.pitch*.38)continue;
  const aim=coords(b,mark,lead.h);
  if(aim.f<span+10||Math.abs(aim.r)>n.pitch*.37||-rel.f>=gap)continue;
  gap=-rel.f;j=k;relative=rel;
 }
 if(j<0)return order;
 const b=n.fleet[j],room=n.pitch*.47,limit=reach(v,i,lead.h);
 if(limit<b.speed+.45)return order;
 const hand=Math.sign(held)||passingSide(v,i,j,relative,room);
 if(!hand)return order;
 const ahead=Math.max(0,gap-(s.length+info[j].length)*.5-69);
 const lateral=hand*relative.r;
 const clearance=clamp((lateral-22)/(room-29));
 const rate=Math.min(limit,b.speed+.6+ahead*.036+clearance*5.4);
 const aim=angle(lead.h+Math.atan2(hand*room-relative.r,Math.max(68,8*p.speed)));
 if(s.drive==='sail'&&Math.abs(windAngle(aim,v.wind))<CLOSE_HAUL)return order;
 return {...setCanvas(v,i,rate,pilotHelm(p,s,aim)),aim,pass:hand*(j+1)};
}
