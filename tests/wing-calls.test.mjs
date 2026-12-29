import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPTAINS} from '../src/game/captains.js';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {driveNames} from '../src/game/propulsion.js';
import {keepClear,checkStragglers} from '../src/game/rightOfWay.js';
import {wingLine} from '../src/game/wingCalls.js';

const moves=['ease','ahead','back','hold','left','right','astern','upwind'];
function bridge(captain='maeve',drive='sail'){
 // The index used by the convoy is not the serial used by the watch.
 const c={watch:{posts:{1:{captain:'yan'},4:{captain}}}};
 const convoy={vessels:[{id:1},{id:4,name:'<i>私人舰名</i>'}],info:[{drive:'screw'},{drive}]};
 return {c,convoy};
}
const call=(move,extra={})=>({i:1,at:23,move,...extra});

test('首航双船根据真实船号选船长，重复绘制不会换台词或改变存档',()=>{
 const c=newCampaign({founder:{}}),convoy=new Convoy(c),v={c,convoy};
 const r=Object.freeze(call('ahead')),before=structuredClone(c);
 const first=wingLine(v,r);
 assert.equal(first,'让我先过，别急着转！');
 for(let i=0;i<100;i++)assert.equal(wingLine(v,r),first);
 assert.deepEqual(c,before);
 c.watch.posts[4].captain='yan';
 assert.equal(wingLine(v,r),'等我船尾过去，你再转。');
 assert.equal(wingLine(v,null),'');
 assert.equal(wingLine(v,call('ahead',{i:9})),'');
});

test('僚舰在旗舰哪一舷和它自己打哪一侧的舵是两件事',()=>{
 for(const [move,correct,wrong] of [['left',/我往左/,/右/],['right',/我往右/,/左/]]){
  for(const side of ['右舷前方','左舷','正后'])for(const ask of [true,false])for(const urgent of [true,false]){
   const line=wingLine(bridge(),call(move,{side,ask,urgent}));
   assert.match(line,correct);assert.doesNotMatch(line,wrong);
  }
 }
});

test('交叉避让按来速选右舵或收帆，未让开时不能报平安',()=>{
 for(const [speed,gap] of [[9,65],[6,50]]){
 const c=newCampaign({founder:{}}),convoy=new Convoy(c),n=convoy.n,v={c,convoy};
 n.anchor='up';convoy.wind=Math.PI/2;
 Object.assign(convoy.lead,{x:100000,z:60000,h:0,vx:9,vz:0,speed:9,shaft:9});
 Object.assign(n.fleet[1],{x:100018,z:60000-gap,h:Math.PI/2,vx:0,vz:speed,speed,shaft:speed});
 convoy.lastOrder={speed:9,helm:0};
 const order=keepClear(convoy,1,{speed,helm:0});
 if(speed===9){
  assert.equal(convoy.call?.move,'right');assert(order.helm>0&&order.speed>0);
  assert.match(wingLine(v,convoy.call),/我往右/);
 }else{
  assert.equal(convoy.call?.move,'ease');assert.equal(order.speed,0);
  assert.match(wingLine(v,convoy.call),/我收帆/);
 }
 assert.equal(convoy.call.urgent,true);
 assert.doesNotMatch(wingLine(v,call('hold')),/已|过了|没事|直走/);
 }
});

test('落队只在纯帆顶风时请求改向，顺风和机动船请求减速',()=>{
 for(const [drive,wind,pinched] of [['sail',Math.PI,true],['sail',0,false],['twin',Math.PI,false]]){
  const c=newCampaign({founder:{}}),convoy=new Convoy(c),n=convoy.n;
  n.anchor='up';convoy.wind=wind;
  Object.assign(convoy.lead,{x:100000,z:60000,h:0,speed:9});
  const wanted=convoy.station(1);
  convoy.info[1].drive=drive;
  Object.assign(n.fleet[1],{...wanted,x:wanted.x-420,drive});
  checkStragglers(convoy);
  assert.equal(convoy.call?.move,pinched?'upwind':'astern');
  const line=wingLine({c,convoy},convoy.call);
  assert.match(line,pinched?/斜着走/:/等等我/);
 }
});

test('每名船长、代理大副和各类动力的呼叫都是短句，不泄露船名或摇摆左右',()=>{
 const keys=[...Object.keys(CAPTAINS),'','__proto__'];
 for(const key of keys)for(const drive of Object.keys(driveNames)){
  const v=bridge(key,drive);
  for(const move of moves)for(const ask of [true,false])for(const urgent of [true,false]){
   const r=call(move,{ask,urgent,side:'左舷',seconds:3});
   const line=wingLine(v,r);
   assert.ok(line.length>2&&line.length<=20,line);
   assert.doesNotMatch(line,/[<>{}A-Za-z0-9\n]|私人舰名|抢出|压过来/);
   if(drive!=='sail')assert.doesNotMatch(line,/帆|顶风/);
   if(drive==='sail')assert.doesNotMatch(line,/后退|倒船|停车|倒车/);
   if(move==='right'||move==='left')assert.ok(line.includes(move==='left'?'左':'右'));
   if(urgent&&move!=='upwind'&&move!=='astern')assert.ok(line.length<=13,line);
  }
 }
});
