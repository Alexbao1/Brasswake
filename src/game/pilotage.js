import {poacher,bayGuards} from './bayPatrol.js';
import {coastClearance} from './world/coasts.js';
import {crossing,nearestWater,inland} from './world/geometry.js';
import {PI,TAU,dist,clamp,xy,direction,pickBy} from '../math.js';
import {bounds,berths,obstacleGroups,shores,globalPoint,localPoint,QUAY_EDGE,SEA_SCALE} from './archipelago.js';
import {PATROLS,sailingPatrol} from './patrols.js';
import {mealReach} from './mealSite.js';
import {PATROL_ROUTES,tracksFor,patrolFrame} from './patrolRoutes.js';
export {patrolPose} from './patrolRoutes.js';

const field=(m,id)=>id?m*SEA_SCALE/5:m;
export const caches=[
 [452,36,'漂流货箱','grain',12],[-1920,-1870,'搁浅的药箱','med',5],
 [2330,1720,'散落的帆布','cloth',11],[5920,-5130,'旧矿车','ore',12],[-1140,7165,'海员的补给','grain',18],
 [13560,-3340,'失落的铜货','copper',8],[10400,1160,'沉船遗物','gear',5],[-955,-6780,'棱镜木箱','lens',4]
].map(([x,z,name,k,n],id)=>({x:field(x,id),z:field(z,id),name,k,n,id,kind:'cache',key:'c'+id}));
// The letter belongs to the voyage log, never the global chart. A new
// campaign and a legacy one can therefore be open side by side.
const letterCache={...caches[0],x:1186,z:552};
export function cacheAt(n,id){
 const drift=n?.floats?.[id];
 if(id>=caches.length){
  if(!drift?.left)return;
  return {x:drift.x,z:drift.z,name:'战后浮货',kind:'cache',key:'c'+id,id,spoils:true,k:'cloth',n:drift.left};
 }
 const p=id===0&&n?.passage?letterCache:caches[id];
 return p&&drift?{...p,x:drift.x,z:drift.z}:p;
}
const letterCargo=(n,p)=>n?.passage&&p?.kind==='cache'&&p.id===0;
export const cargoReach=(n,p,fog=false)=>letterCargo(n,p)?(fog?215:410):(fog?380:865);
// A caller can pass a catalogue entry or an already surveyed site. Keep
// the latter intact, including the remainder after a partial lift.
export function cargoMark(n,p){
 if(n?.floats?.[p.id])return {...p,x:n.floats[p.id].x,z:n.floats[p.id].z};
 if(!letterCargo(n,p)||p.x===letterCache.x&&p.z===letterCache.z)return p;
 return letterCache;
}
export const raiders=[
 [1680,-690,0,'盐滩私掠者'],[-2800,1690,0,'湾南私掠船'],[330,-5330,1,'雾中截邮队'],
 [5625,2725,1,'截邮船队'],[13420,-4440,2,'围灯舰群'],[15150,-8825,3,'王庭巡弋队']
].map(([x,z,mission,name],id)=>({x:field(x,id),z:field(z,id),mission,name,types:PATROLS[mission].enemies,id,kind:'enemy',key:'e'+id}));
const sailingRaiders=raiders.map(sailingPatrol);
const extended=[...raiders,...bayGuards.map(p=>p.crew)];
const firstBay=[poacher.crew,...extended.slice(1)];
export const raidersFor=n=>n?.passage?.bay?firstBay:n?.plotByHand?extended:raiders;

// Coordinates in older saves refer to the compact chart. Keep all headings
// and distances between ships, and preserve the last few metres to a pier.
export function stretch(p){
 const nearest=pickBy(berths,q=>Math.hypot(q.x/SEA_SCALE-p.x,q.z/SEA_SCALE-p.z));
 const dx=p.x-nearest.x/SEA_SCALE,dz=p.z-nearest.z/SEA_SCALE;
 const m=1+(SEA_SCALE-1)*clamp((Math.hypot(dx,dz)-250)/460);
 return bounded({x:nearest.x+dx*m,z:nearest.z+dz*m});
}
export function alongside(port,s){
 const land=shores[port];
 return {...globalPoint(land,0,land.r+QUAY_EDGE+s.beam*.5+2.3),h:land.yaw};
}
export function pierInfo(boat,s,port){
 const land=shores[port],q=localPoint(land,boat);
 const c=Math.cos(boat.h-land.yaw),along=Math.acos(clamp(Math.abs(c)));
 const gap=q.z-land.r-QUAY_EDGE-s.beam*.5;
 const safe=gap>=-.6&&gap<=14&&Math.abs(q.x)<=40&&along<=Math.PI/12;
 return {id:port,x:q.x,gap,along,distance:Math.hypot(q.x,gap),safe,
  facing:c>=0?land.yaw:land.yaw+PI,side:c>=0?'左舷':'右舷'};
}
const bounded=p=>({x:clamp(p.x,bounds.left,bounds.right),z:clamp(p.z,bounds.top,bounds.bottom)});
export const within=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;
const outside=(p,b,pad)=>Math.abs(p.x-b.x)>b.r+pad||Math.abs(p.z-b.z)>b.r+pad||(p.x-b.x)**2+(p.z-b.z)**2>=(b.r+pad)**2-.0001;
export const rockOpen=(p,pad=0)=>obstacleGroups.every(group=>group.every(b=>outside(p,b,pad)));
export const open=(p,pad=0)=>rockOpen(p,pad)&&coastClearance(p,pad)>=pad;
export function safePoint(p,pad=39){
 const q=bounded(p);
 if(coastClearance(q,pad)<pad)return nearestWater(q,pad,v=>within(v)&&open(v,pad))||q;
 for(let pass=0;pass<6;pass++){
  let changed=false;
  for(const group of obstacleGroups)for(const b of group)if(!outside(q,b,pad)){
   Object.assign(q,bounded(xy(b,b.r+pad+.01,0,direction(b,q))));
   changed=true;
  }
  if(!changed){
   if(pass&&coastClearance(q,pad)<pad)return nearestWater(q,pad,v=>within(v)&&open(v,pad))||q;
   return q;
  }
 }
 // A sharp internal corner can trap successive radial projections.
 if(!open(q,pad)){
  for(let r=2;r<=700;r*=1.65)for(let j=0;j<18;j++){
   const v=xy(q,r,0,j*TAU/18);
   if(within(v)&&open(v,pad))return v;
  }
 }
 return q;
}
const clearance=(a,b,o)=>{
 const dx=b.x-a.x,dz=b.z-a.z;
 const t=clamp(((o.x-a.x)*dx+(o.z-a.z)*dz)/(dx*dx+dz*dz||1));
 return Math.hypot(a.x+dx*t-o.x,a.z+dz*t-o.z)-o.r;
};
export const clear=(a,b,pad=34)=>{
 if(crossing(a,b,pad)||inland(a))return false;
 const x0=Math.min(a.x,b.x)-pad,x1=Math.max(a.x,b.x)+pad,z0=Math.min(a.z,b.z)-pad,z1=Math.max(a.z,b.z)+pad;
 for(const group of obstacleGroups)for(const o of group){
  if(o.site&&o.site===b.key&&b.kind===b.key)continue;
  if(o.x+o.r<x0||o.x-o.r>x1||o.z+o.r<z0||o.z-o.r>z1)continue;
  if(clearance(a,b,o)<pad-.01)return false;
 }
 return true;
};

// Build only around land intersecting the current corridor. New obstructions
// are added as they are hit. No per-frame chart-wide visibility graph.
export function planCourse(start,end,pad=40){
 const goal=safePoint(end,pad+1),exit=safePoint(start,pad+1);
 const head=dist(exit,start)>1.2?[exit]:[];
 if(clear(exit,goal,pad))return [...head,goal];
 const nodes=[exit,goal],ringed=new Set(),cost=[0,Infinity],prev=[-1,-1];
 const seen=new Set();
 for(let loop=0;loop<1500;loop++){
  let k=-1,best=Infinity;
  for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&cost[i]+dist(nodes[i],goal)<best){
   best=cost[i]+dist(nodes[i],goal);k=i;
  }
  if(k<0)return [];
  if(k===1){
   const path=[goal];
   for(let i=prev[k];i>0;i=prev[i])path.unshift(nodes[i]);
   const out=[...head];let p=exit;
   for(let i=0;i<path.length;i++){
    let j=path.length-1;while(j>i&&!clear(p,path[j],pad))j--;
    p=path[j];out.push(p);i=j;
   }
   return out;
  }
  seen.add(k);
  const point=nodes[k];
  const blocks=obstacleGroups.flatMap(group=>group.filter(b=>!ringed.has(b)&&clearance(point,goal,b)<pad));
  blocks.sort((a,b)=>dist(point,a)-dist(point,b));
  const prior=nodes.length;
  const hits=new Set();
  crossing(point,goal,pad,hits);
  for(const bank of hits)if(!ringed.has(bank)){
   ringed.add(bank);
   for(const p of bank.capes){
    // Ring only exposed capes. Adjacent samples must span a padded corner.
    for(let j=0;j<8;j++){
     const q=xy(p,1.65*pad+90,0,j*TAU/8);
     if(within(q)&&open(q,pad+1)){nodes.push(q);cost.push(Infinity);prev.push(-1)}
    }
   }
  }
  if(blocks.length){
   for(const group of obstacleGroups)for(const b of group){
    if(ringed.has(b)||dist(b,blocks[0])>b.r+blocks[0].r+pad*2+110)continue;
    ringed.add(b);
    for(let i=0;i<12;i++){
     const q=xy(b,(b.r+pad+15)/Math.cos(PI/12),0,i*TAU/12);
     if(within(q)&&open(q,pad+.25)){nodes.push(q);cost.push(Infinity);prev.push(-1)}
    }
   }
  }
  const connect=(a,b)=>{
   const g=cost[a]+dist(nodes[a],nodes[b]);
   if(g<cost[b]&&clear(nodes[a],nodes[b],pad)){cost[b]=g;prev[b]=a}
  };
  for(let i=1;i<nodes.length;i++)if(!seen.has(i))connect(k,i);
  if(prior<nodes.length)for(const j of seen)if(j!==k)for(let i=prior;i<nodes.length;i++)connect(j,i);
 }
 return [];
}
// Port days are already counted in the saved phase. At sea, only the
// ship's clock advances. Reading a chart never updates a pursuing ship.
export function patrolPoint(p,time,day=1){
 return {...p,...patrolFrame((p.local?tracksFor({passage:{bay:true}}):PATROL_ROUTES)[p.id],time)};
}
export function patrolAt(n,p,career=false){
 if(n?.passage?.bay&&p.id===0)p=poacher.crew;
 else if(career)p=sailingRaiders[p.id]??p;
 const w=n.pursuit?.[p.id];
 return w?{...p,x:w.x,z:w.z,h:w.h,speed:w.speed,yaw:w.rudder||0}:
  {...p,...patrolFrame(tracksFor(n)[p.id],n.time+(n.patrolPhase?.[p.id]??0))};
}
export function chartObjects(c){
 const n=c.cruise;
 return [...berths,...caches.filter(p=>!n.collected.includes(p.id)).map(({id})=>{
   const p=cacheAt(n,id);
   return n.cacheRest?.[id]?{...p,n:n.cacheRest[id]}:p;
  }),
  ...Object.keys(n.floats||{}).map(Number).filter(i=>i>=caches.length).map(i=>cacheAt(n,i)).filter(Boolean),
  ...raidersFor(n).filter(p=>!(n.respite[p.id]>c.day)).map(p=>patrolAt(n,p,!!c.firstRun))];
}
export function nearby(c,objects=chartObjects(c)){
 const lead=c.cruise.fleet[0];
 return pickBy(objects.filter(q=>dist(lead,q)<=radius(q)),p=>dist(lead,p)/radius(p));
}
export const radius=p=>p.kind==='port'?178:p.kind==='cache'?84:p.kind==='barge'?mealReach:352;
export const targetOf=(c,key)=>chartObjects(c).find(p=>p.key===key);
