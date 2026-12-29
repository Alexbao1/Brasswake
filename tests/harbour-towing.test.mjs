import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {DeckWork} from '../src/view/launchWork.js';
import {towLane,towPose} from '../src/view/towPath.js';
import {stats,vessel} from '../src/game/hulls.js';
import {shores,islets,localPoint,QUAY_EDGE} from '../src/game/archipelago.js';
import {keelGap} from '../src/game/shiphandling.js';
import {alongside,caches} from '../src/game/pilotage.js';
import {coords,dist} from '../src/math.js';

const boat=(type='kite')=>stats({...vessel(type,17),drivetrain:'sail',mount:0});
const open={id:17,x:1600,z:0,h:0,towing:true,speed:1.5};
function sample(fleet=[{...open}],info=fleet.map(()=>boat())){
 const n={anchor:'up',fleet,collected:[]};
 const view={islands:new Group(),ships:new Map(),distance:730};
 const deck=new DeckWork(view);
 const tick=t=>deck.update(n,info,t);
 return {deck,view,n,info,tick};
}
function location(m,i=0){
 const matrix=new Matrix4();m.getMatrixAt(i,matrix);
 return new Vector3().setFromMatrixPosition(matrix);
}
function inspect(deck){
 const m=new Matrix4();
 deck.root.traverseVisible(o=>{
  if(!o.isInstancedMesh)return;
  assert.ok(o.count<=o.instanceMatrix.count,o.name);
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);
   assert.ok(m.elements.every(Number.isFinite),o.name);
   assert.ok(m.determinant()>0,o.name);
  }
 });
}

test('双向精靠时四种帆船的船首和船尾曳艇都不穿码头',()=>{
 for(const land of shores)for(const type of ['kite','swift','freight','winch']){
  const s=boat(type);
  for(const reverse of [false,true])for(const dir of [-1,1]){
   const u=alongside(land.port,s);
   if(reverse)u.h+=Math.PI;
   const lane=towLane({fleet:[u]},[s],0,dir);
   assert.ok(lane);
   for(let j=0;j<=12;j++){
    const q=towPose(lane,j/12),local=localPoint(land,q);
    assert.ok(Math.abs(local.x)>73.62||local.z>land.r+QUAY_EDGE+5.62);
    assert.ok(coords(u,q).f*dir>s.length*.5+4);
   }
  }
 }
});

test('49 处礁岸，船首触礁和沿岸贴帮均可向后放艇，桨叶不扫岸',()=>{
 for(const r of islets)for(const type of ['kite','swift','freight','winch']){
  const s=boat(type);
  for(const front of [true,false]){
   const u={x:r.x-r.r-(front?s.length:s.beam)*.5-.03,z:r.z,h:front?0:Math.PI/2,warp:24};
   const path=towLane({fleet:[u]},[s],0,-1);
   assert.ok(path,type+' · '+r.id);
   for(let j=0;j<9;j++)assert.ok(dist(r,towPose(path,j/8))>r.r*1.066+5.62);
  }
 }
});

test('避开横挡船、敌舰、另一艘艇和货筏，受夹时隐藏并在腾空后重试',()=>{
 const u={...open},s=boat(),v={...open,id:23,x:1659,z:14,towing:false};
 const straight=towLane({fleet:[u]},[s],0,1);
 assert.ok(straight.turn>0);
 const avoid=towLane({fleet:[u,v]},[s,s],0,1);
 assert.ok(avoid.turn<0);
 assert.ok(keelGap(avoid.lane.p,v,avoid.lane.s,s).gap>.7);
 const reserved=towLane({fleet:[u]},[s],0,1,[straight.lane]);
 assert.ok(!reserved||keelGap(reserved.lane.p,straight.lane.p,reserved.lane.s,straight.lane.s).gap>.7);
 const a={...u,x:caches[0].x-68,z:caches[0].z-14};
 const raft=towLane({fleet:[a]},[s],0,1);
 assert.ok(raft);
 for(let j=0;j<=10;j++)assert.ok(dist(towPose(raft,j/10),caches[0])>19.47);
 const {tick,view,deck}=sample([u],[s]);
 view.ships.set(-1,{v:{...v,team:1},s});
 tick(0);tick(3);
 assert.ok(deck.tenders.states.get(u.id).route.turn<0);
 view.ships.set(-1,{v:{...v,x:1640,z:0,team:1},s});
 tick(3.1);assert.equal(deck.root.visible,false);
 view.ships.clear();tick(3.5);
 assert.equal(deck.tenders.hulls.count,1);assert.ok(deck.root.visible);
 const short=location(deck.tenders.hulls);
 tick(3.51);assert.ok(short.distanceTo(location(deck.tenders.hulls))<.15);
 tick(6);assert.ok(short.distanceTo(location(deck.tenders.hulls))>14);
 deck.dispose();
});

test('船头曳引循序放艇、收缆，暂停无新增位移，喷沫只跟随入水的桨',()=>{
 const {tick,n,deck,view}=sample();
 const before=structuredClone(n),spray=[];
 view.effects={mist:{put(...args){spray.push(args)}}};
 tick(0);const a=deck.tenders;
 const start=location(a.hulls);
 tick(1.45);const halfway=location(a.hulls);
 const paused=Array.from(a.oars.instanceMatrix.array);
 tick(1.45);assert.deepEqual(Array.from(a.oars.instanceMatrix.array),paused);
 for(let i=90;i<265;i++)tick(i/60);
 const far=location(a.hulls);
 assert.ok(start.x<halfway.x&&halfway.x<far.x&&far.x-start.x>15);
 assert.ok(spray.length>0);
 for(const sample of spray){
  assert.equal(sample[6],1);
  assert.ok(sample[1]<1.4);
 }
 assert.deepEqual(n,before);inspect(deck);
 n.fleet[0].towing=false;
 tick(5.5);assert.ok(location(a.hulls).x<far.x);
 tick(7);assert.equal(deck.root.visible,false);assert.equal(a.active,false);
 deck.dispose();
});

test('U 脱浅按 32 秒倒计时优先从船尾倒曳，重载时收放位置连续',()=>{
 const u={...open,warp:32},a=sample([u]);
 a.tick(0);const near=location(a.deck.tenders.hulls);
 u.warp=29;a.tick(3);
 const full=location(a.deck.tenders.hulls);
 assert.ok(full.x<near.x-15&&near.x<0);
 u.warp=1.5;a.tick(30.5);
 const b=sample([{...u}]);b.tick(30.5);
 const returning=location(a.deck.tenders.hulls);
 assert.ok(returning.x<near.x&&full.x<returning.x);
 assert.deepEqual(returning,location(b.deck.tenders.hulls));
 assert.equal(a.deck.tenders.lines.index,9);
 u.warp=0;u.towing=false;a.tick(32);
 assert.equal(a.deck.root.visible,false);
 a.deck.dispose();b.deck.dispose();
});

test('十二艘同时拖带只占五组动态实例，所有缆桩在容量内并完整释放',()=>{
 const fleet=Array.from({length:12},(_,i)=>({...open,id:100+i,x:1600+(i%3)*184,z:Math.floor(i/3)*105}));
 const {tick,deck}=sample(fleet);
 tick(0);tick(3);const a=deck.tenders;
 assert.deepEqual([a.hulls.count,a.crew.count,a.oars.count,a.arms.index,a.lines.index],[12,24,48,96,108]);
 assert.equal(a.root.children.length,5);
 inspect(deck);
 const instances=a.root.children.map(m=>m.geometry);
 let released=0;
 for(const m of a.root.children)m.addEventListener('dispose',()=>released++);
 for(let i=0;i<90;i++)tick(3+i/60);
 assert.deepEqual(a.root.children.map(m=>m.geometry),instances);
 deck.dispose();deck.dispose();
 assert.equal(released,5);
 assert.equal(deck.root.parent,null);
});
