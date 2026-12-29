// Contact uses a rounded keel, so a broadside can approach the fenders
// much closer than the bow. Water interaction is a deliberately bounded
// gameplay approximation, not a predictive hydrodynamic model.
import {angle,clamp,approach,dist,xy} from '../math.js';
import {rigBalance} from './seamanship.js';
import {banks,keepOffBanks} from './world/geometry.js';
import {passageAt} from './world/coasts.js';
import {bounds,obstacleGroups,berths,shores,localPoint,QUAY_EDGE} from './archipelago.js';
import {advanceDrive} from '../sim/navalMotion.js';
import {seaTouch} from './deckCrew.js';

const fields=new Map(),cell=750;
const index=(x,z)=>Math.floor(x/cell)+Math.floor(z/cell)*1024;
const empty=[];
for(const group of obstacleGroups)for(const land of group){
 const pad=land.r+650;
 for(let x=Math.floor((land.x-pad)/cell);x<=Math.floor((land.x+pad)/cell);x++)
  for(let z=Math.floor((land.z-pad)/cell);z<=Math.floor((land.z+pad)/cell);z++){
   const id=x+z*1024;
   if(!fields.has(id))fields.set(id,[]);
   fields.get(id).push(land);
  }
}
export const localLand=p=>banks(p,fields.get(index(p.x,p.z))||empty);
export function clearanceAt(p){
 let min=Math.min(p.x-bounds.left,bounds.right-p.x,p.z-bounds.top,bounds.bottom-p.z);
 for(const b of localLand(p))min=Math.min(min,dist(b,p)-b.r);
 return min;
}
export function crossCurrent(p,t,wind=0){
 let factor=1;
 for(const b of localLand(p))if(b.port!=null){
  const r=berths[b.port],d=(r.x-p.x)**2+(r.z-p.z)**2;
  // The armoured harbour wall shelters the last 400 m. The tide
  // builds back up beyond the leading marks, not halfway down them.
  if(d<880**2){factor=.08+.92*clamp((Math.sqrt(d)-200)/680);break}
 }
 const a=.0027*t+p.z*.00038+p.x*.00015;
 const tide=passageAt(p,7.5+t/375).current;
 return {x:tide.x+factor*(.52*Math.cos(a)+.14*Math.cos(wind)),z:tide.z+factor*(.64*Math.sin(a+1.1)+.14*Math.sin(wind))};
}
export function compensate(p,aim,rate,current){
 const side=current.z*Math.cos(aim)-current.x*Math.sin(aim);
 return angle(aim-Math.asin(clamp(side/Math.max(2,rate),-.25,.25)));
}
export const groundTrack=p=>Math.atan2(p.vz||0,p.vx||0);
// As the wind catches the sails the bow tends to round up. A following
// swell also nudges the stern each way. No torque at anchor or without
// way, and the rudder and screw keep their own authority and inertia.
export function yawLoad(p,s,order,time){
 if(!Number.isFinite(time)||order.anchor||order.lock||p.towing||!Number.isFinite(order.wind))return 0;
 const run=clamp((Math.abs(p.speed)-.45)/4.8);
 if(!run)return 0;
 const cross=Math.sin(order.wind-p.h),phase=time*.079+.00074*p.z+.00058*p.x;
 const swell=Math.sin(phase)+.46*Math.sin(1.791*phase+1.5);
 const sail=s.drive==='sail'?clamp(p.canvas||0):0;
 const hull=s.drive==='sail'?1:s.drive==='paddle'?.57:s.drive==='screw'||s.drive==='twin'?.4:.22;
 const drift=rigBalance(sail,cross,p.sheet,order.seaForce||0);
 return run*clamp(51/s.length,.48,1.16)*(-.0092*drift+.014*hull*swell*(.35+Math.abs(cross)*.65));
}
export function steerShip(p,s,order,dt,current,time,vessel){
 const load=yawLoad(p,s,order,time)*(vessel?seaTouch(vessel):1);
 if(load)order={...order,yawLoad:load};
 const atRest=order.anchor&&Math.abs(p.speed)<.03;
 advanceDrive(p,s,{...order,inertial:true},dt);
 p.anchored=!!order.anchor;
 if(s.drive!=='sail'){
  const canvas=order.anchor||order.speed<=0?0:clamp(order.speed/s.speed*1.18);
  p.canvas=approach(p.canvas||0,canvas,dt*(canvas>p.canvas?.2:.29));
 }
 const sway=(p.sway||0)*Math.exp(-dt*.77);
 const pressure=(order.seaForce||0)*Math.sin(order.wind-p.h);
 const lateral=atRest?0:pressure+sway+(p.leeway||0)-clamp(p.speed*p.rudder*.55,-1.15,1.15);
 p.sway=atRest?0:sway;
 const k=order.anchor?0:1;
 // The launch pulls the hull through water at walking speed. Releasing
 // its line leaves a little momentum, entirely separate from the shaft.
 if(order.warp||p.warpSpeed)p.warpSpeed=approach(p.warpSpeed||0,order.warp||0,dt*(order.anchor?1:.4));
 const forward=p.speed-(p.warpSpeed||0);
 p.vx=forward*Math.cos(p.h)-lateral*Math.sin(p.h)+current.x*k;
 p.vz=forward*Math.sin(p.h)+lateral*Math.cos(p.h)+current.z*k;
 // A launch pays out a short line to a selected working vessel. The
 // pull can cross her bow. It never drives the main shaft or rotates her.
 if(order.haul||p.haulX||p.haulZ){
  const rate=dt*(order.anchor?.85:.32);
  p.haulX=approach(p.haulX||0,order.haul?.x||0,rate);
  p.haulZ=approach(p.haulZ||0,order.haul?.z||0,rate);
  p.vx+=p.haulX;p.vz+=p.haulZ;
 }
 p.x+=p.vx*dt;p.z+=p.vz*dt;
}
const backbone=s=>Math.max(0,(s.length-s.beam)*.5);
const radius=s=>s.beam*.5;
function touch(voyage,i,j,force,kind){
 const {n,vessels}=voyage;
 if(force<.58)return;
 const id=i+':'+j;
 if((voyage.bumps[id]??-99)>n.time-2.8)return;
 voyage.bumps[id]=n.time;
 n.impacts++;n.lastImpact={at:n.time,i,j,kind,force};
 const damage=clamp((force-.78)*.0038,0,.065);
 for(const k of [i,j])if(k>=0){
  const v=vessels[k];
  v.health=Math.min(v.health,Math.max(.26,v.health-damage));
 }
 voyage.slow=true;
}
function shove(p,x,z,d,impulse){
 p.x+=x*d;p.z+=z*d;
 const forward=Math.cos(p.h)*x+Math.sin(p.h)*z;
 const side=Math.cos(p.h)*z-Math.sin(p.h)*x;
 p.sway=clamp((p.sway||0)+side*impulse,-2.3,2.3);
 const v=p.speed+impulse*forward;
 p.speed=p.speed*v<=0?0:Math.sign(v)*Math.min(Math.abs(v),Math.abs(p.speed));
}
export function keepOff(voyage,i){
 const {n,info}=voyage,a=n.fleet[i],s=info[i];
 const ux=Math.cos(a.h),uz=Math.sin(a.h),half=backbone(s),r=radius(s);
 const ex=Math.abs(ux)*half+r,ez=Math.abs(uz)*half+r;
 const push=(nx,nz,depth,kind)=>{
  const force=Math.max(0,-a.vx*nx-a.vz*nz);
  shove(a,nx,nz,depth+.0001,force*1.01);
  touch(voyage,i,-1,force,kind);
  if(i===0)voyage.obstructed=true;
 };
 keepOffBanks(a,ux,uz,half,r,push);
 for(const b of fields.get(index(a.x,a.z))||empty){
  const x=a.x-b.x,z=a.z-b.z;
  if(Math.abs(x)>b.r+ex||Math.abs(z)>b.r+ez)continue;
  const t=clamp(-(x*ux+z*uz),-half,half);
  const dx=x+t*ux,dz=z+t*uz;
  const d=Math.hypot(dx,dz);
  // The keel on an older chart may already straddle a new fixed hull.
  // Choose a real normal even when the nearest point coincides exactly.
  if(d<r+b.r)push(d>1e-8?dx/d:-uz,d>1e-8?dz/d:ux,r+b.r-d,
   b.kind==='barge'?'擦碰饭驳':b.site?'擦碰海标':b.jetty?'触碰码头':'触礁');
 }
 // A flat edge spanning the gaps between the rounded jetty supports.
 for(const land of shores){
  if(Math.abs(a.x-land.x)>470||Math.abs(a.z-land.z)>470)continue;
  const q=localPoint(land,a),side=Math.sin(a.h-land.yaw);
  if(q.z<land.r-15||q.z>land.r+QUAY_EDGE+half+r)continue;
  // The shore end of the pier is solid even for a narrow cutter passing
  // between the round pilings. Do not push a ship through a whole pier.
  if(q.z<land.r+20&&Math.abs(q.x)<96+r){
   const side=q.x>0?1:-1;
   push(side*Math.cos(land.yaw),side*Math.sin(land.yaw),96+r-Math.abs(q.x),'触碰码头');
   continue;
  }
  for(const t of [-half,half]){
   if(Math.abs(q.x+Math.cos(a.h-land.yaw)*t)>62)continue;
   const overlap=land.r+QUAY_EDGE+r-q.z-side*t;
   if(overlap<=0)continue;
   push(-Math.sin(land.yaw),Math.cos(land.yaw),overlap,'触碰码头');q.z+=overlap;
  }
 }
 if(a.x-ex<bounds.left)push(1,0,bounds.left+ex-a.x,'海图边界');
 if(a.x+ex>bounds.right)push(-1,0,a.x+ex-bounds.right,'海图边界');
 if(a.z-ez<bounds.top)push(0,1,bounds.top+ez-a.z,'海图边界');
 if(a.z+ez>bounds.bottom)push(0,-1,a.z+ez-bounds.bottom,'海图边界');
}
// Closest points of the oriented keel segments. Clamping after each
// projection also handles a stationary parallel pair and a bow-on collision.
export function keelGap(a,b,s,t){
 const dx=a.x-b.x,dz=a.z-b.z,u=Math.cos(a.h),v=Math.sin(a.h),m=Math.cos(b.h),l=Math.sin(b.h);
 const dot=u*m+v*l,aa=dx*u+dz*v,bb=dx*m+dz*l;
 const h=backbone(s),k=backbone(t);
 let f=1-dot*dot>1e-7?clamp((dot*bb-aa)/(1-dot*dot),-h,h):0;
 const g=clamp(bb+f*dot,-k,k);f=clamp(g*dot-aa,-h,h);
 const x=dx+f*u-g*m,z=dz+f*v-g*l,d=Math.hypot(x,z);
 const fallback=Math.hypot(dx,dz);
 return {x:d>.0001?x/d:fallback?dx/fallback:-v,z:d>.0001?z/d:fallback?dz/fallback:u,
  gap:d-radius(s)-radius(t),f,g,dot,fore:aa};
}
function interaction(a,k,size,yaw,dt){
 if(a.anchored||Math.abs(a.speed)<.1)return;
 const thrust=k*clamp(size,.5,1.55);
 a.sway=clamp((a.sway||0)+thrust*dt,-1.8,1.8);
 a.h=angle(a.h+clamp(thrust*yaw,-.016,.016)*dt);
}
export function resolvePair(voyage,i,j,dt){
 const {n,info}=voyage,a=n.fleet[i],b=n.fleet[j],s=info[i],t=info[j];
 const limit=(s.length+t.length)*.5+64;
 if(Math.abs(a.x-b.x)>limit||Math.abs(a.z-b.z)>limit)return;
 const {x,z,gap,dot,fore}=keelGap(a,b,s,t);
 const width=s.beam*t.beam,ratio=t.beam*t.length/(s.beam*s.length);
 if(gap<4*Math.sqrt(width)&&Math.abs(dot)>.84&&Math.abs(fore)<(s.length+t.length)*.54){
  const parallel=clamp((Math.abs(dot)-.84)/.16);
  const flow=clamp((Math.abs(a.speed)+Math.abs(b.speed))/22);
  const overtaking=clamp(Math.abs(a.speed-b.speed)*.16);
  const confined=localLand(a).length&&clearanceAt(a)<120;
  const strength=parallel*flow*flow*clamp(1-gap/(4*Math.sqrt(width)))**2*(.38+overtaking*.32)*(confined?1.35:1);
  if(strength>.02){
   const slip=clamp(fore/Math.max(s.length,t.length),-.5,.5);
   interaction(a,strength*(Math.sin(a.h)*x-Math.cos(a.h)*z),ratio,-.05*slip,dt);
   interaction(b,strength*(Math.cos(b.h)*z-Math.sin(b.h)*x),1/ratio,.05*slip*dot,dt);
   voyage.suction=Math.max(voyage.suction,strength);
  }
 }
 if(gap<8)voyage.slow=true;
 if(gap>=0)return;
 const force=Math.max(0,(b.vx-a.vx)*x+(b.vz-a.vz)*z);
 const share=a.anchored?.02:b.anchored?.98:clamp(ratio/(1+ratio),.2,.8);
 const depth=-gap+.0001;
 shove(a,x,z,share*depth,force*share*1.06);
 shove(b,-x,-z,(1-share)*depth,force*(1-share)*1.06);
 touch(voyage,i,j,force,'船队擦撞');
}
