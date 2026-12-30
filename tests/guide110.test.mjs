import test from 'node:test';
import assert from 'node:assert/strict';
import {handbook} from '../src/ui/handbook.js';
import {journeyCard} from '../src/ui/journey.js';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {Convoy} from '../src/game/voyage.js';
const pages=(a,...modes)=>modes.map(k=>handbook(a,k)).join('\n');
test('三种烬镜入口采用同一套键，不出现船位答案或代测',()=>{
 for(const a of [{c:{emberKit:true}},{c:{cruise:{ember:{left:0}}}},{nav:{n:{ember:{left:3}}}}]){
  const all=pages(a,'start','plot','sailing','helm','look','fight');
  assert.match(all,/烬镜.*入镜.*调角.*水平棱镜.*开闸.*读片.*落点.*横线.*纵线/s);
  assert.doesNotMatch(all,/切换目标|代测|扣烬膜|度、分、秒|船位答案|交点/);
 }
});
test('旧航次只显示六分仪及代测',()=>{
 const a={c:{emberKit:false,cruise:{plotByHand:true}}};
 assert.match(pages(a,'plot'),/六分仪.*Shift \+ R.*代测/s);
 assert.doesNotMatch(pages(a,'start','plot','sailing','fight'),/烬镜|烬膜|交会/);
});
test('左键与 Q 区分三种规则，战斗现场优先于记录',()=>{
 for(const a of [{},{c:{battle:{spec:{rules:13}}}},{d:{w:{rules:13}},c:{battle:{spec:{rules:11}}}}]){
  for(const mode of ['fight','battle']){
   const s=handbook(a,mode);
   assert.match(s,/左键.*选舰.*Q.*齐射瞄准.*左键.*开炮.*右键.*取消瞄准.*绝技/s);
   assert.doesNotMatch(s,/散布圈|直接开炮|点击|旧战/);
  }
 }
 for(const rules of [11,12]){
  const a={c:{emberKit:true,battle:{spec:{rules}}}};
  const s=pages(a,'fight','battle');
  assert.match(s,rules===12?/左键.*开炮.*Q.*齐射.*绝技/s:/左键.*选舰.*Q.*齐射/s);
  assert.doesNotMatch(s,/瞄准|取消瞄准/);
 }
});
test('日常试射、动力和视角只列键名，不显示航速与缩距规则',()=>{
 const s=pages({},'helm','look');
 assert.match(s,/迎风换舷.*Shift \+ Q.*齐射.*环视/s);
 assert.doesNotMatch(s,/远海缩距|180 米|时间流速|点击|按住/);
});
test('按键集中在 F1，查看 L 和 F1 不改航次',()=>{
 const c=startCareer({seed:42,pack:meridianChapter});c.story.at='t_bill';
 const a={c,modal:{arg:{book:true}}};
 assert.doesNotMatch(journeyCard(a),/港内常用键|海上常用键/);
 assert.match(handbook(a,'start'),/市集/);
 const convoy=new Convoy(c);a.nav={convoy,n:convoy.n,lead:convoy.lead};
 assert.equal(c.emberKit,true);
 assert.equal(c.cruise.ember.left,3);
 assert.deepEqual(c.cruise.ember.prints,[]);
 const before=structuredClone(c);
 assert.doesNotMatch(journeyCard(a),/海上常用键|Shift \+ Q/);
 assert.match(handbook(a,'start'),/齐射瞄准.*烬镜/s);
 assert.deepEqual(c,before);
 a.nav.foot={walk:{tools:[{}]}};
 assert.match(handbook(a,'start'),/WASD.*接舵.*找舵/s);
 assert.doesNotMatch(journeyCard(a),/海图交会|左键开炮/);
 delete a.nav.foot;
 a.nav.drill=true;assert.doesNotMatch(journeyCard(a),/常用键/);
});
test('新自由生涯配烬镜，旧自由档未配镜仍用六分仪，L 不重复 F1',()=>{
 const options={bonus:true,seed:42,lead:'freight'};
 for(const [c,equipped] of [[startCareer(options),true],[newCampaign(options),false]]){
  const convoy=new Convoy(c);
  const a={c,nav:{convoy,n:convoy.n,lead:convoy.lead},modal:{arg:{book:true}}};
  const before=structuredClone(c),log=journeyCard(a),manual=handbook(a,'plot');
  if(equipped){
   assert.equal(c.emberKit,true);
   assert.equal(c.cruise.ember.left,3);
   assert.doesNotMatch(log,/R 烬镜|海图交会/);
   assert.match(manual,/烬镜.*调角/s);
  }else{
   assert.equal(c.emberKit,undefined);
   assert.equal(c.cruise.ember,undefined);
   assert.doesNotMatch(log,/R 测位.*航次日志.*标纸位/);
   assert.match(manual,/六分仪.*代测/s);
   assert.doesNotMatch(log+manual,/烬镜|海图交会/);
  }
  assert.deepEqual(c,before);
 }
});
