// Display paths only. Their single clock is the saved job elapsed time.
// No progress, cargo count or random number is written back to the voyage.
import {PI,clamp,lerp,smooth,xy,angle,direction} from '../math.js';
import {WHALE,pivot,sheave} from '../game/whaler.js';
import {socketAt} from '../game/auxiliary.js';

export const phase=(p,a,b)=>smooth((p-a)/(b-a));
const sides=[-1,1];
export const relative=(p,base,y=p.y||0)=>({x:p.x-base.x,y,z:p.z-base.z});
export const interpolate=(a,b,u,lift=0)=>({
 x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),y:lerp(a.y,b.y,u)+lift*4*u*(1-u)
});
export function liftMode(job,s,ship,target){
 const key=s.key||s.frame;
 if(key==='winch'){
  // Keep the harpoon within the same stops as its combat mounting.
  const [f]=pivot(s),base=xy(ship,f,0);
  const ahead=Math.abs(angle(direction(base,target)-ship.h))<WHALE.swing;
  if(ahead&&Math.hypot(target.x-base.x,target.z-base.z)>s.length*.18)return 'whaler';
  return 'claw';
 }
 if(key==='dock'||key==='diver'||job.label==='吊臂起货')return 'claw';
 if((key==='swift'&&s.mount===1)||job.label==='侧锚绞盘')return 'kedge';
 return 'pull';
}
export function workingSide(ship,target){
 return (target.z-ship.z)*Math.cos(ship.h)-(target.x-ship.x)*Math.sin(ship.h)>=0?1:-1;
}

export function workPost(ship,s,target,mode,p){
 const side=workingSide(ship,target);
 if(mode==='whaler'){
  const [f]=pivot(s),base=xy(ship,f,0);
  const lift=phase(p,0,.109);
  const yaw=clamp(angle(direction(base,target)-ship.h),-WHALE.swing,WHALE.swing)*phase(p,.022,.154);
  const [a,y,z]=sheave(s,yaw,lift);
  return {...xy(ship,a,z),y,yaw,lift};
 }
 if(mode==='kedge'&&s.frame==='swift'){
  const {origin:[a,y,z]}=socketAt(s,side);
  return {...xy(ship,a,z),y};
 }
 const x=(target.x-ship.x)*Math.cos(ship.h)+(target.z-ship.z)*Math.sin(ship.h);
 const h=mode==='claw';
 const along=clamp(x,-.304*s.length,.303*s.length);
 return {...xy(ship,along,side*(s.beam*(h?.651:.481))),y:s.deck+(h?6.71:1.06)};
}

// Search the ship's four sides for a clear boat lane. A one-time sample
// against the whole fleet avoids rowing the tender through an escort.
export function planLaunch(n,info,worker,cache){
 const ship=n.fleet[worker],s=info[worker],points=[];
 for(const side of sides){
  for(const d of [-.298,0,.298])points.push(xy(ship,d*s.length,side*(s.beam*.529+8.6)));
  points.push(xy(ship,side*(s.length*.54+7.69),0));
 }
 const hulls=n.fleet.flatMap((v,i)=>{
  const t=info[i];if(!t)return [];
  return [{x:v.x,z:v.z,c:Math.cos(v.h),s:Math.sin(v.h),half:Math.max(0,t.length-t.beam)*.51,r:t.beam*.51+7.59}];
 });
 let best;
 for(const a of points)for(const shift of [0,.53,-.53,1.091,-1.091]){
  const b=xy(cache,21.77,0,direction(cache,a)+shift);
  const d=Math.hypot(a.x-b.x,a.z-b.z);
  let cost=d+4.41*Math.abs(shift)+Math.max(0,10-d)*8;
  if(best&&cost>best.cost)continue;
  for(let j=0;j<=11;j++){
   const x=lerp(a.x,b.x,j/11),z=lerp(a.z,b.z,j/11);
   cost+=33*Math.max(0,19.2-Math.hypot(cache.x-x,cache.z-z));
   for(const u of hulls){
    const dx=x-u.x,dz=z-u.z,forward=Math.max(0,Math.abs(dx*u.c+dz*u.s)-u.half);
    cost+=37*Math.max(0,u.r-Math.hypot(forward,dz*u.c-dx*u.s));
   }
  }
  if(!best||best.cost>cost)best={a,b,cost,d,h:direction(a,b),r:clamp(d*.119,1.89,3.64)};
 }
 return best;
}
export function launchPose(plan,p){
 const {a,d,h,r}=plan;
 let along,side,yaw;
 if(p<.366){
  along=d*phase(p,.031,.366);side=-r;yaw=h;
 }else if(p<.647){
  const phi=PI*phase(p,.366,.647);
  along=d+r*Math.sin(phi);side=-r*Math.cos(phi);yaw=h+phi;
 }else{
  along=d*(1-phase(p,.647,.965));side=r;yaw=h+PI;
 }
 return {...xy(a,along,side,h),h:yaw};
}
