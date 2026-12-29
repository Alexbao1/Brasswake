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
test('离舵后 F1 直接列移动与接舵键，任务页不再复述',()=>{
 const a=bay(),look=handbook(a,'look');
 assert.match(look,/望远镜.*手记.*Shift \+ V.*WASD.*使用 \/ 接舵.*找舵/s);
 assert.match(journeyCard(a),/白布箱.*114°.*0\.7 海里/s);
 assert.doesNotMatch(journeyCard(a),/海上常用键|R 测位|舱灯/);
 a.nav.foot={walk:{tools:[{}]}};
 assert.equal(handbook(a,'start'),look);
 assert.doesNotMatch(journeyCard(a),/WASD|V 找舵/);
 a.nav=null;a.c.cruise.underway=false;
 assert.doesNotMatch(journeyCard(a),/海上常用键/);
});
test('灯线仅在起货后可选，选完与交付后不再追问',()=>{
 const a=bay(),t=a.c.tide;
 const read=()=>handbook(a,'start')+journeyCard(a);
 assert.doesNotMatch(read(),/断桥柱|旧货单|已成交/);
 t.lifted=true;
 assert.match(read(),/带航海日志回白鲸湾.*可选.*断桥柱/s);
 assert.doesNotMatch(read(),/白顶|黄顶/);
 t.sight='yellow';assert.doesNotMatch(read(),/断桥柱/);
 t.sight='';t.paid=true;assert.doesNotMatch(read(),/断桥柱|赤炉港/);
 a.c.story.done=true;assert.match(read(),/水道公文 · 可选.*2,400/s);
});
test('手标只显示键名，不报解法，旧故事没有新灯线',()=>{
 const a=bay(),p=handbook(a,'plot');
 assert.match(p,/Shift \+ 左键.*标记船位.*Enter.*确认/s);
 assert.doesNotMatch(p,/0\.05 海里|东 3 格、南 2 格|自动落点/);
 a.c.cruise.plotByHand=false;delete a.c.tide;a.c.story.pack='lowtide';
 assert.equal(handbook(a,'plot'),p);
 assert.doesNotMatch(handbook(a,'start')+p,/断桥柱|白布箱|按旧单保向/);
});
test('新战直接射击、舰技与旗令，旧战仍锁定',()=>{
 const a={d:{w:{rules:12}}};
 const read=()=>handbook(a,'fight')+handbook(a,'battle');
 assert.match(read(),/左键.*开炮.*舰技.*绝技.*旗令海图.*全选/s);
 assert.doesNotMatch(read(),/点敌船锁定|点敌舰锁定|瞄准 · 左键/);
 for(const rules of [1,11]){
  a.d.w.rules=rules;
  assert.match(read(),/左键.*选舰.*Q.*齐射/s);
  assert.doesNotMatch(read(),/点击开炮|绝技|蓝标/);
 }
});
