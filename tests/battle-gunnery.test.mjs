import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENARIOS,createBattle,step,order,replay} from '../src/sim/battle.js';
import {practiceSpec} from '../src/game/battleRules.js';
import {vessel} from '../src/game/hulls.js';
import {gunSight,salvo} from '../src/sim/guns.js';
import {queueVolley,launched,fall,spread} from '../src/sim/gunnery.js';
import {rangingLine,fallReport} from '../src/ui/battleGunnery.js';
import {intelLevel} from '../src/sim/battleIntel.js';
import {xy,dist} from '../src/math.js';

const battle=(type='kite',bearing='line',enemy='swift')=>practiceSpec({...SCENARIOS[0],
 friends:[type,'winch'],enemies:[enemy,'freight'],bearing});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('逐炮报告从真实出膛算起，半速插帧不提前公布，过期后消退，重演相同',()=>{
 const spec=battle(),w=createBattle(spec),[f,,t]=w.ships;
 const clean=structuredClone(w),sight=gunSight(w,f,t);
 assert.ok(sight.advance>10&&sight.flight>1);
 close(sight.flight*Math.hypot(t.vx,t.vz),sight.advance);
 assert.match(rangingLine(w,f,t).text,/提前/);
 assert.deepEqual(w,clean);
 assert.equal(order(w,[1],'fire',{target:t.id}),'');
 assert.equal(fallReport(f,w.time),null);
 step(w,16);
 assert.match(fallReport(f,w.time).text,/发在途/);
 step(w,69);
 const shots=f.fireControl.groups[0].rounds;
 assert.equal(shots.length,f.score.shots);
 assert.ok(shots.every(r=>r.fired<r.at&&r.at<w.time));
 assert.equal(shots.filter(r=>r.result==='hit').length,f.score.hits);
 assert.ok(shots.some(r=>r.result==='hit')&&shots.some(r=>['left','right','long','short'].includes(r.result)));
 const report=fallReport(f,w.time);
 assert.match(report.text,/左舷 命中/);assert.match(report.text,/偏/);
 assert.match(fallReport(f,Math.min(...shots.map(r=>r.at))-.01).text,/在途/);
 assert.equal(fallReport(f,report.last+6.1),null);
 assert.deepEqual(replay(spec,JSON.parse(JSON.stringify(w.commands)),w.tick),w);
});

test('出膛后隔烟，实弹仍命中，事后重新目视也不反填当时没有看到的战果',()=>{
 const w=createBattle(battle()),[f,,t]=w.ships;
 assert.equal(order(w,[1],'fire',{target:t.id}),'');
 step(w,16);
 const fair=structuredClone(w);
 w.zones.push({kind:'smoke',x:0,z:0,r:143,life:6});
 step(w,70);step(fair,70);
 assert.equal(intelLevel(w,t),'unknown');
 assert.equal(f.score.hits,fair.ships[0].score.hits);assert.ok(f.score.hits>0);
 assert.ok(f.fireControl.groups[0].rounds.every(r=>r.result==='unseen'));
 const report=fallReport(f,w.time);
 assert.match(report.text,/弹着未确认/);assert.doesNotMatch(report.detail,/命中|偏左|偏右/);
 w.zones=[];assert.equal(intelLevel(w,t),'identified');
 assert.deepEqual(fallReport(f,w.time),report);
});

test('相同炮位与随机序列，训练收束散布，不加威力，不改变弹速和瞄准提前量',()=>{
 const launch=(gunnery,rules=10)=>{
  const spec=battle();
  spec.rules=rules;spec.friends[0]={...vessel('kite',1),training:{gunnery}};
  const w=createBattle(spec),[u,,t]=w.ships;
  const aim=gunSight(w,u,t),error=spread(w,u);
  assert.ok(salvo(w,u,-1,t));
  return {seed:w.seed,pending:w.pending,aim,error};
 };
 const novice=launch(0),expert=launch(1);
 close(expert.error,.7*novice.error);
 assert.deepEqual(expert.aim.lead,novice.aim.lead);
 assert.ok(expert.aim.deviation<novice.aim.deviation);
 assert.equal(expert.seed,novice.seed);
 assert.ok(expert.pending.some((g,i)=>g.distance!==novice.pending[i].distance));
 for(const [i,q] of expert.pending.entries()){
  const other=novice.pending[i];
  assert.deepEqual([q.due,q.speed,q.energy],[other.due,other.speed,other.energy]);
 }
 assert.deepEqual(launch(0,9),launch(1,9));
});

test('向前炮与臼炮归入各自武器，穿舱弹只计一次，未出膛的准备动作不计',()=>{
 for(const [type,slot,count] of [['manta','bow',2],['lance','bow',1],['mortar','mortar',1]]){
  const w=createBattle(battle(type,'bow','freight')),[u,,t]=w.ships;
  assert.equal(gunSight(w,u,t),null);
  assert.equal(order(w,[1],'skill',{target:t.id}),'');
  assert.equal(fallReport(u,w.time),null);
  step(w,116);
  const group=u.fireControl.groups.find(g=>g.slot===slot);
  assert.equal(group.rounds.length,count);
  assert.ok(group.rounds.every(r=>r.result));
  assert.match(fallReport(u,w.time).text,slot==='bow'?/艏炮/:/臼炮/);
 }
});

test('左右舷分别结算，误中友船优先，部分未确认不能报未命中，观测簿有上限',()=>{
 const w=createBattle(battle()),[u,ally,t]=w.ships;
 function fire(slot,id,kind,hit=t){
  const gun={},shot={id,h:0,owner:u.id};
  w.pending.push(gun);queueVolley(w,u,t,w.pending.length-1,slot);
  launched(w,u,gun,shot);
  fall(w,shot,t,kind,hit);
  // A second hull on this ray, or a duplicate effects pass, is not a second shot.
  fall(w,shot,t,'hit',t);
 }
 fire('port',1,'hit',ally);fire('star',2,'hit');
 const msg=fallReport(u,w.time);
 assert.ok(msg.warning);assert.match(msg.text,/误中友船/);
 assert.match(msg.detail,/左舷/);assert.match(msg.detail,/右舷/);
 for(let i=3;i<9;i++)fire('port',i,'rock',null);
 assert.equal(u.fireControl.groups.length,4);
 const g=u.fireControl.groups.at(-1);
 g.rounds.push({id:9,fired:0,at:0,result:'unseen'});
 w.time=2;g.rounds[1].at=2;
 const partial=fallReport(u,w.time).text;
 assert.match(partial,/未确认/);assert.doesNotMatch(partial,/未命中|命中 0/);
});

test('误差方向以该发弹道为准，侧向先比投影宽度，礁后不出预瞄点',()=>{
 const w=createBattle(battle()),[u,,t]=w.ships;
 for(const [result,f,r] of [['left',0,-60],['right',0,60],['long',60,0],['short',-60,0]]){
  const gun={},shot={id:++w.entity,h:-Math.PI/2,owner:u.id},p=xy(t,f,r,shot.h);
  w.pending.push(gun);queueVolley(w,u,t,w.pending.length-1,'port');
  launched(w,u,gun,shot);fall(w,shot,p,'water');
  assert.equal(u.fireControl.groups.at(-1).rounds[0].result,result);
  assert.ok(dist(p,t)>t.s.length*.5);
 }
 w.reefs=[{x:0,z:0,r:88}];t.mark=2;
 assert.equal(gunSight(w,u,t),null);
 t.mark=0;w.reefs=[];Object.assign(t,{x:u.x,z:u.z-400});
 assert.notEqual(intelLevel(w,t),'identified');
 assert.equal(gunSight(w,u,t),null);
});
