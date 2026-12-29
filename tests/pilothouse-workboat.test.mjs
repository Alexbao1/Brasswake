import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Group,Vector3,Raycaster} from 'three';
import {vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {GOLD,CORD,CLOTH,WOOD} from '../src/view/forge.js';
import {Pilothouse} from '../src/view/pilothouse.js';
import {pickVessel} from '../src/ui/vesselHover.js';
import {SailShadows} from '../src/view/sailShadow.js';
import {open} from '../src/game/pilotage.js';

const fixture=()=>{
 const camera=new PerspectiveCamera(61,16/9,.13,16000);
 // Keep this window-post test clear of the new mainland and its occlusion.
 camera.position.set(-57000,6,-77555);camera.lookAt(-56600,6,-77555);camera.updateMatrixWorld(true);
 assert.ok(open(camera.position,380));
 const view={camera,width:1280,height:720,scene:new Scene(),sunDir:new Vector3(1,1,0)};
 view.pilothouse=new Pilothouse(view);
 return view;
};
const materials=room=>room.root.children.flatMap(m=>Array.from(m.geometry.attributes.kind.array));

test('四型工作船驾驶台沿用原木、麻绳与帆布，改用轮机保留工作船标记，收藏涂装与老船保留原驾驶台',()=>{
 const view=fixture(),room=view.pilothouse;
 room.update({ship:{h:0,model:new Group()},mode:'pilot'});
 const ornate=materials(room).length;
 for(const type of ['kite','freight','winch','swift']){
  for(const [drive,engine,skin,work] of [['sail',0,0,true],['sail',1,0,true],['sail',0,1,false],[undefined,0,0,false]]){
   const v={...vessel(type,1),drivetrain:drive,skin};v.fit[1]=engine;
   const model=makeShip(v,null,2),ship={model,v,h:0};
   room.update({ship,mode:'pilot'});
   if(model.userData.sailOnly){
    const seat=model.userData.helmSeat;
    assert.ok(seat?.walk&&seat.shell.visible&&seat.shell.parent===model,type);
    assert.ok(!room.root.visible,'实体舵位不能再叠一层近景舱框');
    const list=Array.from(seat.shell.geometry.attributes.kind.array);
    assert.equal(list.includes(GOLD),!work,type);
    assert.ok(list.includes(WOOD));
    model.traverse(m=>m.geometry?.dispose());
    continue;
   }
   assert.ok(room.root.visible);
   assert.equal(room.root.userData.working,work,type);
   assert.equal(room.root.children.length,3);
   const list=materials(room);
   assert.equal(list.includes(GOLD),!work);
   assert.equal(list.includes(CORD),work);
   assert.equal(list.includes(CLOTH),work);
   assert.ok(list.includes(WOOD));
   assert.ok(work?list.length<ornate:list.length===ornate);
   model.traverse(m=>m.geometry?.dispose());
  }
 }
 room.dispose();
});

test('驾驶台同漆反复切换复用，换船时只释放旧资源，清理后恢复原镜头层',()=>{
 const view=fixture(),room=view.pilothouse,layer=view.camera.layers.mask;
 const v={...vessel('kite',1),drivetrain:'sail',paint:0};
 const eye={mode:'pilot',ship:{v,h:0,model:new Group()}};
 room.update(eye);const original=room.root;
 let drops=0;
 const watch=()=>{
  for(const m of room.root.children)m.geometry.addEventListener('dispose',()=>drops++);
  room.material.addEventListener('dispose',()=>drops++);
 };
 watch();
 for(const mode of ['bow','chart','pilot','pilot'])room.update({...eye,mode});
 assert.equal(drops,0);assert.equal(original,room.root);
 const old=Array.from(room.root.children[1].geometry.attributes.color.array);
 v.paint=3;room.update(eye);
 assert.equal(drops,4);assert.equal(original.parent,null);
 assert.notEqual(room.root,original);assert.equal(view.scene.children.length,1);
 assert.notDeepEqual(Array.from(room.root.children[1].geometry.attributes.color.array),old);
 watch();v.skin=2;room.update(eye);assert.equal(drops,8);
 watch();room.dispose();room.dispose();
 assert.equal(drops,12);assert.equal(view.camera.layers.mask,layer);assert.equal(view.scene.children.length,0);
});

test('正前方视窗不被卷布、铁箍和罗经遮挡，窗柱拦住鼠标，天体观测隐藏上梁',()=>{
 const view=fixture(),room=view.pilothouse;
 const ship={h:0,v:{type:'swift',drivetrain:'sail',paint:1},model:new Group()};
 const eye={mode:'pilot',ship};
 room.update(eye);view.scene.updateMatrixWorld(true);
 const ray=new Raycaster();ray.layers.enableAll();
 for(const up of [-12,-5,0,9,15])for(let deg=-29;deg<=29;deg+=2){
  const a=deg*Math.PI/180;
  ray.set(view.camera.position,new Vector3(Math.cos(a),Math.tan(up*Math.PI/180),Math.sin(a)).normalize());
  assert.equal(ray.intersectObjects(room.root.children).length,0,'blocked '+deg+', '+up);
 }
 const shadows=new SailShadows(view.scene),s=shadows.create(60,1);
 const voyage={mode:'pilot',view,friends:[ship],enemies:new Map([[0,[s]]]),intel:new Map([['e0',{tier:1}]])};
 for(const [deg,seen] of [[0,true],[34,false],[-34,false]]){
  const a=deg*Math.PI/180;
  shadows.locate(s,{x:view.camera.position.x+300*Math.cos(a),z:view.camera.position.z+300*Math.sin(a),h:a},0);
  view.scene.updateMatrixWorld(true);
  const q=new Vector3(s.x,6,s.z).project(view.camera);
  assert.equal(!!pickVessel(voyage,(1+q.x)*640,(1-q.y)*360),seen);
 }
 room.update({...eye,observing:true});
 assert.ok(!room.top.visible&&room.card.visible);
 shadows.dispose();room.dispose();
});
