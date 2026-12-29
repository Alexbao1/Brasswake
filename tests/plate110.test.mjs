import test from 'node:test';
import assert from 'node:assert/strict';
import {D} from '../src/math.js';
import {startCareer,moor,engagePatrol} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {Convoy} from '../src/game/voyage.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {starMenu,reading,doublePrint} from '../src/game/skyLines.js';
import {expose,lensOK,enterCross} from '../src/game/emberLens.js';
import {sheetOrigin,sightReceipt,markOrigin,canDelegate} from '../src/game/paperLog.js';
import {beginSight,canHandOff,trainNavigator} from '../src/game/reckoning.js';
import {patrolPose,targetOf} from '../src/game/pilotage.js';
import {createBattle} from '../src/sim/battle.js';
import {battlePaper} from '../src/game/battleNavigation.js';

const make=(opts={})=>startCareer({seed:47,pack:meridianChapter,...opts});
function measure(n){
 const first=starMenu(n,'fair',null)[0],second=starMenu(n,'fair',null,first)[0];
 const r=b=>reading(b,b.altitude/D);
 return doublePrint(n,r(first),r(second));
}
const reload=c=>parseArchive(serialized(c));
test('剧情与自由离港三张，读档与重建不能回充，靠回母港再出航才补满',()=>{
 for(let opts of [{},{pack:null,bonus:true}]){
  let c=make(opts),v=new Convoy(c),n=v.n;
  assert.equal(n.ember.left,3);
  for(let i=0;i<3;i++){
   n.time+=1;assert.ok(expose(n.ember,measure(n)));
   c=reload(c);v=new Convoy(c);n=v.n;
   assert.equal(n.ember.left,2-i);
  }
  n.time+=1;assert.ok(!expose(n.ember,measure(n)));
  assert.equal(moor(c,0),'');n=new Convoy(reload(c)).n;
  assert.equal(n.ember.left,3);assert.deepEqual(n.ember.prints,[]);
 }
});
test('手标按实际笔尖，无网格吸附。标错也会保留，不能用来重开领航。海图拷贝和复档不还原船位',()=>{
 const c=make(),v=new Convoy(c),n=v.n,boat=structuredClone(v.lead);n.time=10;
 assert.ok(expose(n.ember,measure(n)));assert.equal(sightReceipt(n),null);
 const bad={x:19301.092,z:-9730.123};
 assert.ok(enterCross(n,bad));assert.deepEqual(sheetOrigin(n),bad);assert.equal(canDelegate(n,false),false);
 assert.deepEqual(boat,v.lead);assert.deepEqual(sheetOrigin(reload(c).cruise),bad);
 const close={x:boat.x+41.27,z:boat.z-22.812};
 assert.ok(enterCross(n,close));assert.deepEqual(sheetOrigin(n),close);
 assert.ok(canDelegate(n,false));assert.equal(n.plot.x,close.x);assert.equal(n.ember.left,2);
 assert.deepEqual(boat,v.lead);assert.equal(sightReceipt(n),null);
 const copy=reload(c).cruise;assert.deepEqual(sheetOrigin(copy),close);
 copy.time+=150;copy.plot.miles=2300;assert.ok(enterCross(copy,bad));assert.equal(copy.plot.miles,2300);
 markOrigin(copy,null);assert.equal(copy.ember.pencil,undefined);assert.deepEqual(sheetOrigin(n),close);
});
test('不向旧航海士交测，坏片、错误余量与越界手标不能存读',()=>{
 const c=make(),v=new Convoy(c),n=v.n;
 n.sights={count:3,at:0};assert.ok(!canHandOff(n));assert.ok(!trainNavigator(n));assert.match(beginSight(v),/烬镜/);
 expose(n.ember,measure(n));
 for(const bad of [{left:0},{left:4},{prints:[]},{pencil:{x:1e7,z:0}},{lamp:{at:0,name:'a',range:-1,bearing:0}}]){
  const copy=structuredClone(c);Object.assign(copy.cruise.ember,bad);
  assert.ok(!lensOK(copy.cruise.ember));assert.throws(()=>reload(copy));
 }
 const legacy=make({pack:null});const old=new Convoy(legacy);
 assert.equal(old.n.ember,undefined);
 const transit=make(),newer=new Convoy(transit);delete transit.emberKit;delete newer.n.ember;
 const current=reload(transit);
 assert.ok(!new Convoy(current).n.ember);
 assert.equal(moor(current,0),'');assert.equal(new Convoy(current).n.ember.left,3);
});
test('战时曝光扣在本航次，战斗纸图、暂停续档不重送，纸笔不向战场回写',()=>{
 const c=make({pack:null,lead:'kite',emberKit:true}),v=new Convoy(c),n=v.n;
 const p=patrolPose(targetOf(c,'e0'),1);
 Object.assign(v.lead,{x:p.x-280,z:p.z,h:-Math.PI/2,anchored:false});
 Object.assign(n,{gear:0,anchor:'up',chain:0,guide:false,viewMode:'pilot'});
 n.seen[0]=n.time;c.firstRun.lesson='skip';markOrigin(n,{x:51.44,z:19});
 assert.equal(engagePatrol(c,0,false,'fire'),'');
 const w=createBattle(c.battle.spec),desk=battlePaper(c,w).n;
 markOrigin(desk,null);assert.ok(expose(c.cruise.ember,measure(desk),true));
 const cc=reload(c),other=battlePaper(cc,createBattle(cc.battle.spec)).n;
 assert.equal(other.ember.left,2);assert.equal(other.ember.prints[0].combat,true);
 assert.deepEqual(sheetOrigin(other),{x:51.44,z:19});assert.ok(!cc.battle.observation);
});
