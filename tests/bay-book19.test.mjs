import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const hook=registerHooks({
 resolve(spec,ctx,next){return spec.endsWith('/world/baySites.js')?{url:'bay:stub',shortCircuit:true}:next(spec,ctx)},
 load(url,ctx,next){return url==='bay:stub'?{format:'module',shortCircuit:true,source:`export const baySites=[
  {key:'white',name:'白顶旧灯',rumor:'灯谜答案',find:'灯下旧痕',x:1432,z:346},
  {key:'dome',name:'观星穹顶',rumor:'退潮时岸边会闪光。',find:'玻璃与铜环',x:999,z:222},
  {key:'vane',name:'风车潮标',rumor:'海风吹动木叶。',find:'木叶反转'}
 ]`}:next(url,ctx)}
});
const {journeyCard,harborCourse,arrivalChoices,journeyAction}=await import('../src/ui/journey.js');
const {firstOffer,firstRoute,firstSteps}=await import('../src/game/journey.js');
const {mateAtSea,mateOnPaper}=await import('../src/game/companion.js');
const {handbook}=await import('../src/ui/handbook.js');
const {startCareer}=await import('../src/game/campaign.js');
const {Convoy}=await import('../src/game/voyage.js');
hook.deregister();

function setup(){
 const c=startCareer({seed:42});new Convoy(c);
 c.story={pack:'meridian-v1',at:'t_bill',flags:{},done:false};
 c.tide={v:1,lifted:false,paid:false,sight:'',duel:'',sites:[],solved:[],courier:false};
 const a={c,nav:{},modal:{kind:'journey',arg:{book:true}}};
 return {a,c,n:c.cruise,t:c.tide,book:()=>journeyCard(a),manual:()=>handbook(a,'start')};
}
const wrong=/旧货单|旧单保向|赤炉港|已成交|售粮|麦粮|去市集|绕行|白顶旧灯|灯谜答案/;
test('白鲸湾出发、目击、起货、返航，不强制接敌或送货',()=>{
 const {a,c,n,t,book,manual}=setup();
 assert.equal(firstRoute(c),'c0');assert.match(book(),/114°.*0.7 海里/);
 assert.doesNotMatch(book()+manual()+JSON.stringify(firstSteps(c)),wrong);
 assert.doesNotMatch(handbook(a,'plot')+handbook(a,'sailing'),/查货单|赤炉港尚未认出/);
 n.anchor='up';assert.doesNotMatch(book(),/Z 起锚/);
 assert.match(mateOnPaper(c).text,/爹.*碰了礁/);
 assert.doesNotMatch(mateOnPaper(c,'chat').text,wrong);
 n.survey.finds=[0];assert.match(book(),/捞起白布箱.*已目击/s);
 n.job={kind:'lift',id:0};assert.match(book(),/正在起货/);n.job=null;
 t.lifted=true;n.collected=[0];assert.equal(firstRoute(c),'p0');
 assert.match(book(),/带航海日志回白鲸湾.*可选.*桥柱/s);
 assert.doesNotMatch(book()+manual()+mateOnPaper(c).text,wrong);
 assert.equal(mateAtSea(c,{target:'p1',anchor:'down'}),null);
 assert.equal(arrivalChoices(a,{to:1}),'');
 journeyAction(a,'read');journeyAction(a,'plot','p1');
 a.modal.arg={};assert.doesNotMatch(book(),wrong);
});
test('发现册一条传闻，未见不点名、不输出坐标，只记实见',()=>{
 const {t,book}=setup();
 assert.match(book(),/details class="bayBook".*传闻.*退潮/s);
 assert.doesNotMatch(book(),/穹顶|玻璃|木叶反转|1432|999|白顶/);
 t.sites=['dome','dome','unknown'];t.solved=['dome'];
 const before=structuredClone(t),html=book();
 assert.equal(html.match(/观星穹顶/g).length,1);assert.match(html,/玻璃与铜环.*留记/s);
 assert.doesNotMatch(html,/木叶反转|白顶|1432|999/);assert.deepEqual(t,before);
});
test('港内结清和分岔，观察额外报酬与远航只在相应状态出现',()=>{
 const {a,c,n,t,book,manual}=setup();
 n.underway=false;a.nav=null;n.guide=true;
 assert.match(harborCourse(c).title,/日志/);assert.doesNotMatch(book(),/继续剧情/);
 t.lifted=t.paid=true;t.sight='yellow';
 assert.match(book(),/340.*继续剧情/s);assert.doesNotMatch(book()+manual(),/120 银铢|2,400|已成交/);
 t.sight='white';assert.match(book(),/120 银铢/);
 c.story.done=true;assert.match(book(),/公文 · 可选.*2,400/s);assert.doesNotMatch(manual(),/可选远航|2,400/);
 t.courier=true;c.at=1;
 assert.match(book(),/公文已送达/);assert.doesNotMatch(book()+manual(),/可选远航|首次送达|继续剧情|已成交/);
 assert.equal(firstOffer(c),null);assert.equal(firstRoute(c),'');
});
test('无 tide 的原生涯保留麦粮和旧单，战时及步行键不变',()=>{
 const {c,book,manual,a}=setup();delete c.tide;c.story={pack:'lowtide-v1'};
 assert.doesNotMatch(manual(),/按旧单保向/);assert.match(book(),/赤炉港/);
 assert.match(handbook(a,'look'),/离舵/);assert.match(handbook(a,'battle'),/旗令海图/);
});
