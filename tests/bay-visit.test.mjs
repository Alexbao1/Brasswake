import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,MeshBasicMaterial,Scene} from 'three';
import {bayRange,BayVisit} from '../src/view/bayVisit.js';
import {shores} from '../src/game/archipelago.js';
import {registerHooks} from 'node:module';
const assets=registerHooks({load(url,ctx,next){
 if(/\.(?:png|webp|jpg|svg)$/.test(url))return {format:'module',source:'export default "";',shortCircuit:true};
 return next(url,ctx);
}});
const {SeaView}=await import('../src/view/sea.js').finally(()=>assets.deregister());

const first=shores[0];
function scene(){
 const group={},lead={x:0,z:0},root={parent:group,name:'Harbour 0',visible:true};
 const v={quality:2,finish:{},picture:{},center:{x:1e5,z:-3e4},
  hoistVoyage:{fleet:[lead]},islands:group,
  shoreLighting:{site:first,stage:2,root,town:{visible:true},pier:{visible:true}}};
 const steps=[];
 const visit=new BayVisit(v,()=>({
  update(w){steps.push(['sky',w])},restore(){steps.push(['restore'])},dispose(){steps.push(['end'])}
 }),(_,r)=>{
  assert.equal(r,v.shoreLighting.root);
  return {ready:false,update(w){steps.push(['stone',w])},dispose(){steps.push(['release'])}};
 });
 return {v,steps,visit,lead};
}
test('a real convoy, harbour or observer qualifies, never a battle, preview or reduced renderer',()=>{
 const {v}=scene();
 assert.ok(bayRange(v)<220);
 v.center.x=0;v.center.z=0;
 const hidden=()=>assert.equal(bayRange(v),Infinity);
 for(const change of [{picture:{w:{}}},{hoistVoyage:null},{quality:0},{quality:1},{finish:null}]){
  assert.equal(bayRange({...v,...change}),Infinity);
 }
 v.harbor=true;hidden();
 v.dockedPort=1;hidden();
 v.dockedPort=0;v.hoistVoyage=null;v.quality=3;assert.equal(bayRange(v),0);
 v.shoreLighting.site=shores[1];hidden();
});
test('wait for the streamed quay, stage daylight before stone every frame including loading, leave in reverse order',()=>{
 const {v,steps,visit}=scene(),s=v.shoreLighting;
 s.stage=1;visit.update();s.stage=2;s.pier.visible=false;visit.update();
 s.pier.visible=true;s.root.visible=false;visit.update();
 assert.deepEqual(steps,[]);
 s.root.visible=true;visit.update();visit.restore();visit.update();
 assert.deepEqual(steps,[['sky',1],['stone',1],['restore'],['sky',1],['stone',1]]);
 const town=visit.town,old=visit.light;
 visit.resize();visit.update();
 assert.equal(visit.town,town);assert.notEqual(visit.light,old);
 visit.dispose();visit.dispose();assert.deepEqual(steps.slice(-2),[['release'],['end']]);
});
test('sail away, drift back, change island and return with a new streamed root',()=>{
 const {v,visit,lead,steps}=scene();
 const at=d=>{Object.assign(lead,{x:first.quay.x+d,z:first.quay.z});visit.restore();visit.update()};
 at(100);const town=visit.town;
 at(640);assert.ok(Math.abs(steps.at(-1)[1]-.5)<1e-10);
 at(855);assert.deepEqual(steps.at(-1),['stone',0]);
 at(815);assert.equal(visit.town,town);assert.ok(steps.at(-1)[1]<.01);
 at(940);assert.deepEqual(steps.slice(-2),[['release'],['end']]);
 at(930);assert.equal(visit.town,null);
 at(200);assert.notEqual(town,visit.town);
 const second=visit.town;
 v.shoreLighting.root={...v.shoreLighting.root};at(215);
 assert.notEqual(second,visit.town);
 v.shoreLighting.site=shores[3];at(150);
 assert.equal(visit.light,null);
});
test('SeaView activates the bay after camera and stream, before the sea pass for either camera path',()=>{
 for(const helm of [null,{}]){
  const steps=[];
  const v={material:{userData:{}},helmCamera:helm,clock:0,ships:new Map(),camera:{},picture:{},
   bayVisit:{restore(){steps.push('restore')},update(){steps.push('lighting')}},
   ocean:{syncVoyage(){},bank:{shape:{x:0,y:0}},update(){steps.push('ocean');throw new Error('end of probe')}},
   updateModels(){steps.push('models')},setCamera(){steps.push('camera')},
   islands:{userData:{stream(){steps.push('stream')}}}};
  assert.throws(()=>SeaView.prototype.render.call(v,1,1/60),/end of probe/);
  const expected=helm?['models','camera','stream']:['stream','models','camera'];
  assert.deepEqual(steps,['restore',...expected,'lighting','ocean']);
 }
});
test('prime the first approach once, including shoreline batches still being streamed',()=>{
 const {v,visit,lead}=scene(),modes=[],hdr={},original={};
 let target=original,released=0;
 v.scene=new Scene();v.material=new MeshBasicMaterial();
 v.shoreLighting.material=new MeshBasicMaterial();
 v.ocean={mesh:{geometry:new BufferGeometry()}};
 v.finish.hdr=hdr;
 v.shoreLighting.root=null;v.shoreLighting.stage=0;
 v.renderer={
  extensions:{has:()=>false},
  setRenderTarget(next){target=next},getRenderTarget(){return target},
  compile(mesh,camera,world){
   assert.equal(world,v.scene);assert.equal(target,hdr);
   if(mesh!==v.scene){
    assert.equal(mesh.geometry,v.ocean.mesh.geometry);
    assert.equal(mesh.material,mesh.isInstancedMesh?v.material:v.shoreLighting.material);
    if(mesh.isInstancedMesh){
     assert.equal(mesh.count,0);
     mesh.addEventListener('dispose',()=>released++);
    }
   }
   modes.push(mesh.isInstancedMesh?'InstancedMesh':mesh.type);
   return new Set();
  }
 };
 visit.update();
 v.renderer.extensions.has=k=>k==='KHR_parallel_shader_compile';
 v.quality=1;visit.update();
 v.quality=2;lead.x=1500;visit.update();
 assert.deepEqual(modes,[]);
 lead.x=0;visit.update();visit.update();visit.resize();visit.update();
 assert.deepEqual(modes,['Mesh','InstancedMesh','Scene']);
 assert.equal(released,1);assert.equal(target,original);assert.equal(v.scene.children.length,0);
});
test('the old town stays visible during driver compilation, including a cancelled visit',()=>{
 const {v,steps}=scene(),context={target:'outside'},shaders=[];
 const s=v.shoreLighting;
 s.town.children=['cliff'];s.root.getObjectByName=()=> 'town';
 v.finish.hdr='hdr';v.ocean={bayWater:{},mesh:'water'};
 v.finish.bayContacts={sample:'contact',target:'r8',resolve:'resolve'};
 v.renderer={extensions:{has:k=>k==='KHR_parallel_shader_compile'},
  getRenderTarget:()=>context.target,setRenderTarget:t=>{context.target=t},
  properties:{get:m=>({currentProgram:m})},
  compile(mesh){
   const p={mesh,program:{},done:false,target:context.target,isReady(){return this.done}};
   shaders.push(p);return new Set([p]);
  }};
 const visit=new BayVisit(v,()=>({update(){},restore(){steps.push('held')},dispose(){}}),
  ()=>({ready:true,update(w){steps.push(w)},dispose(){}}));
 visit.update();
 assert.equal(context.target,'outside');
 assert.equal(visit.ready,false);assert.deepEqual(steps,[1,0,'held']);
 assert.deepEqual(shaders.map(p=>p.target),['hdr','hdr','r8',null,'hdr']);
 for(const p of shaders.slice(0,4))p.done=true;
 visit.update();assert.equal(steps.at(-1),0);
 shaders.at(-1).done=true;
 visit.update();assert.equal(visit.ready,true);assert.equal(steps.at(-1),1);
 assert.equal(shaders.length,5);
 visit.resize();visit.update();assert.equal(visit.ready,false);
 for(const p of shaders)p.isReady=()=>{throw Error('polled an old program')};
 visit.dispose();assert.equal(visit.ready,false);
});
