// A pursuit can end anywhere along the circuit, facing the wrong way.
// Find a forward tangent from the actual bow to a nearby duty leg. Round
// the two turns into a spline so even the outside file rejoins smoothly.
import {mod,clamp,dist,direction,xy,TAU,smooth} from '../math.js';
import {bounds} from './archipelago.js';
import {open} from './pilotage.js';
import {closestPhase,formationYaw,patrolFrame,patrolSpan,spanPose} from './patrolRoutes.js';

const cache=new WeakMap();
function tangents(start,end,radius){
 const plans=[];
 for(const a of [-radius,radius])for(const b of [-radius,radius]){
  const left=xy(start,0,a),right=xy(end,0,b),gap=dist(left,right);
  if(gap<=Math.abs(b-a)+.001)continue;
  const h=direction(left,right)-Math.asin((b-a)/gap);
  const first=mod((h-start.h)*Math.sign(a),TAU)*radius;
  const run=Math.sqrt(gap*gap-(b-a)**2);
  const length=first+run+mod((end.h-h)*Math.sign(b),TAU)*radius;
  if(length<40)continue;
  plans.push({length,point(s){
   if(s<first)return xy(left,0,-a,start.h+s/a);
   if(s<=first+run)return xy(left,s-first,-a,h);
   return xy(right,0,-b,end.h+(s-length)/b);
  }});
 }
 return plans.sort((a,b)=>a.length-b.length);
}
// For a uniform cubic B-spline, these three controls impose the position,
// tangent and curvature exactly. No yaw discontinuity at either seam.
function pin(nodes,i,p,d,yaw){
 const k=d*d*yaw/Math.max(.05,p.speed);
 for(const j of [-1,0,1]){
  const q=xy(p,j*d,k*(j?1/3:-1/6));
  nodes[i+j]=[q.x,q.z];
 }
}
function rounded(plan,start,end,spacing){
 const count=Math.round(plan.length/spacing)+2,length=count*spacing;
 if(count<5)return;
 const nodes=Array(count+3);
 pin(nodes,1,start,spacing,start.rudder);pin(nodes,count+1,end,spacing,end.yaw);
 for(let i=2;i<=count-2;i++){
  const p=plan.point((i-1)*plan.length/(count-2));nodes[i+1]=[p.x,p.z];
 }
 const spans=Array.from({length:count},(_,i)=>patrolSpan(nodes,i+1));
 const duration=2*length/(start.speed+end.speed);
 return {duration,pose(seconds){
  const u=clamp(seconds/duration),delta=end.speed-start.speed;
  const along=duration*(u*start.speed+delta*u**3*(1-u*.5))/spacing;
  const i=Math.min(count-1,Math.floor(along));
  return spanPose(spans[i],along-i,start.speed+smooth(u)*delta,spacing);
 }};
}

function navigable(route,leg){
 // Pad each sample by half the possible advance between tests. This
 // protects the entire swept formation, not just a few sampled keels.
 const count=Math.ceil(leg.duration*route.limit/22),pad=route.pad+14;
 for(let i=0;i<=count;i++){
  const p=leg.pose(leg.duration*i/count);
  if(!(p.speed>0&&p.speed<=route.limit+.0001)||Math.abs(p.yaw)>formationYaw(route,p.speed)+1e-7||
    p.x<bounds.left+pad||p.x>bounds.right-pad||p.z<bounds.top+pad||p.z>bounds.bottom-pad||!open(p,pad))return false;
  const k=p.yaw/p.speed;
  for(const {f,r,turn} of route.slots){
   const angular=p.yaw+f*p.curveRate/((1-r*k)**2+(f*k)**2);
   if(Math.abs(angular)>turn*.89)return false;
  }
 }
 return true;
}
function tangent(p,yaw,d){
 const k=d*yaw/Math.max(.05,p.speed);
 return {...xy(p,d,d*k/3),h:p.h+Math.atan(k*.5)};
}
function approach(route,start,phase){
 const end=patrolFrame(route,phase);
 if(!(start.speed>=.4&&start.speed<=route.limit)||dist(start,end)>18000)return null;
 const top=Math.max(start.speed,route.speed);
 const radius=Math.max(230,route.pad*1.86,top*1.36/Math.max(.004,formationYaw(route,top)));
 const spacing=Math.min(radius*.29,Math.max(75,route.pad*.58));
 const depart=tangent(start,start.rudder,spacing),arrive=tangent(end,end.yaw,-spacing);
 for(const plan of tangents(depart,arrive,radius)){
  const leg=rounded(plan,start,end,spacing);
  if(leg&&navigable(route,leg))return leg;
 }
 return null;
}
export function breakAway(route,w,now){
 const current={x:w.x,z:w.z,h:w.h,speed:w.speed,rudder:w.rudder||0};
 if(current.speed<.4||current.speed>route.rush+.1)return false;
 const nearest=closestPhase(route,current),near=patrolFrame(route,nearest);
 const gap=dist(current,near),lead=Math.max(430,route.pad*2.8,Math.min(1550,gap*.8));
 if(gap>9000)return false;
 let best,join;
 for(const ahead of [lead,lead*2,0,-lead,lead*3]){
  const phase=mod(nearest+ahead/route.speed,route.period);
  const leg=approach(route,current,phase);
  if(leg&&(!best||leg.duration<best.duration)){best=leg;join=phase}
  if(best&&best.duration*route.speed<gap+lead*1.24)break;
 }
 if(!best)return false;
 w.goal=current;w.last=now;w.join=join;cache.set(current,best);
 return true;
}

export function returnToStation(route,n,w){
 const leg=cache.get(w.goal)||approach(route,w.goal,w.join);
 if(!leg){
  // A coast may have moved since this voyage was saved. Keep the last
  // actual coordinates and seek a fresh approach rather than teleport.
  delete w.join;delete w.goal;return false;
 }
 cache.set(w.goal,leg);
 const elapsed=n.time-w.last;
 if(elapsed>=leg.duration){
  (n.patrolPhase??={})[route.id]=mod(w.join-(w.last+leg.duration),route.period);
  delete n.pursuit[route.id];
 }else{
  const q=leg.pose(elapsed);
  Object.assign(w,{x:q.x,z:q.z,h:q.h,speed:q.speed,shaft:q.speed,rudder:q.yaw,wheel:0});
 }
 return true;
}
