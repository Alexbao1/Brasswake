import {InstancedMesh,Mesh} from 'three';
import {smooth} from '../math.js';
import {createBayAtmosphere} from './bayAtmosphere/index.js';
import {createBayTown} from './whiteBay/index.js';

// The same stream serves harbours, open water and battles. Only a real
// harbour visit or a convoy in sight of the home pier owns these resources.
export function bayRange(v){
 const s=v.shoreLighting?.site;
 if(v.quality<2||!v.finish||v.picture?.w||s?.port!==0||!s.quay)return Infinity;
 if(v.harbor)return v.dockedPort===0?0:Infinity;
 const p=v.hoistVoyage?.fleet?.[0];
 return p?Math.hypot(p.x-s.quay.x,p.z-s.quay.z):Infinity;
}

// Compile with the real lights and HDR output, but leave the previous
// harbour visible until the driver is ready. Poll only while this visit
// owns the programs. A detached town must not receive a completion callback.
function prepare(view,object,target=view.finish.hdr,world=true){
 const r=view.renderer;
 if(!object||!r?.extensions?.has('KHR_parallel_shader_compile'))return null;
 const last=r.getRenderTarget();
 try{
  r.setRenderTarget(target);
  const materials=world?r.compile(object,view.camera,view.scene):r.compile(object,view.finish.cam);
  // Three exposes isReady on the compiled program (the check used by
  // compileAsync). Hold no timers or live references past scene disposal.
  return [...materials].map(m=>r.properties.get(m).currentProgram);
 }finally{
  r.setRenderTarget(last);
 }
}
const pending=programs=>programs?.some(p=>p?.program&&p.isReady?.()===false);

// The island streamer adds the shore and its repeated props AFTER the
// first visible ship. Queue those two program variants together with the
// ship. WebGLRenderer.compile only needs the geometry layout here. Neither
// temporary object is drawn or attached to the scene.
function prepareApproach(v){
 const layout=v.ocean.mesh.geometry;
 prepare(v,new Mesh(layout,v.shoreLighting.material));
 const props=new InstancedMesh(layout,v.material,0);
 try{prepare(v,props)}finally{props.dispose()}
 prepare(v,v.scene);
}

export class BayVisit{
 constructor(view,atmosphere=createBayAtmosphere,town=createBayTown){
  this.view=view;
  this.atmosphere=atmosphere;
  this.build=town;
 }
 // Undo the previous exposure before a new sun or camera is set.
 restore(){this.light?.restore()}
 resize(){
  this.waterPrograms=this.shorePrograms=null;
  this.light?.dispose();
  this.light=null;
 }
 dispose(){
  this.town?.dispose();
  this.streetPrograms=null;
  this.town=this.root=null;
  this.resize();
 }
 get ready(){
  return !!this.town?.ready&&!pending(this.streetPrograms)&&!pending(this.waterPrograms)&&!pending(this.shorePrograms);
 }
 update(){
  const v=this.view,{root,stage,town,pier}=v.shoreLighting;
  const d=bayRange(v);
  if(!this.approachPrepared&&d<820&&v.scene?.isScene&&v.renderer?.extensions?.has('KHR_parallel_shader_compile')){
   prepareApproach(v);
   this.approachPrepared=true;
  }
  // Release well before the island streamer takes the harbour apart.
  // Keep the static bake around when hovering at the detail boundary.
  if(this.root&&(root!==this.root||!root.parent||!(d<900)))this.dispose();
  if(!root?.parent||root.name!=='Harbour 0'||!(d<820)||!root.visible||
     !town?.visible||!pier?.visible||stage!==2){
   this.town?.update(0);
   return;
  }
  const weight=smooth((820-d)/360);
  this.root=root;
  this.light??=this.atmosphere(v);
  this.light.update(weight);
  if(!this.shorePrograms)this.shorePrograms=prepare(v,town.children?.[0])||[];
  if(!this.waterPrograms&&v.ocean?.bayWater){
   const c=v.finish.bayContacts;
   this.waterPrograms=prepare(v,v.ocean.mesh)||[];
   if(c)this.waterPrograms.push(...(prepare(v,c.sample,c.target,false)||[]),...(prepare(v,c.resolve,null,false)||[]));
  }
  this.town??=this.build(v,root);
  this.town.update(weight);
  if(this.town.ready&&!this.streetPrograms)this.streetPrograms=prepare(v,root.getObjectByName('White Bay'))||[];
  if(pending(this.streetPrograms))this.town.update(0);
  if(pending(this.shorePrograms)||pending(this.waterPrograms))this.light.restore();
 }
}
