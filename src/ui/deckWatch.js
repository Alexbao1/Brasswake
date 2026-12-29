import {clamp} from '../math.js';
import {cacheAt} from '../game/pilotage.js';
import {mealSite} from '../game/mealSite.js';
import {shores,QUAY_EDGE,globalPoint,localPoint} from '../game/archipelago.js';
import {liftMode} from '../view/haulPath.js';

// Use the same hook that actually renders. In particular a whaler can
// only use the harpoon if the load lies within the bearing of its mount.
export function gearAt(n,info,id,worker,label){
 return liftMode({label},info[worker],n.fleet[worker],cacheAt(n,id));
}
export const liftVerbs={kedge:'绞盘打捞',pull:'放艇打捞',claw:'吊臂起货',whaler:'抛钩打捞'};
export const liftTools={kedge:'侧锚绞盘',pull:'人力划艇',claw:'吊臂',whaler:'捕鲸钩'};
export function workStep(job,mode){
 const p=job.elapsed/Math.max(.001,job.total);
 if(job.kind==='barge')return p<.5?'递缆':'接饭桶';
 if(job.kind==='lines')return p<.27?'抛首缆':p<.62?'岸上接缆':'收紧缆绳';
 if(mode==='pull')return p<.39?'划向货筏':p<.61?'搬上小艇':p<.91?'划回船边':'货物入舱';
 if(p<.41)return mode==='kedge'?'放出侧锚':mode==='whaler'?'抛钩挂货':'放下吊钩';
 return p<.92?mode==='claw'?'吊起货箱':'收绳拖回':'货物入舱';
}

// The default overhead camera looks along the flagship's keel. Invert
// its 38° vertical projection at the HUD margins, including the offset
// added by Voyage. The launch comes alongside near the aft quarter.
function mealFrame(a,hull,aspect){
 const x=Math.cos(a.h),z=Math.sin(a.h),dx=mealSite.x-a.x,dz=mealSite.z-a.z;
 const along=dx*x+dz*z,across=dz*x-dx*z,L=hull.length;
 const side=Math.max((hull.beam||L*.2)*.8+11,14);
 const left=Math.min(-side,across-20),right=Math.max(side,across+20);
 const lateral=(left+right)/2;
 const back=Math.min(-L*.58-5,along-20);
 const fov=2*Math.tan(19*Math.PI/180);
 // Each point is [forward distance, height above camera focus].
 const tops=[[L*.58,Math.max(5,hull.deck||0)],[L*.29,L*.65],[along+20,7]];
 function fit(d){
  const pitch=clamp(1.064+(d-650)*.00039,.78,1.37)-.073;
  const s=Math.sin(pitch),c=Math.cos(pitch);
  const edge=(y,h)=>((.5-y)*fov*(d-h*s)-h*c)/(s-(.5-y)*fov*c);
  const min=Math.max(...tops.map(([f,h])=>f-edge(.18,h)));
  const max=back-edge(.675,-5);
  const center=(min+max)/2;
  const depth=d+(back-center)*c-5*s;
  return {ok:min<=max&&right-left<=depth*fov*aspect*.58,center};
 }
 let lo=160,hi=Math.max(900,L*7);
 for(let i=0;i<12;i++){
  const d=(lo+hi)/2;
  if(fit(d).ok)hi=d;else lo=d;
 }
 const f=fit(hi).center+hi*.011;
 return {x:a.x+x*f-z*lateral,z:a.z+z*f+x*lateral,distance:hi};
}

// Only the default overhead camera requests framing at anchor.
export function deckFraming(n,info,aspect){
 const j=n.job;
 if(!j||n.anchor!=='down')return null;
 const lift=j.kind==='lift',barge=j.kind==='barge',w=lift?j.worker:0;
 const a=n.fleet[w],hull=info[w];
 if(barge&&Number.isFinite(a.h))return mealFrame(a,hull,aspect);
 const shore=j.kind==='lines'?shores[j.id]:null;
 if(!lift&&!barge&&!shore)return null;
 const b=barge?mealSite:lift?cacheAt(n,j.id):globalPoint(shore,localPoint(shore,a).x,shore.r+QUAY_EDGE-8);
 const room=barge?Math.max(hull.length*1.1,mealSite.r*2)+24:hull.length*.57+24;
 const dx=Math.abs(b.x-a.x)+room,dz=Math.abs(b.z-a.z)+room;
 // Room in the lower fifth for the helm. Never tilt the horizon or zoom
 // beyond the fleet scale for a widely separated rig and raft.
 const distance=clamp(Math.max(2.04*dz,dx/(aspect*.4),hull.length*2.45),lift?164:153,647);
 if(barge)return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,distance};
 const mix=lift?.45:.57;
 return {x:a.x+(b.x-a.x)*mix-distance*.024,z:a.z+(b.z-a.z)*mix+distance*.043,distance};
}
