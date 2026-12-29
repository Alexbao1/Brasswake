import {xy,clamp,dist,sqdist,TAU} from '../math.js';
import {obstacleGroups,bounds,QUAY_EDGE} from './archipelago.js';

// Port display only. The flagship lies alongside the apron.
// Leave an open lane in front of her, with parallel ranks at anchor.
// Local bounds include projecting bowsprits, side wheels, fins and wings.
export function berthPlan(rigs,berth,count=rigs.length){
 const places=[{x:0,z:berth}];
 const focus=rigs[0];
 for(let i=1;i<rigs.length;i++){
  const r=rigs[i],side=i%2;
  const outer=count>=7&&(i-1)%4>=2;
  const inner=outer?rigs[i-2]:focus,dx=outer?places[i-2].x:0;
  const x=dx+(side?inner.min.x-r.max.x-6:inner.max.x-r.min.x+6);
  let z=Math.max(berth+6,QUAY_EDGE+8-r.min.z);
  for(let j=1;j<i;j++){
   const p=places[j],b=rigs[j];
   if(x+r.max.x<=p.x+b.min.x-4||p.x+b.max.x<=x+r.min.x-4)continue;
   z=Math.max(z,p.z+b.max.z+10-r.min.z);
  }
  places.push({x,z});
 }
 return places;
}

// Local visibility graph for a stopped fleet. Treat a neighbour as an
// obstacle in addition to the shoreline. Only a few nearby capes are needed.
function nearest2(a,b,o){
 const x=b.x-a.x,z=b.z-a.z;
 const t=clamp(((o.x-a.x)*x+(o.z-a.z)*z)/(x*x+z*z||1));
 const dx=a.x+t*x-o.x,dz=a.z+t*z-o.z;
 return dx*dx+dz*dz;
}
function clear(a,b,rocks){
 for(const r of rocks){
  if(nearest2(a,b,r)<r.r*r.r)return false;
 }
 return true;
}
const within=q=>q.x>=bounds.left&&q.x<=bounds.right&&q.z>=bounds.top&&q.z<=bounds.bottom;
export function anchorCourse(fleet,startIndex,end,radii,yielding=false){
 const start=fleet[startIndex],pad=radii[startIndex];
 const rocks=[];
 const add=(v,size)=>{
  if(nearest2(start,end,v)>(size+354)**2)return;
  // A moving ship may already be in the safety margin. In that case
  // permit motion away from it instead of blocking the first edge.
  const r=Math.min(size,dist(start,v)-.2,dist(end,v)-.2);
  if(r>1)rocks.push({x:v.x,z:v.z,r});
 };
 for(const group of obstacleGroups)for(const p of group)add(p,p.r+pad+2.3);
 for(let i=0;i<(yielding?1:fleet.length);i++)if(i!==startIndex)add(fleet[i],pad+radii[i]+9);
 if(clear(start,end,rocks))return [end];
 const nodes=[start];
 for(const rock of rocks){
  if(nearest2(start,end,rock)>(rock.r+178)**2)continue;
  const count=rock.r>140?24:16;
  const ring=(rock.r+4)/Math.cos(Math.PI/count);
  for(let j=0;j<count;j++){
   const q=xy(rock,ring,0,j*TAU/count);
   if(within(q)&&rocks.every(o=>sqdist(o,q)>=o.r*o.r))nodes.push(q);
  }
 }
 const n=nodes.length,distTo=Array(n).fill(Infinity),prev=Array(n).fill(-1),used=new Set();
 const left=nodes.map(q=>dist(q,end));distTo[0]=0;
 for(let loop=0;loop<n;loop++){
  let best=Infinity,j=-1;
  for(let i=0;i<n;i++){
   const f=distTo[i]+left[i];
   if(f<best&&!used.has(i)){best=f;j=i}
  }
  if(j<0)break;
  const a=nodes[j];
  if(clear(a,end,rocks)){
   const route=[end];for(let k=j;k>0;k=prev[k])route.unshift(nodes[k]);
   return route;
  }
  used.add(j);
  for(let i=1;i<n;i++){
   if(used.has(i))continue;
   const d=distTo[j]+dist(nodes[i],a);
   if(d<distTo[i]&&clear(nodes[i],a,rocks)){distTo[i]=d;prev[i]=j}
  }
 }
 return null;
}
