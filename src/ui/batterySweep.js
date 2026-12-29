import {clamp,lerp} from '../math.js';
import {STEP,reload,sideKey} from '../sim/world.js';
import {bankOpening} from '../sim/navalBattery.js';

// The mark travels a fraction of the actual carriage cycle. A sealed bank
// stops with its timer. Releasing the sea lashings has its own first stroke.
export function bankFraction(w,u,side,pose=u,displayTime=w.time){
 const key=sideKey(side),opening=bankOpening(w,u,side);
 if(opening>0){
  const seconds=u.unlash[key].at*STEP;
  return clamp(displayTime/seconds);
 }
 if(u[key]<=.021)return 1;
 const span=u.loadingSpan?.[key]??reload(u,side);
 return span>0?clamp(1-pose[key]/span):0;
}
export function deviceFraction(u,pose=u){
 if(u.cool<=0)return 1;
 const seconds=u.s.trait.cool;
 return seconds>0?clamp(1-pose.cool/seconds):0;
}

// Interpolate *on the sea*. The inner edge spans the gunwale and shrinks
// to a point for a pivot gun. Screen-space interpolation is incorrect when
// a guest turns the camera down to the water.
export function sweepEdge(left,right,edge,f){
 if(f>=1)return edge;
 const result=[];
 for(let i=0;i<edge.length;i++){
  const r=i/(edge.length-1),end=edge[i];
  result.push({x:lerp(lerp(left.x,right.x,r),end.x,f),z:lerp(lerp(left.z,right.z,r),end.z,f)});
 }
 return result;
}

// A near edge behind the camera used to cancel the entire fill. Clip the
// world polygon against the near plane before projecting its visible part.
// Only the fill is clipped. Never draw a bogus range line across the cut.
export function clipWater(points,camera,height=1.42){
 if(!camera?.matrixWorldInverse||!points.length)return [];
 const m=camera.matrixWorldInverse.elements;
 const depth=p=>-m[2]*p.x-m[6]*height-m[10]*p.z-m[14]-camera.near-.02;
 const out=[];
 let a=points.at(-1),da=depth(a);
 for(const b of points){
  const db=depth(b);
  if((da>=0)!==(db>=0)){
   const f=da/(da-db);
   out.push({x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f)});
  }
  if(db>=0)out.push(b);
  a=b;da=db;
 }
 return out;
}
