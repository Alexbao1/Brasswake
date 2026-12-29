import test from 'node:test';
import assert from 'node:assert/strict';
import {scoutBrief} from '../src/game/scoutBrief.js';
import {newCampaign} from '../src/game/campaign.js';
import {addShip,group} from '../src/game/company.js';
import {HULLS,TYPES,vessel} from '../src/game/hulls.js';
import {raiders,targetOf,launchFleet} from '../src/game/voyage.js';
import {PATROLS} from '../src/game/patrols.js';
import {FOUNDERS} from '../src/game/founder.js';

const fleet=(...types)=>{
 const ships=types.map((t,i)=>vessel(t,i+1));
 return {ships,fleet:ships.map(v=>v.id)};
};
const freeze=o=>{
 if(o&&typeof o==='object'&&!Object.isFrozen(o)){
  Object.freeze(o);Object.values(o).forEach(freeze);
 }
 return o;
};
function check(q){
 assert.deepEqual(Object.keys(q).sort(),['fleet','level','tip']);
 for(const k of Object.keys(q))assert.ok(typeof q[k]==='string'&&(q[k].trim()||k==='tip'&&q.level==='敌情未明'));
 assert.ok([...q.tip].length<=38,q.tip);
 assert.doesNotMatch(q.tip+q.level,/必胜|稳赚|胜率|%|必须抢|抢横位|必败/);
}

test('瞭望简报 · 直接掌舵的两舰区分六支巡逻队，护旗任务取 mission 而非海图编号',()=>{
 // The "quick" menu explicitly supplies an empty founder configuration.
 const c=newCampaign({seed:84230,lead:'kite',founder:{}});launchFleet(c);
 assert.deepEqual(group(c).map(v=>v.type),['kite','swift']);
 const p=targetOf(c,'e4'),before=structuredClone(c),contact=structuredClone(p);
 assert.equal(p.id,4);assert.equal(p.mission,2);
 const q=scoutBrief(c,p);
 assert.equal(q.level,'险战');
 assert.doesNotMatch(q.tip,/绕行/);assert.match(q.tip,/舷炮/);assert.match(q.tip,/旗舰/);
 assert.ok(q.tip.includes(String(PATROLS[p.mission].limit)));
 assert.equal(q.fleet,'执政官型、盐刺型、蜂房型、王冠型、鲸歌型');
 const live=raiders.map(({key})=>scoutBrief(c,targetOf(c,key)));
 live.forEach(check);
 assert.deepEqual(live.map(q=>q.level),['小股私掠船','小股私掠船','险战','险战','险战','险战']);
 assert.deepEqual(live[0],live[1]);assert.deepEqual(live[2],live[3]);
 assert.match(live[0].tip,/诱饵/);assert.match(live[2].tip,/蝠鲼艏炮/);
 assert.match(live[2].tip,/织女型领舰/);assert.match(live[5].tip,/贯星艏炮/);
 assert.match(live[5].fleet,/执政官型×2/);
 for(const [i,r] of raiders.entries())for(const k of r.types)assert.ok(live[i].fleet.includes(HULLS[k].name));
 assert.deepEqual(c,before);assert.deepEqual(p,contact);
 assert.deepEqual(scoutBrief(freeze(before),freeze(contact)),q);
});

test('瞭望简报 · 所有新档旗舰与旧三舰压力夹具都能预警围灯舰群',()=>{
 for(const seed of [82391,84230,89134,96490]){
  const previous=newCampaign({seed});
  assert.deepEqual(group(previous).map(v=>v.type),['kite','swift','winch']);
  for(const c of [previous,...FOUNDERS.map(lead=>newCampaign({seed,lead,founder:{}}))]){
   const q=scoutBrief(c,raiders[4]);
   check(q);assert.equal(q.level,'险战');assert.match(q.tip,/重舰舷炮.*护住旗舰 145 秒/);
  }
 }
});

test('瞭望简报 · 库存舰不虚增战力，调入主队、被击伤及修复后立即更新',()=>{
 const c=newCampaign(),p=raiders[4],first=scoutBrief(c,p);
 const added=['regent','crown','manta','heron','bastion','dock','lance','hive']
  .map(k=>addShip(c,k,'海试',{join:false}));
 assert.deepEqual(scoutBrief(c,p),first);
 c.fleet=added.slice(0,6).map(v=>v.id);
 assert.equal(scoutBrief(c,p).level,'可周旋');
 c.fleet=added.map(v=>v.id);
 const healthy=scoutBrief(c,p);
 assert.equal(healthy.level,'我方占优');
 assert.equal(scoutBrief(c,raiders[5]).level,'强敌');
 assert.doesNotMatch(healthy.tip,/建议绕行/);
 added[0].health=.26;
 const hurt=scoutBrief(c,p);
 assert.match(hurt.tip,/旗舰重创/);assert.equal(hurt.level,'强敌');
 for(const v of added)v.health=.15;
 const wrecked=scoutBrief(c,p);
 check(wrecked);assert.equal(wrecked.level,'险战');
 for(const v of added)v.health=1;
 assert.deepEqual(scoutBrief(c,p),healthy);
});

test('瞭望简报 · 同数量不同舰型、相同舰型不同数量，风险和建议随实际编成变化',()=>{
 const c=newCampaign();
 const light={id:4,mission:0,types:['swift','freight']};
 const heavy={...light,types:['regent','crown']};
 assert.equal(scoutBrief(c,light).level,'小股私掠船');
 assert.notEqual(scoutBrief(c,heavy).level,scoutBrief(c,light).level);
 assert.match(scoutBrief(c,heavy).tip,/分层齐射/);
 const patrol=n=>scoutBrief(c,{...light,types:Array(n).fill('kite')});
 assert.equal(patrol(2).fleet,'鸢尾型×2');assert.equal(patrol(5).level,'险战');
 assert.notEqual(patrol(2).level,patrol(5).level);
 const lean=fleet(...Array(8).fill('freight'));
 assert.equal(scoutBrief(lean,raiders[4]).level,'险战');
});

test('瞭望简报 · 所有现有舰型都可参与比较，短句有界，陌生编成不假报安全',()=>{
 const c=newCampaign();
 for(const v of group(c))v.health=.2;
 for(const type of TYPES){
  for(const p of raiders){
   check(scoutBrief(fleet(type),p));
   check(scoutBrief(c,{...p,types:[type]}));
  }
 }
 for(const p of [null,{}, {types:[]},{types:['swift','missing']},{types:['constructor']}]){
  const q=scoutBrief(c,p);check(q);assert.equal(q.level,'敌情未明');
 }
});
