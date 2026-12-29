import {TYPES,vessel} from '../../src/game/hulls.js';
import {makeShip} from '../../src/view/ships.js';
import {craftMaterial} from '../../src/view/forge.js';
import {surfaceOf} from '../../src/view/shipSurface.js';
import {pathToFileURL} from 'node:url';

export function inspectSurface(model){
 const kinds={},area={},materials=new Set();
 let draws=0,tris=0,mixed=0,untyped=0;
 model.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,k=g.attributes.kind;
  const reps=o.isInstancedMesh?o.count:1;
  draws+=Math.max(1,g.groups.length);
  materials.add(o.material);
  tris+=reps*(g.index??g.attributes.position).count/3;
  if(!k){untyped++;return}
  const ix=i=>3*(g.index?g.index.array[i]:i),p=g.attributes.position.array;
  const at=i=>k.array[ix(i)/3];
  for(let i=0;i<(g.index??k).count;i+=3){
   const key=at(i);
   const a=ix(i),b=ix(i+1),c=ix(i+2);
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
   const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
   const m=surfaceOf(key)?.label??'unknown';
   area[m]=(area[m]??0)+reps*.5*Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u);
   if(at(i+1)!==key||at(i+2)!==key)mixed++;
   kinds[key]=(kinds[key]||0)+reps;
  }
 });
 return {area:Object.fromEntries(Object.entries(area).map(([k,v])=>[k,Math.round(v*10)/10])),draws,tris,mixed,untyped,materials:materials.size,kinds};
}
export function audit(){
 const mat=craftMaterial(null,null),rows=[];
 for(const type of TYPES)for(const lod of [0,1,2]){
  const v=Object.assign(vessel(type,1),{x:0,z:0,h:0});
  const model=makeShip(v,mat,lod);
  const row={type,lod,...inspectSurface(model)};
  const labels={};
  for(const [key,count] of Object.entries(row.kinds)){
   const name=surfaceOf(+key)?.label??'unknown';
   labels[name]=(labels[name]??0)+count;
  }
  rows.push({...row,labels});
  model.traverse(o=>o.geometry?.dispose());
 }
 mat.dispose();
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(audit()));
