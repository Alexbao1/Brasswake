import * as T from 'three';
import {vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {silverSpar,GHOST} from '../src/game/silver.js';

// Use actual folded triangle positions at full detail. A horizontal cut gives
// disjoint line segments for each sail. Check them in the plane for each
// sampled angle without counting a projected overlap as an intersection.
const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function intersects(p,q){
 return area(p[0],p[1],q[0])*area(p[0],p[1],q[1])<0&&area(q[0],q[1],p[0])*area(q[0],q[1],p[1])<0;
}
const mat=new T.MeshStandardMaterial(),issues=[];
for(const drive of [0,3]){
 const v=vessel('mirror',1);v.fit[1]=drive;
 const items=makeShip(v,mat,0).userData.mechanics.filter(o=>o.action.type==='foil');
 const chords=items.map(({mesh,p})=>{
  const {position:g,kind}=mesh.geometry.attributes;
  const rows=[];
  for(let j=0;j<g.count;j+=3){
   if(kind.getX(j)!==29)continue;
   const pts=[0,1,2].map(d=>[g.getX(j+d),g.getY(j+d)+p[1],g.getZ(j+d)]).sort((a,b)=>a[1]-b[1]);
   const [a,b,c]=pts;
   for(let k=Math.ceil(a[1]*6);k<c[1]*6;k++){
    const h=k/6;
    const point=(a,b)=>[0,2].map(i=>a[i]+(h-a[1])/(b[1]-a[1])*(b[i]-a[i]));
    const p0=point(a,c),p1=h<b[1]?point(a,b):point(b,c);
    (rows[k]??=[]).push([p0,p1]);
   }
  }
  return rows;
 });
 for(const f of [-1,1]){
  const bad=new Set();
  for(let t=0;t<GHOST.open;t+=.064){
   const pos=items.map(({p},i)=>{
    const h=silverSpar(i,t,f),c=Math.cos(h),s=Math.sin(h);
    return ([x,z])=>[p[0]+x*c-z*s,p[2]+x*s+z*c];
   });
   for(let i=1;i<7;i++){
    const us=chords[i],them=chords[i-1];
    if(bad.has(i))continue;
    for(let n=0;n<Math.min(us.length,them.length);n++){
     if(!us[n]||!them[n])continue;
     const prev=them[n].map(q=>q.map(pos[i-1]));
     if(!us[n].some(p=>{
      const a=p.map(pos[i]);
      return prev.some(q=>intersects(a,q));
     }))continue;
     bad.add(i);issues.push({f,i,t,h:n/6,drive});break;
    }
   }
  }
 }
}
console.log('镜帆全高横剖交叠',issues.length,issues.slice(0,7));
if(issues.length)process.exitCode=1;
