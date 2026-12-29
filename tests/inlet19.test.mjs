import test from 'node:test';
import assert from 'node:assert/strict';
import {beginning,raised,reload,pack} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {returnTrip,meet} from '../qa/Windows-1.9/inlet/back.mjs';
import {berths,Convoy,chartObjects} from '../src/game/voyage.js';
import {actStory} from '../src/game/campaign.js';
import {read} from '../src/game/story.js';
import {landTide,validTide} from '../src/game/firstTide.js';
import {compareReady,fileLight,scanCoves,coveAct,coveOffer,calfWitness} from '../src/game/coveEvents.js';
import {baySites} from '../src/game/world/baySites.js';
import {lightCard,signTransit} from '../src/ui/coveWatch.js';
import {canName,fisherSlip,unknownFurnace} from '../src/game/openingPassage.js';
import {firstBearing} from '../src/game/sailLesson.js';
import {dist} from '../src/math.js';

test('驮鲸首航保留未知港，先见幼鲸，浮箱不在脚下时不能交谜底',()=>{
 const v=beginning(),{n,c}=v;
 assert.ok(n.plotByHand&&n.passage.bay);
 assert.equal(canName(c,'p1'),false);assert.ok(!unknownFurnace(c));
 assert.ok(Math.abs(fisherSlip(c).course-firstBearing)<1e-8);
 assert.equal(fileLight(v,'white'),false);
 assert.equal(calfWitness(c,null),'');
 for(const [distance,phase] of [[226,'glide'],[160,'splash']])assert.equal(calfWitness(c,{distance,phase}),'');
 assert.match(calfWitness(c,{distance:185,phase:'breathe'}),/气囊/);
 assert.equal(calfWitness(reload(c),{distance:135,phase:'glide'}),'');
 assert.equal(chartObjects(c).filter(p=>p.kind==='enemy').length,8);
});
for(const [answer,bonus,decision] of [['',0,0],['yellow',0,1],['white',120,0]])test('实跑首航、抛锚打捞、辨灯、回港再开故事 '+(answer||'不答'),()=>{
 const v=raised(32,1),{c,n}=v;
 assert.equal(c.fleet.length,1);
 assert.equal(n.anchor,'down');assert.ok(compareReady(v));assert.equal(coveOffer(v).key,'lights');
 assert.ok(dist(v.lead,{x:1186,z:552})<84);
 assert.deepEqual(c.tide.sites.slice().sort(),['vane','white','yellow']);
 const u={convoy:v,lead:v.lead,c,a:{say(){},audio:{play(){}},persist(){}},toggle(p){this.panel=p},panel:'transit'};
 const card=lightCard(u);for(const k of ['white','yellow'])assert.ok(card.includes('nav:transit:'+k));
 if(answer){
  signTransit(u,'yellow');assert.equal(c.tide.sight,'yellow');assert.equal(u.panel,'');
  if(answer==='white'){
   u.panel='transit';signTransit(u,'white');assert.deepEqual(c.tide.solved,['white']);
   assert.ok(!fileLight(v,'yellow'));assert.equal(c.story.flags.wrong,undefined);
  }
 }
 const saved=reload(c);
 assert.equal(saved.tide.sight,answer);assert.equal(saved.tide.lifted,true);
 // Isolate the docking branch here. A separate test runs the actual interception.
 saved.cruise.respite[0]=saved.day+1;
 const before=saved.credits,back=returnTrip(saved);
 assert.equal(back.c,saved,back.failed);assert.equal(saved.credits-before,340+bonus);
 assert.equal(landTide(saved,0),0);assert.equal(saved.fleet.length,2);
 assert.equal(saved.story.at,'t_bill');assert.ok(!saved.cruise.underway&&saved.tide.paid);
 assert.ok(dist(saved.cruise.fleet[0],berths[0])<190);
 let a=reload(saved);
 for(const choice of [decision,0]){read(pack,a.story,a.at,999);assert.ok(!actStory(a,pack,choice));a=reload(a)}
 assert.ok(a.story.done&&!a.tide.courier);
 assert.equal(a.fleet.length,2);assert.equal(a.credits>=before+340+bonus,true);
});
test('首航遇敌在起货之后，观灯不替代追击，未摆船，战前读回仍可进入',()=>{
 for(const move of [true,false]){
  const v=raised(32,2),{n,c}=v;
  assert.ok(!n.report&&!c.battle);
  const w=meet(v,move);assert.ok(w.marine&&c.battle.spec.bayRun&&!c.battle.spec.approach.lesson);
  assert.ok(n.time-n.passage.haul>=22);assert.ok(c.tide.sawChaser);
  assert.equal(compareReady(v),false);
  assert.equal(reload(c).battle.spec.approach.speed,c.battle.spec.approach.speed);
 }
});
test('莫名其妙的收录、未发现先解答与假回旗不会读入',()=>{
 for(const extra of [{sites:['not_a_site']},{sites:['veil','veil']},{solved:['white']},{sawChaser:1},{sight:'white'},{bounty:'ok'}]){
  const {c}=beginning();Object.assign(c.tide,extra);assert.equal(validTide(c),false);assert.throws(()=>reload(c));
 }
});
function visit(v,key,x=-68,z=0){
 const p=baySites.find(t=>t.key===key);
 Object.assign(v.lead,{x:p.x+x,z:p.z+z,speed:0});
 v.n.anchor='down';v.n.time+=1;v.n.job=null;
 scanCoves(v);assert.ok(v.c.tide.sites.includes(key),key);
}
test('白鲸湾 12 处逐点核对，水深单先于盐票、夜观星台、喷泉时相、桥孔方向均实际限制',()=>{
 const v=new Convoy(beginning().c);v.weather='';v.cloud=null;
 for(const p of baySites)visit(v,p.key);
 assert.equal(v.c.tide.sites.length,12);
 visit(v,'salt');assert.match(coveAct(v,'salt').hint,/水深单/);
 for(const key of ['station','salt','wreck','veil','belfry']){
  visit(v,key);assert.ok(coveAct(v,key).body);assert.equal(coveAct(v,key),null);
 }
 visit(v,'arch',110);assert.match(coveAct(v,'arch').hint,/西南/);
 visit(v,'arch',-89,80);assert.ok(coveAct(v,'arch').body);
 visit(v,'blow');v.n.time=8.4*11+5;assert.match(coveAct(v,'blow').hint,/潮|白水/);
 v.n.time=8.4*12+1;assert.ok(coveAct(v,'blow').body);
 visit(v,'dome');let dark,day;
 for(let s=0;s<5400;s+=90){v.n.time=s;if(coveOffer(v)?.hint)day=s;else dark=s}
 assert.ok(day>=0&&dark>=0);v.n.time=day;assert.ok(coveAct(v,'dome').hint);
 v.n.time=dark;assert.ok(coveAct(v,'dome').body);
 assert.equal(v.c.tide.solved.length,8);
});
