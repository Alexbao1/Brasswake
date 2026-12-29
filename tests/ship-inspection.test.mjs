import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {HULLS,TYPES,vessel} from '../src/game/hulls.js';
import {FOUNDERS,KEELS,founderPreview} from '../src/game/founder.js';
import {makeShip,makeFlag,updateFlag} from '../src/view/ships.js';
import {starterPreview,stopStarterPreview} from '../src/view/starterPreview.js';
import {inspectionPose} from '../src/view/inspection.js';
import {hasSection,showSection} from '../src/view/keelSection.js';
import {frameOf,marineFrame,ORGANICS} from '../src/game/structure.js';
import {designed,loft} from '../src/game/lofts.js';

const founder=(lead='kite',tune=0,parts=[])=>founderPreview(42,{lead,tune,parts,flag:2}).flagship;
const make=v=>{
 const s=HULLS[v.type],model=makeShip(v,undefined,0);
 return {v,s,model,length:s.length,beam:s.beam};
};
function atlas(t){
 const old=globalThis.document,oldPath=globalThis.Path2D;
 t.after(()=>{
  if(old===undefined)delete globalThis.document;else globalThis.document=old;
  if(oldPath===undefined)delete globalThis.Path2D;else globalThis.Path2D=oldPath;
 });
 globalThis.Path2D=class {};
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
}
function withFlags(item){
 const {model}=item;
 const flags=model.userData.flags.map(flag=>{
  const mesh=makeFlag(flag);(flag.parent||model).add(mesh);return {mesh,flag};
 });
 return t=>{for(const {mesh,flag} of flags)updateFlag(flag,mesh,t,-6.4,-2.74)};
}
const eye=new PerspectiveCamera(),pt=new Vector3(),m=new Matrix4();
function limits(item,w,h,yaw,pose){
 const {distance:d,y,pitch:p}=pose;
 eye.aspect=w/h;eye.fov=38;eye.near=.13;eye.far=2500;eye.updateProjectionMatrix();
 eye.position.set(d*Math.cos(yaw)*Math.cos(p),y+d*Math.sin(p),d*Math.sin(yaw)*Math.cos(p));
 eye.lookAt(0,y,0);eye.updateMatrixWorld();item.model.updateMatrixWorld(true);
 const box=new Box3();
 item.model.traverseVisible(mesh=>{
  const pos=mesh.geometry?.attributes.position;if(!pos)return;
  m.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(mesh.matrixWorld);
  for(let j=0;j<pos.count;j++)box.expandByPoint(pt.fromBufferAttribute(pos,j).applyMatrix4(m));
 });
 return Math.max(-box.min.x,box.max.x,-box.min.y,box.max.y);
}
test('两档画布，四艘开局船连旗绕转一周。侧舷、正艏艉和实机快拖后的构图同比例且完整',t=>{
 atlas(t);
 const items=FOUNDERS.map(k=>make(founder(k))),flags=items.map(withFlags);
 let largest=0;
 for(const [w,h] of [[989,399],[970,484]]){
  for(const yaw of [...Array.from({length:16},(_,i)=>i*Math.PI/8),1.18,1.18+.22*w*(w===989?.822:.938)*3.7/w+4/6]){
   const distances=new Set();
   for(const [i,item] of items.entries()){
    flags[i](yaw*.9+i*.81);
    const pose=inspectionPose(item,w,h,yaw,.183,1,true,false);
    const bound=limits(item,w,h,yaw,pose);
    largest=Math.max(largest,bound);
    assert.ok(bound<.96,item.v.type+' 角度 '+yaw+' 投影 '+bound);
    distances.add(pose.distance);
   }
   assert.equal(distances.size,1);
  }
 }
 t.diagnostic('含旗与水下船底，投影绝对坐标最大 '+largest.toFixed(4)+'，画框边缘为 1');
});

test('切龙骨后使用同一原船外壳和可复用剖面，四种龙骨、加长货舱有独立真实几何',t=>{
 const distances=new Set(),fingerprints=new Set(),floors={};
 for(const tune of KEELS){
  const v=founder('kite',tune),item=make(v),original=item.model.userData.main;
  const geometry=original.geometry,points=geometry.attributes.position.array.slice(),paper=structuredClone(v);
  assert.equal(item.section,undefined);assert.equal(showSection(item,false),false);
  assert.equal(showSection(item,true),true);
  const {cut,exterior}=item.section,pos=cut.geometry.attributes.position;
  assert.equal(cut.material,original.material);assert.equal(exterior.visible,false);
  assert.equal(cut.visible,true);assert.equal(cut.userData.tune,tune);
  assert.ok(pos.count>5000&&pos.array.every(Number.isFinite));
  assert.equal(pos.count,cut.geometry.attributes.color.count);
  cut.geometry.computeBoundingBox();const {min,max}=cut.geometry.boundingBox;
  assert.ok(min.z<0&&max.z>0);assert.ok(max.x-min.x>item.length*.9);
  floors[tune]=cut.userData.floor;
  fingerprints.add([cut.userData.floor,pos.count,max.z].join(':'));
  const pose=inspectionPose(item,989,399,1.43,.183,1,true,true);
  distances.add(pose.distance);
  assert.ok(limits(item,989,399,1.43,pose)<.96);
  showSection(item,false);assert.equal(cut.visible,false);assert.equal(exterior.visible,true);
  showSection(item,true);assert.equal(item.section.cut,cut);
  assert.equal(original.geometry,geometry);assert.deepEqual(geometry.attributes.position.array,points);
  assert.deepEqual(v,paper);
 }
 assert.equal(distances.size,1);assert.equal(fingerprints.size,4);
 assert.ok(floors[2]<floors[0]&&floors[1]>floors[0]);
 const [base,long]=[make(founder()),make(founder('kite',0,[1]))];showSection(base,true);showSection(long,true);
 assert.notEqual(base.section.cut.geometry.attributes.position.count,long.section.cut.geometry.attributes.position.count);
 const supported=TYPES.filter(type=>hasSection({type}));
 t.diagnostic('有单体结构的船型 '+supported.length+' / '+TYPES.length);
 for(const lead of FOUNDERS)assert.ok(supported.includes(lead));
 for(const k of ['leviathan','dawn','dock']){
  const item=make(vessel(k,0));assert.equal(showSection(item,true),false);
  assert.equal(item.section,undefined);
 }
});

test('逐型核对纵剖适用范围，只有共生体和中线以外的双浮体或滑架不适用',()=>{
 const living=[],split=[],single=[];
 for(const k of TYPES){
  const s=HULLS[k],kind=frameOf(s.frame),v={type:k};
  if(kind==='living'){
   living.push(k);
   assert.ok(marineFrame(s).skin(0,1).every(Number.isFinite),k);
  }else if(kind==='classic')single.push(k);
  else{
   assert.ok(designed(s.frame),k);
   const p=loft(s);
   if(p.split){
    split.push(k);
    assert.ok(p.base>p.B*.5,k);
    assert.equal(p.extension>0,k!=='gull',k);
    for(const x of [-.4,0,.4])for(const h of [0,.5,1])assert.ok(p.base>p.section(x,1,h)[2],k);
   }else single.push(k);
  }
  assert.equal(hasSection(v),single.includes(k),k);
  if(!single.includes(k))assert.equal(showSection({v},true),false,k);
 }
 assert.deepEqual(living.sort(),[...ORGANICS].sort());
 assert.deepEqual(split.sort(),['dock','gull','skiff']);
 assert.equal(single.length,35);
});

test('反复切换真实画布宿主，滚轮近看自动趋近平视，双击复位，剖面和退出都能还原',()=>{
 const noop=()=>{},canvas=new EventTarget(),origin={insertBefore(c){c.parentNode=this}};
 const ruler={style:{}},host=(w,h)=>({clientWidth:w,clientHeight:h,dataset:{scale:'sail',section:'off'},
  parentElement:{querySelector:()=>ruler},appendChild(c){c.parentNode=this;c.clientWidth=this.clientWidth}});
 Object.assign(canvas,{parentNode:origin,style:{cssText:'before'}});
 const islands={visible:true},mock={canvas,islands,width:1280,height:720,material:{},center:new Vector3(8,16,21),
  ships:new Map(),picture:{clear:noop},effects:{reset:noop},ocean:{bank:{clear:noop},surface:{reset:noop},reflect:noop,update:noop},
  renderer:{render:noop},setCamera:noop,setWeather:noop,updateModels:noop,resize(w,h){this.width=w;this.height=h},
  setShip(v){const item=make(v);this.ships.set(v.id,item);return item},clearAll(){this.ships.clear()}};
 let box=host(970,484),v=founder(),time=0;
 const frame=(count=1)=>{for(let i=0;i<count;i++)starterPreview(mock,box,v,time+=.05,.05)};
 const wheel=()=>canvas.dispatchEvent(Object.assign(new Event('wheel',{cancelable:true}),{deltaY:-360,deltaMode:0}));
 frame();const d=mock.distance;assert.equal(mock.yaw,1.18);assert.ok(d>0);
 assert.equal(mock.ships.size,1);assert.equal(islands.visible,false);
 for(let i=0;i<3;i++)assert.equal(wheel(),false);
 frame(12);assert.ok(mock.pitch<.012);assert.ok(mock.distance<d*.43);
 assert.ok(mock.center.y<4);assert.match(ruler.textContent,/米/);
 box=host(970,484);v=founder('freight');frame(5);
 const near=inspectionPose(mock.ships.get(v.id),970,484,1.18,.183,.23,true,false);
 assert.equal(canvas.parentNode,box);assert.ok(Math.abs(mock.distance-near.distance)<.03);
 assert.equal(mock.ships.size,1);assert.equal(mock.ships.get(v.id).v.type,'freight');
 canvas.dispatchEvent(new Event('dblclick'));frame();
 assert.ok(Math.abs(mock.distance-d)<1e-7);assert.equal(mock.pitch,.183);
 const beforeCut=[mock.yaw,mock.pitch,mock.distance,mock.center.y];
 box.dataset.section='on';frame();const section=mock.ships.get(v.id).section;
 assert.equal(section.cut.visible,true);assert.deepEqual([mock.yaw,mock.pitch,mock.distance,mock.center.y],beforeCut);
 box.dataset.section='off';frame();assert.equal(section.exterior.visible,true);
 stopStarterPreview(mock);stopStarterPreview(mock);
 assert.equal(canvas.parentNode,origin);assert.equal(canvas.style.cssText,'before');assert.equal(wheel(),true);
 assert.equal(mock.width,1280);assert.equal(mock.ships.size,0);assert.equal(islands.visible,true);
 assert.deepEqual(mock.center.toArray(),[8,16,21]);
});
