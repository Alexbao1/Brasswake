// One metric footprint for the sea trial, HUD and combat battery.
// Nothing here picks an enemy, leads a hull or advances a random stream
// during a sighting. Only the *world point* chosen by the player is kept.
import {D,PI,TAU,angle,clamp,direction,dist,xy} from '../math.js';
import {batteryAt,stationsAt,gunOrigin,cycleOf} from '../game/battery.js';
import {muzzle} from '../game/structure.js';
import {canFold,foldingBlocks} from '../game/biometry.js';
import {AMMO,STEP,canSee,clearOfWater,diver,locked,reefBetween,sideKey,sideOf,traceHull} from './world.js';
import {bankOpening} from './navalBattery.js';
import {spread} from './gunnery.js';

export const validPoint=p=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Number.isFinite(p.x)&&Number.isFinite(p.z);
export const insideBattle=(w,p)=>validPoint(p)&&Math.max(Math.abs(p.x),Math.abs(p.z))<=w.bound;
const cheek=side=>side>0?'右舷':'左舷';

// The ammunition, rough weather, casualties, wheel movement and training
// contributing to the angular error are the same ones used by the director.
// Here the ellipse is an outer bound in metres, not a one-sigma contour.
export function pointSpread(w,u,d,bearing){
 const scale=spread(w,u)/.0136;
 const along=scale*Math.hypot(1.2,d*(.032+.157*clamp(d/592,.19,1.12)));
 const across=scale*Math.hypot(.9,d*.029);
 return {bearing,along,across};
}
export function pointRim(plan,n=48){
 const {point,spread:{along,across,bearing}}=plan;
 return Array.from({length:n+1},(_,i)=>xy(point,along*Math.cos(i*TAU/n),across*Math.sin(i*TAU/n),bearing));
}

// Work from the traverse pin, then move the origin out to the turned muzzle.
// This matters most for end mounts and shots close alongside.
export function pointLine(u,side,m,p){
 const pivot=xy(u,m.x,side*(muzzle(m,u.deployment)-(m.throw||0)));
 const h=direction(pivot,p),yaw=angle(h-u.h-side*PI*.5);
 if(Math.abs(yaw)>batteryAt(u.s,side).arc*D+1e-9||dist(pivot,p)<(m.throw||0)+2)return null;
 const origin=gunOrigin(u,m,side,yaw);
 return {origin,yaw,h,d:dist(origin,p)};
}

// The barrel slews while the firing ship keeps sailing. Extrapolate only
// our own motion, never an enemy's. The latest possible train time also
// includes the stagger along the bank and quantisation to the next tick.
export const trainDelay=(bank,i)=>cycleOf(bank.barrel).train+i*(bank.barrel===3?.016:.032);
export const trainJitter=.073;
function atDischarge(u,bank,i){
 const dt=Math.ceil((trainDelay(bank,i)+trainJitter)/STEP)*STEP;
 const spin=(u.rudder||0)+(u.spin||0),a=spin*dt*.5;
 let vx=u.vx||0,vz=u.vz||0;
 if(!vx&&!vz&&u.speed){vx=u.speed*Math.cos(u.h);vz=u.speed*Math.sin(u.h)}
 return {s:u.s,deployment:u.deployment,h:u.h+2*a,dt,
  x:u.x+dt*(vx*Math.cos(a)-vz*Math.sin(a)),z:u.z+dt*(vx*Math.sin(a)+vz*Math.cos(a))};
}

// A lead ship crossing through the line is unsafe even if its old position
// would have been clear. Only friendly data enters this check.
function allyAcross(w,u,a,b,seconds,delay=0){
 for(const v of w.ships){
  if(v===u||v.team!==u.team||diver(v)||clearOfWater(w,v))continue;
  if(traceHull(a,b,v,1.2))return true;
  if(v.vx||v.vz){
   const shift=(p,t)=>({x:p.x-(v.vx||0)*t,z:p.z-(v.vz||0)*t});
   if(traceHull(delay?shift(a,delay):a,shift(b,delay+seconds),v,1.2))return true;
  }
 }
 return false;
}

// At sea the same mount and dispersion math runs against a coastline
// callback. A voyage has its own fleet and no access to a tactical world.
export function pointWindow(w,u,p,sea=null){
 const empty={point:null,side:0,ready:0,total:0,range:0,distance:0,flight:0,spread:null,opening:0};
 if(!u||w.rules<13||!validPoint(p))return {...empty,error:'请把准星移到海面'};
 const point={x:p.x,z:p.z},side=sideOf(u,point),key=sideKey(side);
 const bank=batteryAt(u.s,side),guns=stationsAt(u,side),ammo=AMMO[u.ammo];
 const distance=dist(u,point),range=bank.range*ammo.reach,speed=bank.velocity*ammo.speed;
 const plan={...empty,point,side,distance,range,speed,total:guns.length,flight:distance/speed,
  opening:sea?0:bankOpening(w,u,side),spread:pointSpread(w,u,distance,direction(u,point))};
 const fail=error=>({...plan,error});
 if(!sea&&!insideBattle(w,point))return fail('超出战场');
 if(sea?.error)return fail(sea.error);
 if(sea?.side&&sea.side!==side)return fail('请瞄准'+cheek(sea.side)+'的海面');
 if(!sea&&foldingBlocks(u))return fail(canFold(u)?'水翼挡炮 · G 收翼':'水翼正在收放');
 if(!sea&&(u.disabled||locked(u)||u.blind>0||w.outcome))return fail('炮位封闭');
 if(!guns.length)return fail('这边没有炮');
 if(distance<u.s.beam*.5+4)return fail('离本船太近');
 if(distance>range)return fail('超出射程');
 if(Math.abs(angle(direction(u,point)-u.h-side*PI*.5))>bank.arc*D+1e-9)return fail('射界外');
 if(sea){
  const error=sea.clear(u,point);
  if(error)return fail(error);
 }else{
  if(reefBetween(w,u,point))return fail('岛礁遮挡');
  if(!canSee(w,u,point))return fail('看不清这片海面');
 }
 if(u[key]>.021)return fail(cheek(side)+'装填 '+Math.ceil(u[key])+' 秒');
 if(plan.opening&&(u.unlash[key].point||u.unlash[key].target))return fail(cheek(side)+'已接令');
 const lines=[];
 let sum=0,moving=false;
 for(let i=0;i<guns.length;i++){
  const m=guns[i];
  if(u.parts?.[m.x<0?1:3]<.55&&i%3===1)continue;
  const line=pointLine(u,side,m,point);
  if(!line||line.d>range*1.079)continue;
  const from=sea?null:atDischarge(u,bank,i);
  const future=from?pointLine(from,side,m,point):line;
  if(!future||future.d>range*1.079){moving=true;continue}
  if(sea){
   const error=sea.clear(line.origin,point);
   if(error)return fail(error);
  }else{
   if(reefBetween(w,line.origin,point)||reefBetween(w,future.origin,point))continue;
   if(allyAcross(w,u,line.origin,point,line.d/speed)||
      allyAcross(w,u,future.origin,point,future.d/speed,from.dt))return fail('友舰挡住炮线');
  }
  lines.push({index:i,from,...future});
  sum+=future.d;
 }
 if(!lines.length)return fail(moving?'船身移动中，落点将离开射界':'炮口无法转到此处');
 return {...plan,ready:lines.length,flight:sum/lines.length/speed,lines,error:''};
}

// At maximum range, shortening an overshooting sample along its ray
// would stack half the shells exactly on the cursor. Redistribute them
// in the reachable part of the disk at the same radius first. A narrow
// intersection of map edge, bore limits and range may require shrinking.
// Keep two draws per muzzle, independent of edge rejections.
const goldenAngle=PI*(3-Math.sqrt(5));
export function samplePoint(u,plan,m,rand,inside,from=null){
 const {point,side,range,spread:{along,across,bearing}}=plan;
 const radius=Math.sqrt(rand()),a=TAU*rand();
 for(let i=0;i<=16;i++){
  const phi=a+i*goldenAngle,r=radius*(i<8?1:i<12?.5:i<16?.125:0);
  const at=xy(point,along*r*Math.cos(phi),across*r*Math.sin(phi),bearing);
  if(dist(u,at)>range||!inside(at))continue;
  const line=pointLine(u,side,m,at);
  if(!line||line.d>range*1.079)continue;
  const future=from?pointLine(from,side,m,at):line;
  if(future&&future.d<=range*1.079)return {at,...future};
 }
 return null;
}
