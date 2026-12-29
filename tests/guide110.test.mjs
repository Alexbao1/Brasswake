import test from 'node:test';
import assert from 'node:assert/strict';
import {handbook} from '../src/ui/handbook.js';
import {journeyCard} from '../src/ui/journey.js';
import {newCampaign,startCareer} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {Convoy} from '../src/game/voyage.js';
const pages=(a,...modes)=>modes.map(k=>handbook(a,k)).join('\n');
test('三种烬镜入口都用同一套角度记录，没有船位答案或代测',()=>{
 for(const a of [{c:{emberKit:true}},{c:{cruise:{ember:{left:0}}}},{nav:{n:{ember:{left:3}}}}]){
  const all=pages(a,'start','plot','sailing','helm','look','fight');
  assert.doesNotMatch(all,/六分仪|代测|0.05 海里|东 3 格|南北格数|Enter 采纳/);
  assert.match(handbook(a,'plot'),/寻星环.*海平线.*暂存.*第二个角.*换目标.*取消.*不扣烬膜.*交会.*度、分、秒.*交点.*落笔/s);
  assert.match(handbook(a,'sailing'),/浮鲸.*滤光.*同一时刻.*3 张.*不耗烬膜.*补给圈.*靠泊.*八座大港/s);
  assert.match(handbook(a,'look'),/舱内.*烬镜/s);
 }
});
test('旧航次两种测位方式不混用烬镜',()=>{
 const a={c:{emberKit:false,cruise:{plotByHand:true}}};
 assert.match(handbook(a,'plot'),/六分仪.*0.05 海里.*代测/s);
 a.c.cruise.plotByHand=false;
 assert.match(handbook(a,'plot'),/六分仪.*Enter.*采纳/s);
 assert.doesNotMatch(pages(a,'plot','sailing','look','fight'),/烬镜|烬膜|交会|0.05 海里/);
});
test('新版齐射、旧战直接点敌、更早的先锁定再发射，战斗现场优先于记录',()=>{
 for(const a of [{},{c:{battle:{spec:{rules:13}}}},{d:{w:{rules:13}},c:{battle:{spec:{rules:11}}}}]){
  const s=pages(a,'fight','battle');
  assert.match(s,/G、J.*选目标.*Q \/ C.*瞄准.*散布圈.*左键开炮.*右键或 Esc.*按 Q 或点「瞄准舷炮」/s);
  assert.doesNotMatch(s,/按 Q 开炮|点击开炮|点射界内的敌舰开炮/);
 }
 for(const rules of [11,12]){
  const a={c:{emberKit:true,battle:{spec:{rules}}}};
  const s=pages(a,'fight','battle');
  assert.match(s,rules===12?/点射界内的敌舰开炮/:/点敌船锁定，按 Q 开炮/);
  assert.doesNotMatch(s,/散布圈|进入齐射瞄准/);
  assert.match(s,/烬镜/);
 }
});
test('日常试射、直航时间与距离、转镜保速及顶风脱困',()=>{
 assert.match(handbook({},'helm'),/Shift \+ Q.*齐射.*左键开炮.*右键或 Esc.*试射.*点选落点.*18 秒.*180 米/s);
 assert.match(handbook({},'sailing'),/18 秒.*180 米.*转动视角.*打舵.*近岸.*展帆.*按住 A 或 D.*前帆.*K 换舷/s);
 assert.match(handbook({page:'market'},'economy'),/readGuide:land.*船具与材料.*收件船.*备件箱.*海事拍卖/s);
});
test('L 随海陆、步行和装备变化，查键不改航次',()=>{
 const c=startCareer({seed:42,pack:meridianChapter});c.story.at='t_bill';
 const a={c,modal:{arg:{book:true}}};
 assert.match(journeyCard(a),/港内常用键.*3 市集.*海事拍卖/s);
 assert.doesNotMatch(journeyCard(a),/海上常用键/);
 const convoy=new Convoy(c);a.nav={convoy,n:convoy.n,lead:convoy.lead};
 assert.equal(c.emberKit,true);
 assert.equal(c.cruise.ember.left,3);
 assert.deepEqual(c.cruise.ember.prints,[]);
 const before=structuredClone(c);
 assert.match(journeyCard(a),/海上常用键.*烬镜.*海图交会.*Shift \+ Q.*左键开炮/s);
 assert.deepEqual(c,before);
 a.nav.foot={walk:{tools:[{}]}};
 assert.match(journeyCard(a),/WASD.*接舵.*找舵/);
 assert.doesNotMatch(journeyCard(a),/海图交会|左键开炮/);
 delete a.nav.foot;
 a.nav.drill=true;assert.doesNotMatch(journeyCard(a),/常用键/);
});
test('新自由生涯配烬镜，旧自由档未配镜仍用六分仪，L 和 F1 一致',()=>{
 const options={bonus:true,seed:42,lead:'freight'};
 for(const [c,equipped] of [[startCareer(options),true],[newCampaign(options),false]]){
  const convoy=new Convoy(c);
  const a={c,nav:{convoy,n:convoy.n,lead:convoy.lead},modal:{arg:{book:true}}};
  const before=structuredClone(c),log=journeyCard(a),manual=handbook(a,'plot');
  if(equipped){
   assert.equal(c.emberKit,true);
   assert.equal(c.cruise.ember.left,3);
   assert.match(log,/R 烬镜.*海图交会/);
   assert.match(manual,/烬镜.*度、分、秒/s);
  }else{
   assert.equal(c.emberKit,undefined);
   assert.equal(c.cruise.ember,undefined);
   assert.match(log,/R 测位.*航次日志.*标纸位/);
   assert.match(manual,/六分仪.*代测/s);
   assert.doesNotMatch(log+manual,/烬镜|海图交会/);
  }
  assert.deepEqual(c,before);
 }
});
