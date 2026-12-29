import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {newCampaign} from '../src/game/campaign.js';
import {HULLS,stats} from '../src/game/hulls.js';
import {caches} from '../src/game/pilotage.js';
import {xy} from '../src/math.js';
import {DeckWork} from '../src/view/launchWork.js';
import {makeShip} from '../src/view/ships.js';
import {updateMachines} from '../src/view/sculpt.js';

const starter=(type,id=1)=>newCampaign({lead:type,founder:{},seed:42}).ships.find(v=>v.id===id);
const cache=caches[7];
function ship(v,lod,gear=0){
 v.fit[1]=gear;
 Object.assign(v,{x:cache.x,z:cache.z-65,h:0,speed:4,canvas:1,trim:.65});
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),s=HULLS[v.type];
 const model=makeShip(v,mat,lod);
 return {model,s,v,lod,length:s.length,beam:s.beam,close(){
  model.traverse(o=>o.geometry?.dispose());mat.dispose();
 }};
}
function reel(item,role,side){
 const parts=item.model.userData.mechanics.filter(({action:a})=>
  a.type==='reel'&&a.part===role&&a.f===side);
 assert.ok(parts.length<=1);
 return parts[0]?.mesh;
}
test('拾潮打捞只在工作舷出锚，放缆、锁止、收缆、中止与重读都跟随同一作业时钟',()=>{
 for(const side of [-1,1]){
  // Match the two actual voyage detail levels, including escort geometry.
  const item=ship(starter('kite',4),side<0?2:0),{v}=item;
  const h=side*.84;
  Object.assign(v,xy(cache,0,-65*side,h),{h,speed:0,anchor:true,anchorDepth:1});
  const deck=new DeckWork({islands:new T.Group(),ships:new Map([[v.id,item]])});
  const worker={x:v.x,z:v.z,h,id:v.id};
  const leader={x:v.x-46,z:v.z+39,h:0,id:1};
  const job={kind:'lift',label:'侧锚绞盘',worker:1,id:7,total:16,elapsed:0};
  const n={anchor:'down',job,fleet:[leader,worker],lines:false};
  const info=[stats(starter('kite')),stats(v)];
  const drum=reel(item,'drum',side),other=reel(item,'drum',-side),storage=reel(item,'storage');
  const ready=reel(item,'anchor',side),spare=reel(item,'anchor',-side);
  assert.ok(storage&&drum&&other&&ready&&spare);
  if(item.lod===2)assert.ok(storage.geometry.attributes.position.count<=1000);
  function pose(p){
   job.elapsed=job.total*p;
   item.deckHaul=n.job;
   const state=structuredClone({n,v});
   deck.update(n,info,job.elapsed);
   updateMachines(item,job.elapsed,.016,0,7);
   assert.deepEqual({n,v},state);
   const deployed=!!deck.parts.kedge?.visible;
   assert.equal(deployed,!!n.job&&p>.041&&p<.938);
   assert.equal(ready.visible,!deployed);
   assert.ok(spare.visible&&other.rotation.x===0);
   assert.equal(side*drum.rotation.x>0,deployed);
   assert.equal(storage.rotation.z<0,deployed);
   return Math.abs(storage.rotation.z);
  }
  try{
   assert.equal(pose(0),0);assert.equal(deck.mode,'kedge');
   const early=pose(.148),paid=pose(.38),held=pose(.401),late=pose(.693);
   assert.ok(paid>early&&paid===held&&held>late);
   assert.equal(pose(.95),0);
   assert.equal(pose(.693),late);
   n.job=null;assert.equal(pose(.693),0);
   // A separately launched combat kedge still uses its own cast clock.
   v.aux={side,age:1.32};
   updateMachines(item,3,.1);
   assert.ok(!ready.visible&&spare.visible);
   assert.equal(drum.rotation.x,-32*side);
  }finally{deck.dispose();item.close()}
 }
});

test('裸艏与换装明轮的雨燕不多出收缆筒，远景不增加风带',()=>{
 for(const [id,gear,lod] of [[1,0,1],[4,1,0],[4,0,2]]){
  const item=ship(starter('swift',id),lod,gear);
  assert.equal(!!reel(item,'storage'),id===4&&gear===0);
  assert.ok(!item.model.userData.flags.some(f=>f.telltale));
  item.close();
 }
});

// Same grid as a near pennant, without the browser texture atlas or GPU.
function cloth(){
 const n=32,m=4,geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3));
 return {geometry,userData:{n,m}};
}
function forwardCamera(data,mode){
 const [x,y,z]=data[mode+'Eye'],pilot=mode==='pilot';
 const camera=new T.PerspectiveCamera(pilot?61:67,16/9,.13,16000);
 camera.position.set(x,y,z);
 camera.lookAt(x+1,y+Math.tan(pilot?-.093:-.141),z);camera.updateMatrixWorld();
 return camera;
}
test('四艘初始旗舰两种帆装在八方风下均能从驾驶台与船首查看短风带，迎风按视风回指',()=>{
 for(const type of ['kite','swift','freight','winch'])for(const gear of [0,3]){
  const item=ship(starter(type),0,gear),data=item.model.userData;
  const flags=item.flags=data.flags.map(cloth);
  const tail=32*5+2;
  const strips=['bow','pilot'].map(mode=>{
   const i=data.flags.findIndex(f=>f.telltale&&f.station===mode);
   assert.ok(i>0&&data.flags[i].plain);
   return {camera:forwardCamera(data,mode),mode,root:new T.Vector3(...data.flags[i].p),
    pos:flags[i].geometry.attributes.position};
  });
  const [{pos},{pos:helm}]=strips;
  assert.ok(strips[0].root.x>0&&strips[1].root.x<0);
  const ray=new T.Raycaster();
  try{
   for(let step=0;step<8;step++){
    const angle=step*Math.PI/4;
    item.v.trim=Math.sign(Math.sin(angle))*.93;
    updateMachines(item,step+1,1,angle,9);
    item.model.updateMatrixWorld(true);
    if(step===2||step===6)assert.ok(pos.getZ(tail)*Math.sin(angle)>1);
    if(step===0)assert.ok(pos.getX(tail)>.8);
    if(step===2||step===6)assert.ok(helm.getZ(tail)*Math.sin(angle)>.34);
    if(step===0)assert.ok(helm.getX(tail)>.21);
    for(const {camera,mode,pos,root} of strips)for(const section of [16,32]){
     const tip=new T.Vector3().fromBufferAttribute(pos,section*5+2).add(root);
     const q=tip.clone().project(camera);
     const label=[type,gear,mode,step,section].join('/');
     assert.ok(Math.abs(q.x)<.8&&Math.abs(q.y)<.75&&q.z>0&&q.z<1,label);
     assert.ok(tip.y<camera.position.y,label);
     ray.far=camera.position.distanceTo(tip)-.02;
     ray.set(camera.position,tip.sub(camera.position).normalize());
     // The lashing or the post itself can line up with the strip in a following wind.
     const radius=mode==='bow'?.32:.07;
     const hit=ray.intersectObject(item.model).find(o=>o.object.visible&&o.point.distanceTo(root)>radius);
     assert.ok(!hit,label+' '+hit?.object.name);
    }
   }
   item.v.speed=12;updateMachines(item,9,1,0,5);
   assert.ok(pos.getX(tail)<-1);
   assert.ok(helm.getX(tail)<-.35);
   item.v.speed=0;updateMachines(item,11,2,0,0);
   assert.ok(pos.getY(tail)<-.42);
   assert.ok(helm.getY(tail)<-.12);
  }finally{flags.forEach(m=>m.geometry.dispose());item.close()}
 }
});
