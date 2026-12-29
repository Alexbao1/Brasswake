import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {alongside} from '../src/game/pilotage.js';
import {shores} from '../src/game/archipelago.js';
import {HULLS} from '../src/game/hulls.js';
import {harborLife} from '../src/view/harborLife.js';
import {cruiseIslands} from '../src/view/archipelago.js';
import {settleHarbour} from './harbour-stream.mjs';
import {cleats,pierDeck,lineSignal,liftAt,mooringPlan} from '../src/view/harbourWorks.js';
import {linePose,quayShift} from '../src/view/stevedores.js';

const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);

test('吊机交接前后箱体持续可见，驳船和岸台不随空钩带走货物',()=>{
 const land=shores[0],root=new Group();
 harborLife(root,land,null);
 const lighter=root.getObjectByName('Inner harbour'),hoist=root.getObjectByName('Cargo hoist');
 const crate=hoist.getObjectByName('Sling crate');
 for(const t of [15,20,25,31,36]){
  root.userData.animate(t,true,null);
  assert.ok(crate.visible);
  near(crate.position.y,2.17+lighter.position.y);
  near(hoist.position.z+crate.position.z,land.r+9.4);
 }
 for(const t of [49.82,50,50.16]){
  root.userData.animate(t,true,null);
  near(crate.position.y,9.98);
  near(hoist.position.z+crate.position.z,land.r-25);
 }
});

test('八港两侧吊箱全周期连续，只有吊稳到上方才横移',()=>{
 for(const land of shores)for(const side of [-1,1]){
  let previous;
  for(let i=0;i<=1000;i++){
   const t=i*.05,heave=.092*Math.sin(t*1.376+land.port);
   const q=liftAt(t,land.r,side,land.port,heave);
   if(previous){
    assert.ok(Math.abs(q.loadZ-previous.loadZ)<.46);
    assert.ok(Math.abs(q.loadY-previous.loadY)<.61);
   }
   if(q.loadZ>land.r-24.999&&q.loadZ<land.r+9.399)near(q.loadY,18.45);
   if(q.cargo){near(q.loadZ,q.z);near(q.loadY,q.floor)}
   previous=q;
  }
 }
});

test('系缆与解缆都走同一批真实桩位，作业中不触发停泊展示',()=>{
 for(const land of shores)for(const hull of [HULLS.swift,HULLS.kite,HULLS.dock])for(const reverse of [0,Math.PI]){
  const ship=alongside(land.port,hull);
  ship.h+=reverse;
  const n={fleet:[ship],anchor:'down',lines:false};
  assert.equal(lineSignal(n,[hull]),null);
  n.job={kind:'lines',elapsed:0,total:4.5};
  const plan=mooringPlan(land,lineSignal(n,[hull]));
  const crew=quayShift(land).filter(a=>a.kind==='linesman');
  for(const line of plan){
   const p=.006+(line.spring?.295:0)+(line.bow?0:.119)+.245;
   const worker=crew.find(a=>a.post===line.target[0]);
   n.job.elapsed=p*4.5;
   const signal=lineSignal(n,[hull]);
   assert.equal(signal.moored,undefined);
   const pose=linePose(worker,2,plan,signal);
   assert.ok(pose.grip>.93&&pose.lean>.59);
   const release=lineSignal({fleet:[ship],lines:true,anchor:'weigh',chain:4.6*p},[hull]);
   assert.ok(release.releasing);
   near(linePose(worker,2,plan,release).grip,pose.grip);
   for(const other of crew)if(!plan.some(q=>q.target[0]===other.post)){
    const waiting=linePose(other,2,plan,signal);
    assert.equal(waiting.grip,0);assert.equal(waiting.signal,0);
   }
  }
 }
});

test('带缆时手套落在桩帽边，切入港内后只保留一套缆绳，低画质仍能看见岸工',()=>{
 const root=new Group(),land=shores[0],hull=HULLS.kite;
 harborLife(root,land,null);
 const n={fleet:[alongside(0,hull)],job:{kind:'lines',total:4.5,elapsed:0}};
 const gloves=root.getObjectByName('Line gloves'),lines=root.getObjectByName('Mooring lines');
 const mat=new Matrix4();
 for(const [j,line] of mooringPlan(land,lineSignal(n,[hull])).entries()){
  const p=.006+(line.spring?.295:0)+(line.bow?0:.119)+.245;
  n.job.elapsed=p*4.5;
  root.userData.animate(j,true,lineSignal(n,[hull]),0,true);
  assert.ok(!lines.visible);
  for(let side=0;side<2;side++){
   gloves.getMatrixAt(cleats.indexOf(line.target[0])*2+side,mat);
   const palm=new Vector3(.164,-.603,0).applyMatrix4(mat);
   const radius=Math.hypot(palm.x-line.target[0],palm.z-line.target[2]);
   assert.ok(radius>.59&&radius<.78,radius);
   near(palm.y,pierDeck+1,.09);
  }
 }
 const moored={...lineSignal(n,[hull]),moored:true,handling:undefined};
 root.userData.animate(5,true,moored);
 assert.ok(lines.visible&&lines.children.length===1);
 const rope=lines.children[0];
 root.userData.animate(6,true,moored);
 assert.equal(lines.children[0],rope);
 root.userData.animate(7,true,null);
 assert.equal(lines.visible,false);
});

test('大地图与港内的码头共用接缆班组，交接时不叠两套绳',()=>{
 const root=cruiseIslands(null),land=shores[0],hull=HULLS.kite;
 const lead=alongside(0,hull),at={...lead,y:7};
 const underway=lineSignal({fleet:[lead],job:{kind:'lines',total:4.5,elapsed:.17*4.5}},[hull]);
 const stream=(t,ship)=>root.userData.stream(at,141,16/9,t,{yaw:land.yaw+1.4,pitch:.72,quality:0,ship});
 settleHarbour(50,i=>stream(i/30,underway));
 const crew=root.getObjectByName('Line gloves'),ropes=root.getObjectByName('Mooring lines');
 const post=mooringPlan(land,underway).find(l=>l.bow&&!l.spring).target[0];
 const mat=new Matrix4();crew.getMatrixAt(cleats.indexOf(post)*2,mat);
 assert.ok(new Vector3(.164,-.603,0).applyMatrix4(mat).y>pierDeck+1.9);
 assert.ok(!ropes.visible&&ropes.children.length===0);
 stream(2,{...hull,...lead,moored:true});
 assert.equal(root.getObjectByName('Line gloves'),crew);
 assert.ok(ropes.visible&&ropes.children.length===1);
 stream(3,null);
 assert.ok(!ropes.visible);
});
