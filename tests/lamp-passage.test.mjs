import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,holdCourse} from '../src/game/voyage.js';
import {lights} from '../src/game/lights.js';
import {lampPassage,readRumour,followingClue,passageWatch,offing} from '../src/game/lampPassage.js';
import {landWatch} from '../src/game/landWatch.js';
import {berths,islets} from '../src/game/archipelago.js';
import {CLOSE_HAUL,windAngle} from '../src/game/propulsion.js';
import {angle,dist,heading,xy,D} from '../src/math.js';

function start(i=0,day=1){
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 c.at=lights[i].origin;c.day=day;
 return new Convoy(c);
}

test('纸图只抄公开的港口、方位、里程，未发现的塔名、精确位置和锚地不能泄露',()=>{
 for(const t of lights){
  const {n}=start(t.number),copy=structuredClone(n);
  const {origin,bearing,km}=t;
  const q=readRumour(n,{origin,bearing,km},true);
  assert.deepEqual(q,lampPassage(n,t.number,true));
  assert.deepEqual(q,readRumour(n,{...t,x:0,z:0,name:'提前揭晓',where:{x:0,z:0}},true));
  assert.deepEqual(q.center,xy(berths[origin],km*1000,0,bearing));
  assert.ok(dist(q.center,t)>10&&!JSON.stringify(q).includes(t.name));
  assert.deepEqual(n,copy);
 }
});
test('选择传闻不会接舵，未保向、收起、领航、引航、靠泊练习、发现以后均不提示',()=>{
 const {n}=start(),v={n,lightBook:true,lampHint:0};
 assert.equal(heading(lampPassage(n,0).course),'040°');
 assert.equal(followingClue(v),false);assert.equal(n.hold,null);
 holdCourse(n,0);assert.equal(followingClue(v),true);
 for(const change of [{drill:true},{lampHint:null},{lightBook:false},{lampHint:-1}])assert.equal(followingClue({...v,...change}),false);
 for(const change of [{path:[{}]},{approach:{stage:'helm'}},{survey:{lights:{0:1}}}])assert.equal(followingClue({...v,n:{...n,...change}}),false);
 n.survey.lights={0:1};
 assert.equal(lampPassage(n,0),null);assert.equal(n.hold,0);
});
test('驾驶台按推算位置，不把真实漂移送给玩家，俯视仍能量到实际方位',()=>{
 const {n,lead}=start();
 const before=lampPassage(n,0,true);
 Object.assign(lead,xy(lead,3200,1600,0));
 assert.deepEqual(lampPassage(n,0,true),before);
 assert.notEqual(lampPassage(n,0).course,before.course);
});
test('逆风出港先清岸，朝对的一边走时不误叫换舷，靠近传闻仍避开顶风',()=>{
 const {n,lead,wind}=start(0,3);
 const q=lampPassage(n,0);
 assert.equal(q.stage,'out');holdCourse(n,q.course);lead.h=n.hold;
 Object.assign(lead,xy(berths[0],offing+5,0,n.hold));
 const tack=lampPassage(n,0);
 assert.equal(tack.stage,'tack');assert.equal(tack.change,false);
 assert.ok(Math.abs(angle(tack.course-lead.h))<80*D);
 assert.ok(Math.abs(windAngle(tack.course,wind))>CLOSE_HAUL);
 Object.assign(lead,xy(q.center,3400,0,wind));
 const close=lampPassage(n,0);
 assert.ok(close.inside);assert.equal(close.stage,'tack');
 assert.ok(Math.abs(windAngle(close.course,wind))>CLOSE_HAUL);
 const port=start(5,6);
 const out=lampPassage(port.n,5);
 assert.ok(out.pinched&&out.note.includes('一档帆'));
 assert.ok(Math.abs(windAngle(out.course,port.wind))>=CLOSE_HAUL);
});
test('换舷建议给混编中的帆船，纯动力编队可直航，出港距离未满时不四舍五入',()=>{
 const {n,lead}=start(0,3);
 Object.assign(lead,xy(berths[0],offing-1,0,0));
 assert.ok(lampPassage(n,0).meter.includes('1.7'));
 Object.assign(lead,xy(berths[0],offing+100,0,0));
 lead.drive='twin';assert.equal(lampPassage(n,0).stage,'tack');
 n.fleet[1].drive='twin';assert.equal(lampPassage(n,0).stage,'run');
});
test('同一个转向点只提醒一次，改选目标、快进和看提示都不偷偷改舵或改帆',()=>{
 const {n}=start();holdCourse(n,0);const copy=structuredClone(n);
 const startLeg=passageWatch(n,{stage:'out',course:0},3);
 assert.ok(!startLeg.prompt);
 const turn=passageWatch(n,{stage:'run',course:1},3,startLeg.state);
 assert.match(turn.prompt,/出港/);
 const next=passageWatch(n,{stage:'tack',course:-1},3,turn.state);
 assert.ok(!next.prompt);
 const near=passageWatch(n,{stage:'tack',inside:true,course:-1},3,next.state);
 assert.match(near.prompt,/已到传闻海域/);
 assert.ok(!passageWatch(n,{stage:'search',course:0},3,near.state).prompt);
 assert.ok(!passageWatch(n,{stage:'search',course:0},1,next.state).prompt);
 assert.deepEqual(n,copy);
});
test('目视礁石按船头左右报告，倒船时分清前后，偏航脱险后不再催促',()=>{
 const v=start(),{n,lead}=v,b=islets[19];
 n.anchor='up';n.route='';Object.assign(lead,{x:b.x-b.r-128,z:b.z+45,h:0,vx:10,vz:0,speed:10});
 landWatch(v);assert.equal(v.bank.side,'左前方');assert.equal(v.inshore,1);
 Object.assign(lead,{h:Math.PI,speed:-10});
 landWatch(v);assert.equal(v.bank.side,'右后方');assert.equal(v.bank.backing,true);
 lead.vx=-10;landWatch(v);assert.equal(v.bank,null);
});
