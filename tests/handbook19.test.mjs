import test from 'node:test';
import assert from 'node:assert/strict';
import {handbook} from '../src/ui/handbook.js';
import {journeyCard} from '../src/ui/journey.js';
import {startCareer} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';

function bay(){
 const c=startCareer({seed:42});
 new Convoy(c);
 c.story={pack:'meridian-v1',at:'t_bill',flags:{},done:false};
 c.tide={v:1,lifted:false,paid:false,sight:'',duel:'',sites:[],solved:[],courier:false};
 c.cruise.plotByHand=true;
 return {c,nav:{n:c.cruise},modal:{kind:'journey',arg:{book:true}}};
}
test('驮鲸上舵和八件实物，海上按需查键',()=>{
 const a=bay(),look=handbook(a,'look');
 for(const item of ['纸笔','望远镜','舱灯','海图','航海日志','六分仪','船钟','货舱'])assert.ok(look.includes(item),item);
 assert.match(look,/驮鲸按 V 在俯视和驾驶台之间切换/);
 assert.match(handbook(a,'start'),/舷梯.*舵轮按 F.*114°.*0.7 海里/);
 assert.match(journeyCard(a),/<details[^>]*><summary>海上常用键.*R 测位.*标纸位/s);
 a.nav.foot={walk:{tools:[{}]}};
 assert.match(journeyCard(a),/WASD.*F 使用或接舵.*V 找舵/);
 assert.doesNotMatch(journeyCard(a),/R 测位/);
 a.nav=null;a.c.cruise.underway=false;
 assert.doesNotMatch(journeyCard(a),/海上常用键/);
});
test('灯线仅在起货后可选，选完与交付后不再追问',()=>{
 const a=bay(),t=a.c.tide;
 const read=()=>handbook(a,'start')+journeyCard(a);
 assert.doesNotMatch(read(),/断桥柱|旧货单|已成交/);
 t.lifted=true;
 assert.match(read(),/可选.*断桥柱.*直接回港/);
 assert.doesNotMatch(read(),/白顶|黄顶/);
 t.sight='yellow';assert.doesNotMatch(read(),/断桥柱/);
 t.sight='';t.paid=true;assert.doesNotMatch(read(),/断桥柱|赤炉港/);
 a.c.story.done=true;assert.match(read(),/可选远航.*2,400/);
});
test('手绘格数和旧测位分流，旧故事不读新灯线',()=>{
 const a=bay();
 for(const page of ['plot','sailing']){
  assert.match(handbook(a,page),/出发锚地.*0.05 海里.*Shift.*左键/);
  assert.doesNotMatch(handbook(a,page),/Enter 采纳/);
 }
 assert.match(handbook(a,'sailing'),/东 3 格、南 2 格.*往右 3 格、往下 2 格/);
 a.c.cruise.plotByHand=false;delete a.c.tide;a.c.story.pack='lowtide';
 assert.match(handbook(a,'plot'),/Enter.*采纳/);
 assert.match(handbook(a,'start'),/按旧单保向/);
 assert.doesNotMatch(handbook(a,'start')+handbook(a,'plot'),/断桥柱|白布箱|0.05 海里/);
});
test('新战直接射击、舰技与旗令，旧战仍锁定',()=>{
 const a={d:{w:{rules:12}}};
 const read=()=>handbook(a,'fight')+handbook(a,'battle');
 assert.match(read(),/射界内的敌舰，点击开炮/);
 assert.match(read(),/每战可用一次.*常用舰技按 G/);
 assert.match(read(),/蓝标增减僚舰.*全选.*敌舰.*舰技.*友舰.*传令中/);
 assert.doesNotMatch(read(),/点敌船锁定|点敌舰锁定/);
 for(const rules of [1,11]){
  a.d.w.rules=rules;
  assert.match(read(),/点敌船锁定，按 Q 开炮/);
  assert.doesNotMatch(read(),/点击开炮|绝技|蓝标/);
 }
});
