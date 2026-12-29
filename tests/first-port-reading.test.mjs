import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {startCareer,newCampaign,actStory,currentScene} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {MAX_FLEET,addShip,deposit} from '../src/game/company.js';
import {sail} from '../src/game/calendar.js';
import {validatePack} from '../src/game/story.js';
import {cutscene,logbook,encounter} from '../src/ui/chronicle.js';
import {handbook} from '../src/ui/handbook.js';
import {harbor,top} from '../src/ui/harbor.js';
import {portMeeting,receiptCard,journeyAction,taskPin,journeyCard} from '../src/ui/journey.js';

const pack=JSON.parse(readFileSync(new URL('../src/story/lowtide.json',import.meta.url)));
const start=()=>startCareer({pack,seed:42});
const page=c=>cutscene({c,pack});
const last=c=>{c.story.index=currentScene(c,pack).lines.length-1};
function choose(c,index){
 last(c);
 assert.equal(actStory(c,pack,index),'');
}

test('首航各阶段按键表保留保向、换舷与起锚，已跳过、旧档和练习场无纸船讲解',()=>{
 const c=start(),nav=new Convoy(c);
 for(const lesson of ['letter','sight','wind','weigh','sail','cruise','lift','skip','done']){
  c.firstRun.lesson=lesson;
  const text=handbook({c,nav},'start');
  for(const action of ['保向','迎风换舷','起锚'])assert.ok(text.includes(action));
  assert.doesNotMatch(text,/纸船换舷|收起纸船|按 K 换到/);
 }
 c.firstRun.lesson='wind';
 const finished=handbook({c,nav:{practice:{done:true}}},'start');
 assert.match(finished,/迎风换舷/);
 assert.doesNotMatch(finished,/纸船换舷|按 K 换到/);
 for(const state of [{drill:true},{review:true},null])
  assert.doesNotMatch(handbook({c,nav:state},'start'),/纸船换舷/);
 delete c.firstRun;
 assert.doesNotMatch(handbook({c,nav},'start'),/纸船换舷/);
});

test('首靠留记不指向未开放的勘探，首笔回执介绍阿玛拉且见面只打开档案',()=>{
 const c=start();
 new Convoy(c);
 c.seed=2;
 assert.equal(sail(c,1,'normal',{cleared:true}),'');
 assert.ok(c.seen.gyro);
 assert.match(c.voyage.benefits.join(''),/已记下「陀螺型」的位置/);
 assert.doesNotMatch(c.voyage.benefits.join(''),/重返|勘探/);
 c.cruise.underway=false;
 c.cruise.receipt={at:1,day:c.day,item:'grain',n:1,value:72};
 assert.equal(portMeeting(c).key,'ember');
 const html=receiptCard({c});
 assert.match(html,/阿玛拉把小麦运了回来.*journey:meet:ember.*见阿玛拉/s);
 assert.doesNotMatch(html,/码头相约|饭桌上空着的椅子/);
 const before=structuredClone(c);
 let profile;
 journeyAction({c,show:(kind,args)=>{profile=[kind,args.key]}},'meet','ember');
 assert.deepEqual(profile,['profile','ember']);
 assert.deepEqual(c,before);
 c.encounter={kind:'wild',type:'gyro'};
 assert.match(encounter({c}),/adopt:wait.*大船台 · 航次 1 \/ 3 · 已靠港 2 \/ 3 · 重访免费/s);
 assert.doesNotMatch(encounter({c}),/海事 → 远洋勘探/);
});

test('海葬时间、银铢归属和异港提示，旧档仍能回读当时的原句',()=>{
 assert.deepEqual(validatePack(pack),[]);
 const c=newCampaign({pack,seed:42});
 c.at=1;c.day=37;
 assert.match(page(c),/白鲸湾 · 海葬那天/);
 assert.doesNotMatch(page(c),/赤炉港　·　第 37 天/);
 choose(c,0);
 assert.match(page(c),/白鲸湾 · 海葬后第三天/);
 choose(c,0);
 assert.match(page(c),/把这枚银铢揣好/);
 last(c);
 assert.doesNotMatch(page(c),/麦粮订单|靠泊赤炉港|白昼 · 赤炉港船台|迟雁/);
 c.at=0;
 assert.match(page(c),/白昼 · 赤炉港船台/);
 c.at=1;
 choose(c,0);
 assert.equal(c.story.at,'dock');
 assert.ok(c.story.letters.includes('one'));
 c.story.history[0].lines[0][1]='旧档留存的原句';
 assert.match(logbook({pack,c,memory:0,tab:{log:'story'}}),/送别了把你带大的姐姐.*<details.*重读原文.*旧档留存的原句/s);
});

test('船台姓名等到本人说出才揭示，交割两个选择均与真实发船或折料相符',()=>{
 const c=start();
 c.at=1;
 choose(c,1);choose(c,1);choose(c,0);
 c.story.index=2;
 assert.match(page(c),/戴铜护目镜的女人.*差一枚/s);
 assert.doesNotMatch(page(c),/迟雁|另一个林见潮/);
 choose(c,1);
 assert.doesNotMatch(logbook({pack,c,memory:3,tab:{log:'story'}}),/迟雁/);
 assert.doesNotMatch(page(c),/迟雁/);
 c.story.index=1;
 assert.match(page(c),/叫我迟雁吧/);
 last(c);
 for(const i of [0,1]){
  const fresh=structuredClone(c);
  assert.match(page(fresh),/白昼加入主队/);
  choose(fresh,i);
  assert.ok(fresh.fleet.includes(fresh.ships.find(s=>s.type==='dawn').id));
  const repeat=structuredClone(c);
  addShip(repeat,'dawn','旧约馈赠',{channel:'story'});
  const {cores,steel}=repeat;
  assert.match(page(repeat),/改领 2 只机芯和 7 份钢材/);
  choose(repeat,i);
  assert.equal(repeat.cores,cores+2);
  assert.equal(repeat.steel,steel+7);
 }
 for(let i=c.fleet.length;i<MAX_FLEET;i++)addShip(c,'kite','船台建造');
 assert.match(page(c),/白昼编入预备队/);
 choose(c,0);
 const reserved=c.ships.find(v=>v.type==='dawn');
 assert.ok(reserved&&!c.fleet.includes(reserved.id));
});

test('任务入口 · 港内常显，跳过与跳至选择独立，海上不能切剧情或交货',()=>{
 const c=start(),a={c,pack,page:'port',options:{},show(kind,arg){this.modal={kind,arg}}};
 journeyAction(a,'tasks');
 assert.doesNotMatch(journeyCard(a),/undefined|journey:plot:/);
 const convoy=new Convoy(c);
 c.cruise.guide=true;
 for(const fullHUD of [true,false]){
  a.options.fullHUD=fullHUD;
  assert.ok(top(a).includes(taskPin()));
  assert.equal(top(a).match(/journey:tasks/g).length,1);
  assert.match(harbor(a),/class="portMate".*方小满.*class="portIdentity".*class="dockPins/s);
 }
 const snapshot=JSON.stringify(c.story);
 assert.match(page(c),/skipScene.*跳过剧情.*read:999.*跳至选择/s);
 journeyAction(a,'tasks');
 assert.equal(a.modal.arg.book,true);
 c.contracts.push({id:4,at:6,k:'grain',left:3,due:9});
 const book=journeyCard(a);
 assert.match(book,/主线.*继续剧情.*商约.*外港.*麦粮.*还差 3 箱.*第 9 天到期.*核对商约.*首航手记/s);
 assert.equal(JSON.stringify(c.story),snapshot);
 a.nav={convoy,goal:()=>null,lead:convoy.lead};
 const sea=journeyCard(a);
 assert.match(sea,/主线.*还差 3 箱/s);
 assert.doesNotMatch(sea,/继续剧情|核对商约/);
 c.story.done=true;
 c.cruise.receipt={item:'grain',n:1,value:200};
 const finished=journeyCard(a);
 assert.doesNotMatch(finished,/主线|journey:read|journey:plot/);
 assert.match(finished,/首航手记　·　已成交/);
});

test('首航装卸 · 确认卖货仍由原报价结算一次，生成成交回执',()=>{
 const c=start();
 new Convoy(c);
 c.at=1;
 Object.assign(c.cruise,{underway:false,collected:[0]});
 const a={c,show(kind,arg){this.modal={kind,arg}},render(){},run(commit,msg,done){
  assert.equal(commit(),'');done();
 }};
 deposit(c.cargo,'grain',3,0);
 journeyAction(a,'quote');
 assert.equal(a.modal.kind,'firstSale');
 const credits=c.credits,value=a.modal.arg.value;
 journeyAction(a,'sell');
 assert.equal(a.modal.kind,'receipt');
 assert.equal(c.cruise.receipt.n,3);
 journeyAction(a,'sell');
 assert.equal(c.credits,credits+value);
});
