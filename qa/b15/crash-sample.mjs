// Isolated Windows acceptance fixture. A real e0 sortie and a short D hold.
// No positions, collisions, damage, time or camera overrides are injected.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {newCampaign,engagePatrol} from '../../src/game/campaign.js';
import {Convoy,sailTo} from '../../src/game/voyage.js';
import {targetOf,radius} from '../../src/game/pilotage.js';
import {acknowledge} from '../../src/game/lookout.js';
import {dist} from '../../src/math.js';
import {createBattle,order,step,replay} from '../../src/sim/battle.js';
import {intelLevel,located} from '../../src/sim/battleIntel.js';
import {serialized,parseArchive} from '../../src/ui/archive.js';

// Rule 10 carries yaw after the wheel is centred. Same D hold, new contact.
const release=26,contact=224;
const restore=({battle:{spec,record}})=>replay(spec,record.commands,record.at);
const crashes=w=>w.events.filter(e=>e.kind==='crash');

export function crashSample(stepsBefore=12,rules=10){
 const at=contact-stepsBefore;
 assert.ok(Number.isInteger(stepsBefore)&&stepsBefore>0&&at>release,'save after the wheel is released and before impact');
 const c=newCampaign({lead:'winch',founder:{},seed:42});
 const v=new Convoy(c),{n,lead}=v,target=targetOf(c,'e0');
 assert.ok(sailTo(n,target));
 for(let i=0;i<1600&&n.time<640&&v.forced==null&&dist(lead,targetOf(c,'e0'))>radius(target);i++){
  v.step(.45);
  if(n.report)acknowledge(n);
 }
 assert.equal(engagePatrol(c,0,true),'');
 // The old reference frame predates the new captain AI. Exercise both
 // versions explicitly in the collision and archive tests.
 assert.ok(rules===10||rules===11);
 c.battle.spec.rules=rules;
 const w=createBattle(c.battle.spec);
 assert.equal(order(w,[w.flag],'helm',{value:1}),'');
 step(w,release);
 assert.equal(order(w,[w.flag],'helm',{value:0}),'');
 step(w,at-w.tick);
 assert.ok(w.tick===at&&!w.outcome&&!w.ships[0].helm);
 c.battle.record={at:w.tick,commands:structuredClone(w.commands),selection:[w.flag],target:0,bridge:true,rate:.5};

 const loaded=parseArchive(serialized(c)),check=restore(loaded);
 assert.deepEqual(check,w);
 const [a,,b]=check.ships;
 assert.ok(located(intelLevel(check,b)));
 step(check,stepsBefore-1);
 assert.equal(crashes(check).length,0);
 const hullA=a.hull,hullB=b.hull;
 step(check,1);
 const [hit]=crashes(check);
 assert.ok(check.tick===contact&&hit?.t===check.time&&hit.a===a.id&&hit.b===b.id);
 assert.ok(hit.closing>12&&a.hull<hullA&&b.hull<hullB&&located(intelLevel(check,b)));
 step(check,60);
 assert.ok(!check.outcome&&!a.disabled&&!b.disabled&&crashes(check).length===1);
 return loaded;
}

// CLI only. Check the real bridge clock, camera tracking, visible events,
// instanced spray and recoil without starting a renderer or touching saves.
async function verify(){
 const T=await import('three');
 const {Command}=await import('../../src/ui/command.js');
 const {BattleFrames}=await import('../../src/view/battleFrames.js');
 const {HELM_FOV}=await import('../../src/ui/bridgeFraming.js');
 const c=crashSample(),{record,spec}=c.battle;
 // Same press and release path as the bridge and the host's keyup handler.
 const first=createBattle(spec);
 const keys=Object.assign(Object.create(Command.prototype),{
  w:first,spec,selection:[first.flag],pressed:new Set(),bridge:true,paused:true,
  a:{audio:{play(){}},options:{}},updatePanel(){}
 });
 keys.keydown({code:'KeyD',preventDefault(){}});
 assert.equal(keys.paused,false);
 step(first,release);
 keys.pressed.delete('KeyD');keys.syncWheel();
 step(first,record.at-first.tick);
 assert.deepEqual(first,restore(c));
 const straight=createBattle(spec);
 step(straight,contact);
 assert.equal(crashes(straight).length,0);
 for(const [W,H,quality] of [[1440,900,2],[1280,720,0]]){
  const w=restore(c),ships=new Map(w.ships.map(v=>[v.id,{v,s:v.s,model:new T.Group(),beam:v.s.beam}]));
  const view={scene:new T.Scene(),center:new T.Vector3(),ships,quality,render(){},sailingSky(){}};
  const frames=view.battleFrame=new BattleFrames(w,view);
  const d=Object.assign(Object.create(Command.prototype),{
   w,spec,view,frames,selection:record.selection.slice(),targetId:record.target,bridge:record.bridge,
   pressed:new Set(),paused:true,rate:record.rate,acc:0,shake:0,refresh:0,
   a:{c,W,H,options:{},audio:{}},hud:{draw(){}},updatePanel(){},syncConsole(){}
  });
  d.setBridgeCamera();
  d.frame(1/60);
  assert.equal(w.tick,record.at);
  d.command(['play']);
  const seen=[];
  for(let i=1;i<=132;i++){
   d.frame(1/60);
   for(const e of frames.arrived)if(e.kind==='crash')seen.push(i);
  }
  assert.deepEqual(w.commands,record.commands);
  assert.equal(seen.length,1);
  const [e]=crashes(w),age=frames.time-e.t;
  assert.ok(age>.44&&age<.46&&!w.outcome);
  for(const id of [e.a,e.b]){
   const ship=ships.get(id);
   ship.h=ship.pose.h;
   ship.model.visible=!ship.v.team||located(intelLevel(w,ship.v));
   frames.wreck(ship,frames.time);
   assert.ok(ship.model.visible&&ship.model.position.y>0);
  }
  const fx=frames.volumes;
  fx.begin(view,frames.time,7*Math.cos(w.wind),7*Math.sin(w.wind));
  fx.finish();
  const water=fx.spray.mesh.count,bits=fx.shells.mesh.count-frames.shots.length;
  const sources=w.events.filter(q=>q.t<=frames.time&&(
   q.kind==='hit'&&frames.time-q.t<.54||
   ['splash','mine','crash'].includes(q.kind)&&frames.time-q.t<=2.38));
  assert.deepEqual(sources,[e]);
  assert.ok(water>0&&bits>0);
  const {center,distance:r,yaw:y,pitch:p}=view;
  const camera=new T.PerspectiveCamera(HELM_FOV,W/H,.002*r,15000);
  camera.position.set(r*Math.cos(y)*Math.cos(p),r*Math.sin(p),r*Math.sin(y)*Math.cos(p)).add(center);
  camera.lookAt(center);camera.updateMatrixWorld(true);
  const point=new T.Vector3(e.x,0,e.z).project(camera);
  assert.ok(Math.abs(point.x)<.4&&Math.abs(point.y)<.3&&Math.abs(point.z)<1);
  const pixel=[Math.round((1+point.x)*W/2),Math.round((1-point.y)*H/2)];
  console.log({W,H,quality,at:record.at,contact,seen,shot:132,time:frames.time,pixel,water,bits,closing:e.closing});
  frames.dispose();
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await verify();
