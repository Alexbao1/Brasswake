import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,engagePatrol,settle} from '../src/game/campaign.js';
import {Convoy,toggleAnchor} from '../src/game/voyage.js';
import {patrolPose,targetOf} from '../src/game/pilotage.js';
import {shores} from '../src/game/archipelago.js';
import {openContact} from '../src/game/battleHorizon.js';
import {dispatch,lowerDetail} from '../src/game/seaDetail.js';
import {createBattle,replay,tick} from '../src/sim/battle.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {engagementCoast} from '../src/view/archipelago.js';
import {impactSample} from '../qa/b15/impact-sample.mjs';

function offshore(){
 const c=startCareer({lead:'kite',seed:47}),v=new Convoy(c),n=v.n;
 const p=patrolPose(targetOf(c,'e0'),1);
 Object.assign(v.lead,{x:p.x-280,z:p.z,h:-Math.PI/2,anchored:false});
 Object.assign(n,{gear:0,anchor:'up',chain:0,guide:false,viewMode:'pilot'});
 n.seen[0]=n.time;c.firstRun.lesson='skip';
 assert.equal(engagePatrol(c,0,false,'fire'),'');
 return parseArchive(serialized(c)).battle.spec;
}

test('实海移交保留白鲸湾相对于船的方位，不会在空海中央突然长出山环',()=>{
 const spec=offshore(),w=createBattle(spec);
 assert.ok(w.marine);assert.deepEqual(spec.reefs,[]);assert.deepEqual(w.reefs,[]);
 const group=engagementCoast(null,w),coast=group.children[0],watch=w.ships[0];
 assert.equal(group.children.length,1);
 const stream=()=>group.userData.stream({x:-720,z:320,y:30},700,1.6,0,{weather:'fair'});
 for(let i=0;i<15;i++)stream();
 const bay=coast.getObjectByName('Harbour 0');assert.ok(bay?.visible);
 for(const k of ['x','z'])assert.ok(Math.abs(bay.position[k]+coast.position[k]-watch[k]-
  (shores[0][k]-spec.skyOrigin[k]))<1e-5);
 const eye=coast.children[0].material.uniforms.observerXZ.value;
 watch.x+=8;watch.z-=11;stream();
 assert.ok(Math.abs(eye.x-watch.x)<1e-5&&Math.abs(eye.y-watch.z)<1e-5);
 const moved={...spec,skyOrigin:{...spec.skyOrigin,x:shores[0].x,z:shores[0].z}};
 assert.equal(openContact(moved),false);
 delete spec.reefs;
 const old=createBattle(spec);assert.ok(old.reefs.length);
 assert.equal(engagementCoast(null,old).children.length,2);
});

test('实战胜利后续航，点名僚舰起货，回旗、收帆停稳和货舱数量都可复核',()=>{
 const c=impactSample('victory'),{spec,record}=c.battle;
 const w=replay(spec,record.commands,record.at);
 while(!w.outcome&&w.tick<12000)tick(w);
 assert.ok(w.outcome.won);
 assert.equal(settle(c,w.outcome,w),'');assert.equal(c.reportBattle.spoils,true);
 const v=new Convoy(parseArchive(serialized(c))),n=v.n;
 assert.equal(n.floats[8].left,3);assert.equal(v.c.cargo.cloth,undefined);
 assert.equal(toggleAnchor(n),'');v.step(6);
 assert.equal(dispatch(v.c,'lift',1),'');assert.ok(lowerDetail(n));v.step(8);
 assert.equal(lowerDetail(n),'');
 let start,finish;
 for(let i=1;i<=210;i++){
  v.step(1);
  if(!start&&n.job){
   start=i;assert.equal(n.job.worker,1);assert.ok(n.fleet[1].anchored);
  }
  if(!n.detail){finish=i;break}
 }
 assert.ok(start&&finish>start);assert.equal(v.c.cargo.cloth.q,3);
 const copy=parseArchive(serialized(v.c));assert.equal(copy.cruise.floats[8],undefined);
 assert.equal(copy.cargo.cloth.q,3);
});
