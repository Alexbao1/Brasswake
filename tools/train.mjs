import * as T from 'three';
import {Forge} from '../src/view/forge.js';
import {vessel,stats,TYPES} from '../src/game/hulls.js';
import {ADMIRALTY} from '../src/game/stations.js';
import {D,clamp} from '../src/math.js';
import {makeShip} from '../src/view/ships.js';
import {cycleOf} from '../src/game/battery.js';

// Sample round sections of the barrel through train limits and recoil. A port is
// tested against the actual static geometry of its own hull, including stays,
// baffles and neighbouring galleries. Checks use local metres, and ignore the
// trunnion bearing itself, whose faces are supposed to be in contact.
const args=process.argv.slice(2),types=args.filter(k=>TYPES.includes(k)),small=args.includes('--brief');
const trace=args.includes('--trace');
if(trace){
 const tri=Forge.prototype.tri,build=Forge.prototype.mesh;
 Forge.prototype.tri=function(...a){
  (this.sources??=[]).push(new Error().stack.split('\n').find(t=>!/Error|forge\.js|sculpt\.js|scrollwork\.js|train\.mjs/.test(t))?.split('/').pop());
  return tri.apply(this,a);
 };
 Forge.prototype.mesh=function(...a){const m=build.apply(this,a);m.sources=this.sources;return m};
}
let parts=0,bad=0,tests=0;
for(const type of types.length?types:args.includes('--all')?TYPES:ADMIRALTY){
 for(const barrel of trace?[+(args.find(a=>a.startsWith('--gun='))?.slice(6)??2)]:[0,1,2,3]){
  const v=vessel(type,1);v.fit[0]=barrel;
  const s=stats(v),model=makeShip(v,null,args.includes('--fast')?1:0);
  model.updateMatrixWorld(true);
  const batch=model.userData.mechanics.filter(m=>m.action.type==='trunnion'&&m.action.side===1);
  for(const m of batch){
   const {index,arc,M,length:r,mouth}=m.action,[x,y,z]=m.p;
   const mesh=m.mesh.parent.children.find(x=>x.geometry&&!model.userData.mechanics.some(y=>y.mesh===x))||model.userData.main;
   const pos=mesh.geometry.attributes.position.array,kind=mesh.geometry.attributes.kind.array;
   const wide=r+.71,rows=[];
   for(let i=0;i<pos.length;i+=9){
    if(pos[i]>x+wide&&pos[i+3]>x+wide&&pos[i+6]>x+wide||pos[i]<x-wide&&pos[i+3]<x-wide&&pos[i+6]<x-wide)continue;
    if(pos[i+1]>y+.79&&pos[i+4]>y+.79&&pos[i+7]>y+.79||pos[i+1]<y-.79&&pos[i+4]<y-.79&&pos[i+7]<y-.79)continue;
    if(pos[i+2]<z-.86&&pos[i+5]<z-.86&&pos[i+8]<z-.86)continue;
    const a=new T.Vector3().fromArray(pos,i),b=new T.Vector3().fromArray(pos,i+3),c=new T.Vector3().fromArray(pos,i+6);
    rows.push({tri:new T.Triangle(a,b,c),kind:kind[i/3],src:mesh.sources?.[i/9]});
   }
   let worst=.012,problem='';
   const pt=new T.Vector3(),on=new T.Vector3();
   for(const kick of [0,M*cycleOf(barrel).kick]){
    for(const limit of [-1,-.66,0,.66,1]){
     const yaw=arc*D*limit;
     for(const t of [.27,.39,.56,.72,.89,.97]){
      const out=r*t-kick;
      const rad=(mouth||M*[.257,.218,.368,.217][barrel]*clamp(.88+s.bore*.00764,.916,1.066))*(t>.89?1.117:1.456-.514*t);
      if(mouth&&out*Math.cos(yaw)<rad+.037)continue;
      tests++;
      pt.set(x-out*Math.sin(yaw),y,z+out*Math.cos(yaw));
      for(const {tri,kind,src} of rows){
       const gap=rad-tri.closestPointToPoint(pt,on).distanceTo(pt);
       if(gap>worst){
        worst=gap;problem=['yaw',limit,'kick',kick.toFixed(2),'t',t,'depth',worst.toFixed(3),'m',kind,...on.toArray().map((n,i)=>+(n-[x,y,z][i]).toFixed(3)),'r',mouth?.toFixed(3),src].join(' ');
       }
      }
     }
    }
   }
   parts++;
   if(problem){bad++;if(!small||index===0)console.log(type,barrel,index,problem)}
  }
  model.traverse(m=>m.geometry?.dispose());
 }
}
console.log(bad+' contacts for '+parts+' guns at '+tests+' sampled positions');
if(bad&&args.includes('--strict'))process.exitCode=1;
