import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer} from '../src/game/campaign.js';
import {bellSpec} from '../src/game/bellBattle.js';
import {Convoy} from '../src/game/voyage.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {patrolPose,targetOf} from '../src/game/pilotage.js';
import {createBattle,replay,tick} from '../src/sim/battle.js';
import {xy} from '../src/math.js';
import {Command} from '../src/ui/command.js';
import {chooseGuns,gunPress,gunRelease} from '../src/ui/watchAim.js';
import {commitTrial,trialPlan} from '../src/ui/watchDeck.js';

function rig(contact=false){
 const c=startCareer({lead:'kite',seed:47,emberKit:true}),convoy=new Convoy(c),{n,lead}=convoy;
 const patrol=targetOf(c,'e0'),p=patrolPose(patrol,1);
 Object.assign(lead,{x:contact?p.x-231:-57000,z:contact?p.z:-77555,h:-Math.PI/2,anchored:false});
 Object.assign(n,{gear:0,anchor:'up',chain:0,guide:false,viewMode:'pilot'});
 n.seen[0]=n.time;c.firstRun.lesson='skip';
 const view={width:1280,height:720,canvas:{style:{}},ground(x,y){return {x:lead.x+x-640,z:lead.z+y-360}}};
 const a={c,scale:.8,options:{},audio:{play(){}},persist(){},say(msg){this.msg=msg},
  run(fn){
   const why=fn(c);assert.ok(!why,why);
   const spec=c.battle.spec,w=createBattle(spec);
   this.d=Object.assign(Object.create(Command.prototype),{spec,w,view,a,selection:[w.flag],bridge:true,paused:true,hud:{},pressed:new Set()});
   return true;
  }};
 return {c,a,n,lead,view,mode:'pilot',tilt:0,look:0,convoy,objects:contact?[patrol]:[],releaseMark(){},
  seaShots:{salvos:[],fire(s){this.salvos.push(s)}}};
}
const press=(v,x=863,y=380)=>{
 const evt={pointerId:1,clientX:x,clientY:y,button:0};
 chooseGuns(v);assert.ok(v.gunAim);
 assert.equal(v.seaShots.salvos.length,0);assert.ok(!v.c.battle);
 gunPress(v,evt,trialPlan);
 const p=v.drag.salvo;
 assert.ok(p.ready,p.error);
 evt.clientX+=.5;
 gunRelease(v,evt,commitTrial);
 return p;
};
test('日常 80% 缩放：松手试射落在按下的圈内，不扣另一舷，再按不重复发炮',t=>{
 const doc=globalThis.document;t.after(()=>globalThis.document=doc);globalThis.document={getElementById(){return null}};
 const v=rig(),p=press(v);
 assert.equal(v.seaShots.salvos.length,1);
 const shot=v.seaShots.salvos[0];assert.deepEqual(shot.point,{x:v.lead.x+223,z:v.lead.z+20});
 assert.deepEqual(shot.point,p.point);assert.equal(shot.rounds.length,p.ready);
 assert.equal(v.n.deck.port,0);assert.ok(v.n.deck.star>0);
 commitTrial(v,p);assert.match(v.a.msg,/装填/);assert.equal(v.seaShots.salvos.length,1);
 assert.ok(v.gunAim);assert.ok(!v.c.battle);
});
test('新序章用新规则，海上瞄准提前接敌，只发一笔相对点指令，存读后实战重放一致',()=>{
 assert.equal(bellSpec().rules,13);
 for(const x of [863,783]){
  const v=rig(true),p=press(v,x),d=v.a.d,w=d?.w;
  assert.equal(p.contact,0);assert.equal(v.seaShots.salvos.length,0);
  assert.ok(d?.pointAim);assert.equal(d.paused,false);
  const shots=w.commands.filter(c=>c.key==='fire');
  assert.equal(shots.length,1);
  assert.deepEqual(shots[0].args,{point:{x:d.leader.x+(x-640),z:d.leader.z+20}});
  assert.ok(w.marine);assert.equal(w.rules,13);
  const c=v.c;c.battle.record={commands:structuredClone(w.commands),at:w.tick,selection:d.selection};
  const b=parseArchive(serialized(c)).battle;
  const twin=replay(b.spec,b.record.commands,b.record.at);
  for(let i=0;i<130;i++){tick(w);tick(twin)}
  assert.deepEqual(w,twin);
  c.battle.record.commands.find(q=>q.key==='fire').args.point.x=999999;
  assert.throws(()=>parseArchive(serialized(c)),/旗令/);
 }
});
