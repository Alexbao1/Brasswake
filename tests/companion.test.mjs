import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkCruise} from '../src/game/voyage.js';
import {justPaid,mateOnPaper,openingMemory} from '../src/game/companion.js';
import {crewLine} from '../src/game/crewVoices.js';
import {CAPTAINS} from '../src/game/captains.js';
import {helmKeys,driveOf} from '../src/game/propulsion.js';
import {aside,notebook} from '../src/ui/companion.js';
import {cueLine} from '../src/ui/lessonLight.js';
import {Convoy,caches,toggleAnchor,startSalvage,brake,drive,radius} from '../src/game/voyage.js';
import {journeyCard,journeyAction,arrivalChoices,harborCourse} from '../src/ui/journey.js';
import {emptyArrival} from '../src/game/journey.js';
import {deposit,take} from '../src/game/company.js';
import {sailTo} from '../src/game/voyage.js';
import {newCampaign} from '../src/game/campaign.js';
import {direction,angle,D,dist} from '../src/math.js';
import {still} from '../src/game/roadstead.js';
import {mateAtSea} from '../src/game/companion.js';
import {coastRange} from '../src/ui/seaWatch.js';
function reach(lead,wait) {
 const c=newCampaign({lead,founder:{},seed:42}),v=new Convoy(c),{n,lead:p}=v,g=caches[0];
 let last,until=0,tap=0,key='',used=[];
 for(let i=0;i<1900;i++){
  const d=dist(g,p),near=d<=radius(g)?'c0':'',turn=angle(direction(p,g)-p.h)/D;
  const q=mateAtSea(c,{target:g.key,urgent:v.bank||v.obstructed||v.suction>.047||v.contact,near,still:still(n)&&n.anchor==='down',anchor:n.anchor,auto:false,range:d,turn,coast:d<300?coastRange({convoy:v,lead:p}):0});
  if((q?.id||'')!==last){
   last=q?.id||'';key=q?.cue?.key||'';until=n.time+wait;

  }
  if(key&&n.time>=until){
   used.push(key);
   if(key==='Z')toggleAnchor(n);if(key==='W')drive(n,n.gear+1);if(key==='X')brake(n);
   if(key==='F'){const err=startSalvage(c,0);if(err)throw Error(err)}
   if(key==='A'||key==='D')tap=(key==='A'?-1:1)*1;
   until=n.time+(tap?1.4:15);
  }
  v.advance(.12,1,Math.sign(tap));if(tap)tap=Math.sign(tap)*Math.max(0,Math.abs(tap)-.12);
  if(n.collected.includes(0)||d>550||v.forced!=null||n.report)break;
 }
 return {lead,wait,at:n.time.toFixed(1),success:n.collected.includes(0),stopped:Math.round(dist(g,p)),impacts:n.impacts,keys:used.join('')}
}

test('首航 · 仅根据卡片提示给舵和动力，四种开局船和四种反应延迟都能手动打捞',()=>{
 for(const lead of ['kite','swift','freight','winch'])for(const delay of [.3,1.2,2.5,4]){
  const r=reach(lead,delay),label=JSON.stringify(r);
  assert.equal(r.success,true,label);
  assert.equal(r.impacts,0,label);
  assert.ok(r.stopped<=84,label);
  assert.match(r.keys,/^ZW[ADW]*XZF$/,label);
 }
});
const start=(lead='kite')=>new Convoy(newCampaign({lead,founder:{}}));
const first={target:'c0',auto:false,anchor:'down',range:453,near:'p0',still:true};
test('小满 · 讲话与操作分开，船还没动时不催打舵，有险情、红旗报告、靠岸练习时让位',()=>{
 const {c,n}=start(),snapshot=JSON.stringify(c);
 const q=mateAtSea(c,first);
 assert.equal(q.id,'start');assert.equal(q.cue.key,'Z');
 assert.doesNotMatch(q.text,/[A-Z]/);
 assert.ok(aside(q).includes('mate-start'));
 assert.match(cueLine(q,true),/nav:light/);
 assert.equal(mateAtSea(c,{...first,urgent:true}),null);
 assert.match(mateOnPaper(c,'chat').text,/墨/);
 assert.doesNotMatch(notebook({c}),/两碗|吃面|姐姐|海葬/);
 assert.equal(JSON.stringify(c),snapshot);
 n.report={id:0};assert.equal(mateAtSea(c,first),null);delete n.report;
 n.approach={stage:'helm'};assert.equal(mateAtSea(c,first),null);n.approach=null;
 n.guide=false;assert.equal(mateAtSea(c,first),null);
 n.guide=true;n.lessonLight=false;
 assert.equal(checkCruise(c),true);
 assert.equal(mateAtSea(c,first).cue.key,'Z');
 n.lessonLight=[];assert.equal(checkCruise(c),false);
});
test('小满 · 六种动力分别提示；带帆船的机动旗舰另有逆风说明',()=>{
 for(const [drive,type,motor] of [['sail','kite',0],['paddle','swift',1],['twin','kite',1],['screw','winch',1],['living','dawn',0],['vector','gyro',0]]){
  const {c,n}=start();
  const v=c.ships[0];v.type=type;v.fit[1]=motor;
  n.fleet[0].drive=driveOf(v);assert.equal(n.fleet[0].drive,drive);
  const k=mateAtSea(c,{...first,anchor:'weigh'});
  assert.equal(k.cue.key,'W');assert.equal(k.cue.label,helmKeys(drive).more);
  const answer=mateOnPaper(c,'wind');
  assert.ok(!answer.text.includes('按 W'));assert.ok(answer.cue.label.includes('K'));
  assert.ok(answer.cue.label.includes(helmKeys(drive).more));
  if(drive!=='sail'){
   c.fleet.length=1;assert.ok(!mateOnPaper(c,'wind').cue.label.includes('K'));
  }
 }
});
test('对话不会编造剧情信件，改名只作为文字插入，结账后的闲聊不会持续到下一趟',()=>{
 const {c,n}=start();
 c.story={at:'burial',done:false,index:0};
 assert.ok(openingMemory(c));
 c.ships[0].name='海<灯>&麦';
 const modal={kind:'journey',arg:{topic:'ship'}},a={c,modal};
 assert.match(notebook(a),/海&lt;灯&gt;&amp;麦/);
 assert.match(notebook(a),/鸢尾型/);
 modal.arg.topic='memory';assert.doesNotMatch(notebook(a),/那封信|读序章|data-act="story"/);
 n.underway=false;assert.match(notebook(a),/data-act="story"/);
 c.story.index=1;assert.equal(openingMemory(c),false);
 c.at=1;n.receipt={at:1,item:'grain',n:12,value:545,day:c.day};
 assert.equal(justPaid(c),n.receipt);assert.equal(mateOnPaper(c,'chat').id,'paid');
 n.underway=true;assert.equal(justPaid(c),null);n.underway=false;c.day++;
 assert.equal(justPaid(c),null);
});
test('回令 · 二十位船长各有语气，档案对白和当班话不串用，战斗时不重复报口令',()=>{
 const voices=new Set(),posts=new Set();
 for(const [key,p] of Object.entries(CAPTAINS)){
  const hello=crewLine(key,'port');assert.ok(hello);assert.notEqual(hello,p.story?.line);posts.add(hello);
  const list=['guard','strike','rear','focus','crossing','yield'].map(k=>crewLine(key,k));
  assert.equal(new Set(list).size,6);
  for(const line of list){assert.ok(line?.length<=15,line);assert.doesNotMatch(line,/令收到|[A-Z]|展帆抢出/)}
  voices.add(list.join(''));
 }
 assert.equal(posts.size,20);assert.equal(voices.size,20);
 assert.equal(crewLine('toString','yield'),crewLine('','yield'));
 assert.equal(crewLine('maeve','constructor'),'');
});

test('小满 · 闲聊只看当日的记录和船上的现货，不提前宣布打捞数、灯名或报酬',()=>{
 const {c,n}=start(),answer=()=>mateOnPaper(c,'peek');
 assert.equal(answer().id,'peek');
 deposit(c.cargo,'grain',5);n.job={kind:'lift',id:0};
 assert.equal(answer().id,'ink');
 n.job=null;assert.match(answer().text,/5 箱/);
 take(c.cargo,'grain',5);deposit(c.cargo,'wood',3);assert.match(answer().text,/密木，3 箱/);
 n.survey.lights={0:c.day};
 const copy=JSON.stringify(c);
 assert.match(answer().text,/归帆灯/);assert.doesNotMatch(answer().text,/百结灯/);
 assert.equal(JSON.stringify(c),copy);
 c.day++;assert.doesNotMatch(answer().text,/归帆灯/);
 c.memories=[{day:c.day}];assert.equal(answer().id,'roll');
 c.day++;take(c.cargo,'wood',3);c.trips++;assert.equal(answer().id,'patch');
});
test('首航 · 空舱抵达后，只能返回见过的货箱，打捞完不再指路，港内不会被上次靠泊练习锁住',()=>{
 const {c,n}=start(),a={c};
 assert.ok(n.survey.finds.includes(0));c.at=1;c.trips=1;n.underway=false;
 assert.equal(emptyArrival(c),'recover');
 n.approach={stage:'helm',port:1};
 assert.equal(harborCourse(c).key,'journey:open');
 assert.doesNotMatch(arrivalChoices(a,{to:1}),/去市集卖货/);
 assert.match(journeyCard(a),/journey:plot:c0/);
 n.survey.finds=[];assert.equal(emptyArrival(c),'empty');
 assert.doesNotMatch(journeyCard(a),/journey:plot:c0/);assert.match(journeyCard(a),/loadCargo/);
 n.survey.finds=[0];n.collected=[0];assert.equal(emptyArrival(c),'empty');
 deposit(c.cargo,'wood',1);assert.equal(emptyArrival(c),'');
 assert.match(journeyCard(a),/go:market:spot/);
 take(c.cargo,'wood',1);n.collected=[];
 let dest;
 a.castOff=()=>{const v=new Convoy(c);a.nav={lead:v.lead,plot(q){dest=q.key;assert.ok(sailTo(n,q))},goal:()=>dest&&caches[0]}};
 journeyAction(a,'plot','c0');assert.equal(dest,'c0');assert.equal(n.going,'c0');
 assert.equal(emptyArrival(c),'');assert.equal(c.cruise.receipt,undefined);
});
test('首航 · 看瞭望报告、打捞与手动靠泊期间，聊天不改航线或提前放锚',()=>{
 const {c,n,lead}=start(),a={c,nav:{goal:()=>caches[0],lead}};
 for(const key of ['job','report','approach']){
  n[key]={};const copy=JSON.stringify(c);
  assert.doesNotMatch(journeyCard(a),/journey:plot:/);
  journeyAction(a,'plot','p1');assert.equal(JSON.stringify(c),copy);
  n[key]=null;
 }
});

test('接战不会说成无损练习，交了一部分订单时小满只报本次交付的箱数',()=>{
 const {n,c}=start();
 const near={near:'e0',target:'e0',auto:false,anchor:'up'};
 const before=mateAtSea(c,near);
 assert.match(before.text,/修船/);assert.match(before.cue.label,/F 带指引开战/);assert.doesNotMatch(before.cue.label,/练习/);
 n.lessonUsed=true;
 assert.doesNotMatch(mateAtSea(c,near).cue.label,/指引|练习|H/);
 c.at=1;n.underway=false;n.receipt={source:'contract',at:1,item:'grain',n:1,value:72,day:c.day};
 const line=mateOnPaper(c).text;
 assert.match(line,/1 箱/);assert.doesNotMatch(line,/齐了|全部/);
});

test('小满 · 停船后顶风先展一档帆再换舷，动力旗舰要顾及同行帆船',()=>{
 const {c,n,lead}=start();n.sailed=200;n.gear=0;lead.speed=0;
 const args={...first,anchor:'up',still:false,near:'',headwind:true};
 let q=mateAtSea(c,args);assert.equal(q.cue.key,'W');assert.match(q.cue.label,/K/);
 assert.match(q.text,/船头/);assert.doesNotMatch(q.text,/风来了/);
 lead.drive='paddle';q=mateAtSea(c,args);
 assert.ok(q.text.includes('帆船')&&q.cue.label.includes('加轮速'));
 n.gear=1;assert.equal(mateAtSea(c,args),null);
});

test('首航 · 关提示后从港口或海上定向不恢复引导，只能在手记中主动恢复',()=>{
 const {c,n,lead}=start();
 const a={c,modal:{kind:'journey',arg:{}},persist(){},say(){},back(){},renderModal(){}};
 journeyAction(a,'toggle');
 assert.equal(n.guide,false);
 assert.doesNotMatch(journeyCard(a),/journey:toggle/);
 journeyAction(a,'toggle');
 assert.equal(n.guide,false);
 let target;
 a.nav={n,lead,goal:()=>null,plot(q){target=q.key}};
 journeyAction(a,'plot','c0');
 assert.equal(target,'c0');
 assert.equal(n.guide,false);
 assert.equal(mateAtSea(c,first),null);
 const nav=a.nav;
 a.nav=null;a.castOff=()=>{a.nav=nav};
 target=null;journeyAction(a,'plot','c0');
 assert.equal(target,'c0');assert.equal(n.guide,false);
 // A missing target must not reveal a first-patrol tip by enabling guidance.
 journeyAction(a,'plot','e0');assert.equal(n.guide,false);
 journeyAction(a,'book');
 assert.match(journeyCard(a),/journey:toggle/);
 assert.equal(n.guide,false);
 journeyAction(a,'toggle');assert.equal(n.guide,true);
 n.guide=false;n.receipt={at:1,day:1,item:'grain',n:1,value:10};
 journeyAction(a,'toggle');assert.equal(n.guide,false);
});
