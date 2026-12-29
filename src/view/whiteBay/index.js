import * as T from 'three';
import {transplant} from './boughs.js';
import {edgeDistances} from './arrises.js';
import {captureSky} from './skyAccess.js';
import {reface} from './district.js';
import {enrichArchitecture} from './mouldings.js';
import {LEAF,ROCK} from '../forge.js';

// Share original buffers, but own the replacement indices and bevel attributes.
// Streamed terrain and quay remain available to the original shore probes.
function shell(original,keep,cleanup){
 const base=original.geometry,g=new T.BufferGeometry();
 for(const [key,attr] of Object.entries(base.attributes))g.setAttribute(key,attr);
 if(keep){
  const indices=[],k=base.attributes.kind;
  for(let i=0;i<k.count;i+=3)if(keep(k.getX(i)))indices.push(i,i+1,i+2);
  g.setIndex(indices);
 }else g.setIndex(base.index);
 cleanup.push(()=>{
  for(const key of Object.keys(base.attributes))g.deleteAttribute(key);
  if(!keep)g.setIndex(null);
  g.dispose();
 });
 const mesh=new T.Mesh(g,original.material);
 mesh.name='Bay '+original.name;
 mesh.castShadow=original.castShadow;mesh.receiveShadow=original.receiveShadow;
 mesh.position.copy(original.position);mesh.quaternion.copy(original.quaternion);
 mesh.scale.copy(original.scale);mesh.updateMatrix();
 return mesh;
}

export function createBayTown(view,root){
 const day={value:1},strength={value:0},cleanup=[];
 let active=false,closed=false,ready=false,job,swap=()=>{};
 const own=r=>cleanup.push(()=>r.dispose());
 function* build(){
  const town=root?.getObjectByName('Town'),pier=root?.getObjectByName('Inner basin');
  const src=[town?.children[0],town?.children[1],pier?.children[0]];
  if(root?.name!=='Harbour 0'||src.some(o=>!o?.geometry?.attributes.kind))return;
  const material=view.shoreLighting.material;
  const [terrain,street,dock]=src.map((m,i)=>shell(m,[k=>k===ROCK,k=>k!==LEAF,null][i],cleanup));
  const extra=new T.Group();
  extra.name='White Bay';
  const visible=src.map(m=>m.visible);
  cleanup.push(()=>{
   if(active)swap(false);
   extra.removeFromParent();dock.removeFromParent();
   for(const m of extra.children){
    if(m===terrain||m===street)continue;
    m.geometry.dispose();
    if(m.material!==material&&m.material.map){
     m.material.map.dispose();m.material.dispose();
    }
   }
   extra.clear();
  });
  extra.add(terrain,street);
  yield;
  const trim=yield* enrichArchitecture(material);
  extra.add(trim);
  yield;
  for(const m of [street,dock,trim])yield* edgeDistances(m.geometry);
  const ao=yield* captureSky(view,[street,dock,trim],own);
  const finish=reface(material,ao,view,strength,day);
  own(finish);
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  own(depth);
  for(const m of [street,dock,trim]){
   m.material=finish;
   const mask=new T.Mesh(m.geometry,depth);
   mask.name='Bay depth';mask.renderOrder=-500;
   m.add(mask);
  }
  yield* transplant(material,extra,day);
  swap=on=>{
   active=on;
   src.forEach((m,i)=>{m.visible=!on&&visible[i]});
   extra.visible=dock.visible=on;
  };
  town.add(extra);pier.add(dock);
  ready=true;swap(strength.value>0);
 }
 function dispose(){
  if(closed)return;
  closed=true;ready=false;
  job?.return();job=null;
  // Detach before releasing the render resources.
  for(const fn of cleanup)fn();
  cleanup.length=0;swap=()=>{};
 }
 return {
  get ready(){return ready},
  update(weight){
   if(closed)return;
   strength.value=T.MathUtils.clamp(weight,0,1);
   day.value=T.MathUtils.smoothstep(view.sunDir.y,-.085,.21)*
     T.MathUtils.smoothstep(view.sun.intensity,0,1.35);
   const enabled=strength.value>0&&view.quality>=2;
   if(ready){if(active!==enabled)swap(enabled);return}
   if(!enabled)return;
   job??=build();
   try{
    const deadline=performance.now()+3;
    do{
     const step=job.next();
     if(step.done){job=null;break}
     if(step.value==='capture')break;
    }while(performance.now()<deadline);
   }catch(e){dispose();throw e}
  },dispose
 };
}
