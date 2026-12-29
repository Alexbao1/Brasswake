import {TYPES,vessel} from '../../src/game/hulls.js';
import {makeShip} from '../../src/view/ships.js';
import {MeshStandardMaterial} from 'three';
import {pathToFileURL} from 'node:url';

export function inspectSurface(model){
 const kinds={},geometries=new Set(),materials=new Set();
 let draws=0,tris=0,mixed=0,untyped=0;
 model.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,k=g.attributes.kind;
  const reps=o.isInstancedMesh?o.count:1;
  draws+=Math.max(1,g.groups.length);
  materials.add(o.material);geometries.add(g);
  tris+=reps*(g.index??g.attributes.position).count/3;
  if(!k){untyped++;return}
  const at=i=>k.array[g.index?g.index.array[i]:i];
  for(let i=0;i<(g.index??k).count;i+=3){
   const key=at(i);
   if(at(i+1)!==key||at(i+2)!==key)mixed++;
   kinds[key]=(kinds[key]||0)+reps;
  }
 });
 return {draws,tris,mixed,untyped,materials:materials.size,kinds};
}
export function audit(){
 const mat=new MeshStandardMaterial(),rows=[];
 for(const type of TYPES)for(const lod of [0,1,2]){
  const v=Object.assign(vessel(type,1),{x:0,z:0,h:0});
  const model=makeShip(v,mat,lod);
  rows.push({type,lod,...inspectSurface(model)});
  model.traverse(o=>o.geometry?.dispose());
 }
 mat.dispose();
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(audit()));
