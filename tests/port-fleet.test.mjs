import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Vector3,PerspectiveCamera,MeshBasicMaterial} from 'three';
import {HULLS,TYPES,vessel} from '../src/game/hulls.js';
import {newCampaign} from '../src/game/campaign.js';
import {shores,localPoint,QUAY_EDGE} from '../src/game/archipelago.js';
import {cruiseIslands} from '../src/view/archipelago.js';
import {mooringPlan,cleats} from '../src/view/harbourWorks.js';
import {makeShip} from '../src/view/ships.js';
import {Anchorage,harbor} from '../src/ui/harbor.js';
import {dockAction} from '../src/ui/dock.js';
import {markBerth} from '../src/ui/harbourCamera.js';
import {settleHarbour} from './harbour-stream.mjs';

const mixed=['kite','swift','freight','dawn','leviathan','skiff','citadel','ray','ark','roost','hive','crab'];
function port(types,id=0){
 const ships=types.map((type,i)=>vessel(type,i+1));
 const c={at:id,day:1,ships,fleet:ships.map(v=>v.id)};
 const view={material:new MeshBasicMaterial(),ships:new Map(),canvas:{style:{}},center:new Vector3(),
  camera:new PerspectiveCamera(38,16/9,.5,5000),
  landscape(inside,at){this.dockedPort=at;this.harbor=true},setWeather(){},
  clearAll(){for(const id of this.ships.keys())this.clearShip(id)},
  clearShip(id){this.ships.get(id)?.model.traverse(o=>o.geometry?.dispose());this.ships.delete(id)},
  setShip(v,lod=0){
   const s=HULLS[v.type],model=makeShip(v,this.material,lod);
   const item={model,lod,v,s,length:s.length,beam:s.beam};
   this.ships.set(v.id,item);return item;
  }
 };
 const a={page:'port',c,view,focus:1,tab:{},W:1536,H:876};
 const cam=a.anchor=new Anchorage(a);
 a.render=()=>cam.setup();
 function frame(){
  cam.place(1/60);
  const {distance:d,yaw,pitch,center,camera}=view;
  camera.position.set(Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)).multiplyScalar(d).add(center);
  camera.lookAt(center);camera.updateMatrixWorld(true);
 }
 const settle=()=>{cam.setup();for(let i=0;i<86;i++)frame()};
 return {a,view,c,cam,frame,settle,land:shores[id]};
}
function checkLayout({view,land,c,a,cam}){
 const boxes=[];
 assert.equal(view.ships.size,c.fleet.length);
 const flagship=c.fleet[0];
 assert.equal(view.quayShip.id,flagship);
 assert.equal(cam.berthItem.v.id,a.focus);
 for(const [id,{v,model,lod,s}] of view.ships){
  const p=localPoint(land,v),z=p.z-land.r;
  assert.equal(v.h,land.yaw);
  assert.equal(!!v.moored,id===flagship);assert.equal(lod,id===flagship?0:2);
  assert.ok(v.anchor&&v.speed===0);
  if(id===flagship){
   assert.ok(Math.abs(p.x)<.001);
   assert.ok(mooringPlan(land,v).every(line=>cleats.includes(line.target[0])));
  }
  const b=new Box3().setFromObject(model).translate(new Vector3(p.x,0,z));
  if(id!==flagship)assert.ok(b.min.z>QUAY_EDGE+7);
  // Check the real vertices near the crew, not an unclipped masthead box.
  const q=new Vector3();
  model.traverseVisible(o=>{
   const pos=o.geometry?.attributes.position;
   if(!pos)return;
   let min=Infinity;
   for(let i=0;i<pos.count;i++){
    q.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
    if(q.y<6)min=Math.min(min,z+q.z);
   }
   assert.ok(min>=QUAY_EDGE+1.45,v.type+' reaches the quay');
  });
  for(const other of boxes)assert.ok(!b.intersectsBox(other));
  boxes.push(b);
  const center=new Vector3(v.x,s.deck,v.z).project(view.camera);
  assert.ok(Math.abs(center.x)<.86&&center.y<.70&&center.y>-.50,v.type+' out of frame');
 }
}

// Project above-water vertices of the real mesh, including wings and spars.
function projectedHull({v,model},camera){
 const q=new Vector3(),c=Math.cos(v.h),s=Math.sin(v.h);
 let mx=0,my=0;
 model.updateMatrixWorld(true);
 model.traverseVisible(o=>{
  const pos=o.geometry?.attributes.position;
  if(!pos)return;
  for(let i=0;i<pos.count;i++){
   q.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
   if(q.y<0)continue;
   const x=v.x+q.x*c-q.z*s,z=v.z+q.x*s+q.z*c;
   q.set(x,q.y,z).project(camera);
   mx=Math.max(mx,Math.abs(q.x));my=Math.max(my,Math.abs(q.y));
  }
 });
 return {mx,my};
}

test('港湾先看旗舰，两翼最多十二艘逐帧入镜，不生成预备舰，不改变出港记录',()=>{
 const b=port(mixed,6),{view,c,cam}=b;
 c.ships.push(vessel('dredge',71));
 const before=structuredClone(c);
 cam.setup();assert.equal(view.ships.size,2);
 for(let i=3;i<=mixed.length;i++){b.frame();assert.equal(view.ships.size,i)}
 for(let i=0;i<86;i++)b.frame();
 assert.ok(!view.ships.has(71));
 for(const aspect of [16/9,1.6,4/3]){
  view.camera.aspect=aspect;view.camera.updateProjectionMatrix();
  b.settle();checkLayout(b);
 }
 assert.deepEqual(c,before);view.clearAll();
});

test('换船只改所看目标，改漆和增减僚舰后旗舰保持一套系缆，滚轮近看仍回到所选船',()=>{
 const b=port(['kite','swift','ray'],4),{view,c,cam,a}=b;
 b.settle();checkLayout(b);
 const wing=view.ships.get(2);
 b.settle();assert.equal(view.ships.get(2),wing);
 c.ships[1].paint=4;b.settle();
 assert.equal(view.ships.get(2).v.paint,4);
 const before=Array.from(view.ships.values(),s=>[s.v.id,s.model.uuid,s.v.x,s.v.z]);
 dockAction(a,'prevShip','-1');b.settle();checkLayout(b);
 assert.equal(a.focus,3);
 assert.deepEqual(Array.from(view.ships.values(),s=>[s.v.id,s.model.uuid,s.v.x,s.v.z]),before);
 assert.ok(localPoint(b.land,cam.berthItem.v).z-b.land.r>=QUAY_EDGE+40);
 cam.zoom=.4;cam.place(0,true);
 const q=localPoint(b.land,view.center),p=localPoint(b.land,cam.berthItem.v);
 assert.ok(Math.abs(q.x-p.x)<.001&&Math.abs(q.z-p.z)<1);
 cam.reset();c.fleet=[3];b.settle();
 assert.equal(view.ships.size,1);assert.equal(view.quayShip.id,3);
 view.clearAll();
});

test('多船只多一枚近景开关，箭头和当前船名保留，单船不显示开关和悬牌',()=>{
 const c=newCampaign({seed:42,bonus:true}),a={c,options:{},anchor:{},focus:c.fleet[0]};
 const html=harbor(a);
 assert.equal(html.match(/data-act="berthFocus"/g)?.length,1);
 assert.match(html,/aria-pressed="false".*看旗舰.*看全队/);
 assert.match(html,/berthTag pass flagship.*旗舰 · 青鸟/);
 assert.match(html,/data-act="prevShip:-1".*data-act="prevShip:1".*data-act="manage:/s);
 a.focus=c.fleet[1];a.anchor.berthClose=true;
 c.ships.find(s=>s.id===a.focus).name='潮 <月>';
 const next=harbor(a);
 assert.match(next,/aria-pressed="true".*看这艘.*看全队/);
 assert.match(next,/02 · 潮 &lt;月&gt;/);
 assert.doesNotMatch(next,/潮 <月>/);
 a.focus=c.fleet[0];c.fleet.length=1;
 assert.doesNotMatch(harbor(a),/berthTag|berthFocus/);
});

test('近看旗舰到僚船能连续平移，途中换向从当前位置开始，复位后全队仍在原泊位',()=>{
 const b=port(mixed,5),{cam,a,c,view}=b;
 b.settle();
 const before=structuredClone(c),initial=view.center.clone(),wide=view.distance;
 const positions=Array.from(view.ships.values(),s=>[s.model.uuid,s.v.x,s.v.z]);
 cam.toggleBerth();
 assert.equal(cam.berthClose,true);
 assert.ok(initial.distanceTo(view.center)<1e-6);
 for(let i=0;i<16;i++)b.frame();
 assert.ok(view.distance<wide&&view.distance>250);
 const halfway=view.center.clone(),d=view.distance;
 dockAction(a,'prevShip',1);
 assert.ok(halfway.distanceTo(view.center)<1e-6&&Math.abs(d-view.distance)<1e-6);
 for(const id of [...c.fleet.slice(1),1]){
  b.settle();
  const {v}=cam.berthItem;
  assert.equal(v.id,id);
  assert.ok(Math.hypot(view.center.x-v.x,view.center.z-v.z)<.3);
  assert.ok(view.distance<wide*.38);
  const {mx,my}=projectedHull(cam.berthItem,view.camera);
  assert.ok(mx<.85&&my<.72,v.type+' cropped');
  const last=view.center.clone(),d=view.distance,theta=view.pitch;
  dockAction(a,'prevShip',1);
  assert.ok(last.distanceTo(view.center)<1e-6&&Math.abs(d-view.distance)<1e-6&&Math.abs(view.pitch-theta)<1e-6);
 }
 cam.reset();b.settle();checkLayout(b);
 assert.ok(initial.distanceTo(view.center)<1e-3&&Math.abs(wide-view.distance)<1e-3);
 assert.deepEqual(Array.from(view.ships.values(),s=>[s.model.uuid,s.v.x,s.v.z]),positions);
 assert.deepEqual(c,before);view.clearAll();
});

test('所有舰型分四队逐艘推近，三种画幅都留出水面以上船模和操作栏',t=>{
 let cases=0,maxX=0,maxY=0;
 for(let i=0;i<TYPES.length;i+=12){
  const b=port(TYPES.slice(i,i+12),i/12),{a,cam,view,c}=b;
  a.options={reduced:true};b.settle();cam.toggleBerth();
  for(const id of c.fleet){
   a.focus=id;cam.setup();
   for(const aspect of [16/9,1.6,4/3]){
    view.camera.aspect=aspect;view.camera.updateProjectionMatrix();b.frame();
    const {mx,my}=projectedHull(cam.berthItem,view.camera);
    assert.ok(mx>0&&mx<.85&&my>0&&my<.72,cam.berthItem.v.type+' cropped at '+aspect);
    maxX=Math.max(maxX,mx);maxY=Math.max(maxY,my);cases++;
   }
  }
  view.clearAll();
 }
 assert.equal(cases,TYPES.length*3);
 t.diagnostic(cases+' 次投影，边缘为 1，横向最大 '+maxX.toFixed(3)+'，纵向最大 '+maxY.toFixed(3));
});

test('超远满编取景下，低画质保留当前港真栈桥和四根系缆，离港不强开近景',()=>{
 const b=port(['kite','swift'],2),{view,land}=b;
 b.settle();
 const root=cruiseIslands(null),ship=view.quayShip;
 const stream=(i,inPort)=>root.userData.stream(ship,1140,1.6,i/30,
  {yaw:land.yaw+1.4,pitch:1.08,quality:0,port:inPort?land.port:null,ship:inPort?ship:null});
 settleHarbour(60,i=>stream(i,true));
 const harbour=root.getObjectByName('Harbour '+land.port);
 const dock=harbour.getObjectByName('Inner basin'),lines=dock.getObjectByName('Mooring lines');
 assert.ok(dock.visible&&lines.visible&&lines.children.length===1);
 assert.equal(mooringPlan(land,ship).length,4);
 stream(100,false);assert.ok(!dock.visible);
 view.clearAll();
});

test('减弱动态下全队取景直接到位，稳定停靠后不持续改变相机距离',()=>{
 const b=port(mixed.slice(0,6),3),{view,a,cam}=b;
 a.options={reduced:true};cam.setup();
 const {distance,pitch}=view;
 assert.equal(view.ships.size,6);
 for(let i=0;i<60;i++)b.frame();
 assert.ok(Math.abs(view.distance-distance)<1e-6);
 assert.ok(Math.abs(view.pitch-pitch)<1e-6);
 checkLayout(b);
 cam.toggleBerth();
 assert.ok(view.distance<distance);
 dockAction(a,'prevShip','-1');
 const chosen=view.ships.get(6).v;
 assert.ok(Math.hypot(view.center.x-chosen.x,view.center.z-chosen.z)<.3);
 cam.toggleBerth();
 assert.ok(Math.abs(distance-view.distance)<1e-6);
 cam.photo=true;cam.toggleBerth();assert.equal(cam.berthClose,false);
 cam.photo=false;a.modal={kind:'menu'};cam.toggleBerth();assert.equal(cam.berthClose,false);
 view.clearAll();
});

test('两档窗口按真实相机和界面缩放标出十二艘船，避开上下栏和任务，鉴赏模式清空',()=>{
 const b=port(mixed),{a,cam,c,view}=b;
 const style={setProperty(k,v){this[k]=v}};
 const tag={style,offsetWidth:123,offsetHeight:32,classList:{toggle(){}}};
 let panels,reads=0;
 a.screen={querySelector:k=>k==='.berthTag'?tag:null,querySelectorAll:()=>panels};
 for(const [w,h] of [[1280,720],[1440,900]]){
  const scale=a.scale=Math.min(w/1536,h/876),W=a.W=w/scale,H=a.H=h/scale;
  view.camera.aspect=w/h;view.camera.updateProjectionMatrix();
  view.screen=(x,y,z)=>{
   const p=new Vector3(x,y,z).project(view.camera);
   return {x:(p.x+1)*w/2,y:(1-p.y)*h/2,visible:Math.abs(p.z)<1};
  };
  const rectangles=[[30,97,390,260],[34,272,285,497],[W-395,105,W-33,213],[51,H-285,565,H-110],[W-460,H-254,W-51,H-105]];
  panels=rectangles.map(([l,t,r,b])=>({getBoundingClientRect(){
   reads++;return {left:l*scale,top:t*scale,right:r*scale,bottom:b*scale};
  }}));
  b.settle();
  for(const id of c.fleet){
   a.focus=id;b.frame();markBerth(cam);
   assert.equal(style.visibility,'visible','missing marker '+id+' at '+w);
   const [,left,top]=style.transform.match(/translate\((\d+)px,(\d+)px\)/).map(Number);
   const v=cam.berthItem.v,tip=left+parseInt(style['--tip']);
   assert.ok(Math.abs(tip-view.screen(v.x,0,v.z).x/scale)<1);
   assert.ok(top>=88&&top+tag.offsetHeight<=H-91);
   for(const [l,t,r,b] of rectangles)assert.ok(left+tag.offsetWidth<=l||left>=r||top+tag.offsetHeight<=t||top>=b);
  }
 }
 assert.equal(reads,10);
 cam.photo=true;markBerth(cam);assert.equal(style.visibility,'hidden');
 view.clearAll();
});
