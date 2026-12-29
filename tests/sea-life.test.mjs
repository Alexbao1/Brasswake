import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {dist} from '../src/math.js';
import {islands,berths} from '../src/game/archipelago.js';
import {open,within} from '../src/game/pilotage.js';
import {SeaState} from '../src/view/seaState.js';
import {SeaLife} from '../src/view/seaLife.js';
import {whaleBreath,paintWhaleFoam} from '../src/view/whaleWater.js';
import {cellSize,habits,habitatsAround,swimPose,clearance} from '../src/view/wildWater.js';

const voyages=[['fish',520,255,76],['dolphin',1822,122,315],['whale',5062,-2087,856]];
function fixture(x,z,t){
 const sea=new SeaState(),scene=new T.Scene(),life=new SeaLife(scene);
 const lead=Object.freeze({x,z,h:0,length:44,beam:8});
 const ships=new Map([[1,lead]]),watch=Object.freeze({sailDay:1,sailTime:t});
 sea.update(3.7,.15,.84,x,z,islands);
 life.update(sea,ships,watch);
 return {scene,sea,life,lead,ships,watch};
}
function capture(life){
 const {mesh,beat}=life.active,{n,xyz,data}=life.spray;
 return [mesh.instanceMatrix.array.slice(0,mesh.count*16),beat.array.slice(0,mesh.count*3),
  xyz.array.slice(0,n*3),data.array.slice(0,n*3)];
}

test('航路偶遇 · 三种动物实物与水花跟当地波面，眺望、暂停或重建场景不重新抽位置',()=>{
 for(const [kind,x,z,t] of voyages){
  const {scene,sea,life,lead,ships,watch}=fixture(x,z,t);
  const {mesh,poses}=life.active;
  assert.equal(mesh.name,'wild-'+kind);
  assert.ok(mesh.visible&&mesh.count>0&&mesh.count<=habits[kind].count);
  assert.ok(life.spray.cloud.visible&&life.spray.n>0&&life.spray.n<=256);
  assert.equal(scene.children.filter(o=>o.visible).length,2);
  const first=poses[0];
  assert.ok(first.x>lead.x+lead.length*.5&&Math.abs(first.z-z)<1);
  assert.ok(Math.abs(first.level-first.y-sea.height(first.x,first.z))<1e-6);
  const saved=capture(life);
  for(const attr of saved)assert.ok(attr.every(Number.isFinite));
  life.update(sea,ships,{...watch,night:true});
  assert.deepEqual(capture(life),saved);
  life.update(sea,ships,{...watch,sailTime:t+3.72});
  life.update(sea,ships,watch);
  assert.deepEqual(capture(life),saved);
  assert.deepEqual(capture(fixture(x,z,t).life),saved);
  if(kind==='whale'){
   life.update(sea,ships,{...watch,sailTime:t+28});
   assert.ok(scene.children.every(o=>!o.visible));
  }
  life.update(sea,ships,{...watch,sailRate:64});
  assert.ok(!life.active&&scene.children.every(o=>!o.visible));
  life.update(sea,ships,null);
  assert.ok(!life.active&&scene.children.every(o=>!o.visible));
  life.update(sea,ships,watch);
  assert.equal(life.active.mesh,mesh);
  sea.windLoad=1;sea.update(9,.15,1.84,x,z,islands);
  life.update(sea,ships,watch);
  assert.ok(!life.active&&scene.children.every(o=>!o.visible));
  sea.reset();sea.update(1,0,.82,x,z,[]);
  life.update(sea,ships,watch);
  assert.equal(life.active,null);
 }
});

test('游动轨迹 · 近岸、外洋和海图边界的完整活动范围都绕开船坞与礁石',()=>{
 const counts={fish:0,dolphin:0,whale:0};
 for(const [cx,cz] of [[0,0],[3,-1],[28,-18],[15,25],[68,-35],[81,14],[-40,7]]){
  for(const site of habitatsAround(cx,cz,1)){
   counts[site.kind]++;
   for(let t=0;t<228;t+=7.73){
    for(let j=0;j<site.pod.length;j+=2){
     const p=swimPose(site,j,t+site.base);
     assert.ok(within(p)&&open(p,p.length+10));
     assert.ok(berths.every(b=>dist(b,p)>490+p.length));
     assert.ok(dist(p,site)<1.6*site.radius);
    }
   }
  }
 }
 assert.ok(Object.values(counts).every(n=>n>=2));
 const siteAt=(x,z,day)=>habitatsAround(Math.floor(x/cellSize),Math.floor(z/cellSize),day);
 const west=siteAt(1819,122,1),east=siteAt(1821,122,1);
 assert.deepEqual(west.find(p=>p.x===1862),east.find(p=>p.x===1862));
 assert.notDeepEqual(east,siteAt(1821,122,2));
});

test('船体避让 · 鲸在旗舰或僚舰下潜，隐藏船不泄露位置',()=>{
 const {life,sea,ships,watch}=fixture(5062,-2087,856);
 const p=life.active.poses[0];
 const escort={x:p.x+7,z:p.z+7,h:Math.PI/4,length:56,beam:10,model:{visible:true}};
 ships.set(2,escort);
 assert.equal(clearance(p,ships),0);
 life.update(sea,ships,watch);
 assert.ok(!life.active.mesh.visible&&!life.spray.cloud.visible);
 escort.model.visible=false;
 life.update(sea,ships,watch);
 assert.ok(life.active.mesh.visible&&life.spray.cloud.visible);
 escort.model.visible=true;escort.v={team:1};
 assert.equal(clearance(p,ships),1);
});

test('雨燕船首复拍 · 加载后两秒留出群跃、喷气和甩尾的连续观察窗口',()=>{
 const shots=[
  ['fish',535,237,0,74.5],['dolphin',1864,93,0,313.73],
  ['blow',5186,-2117,0,854],['flukes',5271,-2105,1.45,867.4]
 ];
 for(const [kind,x,z,h,start] of shots){
  const {life,sea,ships}=fixture(x,z,start);
  ships.set(1,{x,z,h,length:47,beam:8.2});
  for(const dt of (kind==='blow'?[1.8,2,2.6,3.2,3.5]:[1.4,2,2.6,3.2])){
   sea.update(3.7+dt,.15,.84,x,z,islands);
   life.update(sea,ships,{sailTime:start+dt,sailDay:1,sailRate:1});
   const {mesh,poses}=life.active,{n,data,xyz}=life.spray;
   assert.ok(mesh.visible&&mesh.count>0&&n<=256);
   if(kind==='fish'||kind==='dolphin'){
    assert.ok(poses.some(p=>p.y>.08));
    if(dt===2)assert.ok(poses.filter(p=>p.y>.06).length>=(kind==='fish'?8:2));
   }else{
    assert.ok(n>=40);
    const y=Array.from({length:n},(_,i)=>xyz.getY(i));
    if(kind==='blow'){
     assert.ok(Math.max(...y)-poses[0].level>4.5);
     assert.ok(data.getZ(0)>0);
    }else{
     assert.ok(poses[0].pitch<-.22);
     assert.equal(data.getZ(0),0);
     assert.ok(Math.max(...y)-Math.min(...y)>2);
    }
   }
  }
 }
});

test('鲸背 · 两次喷气从真实气孔连到上方，水珠回落，细沫沿左右两条波面接触线铺开',()=>{
 const x=5186,z=-2117,start=854,{life,sea,ships}=fixture(x,z,start);
 const m=new T.Matrix4(),vent=new T.Vector3(),q=new T.Vector3();
 let peaks=0,was=false,dripping=0,painted=0;
 const c={beginPath(){},moveTo(){},lineTo(){},stroke(){painted++}};
 for(let i=0;i<540;i++){
  const dt=i/40;
  sea.update(3.7+dt,.15,.84,x,z,islands);
  life.update(sea,ships,{sailTime:start+dt,sailDay:1});
  const {mesh,poses}=life.active,p=poses[0];
  const {n,data,xyz,cloud}=life.spray;
  assert.ok(n<=256);
  const emitting=p.breath>.24&&p.breath<2.4;
  if(emitting){
   if(!was)peaks++;
   assert.ok(mesh.visible&&data.getZ(0)>0);
   mesh.getMatrixAt(0,m);
   vent.set(.238,.083,0).applyMatrix4(m).add(mesh.position);
   q.fromBufferAttribute(xyz,0).add(cloud.position);
   assert.ok(q.distanceTo(vent)<.0001);
  }
  was=emitting;
  let left=0,right=0,drops=0;
  for(let j=0;j<n;j++){
   const kind=data.getZ(j);
   if(kind===-3){
    q.fromBufferAttribute(xyz,j).add(cloud.position);
    const elevation=q.y-sea.height(q.x,q.z);
    assert.ok(elevation>=0&&elevation<.086);
    if(Math.cos(p.h)*(q.z-p.z)-Math.sin(p.h)*(q.x-p.x)>0)right++;else left++;
   }
   if(kind<-1.5&&kind>=-2)drops++;
   if(p.breath>2.94)assert.ok(!(kind>0&&data.getY(j)>.065));
  }
  if(p.breath>1.01&&p.breath<2.3){
   assert.ok(drops>0&&left>3&&right>3);
   paintWhaleFoam(c,p,6);
  }
  if(p.breath>2.9&&drops>0)dripping++;
 }
 assert.equal(peaks,2);assert.ok(dripping>10&&painted>100);
});

test('鲸雾 · 反向风吹动扩散段，气孔不漂移',()=>{
 const {life,sea}=fixture(5186,-2117,856.85);
 const p=life.active.poses[0],pool=life.spray;
 function drift(direction){
  pool.reset(pool.cloud.position,0);
  whaleBreath(pool,p,{direction,rough:0,height:(x,z)=>sea.height(x,z)},1);
  let n=0,z=0;
  for(let j=0;j<pool.n;j++){
   if(pool.data.getZ(j)>0&&pool.xyz.getY(j)>p.vent.y+4){
    z+=pool.xyz.getZ(j);n++;
   }
  }
  assert.ok(n>10);
  return {root:pool.xyz.getZ(0),z:z/n};
 }
 const north=drift(-Math.PI/2),south=drift(Math.PI/2);
 assert.equal(north.root,south.root);
 assert.ok(south.z>north.z+.45);
});

test('呼吸与潜水 · 两次鲸雾间有停顿，入水抬尾，群跃错开且尾鳍没有在相位越界时反转',()=>{
 for(const [kind,x,z,time] of voyages){
  const site=habitatsAround(Math.floor(x/cellSize),Math.floor(z/cellSize),1).find(p=>p.kind===kind&&p.base===time);
  assert.ok(site);
  let hi=0,lo=100,maxTail=0,bursts=0,visible=false,prev;
  for(let i=0;i<=460;i++){
   const t=time+i*.1,p=swimPose(site,0,t);
   if(prev){
    assert.ok(dist(p,prev)<1.24);
    assert.ok(Math.abs(p.roll-prev.roll)<.31);
   }
   if(kind==='whale'){
    if(!visible&&p.breath<2.8)bursts++;
    visible=p.breath<2.8;
    maxTail=Math.max(maxTail,p.y-.49*p.length*Math.sin(p.pitch));
   }
   const n=site.pod.reduce((cnt,_,j)=>cnt+Number(swimPose(site,j,t).y>-.09*p.length),0);
   lo=Math.min(lo,n);hi=Math.max(hi,n);prev=p;
  }
  assert.equal(lo,0);
  if(kind==='whale')assert.ok(maxTail>2&&bursts===2);
  else {
   const start=site.pod.filter((b,i)=>swimPose(site,i,time).y>-.09*b.length).length;
   assert.ok(hi>1&&start>0&&start<site.pod.length);
  }
 }
});
