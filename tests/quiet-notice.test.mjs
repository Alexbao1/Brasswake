import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,newCampaign} from '../src/game/campaign.js';
import {captainLead} from '../src/game/captainLeads.js';
import {CAPTAINS} from '../src/game/captains.js';
import {Convoy} from '../src/game/voyage.js';
import {drive,warpOff,orderLaunch} from '../src/game/pilot.js';
import {setAnchor,mooringError,workAnchor} from '../src/game/roadstead.js';
import {beginPatch,patchQuote} from '../src/game/fieldRepair.js';
import {batteryBlock,practiceVolley,practiceVolleyAt,readyDeck} from '../src/game/watchDeck.js';
import {hiddenSky} from '../src/game/almanac.js';
import {seaEvents} from '../src/game/lookout.js';
import {scoutBrief} from '../src/game/scoutBrief.js';
import {sail} from '../src/game/calendar.js';
import {legInfo} from '../src/game/routes.js';
import {yardGoal,YARD} from '../src/game/yardAccess.js';
import {xy} from '../src/math.js';

function quiet(line){
 assert.ok(line.length>0&&line.length<=36,line);
 assert.doesNotMatch(line,/请|先按|等船|按 [A-Z]|再按|可以|点击|手册|然后|看看|建议|试试|undefined|NaN/);
}
test('船长名册只列相遇进度与行动，不重复教操船',()=>{
 const c=newCampaign();
 for(const [k,p] of Object.entries(CAPTAINS)){
  if(!p.rare)continue;
  const h=captainLead(c,k);
  assert.ok(h.target||h.action);
  quiet(h.title);
  if(h.progress)quiet(h.progress);
  assert.doesNotMatch(h.progress||'',/再决定|按便笺|空返不计/);
 }
 assert.match(captainLead(c,'winter').progress,/实交 0 \/ 4 趟/);
 assert.equal(captainLead(c,'kestrel').target,'e0');
});
test('抛锚与带缆只报状态和船速上限，拒绝抛锚不改变原船令',()=>{
 const v=new Convoy(startCareer({lead:'freight'})),{c,n,lead}=v;
 n.anchor='up';n.gear=1;lead.speed=1.66;
 const held=structuredClone(n);
 const warning=setAnchor(n,true);quiet(warning);
 assert.match(warning,/抛锚 ≤ 3\.2 节/);assert.deepEqual(n,held);
 assert.equal(mooringError(c,c.at),'未抛锚');
 lead.speed=1.65;assert.equal(setAnchor(n,true),'');assert.equal(n.anchor,'drop');
 assert.equal(mooringError(c,c.at),'抛锚中');
 workAnchor(n,3);assert.equal(n.anchor,'down');assert.match(mooringError(c,c.at),/未停稳/);
 lead.speed=0;assert.equal(mooringError(c,c.at),'');
 assert.equal(drive(n,1),'未起锚');assert.equal(n.gear,0);
});
test('小艇与拖离的阈值分开，不替玩家收帆',()=>{
 const v=new Convoy(startCareer({lead:'freight'})),{n,lead}=v;
 n.anchor='up';n.gear=1;lead.speed=2.51;
 assert.equal(lead.drive,'sail');
 const launch=orderLaunch(v),warp=warpOff(n,v.info[0]);
 quiet(launch);quiet(warp);assert.match(launch,/4\.8 节/);assert.match(warp,/0\.8 节/);
 assert.equal(n.gear,1);assert.ok(!n.launch&&!lead.warp);
 n.job={kind:'lift'};assert.equal(orderLaunch(v),'甲板作业中');assert.equal(warpOff(n),'甲板作业中');
});
test('抢修保留费用、取消条件和工期，余额不足无扣款',()=>{
 const v=new Convoy(newCampaign()),{c,n}=v;
 n.anchor='down';n.gear=0;n.lines=false;v.lead.speed=0;
 v.vessels[0].health=.4;c.credits=0;
 const refused=beginPatch(v);assert.match(refused,/还差 .*银铢/);assert.equal(c.credits,0);assert.ok(!n.patch);
 c.credits=15000;
 const q=patchQuote(v);assert.ok(q.enabled);assert.match(q.hint,/秒.*完工付 .*银铢.*起锚取消 · 免费/);
 assert.equal(beginPatch(v),'');assert.ok(n.patch);assert.equal(c.credits,15000);
 assert.equal(setAnchor(n,false),'');assert.ok(!n.patch);assert.equal(c.credits,15000);
});
test('试炮保留装填余秒，封炮及拒射不占用另一舷',()=>{
 const v=new Convoy(newCampaign()),{n}=v;
 n.deck=readyDeck(v);n.deck.port=2.71;n.deck.star=0;
 const save=structuredClone(n.deck),error=practiceVolley(v,-1).error;
 quiet(error);assert.match(error,/3 秒/);assert.deepEqual(n.deck,save);
 n.job={kind:'lift'};assert.equal(practiceVolleyAt(v,xy(v.lead,0,160)).error,'甲板作业中');
 assert.deepEqual(n.deck,save);
 for(const device of ['ray','nautilus']){
  const s={n:{deck:{active:5}},info:[{trait:{device}}]};
  const notice=batteryBlock(s);quiet(notice);assert.match(notice,/封炮/);
 }
});
test('航费失败显示精确差额与免费返航，船台资格按真实航次及港数',()=>{
 const c=startCareer({lead:'freight'});new Convoy(c);
 assert.equal(yardGoal(c,YARD.sail),'需首靠外港');
 const leg=legInfo(c,c.at,1,c.fleet,'normal');c.credits=leg.cost-3;
 const before=structuredClone(c),msg=sail(c,1);quiet(msg);
 assert.match(msg,/还差 3 银铢.*白鲸湾免费返航/);assert.deepEqual(c,before);
 c.visited=[0,1,0];c.trips=2;
 assert.equal(yardGoal(c,YARD.steam),'');assert.match(yardGoal(c,YARD.offshore),/航次 2 \/ 3.*已靠港 2 \/ 3/);
 c.trips++;c.visited.push(2);assert.equal(yardGoal(c,YARD.offshore),'');
});
test('遮天、流带和敌舰警报仅含可观察状态与风险',()=>{
 for(const line of [hiddenSky('fog'),hiddenSky('wind'),hiddenSky('',{masked:true}),hiddenSky(''),...Object.values(seaEvents).map(x=>x.text)])quiet(line);
 const c=newCampaign(),notice=scoutBrief(c,{types:['freight','swift'],mission:-1});
 quiet(notice.tip);assert.match(notice.tip,/诱饵/);assert.equal(scoutBrief(c,{}).tip,'');
});
