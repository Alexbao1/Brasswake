import {poacher,bayGuards} from './bayPatrol.js';
// World metres, clockwise from +X. The numbered chart positions are the
// old reports, not the pins of the moving squadrons. Each duty circuit is a
// closed cubic B-spline. The timing table is shared by all game instances.
import {mod,clamp,angle,D} from '../math.js';
import {bounds} from './archipelago.js';
import {PATROLS} from './patrols.js';
import {HULLS} from './hulls.js';
import {applyOrigin,patrolOrigin} from './shipOrigins.js';

const stations=[
 // The freight boat picks up the nets behind the cutter. The south side
 // of the sweep faces the furnace passage, clear of the loading raft.
 {mission:0,role:'盐滩收网，沿炉港货路外缘折返',speed:4.25,rush:8.55,leash:185,
  line:[[0,0],[-84,32]],
  marks:[[2520,-1145],[1790,-695],[1330,-620],[1230,-1040],[1520,-1810],
   [3000,-2630],[4500,-3400],[5020,-2980],[4400,-2350],[3480,-1720]]},
 // Swing either side of the rock at the head of the southern approach.
 {mission:0,role:'绕湾南孤礁，截查花冠洲方向的商船',speed:6.2,rush:8.85,leash:225,
  line:[[0,0],[-78,-49]],
  marks:[[-18150,11440],[-19300,9450],[-18770,6960],[-16220,5900],[-14300,8140],
   [-11720,11940],[-13040,14250],[-15800,12800]]},
 // Swift runs a wide picket across the courier's path to the prism wreck.
 {mission:1,role:'沿瓷背西雾口北上，搜查棱镜邮路',speed:7.05,rush:9.65,leash:255,
  line:[[0,0],[-95,-87],[-115,43],[46,105]],
  marks:[[2680,-34280],[-930,-35600],[-3900,-40800],[-1200,-41800],
   [2800,-36400],[5350,-34840],[4760,-32050],[3000,-31550]]},
 // The point of the bay is a lee anchorage. One wing leads down the
 // southern lip, the other sweeps the exposed crossing on the way back.
 {mission:1,role:'沿沉边内湾弧线拦截南邮船',speed:6.55,rush:9.25,leash:190,
  line:[[0,0],[-103,29],[-156,-67],[20,-96]],
  marks:[[36900,18130],[34300,16150],[31400,13290],[31500,11280],[34500,11840],
   [37100,14300],[41000,13480],[42800,14770],[39600,16600]]},
 // The cordon watches the northward line of the furnace light, crossing
 // the copper route twice, with the minelayer covering the outer flank.
 {mission:2,role:'封巡望炉灯北面铜货航路，绕东豁外哨',speed:5.3,rush:7.55,leash:240,
  line:[[0,0],[35,-143],[-136,-70],[-132,78],[44,136]],
  marks:[[86200,-28700],[88900,-31300],[91500,-28900],[91500,-24400],[88900,-21650],
   [86200,-20250],[83100,-22600],[82500,-25500]]},
 // The clock ship sails in the main body, between the scouts and the
 // rearguard, from the bell station to the southward line of advance.
 {mission:3,role:'从隔雾回铃外哨南下，以双列护送授时舰',speed:5.7,rush:7.1,leash:275,
  line:[[0,0],[-145,0],[162,-119],[176,23],[38,-148],[-100,-146],[48,138],
   [-92,138],[-243,-98],[-232,75]],
  marks:[[96500,-56480],[95000,-51300],[97100,-47800],[100400,-50700],[103100,-55700],
   [109800,-59400],[109900,-63200],[105900,-64200],[100400,-62200]]}
];

const samples=64;
function axis(a,b,c,d){
 return [(a+4*b+c)/6,(c-a)*.5,(a-2*b+c)*.5,(d-a+3*(b-c))/6];
}
const at=([a,b,c,d],u)=>a+u*(b+u*(c+u*d));
const slope=([,b,c,d],u)=>b+u*(2*c+3*u*d);
const bend=([,,c,d],u)=>2*c+6*u*d;
export function patrolSpan(knots,i){
 const coeff=j=>axis(...[-1,0,1,2].map(k=>knots[mod(i+k,knots.length)][j]));
 return {x:coeff(0),z:coeff(1)};
}
export function spanPose({x,z},u,speed,spacing){
 const dx=slope(x,u),dz=slope(z,u),mag=dx*dx+dz*dz;
 const ax=bend(x,u),az=bend(z,u),cross=dx*az-dz*ax;
 // Return legs are parameterised in evenly spaced control intervals.
 // Scheduled routes instead invert their own precomputed distance table.
 if(spacing)speed*=Math.sqrt(mag)/spacing;
 const pose={x:at(x,u),z:at(z,u),h:Math.atan2(dz,dx),speed,yaw:speed*cross/(mag*Math.sqrt(mag))};
 // Only the one-off planner needs d(curvature)/dt to check how
 // quickly a wing ship has to swing as the guide straightens out.
 if(spacing)pose.curveRate=speed*(6*(dx*z[3]-dz*x[3])-3*cross*(dx*ax+dz*az)/mag)/(mag*mag);
 return pose;
}
const curves=[];
function build({mission,role,speed,rush,leash,line,marks,ships=PATROLS[mission].enemies},id){
 if(line.length!==ships.length||line.length>12)throw Error('巡逻阵位数与出海舰数不符');
 const slots=line.map(([f,r],i)=>{
  const hull=applyOrigin({...HULLS[ships[i]]},patrolOrigin(id));
  return {f,r,hull,turn:hull.turn*D};
 });
 const extent=Math.max(...slots.map(({f,r,hull})=>Math.hypot(f,r)+hull.length*.5));
 const pad=Math.ceil(extent+14),limit=Math.min(...slots.map(q=>q.hull.speed));
 const segments=marks.map((_,i)=>patrolSpan(marks,i)),size=segments.length*samples;
 const distance=new Float64Array(size+1),xs=new Float64Array(size),zs=new Float64Array(size);
 const points=[];
 for(let k=0;k<size;k++){
  const part=segments[Math.floor(k/samples)],u=(k%samples)/samples;
  xs[k]=at(part.x,u);zs[k]=at(part.z,u);
  if(k)distance[k]=distance[k-1]+Math.hypot(xs[k]-xs[k-1],zs[k]-zs[k-1]);
  if(!u)points.push({x:xs[k],z:zs[k],time:distance[k]/speed});
 }
 const length=distance[size]=distance[size-1]+Math.hypot(xs[0]-xs[size-1],zs[0]-zs[size-1]);
 const curve=curves.push({segments,distance,xs,zs,size})-1;
 const turn=.86*Math.min(...slots.map(q=>q.turn));
 return {id,curve,role,points,speed,length,period:length/speed,pad,slots,limit,turn,rush:Math.min(rush,limit),leash,
  left:Math.min(...xs)-pad,right:Math.max(...xs)+pad,top:Math.min(...zs)-pad,bottom:Math.max(...zs)+pad};
}

export const PATROL_ROUTES=stations.map(build);
const extended=[...PATROL_ROUTES,...bayGuards.map(q=>build(q.track,q.crew.id))];
const visiting=[build(poacher.track,0),...extended.slice(1)];
export const tracksFor=n=>n?.passage?.bay?visiting:n?.plotByHand?extended:PATROL_ROUTES;
export function patrolFrame(route,time){
 const {speed,id,length,period}=route,{distance,segments,size}=curves[route.curve??id];
 const d=Math.min(length,mod(time,period)*speed);
 let k=0,hi=size;
 while(k+1<hi){
  const mid=(k+hi)>>1;
  if(distance[mid]<=d)k=mid;else hi=mid;
 }
 const u=(k%samples+(d-distance[k])/(distance[k+1]-distance[k]))/samples;
 return spanPose(segments[Math.floor(k/samples)],u,speed);
}
// Used only when breaking off pursuit. Project onto the nearby leg,
// not the duty point the same patrol would now occupy without the chase.
export function closestPhase(route,p){
 const {distance,xs,zs,size}=curves[route.curve??route.id];
 let best=Infinity,phase=0;
 for(let k=0;k<size;k++){
  const next=(k+1)%size,dx=xs[next]-xs[k],dz=zs[next]-zs[k];
  const x=p.x-xs[k],z=p.z-zs[k],u=clamp((x*dx+z*dz)/(dx*dx+dz*dz));
  const d=(x-u*dx)**2+(z-u*dz)**2;
  if(d<best){best=d;phase=(distance[k]+u*(distance[k+1]-distance[k]))/route.speed}
 }
 return phase;
}

// Velocity of each station in a turning squadron. The outside wing has
// farther to run. Limit the guide's yaw to what the slowest wing can make.
export function patrolPose(p,index){
 const {f,r}=(p.local?visiting:extended)[p.id].slots[index],h=p.h??0;
 const x=p.x+Math.cos(h)*f-Math.sin(h)*r,z=p.z+Math.sin(h)*f+Math.cos(h)*r;
 if(!index||!p.yaw)return {x,z,h,speed:p.speed};
 const forward=p.speed-r*p.yaw,across=f*p.yaw;
 return {x,z,h:angle(h+Math.atan2(across,forward)),speed:Math.hypot(forward,across)};
}
export function formationYaw(route,speed){
 let limit=route.turn;
 for(const {f,r,hull} of route.slots){
  const rr=f*f+r*r;
  if(!rr)continue;
  const edge=(Math.sqrt(Math.max(0,rr*hull.speed**2-(speed*f)**2))-Math.abs(r*speed))/rr;
  limit=Math.min(limit,edge);
 }
 return Math.max(0,limit);
}

// A slot points along its own trajectory, at atan2(f*k, 1-r*k) to
// the guide, where k is the curvature of the guide's course. Preserve
// the old curvature while accelerating, then apply only as much change
// as every ship's steering gear can follow during this tick.
export function formationTurn(route,w,old,dt){
 if(w.speed<.05){w.rudder=0;return}
 if(old){
  w.speed=Math.min(w.speed,route.turn/Math.abs(old));
  for(const {f,r,hull} of route.slots){
   const scale=(1+Math.abs(r*old))**2+(f*old)**2;
   if(w.speed*w.speed*scale>hull.speed**2)w.speed=hull.speed/Math.sqrt(scale);
  }
 }
 const limit=formationYaw(route,w.speed);
 const step=.49*dt/route.pad;
 const wanted=clamp(w.rudder,-limit,limit)/w.speed;
 let delta=clamp(wanted-old,-step/w.speed,step/w.speed);
 for(const {f,r,turn} of route.slots)if(f){
  const next=old+delta;
  // Signed angle between the old and new station velocity vectors.
  const diff=Math.atan2(f*delta,(1-r*old)*(1-r*next)+f*f*old*next);
  const budget=(.98*turn-Math.abs(next*w.speed))*dt;
  if(Math.abs(diff)>budget)delta*=.94*Math.max(0,budget)/Math.abs(diff);
 }
 w.rudder=(old+delta)*w.speed;
}

// Additional optional fields only. An old pursuit is a live position
// with a heading and speed and can still be passed in unmodified.
const finite=Number.isFinite;
const inChart=p=>p&&finite(p.x)&&finite(p.z)&&p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;
export const validPatrolPhase=x=>finite(x)&&Math.abs(x)<=86400;
export function validPatrolWatch(w,time){
 if(!inChart(w)||!finite(w.h)||!finite(w.speed)||Math.abs(w.speed)>60||
  [w.wheel,w.rudder].some(x=>x!=null&&(!finite(x)||Math.abs(x)>1.01))||
  w.shaft!=null&&(!finite(w.shaft)||Math.abs(w.shaft)>65))return false;
 if([w.since,w.last].some(x=>x!=null&&(!finite(x)||x<0||x>time))||
    w.goal!=null&&(!inChart(w.goal)||w.last==null)||w.since>w.last)return false;
 if(w.join==null)return true;
 return validPatrolPhase(w.join)&&w.join>=0&&w.last!=null&&!!w.goal&&finite(w.goal.h)&&
   finite(w.goal.speed)&&w.goal.speed>=.4&&w.goal.speed<=60&&finite(w.goal.rudder)&&Math.abs(w.goal.rudder)<=1;
}
