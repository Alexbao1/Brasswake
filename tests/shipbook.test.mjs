import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerFleetPack,HULLS,TYPES,stats,vessel,gunLayout} from '../src/game/hulls.js';
import {FAMILIES,TRAITS} from '../src/game/registry.js';
import {NOTES} from '../src/game/notes.js';
import {addShip,commission,roster,repaint,has,ship} from '../src/game/company.js';
import {scheduleRoute,pauseRoute,recall,legInfo} from '../src/game/routes.js';
import {advanceDay} from '../src/game/calendar.js';
import {POOLS,rotation,NESTS,PERMITS,PRIZE_PORTS,AWARDS} from '../src/game/collection.js';
import {newCampaign,validateState,sortie,settle,currentScene,actStory} from '../src/game/campaign.js';
import {order,createBattle,step,replay} from '../src/sim/battle.js';
import {makeShip} from '../src/view/ships.js';

const testShip={id:'quay',frame:'kite',role:'海关接驳舰',name:'袖珍码头',first:'九鹭',family:'东岸试验厂',
 device:'freight',jobs:['airFreight','coldChain'],paint:3,spec:{cargo:89,speed:12.4,rank:1,price:3000},
 access:{source:'yard'},note:'青鸟把一整个码头带去了海上。'};
const pack={id:'eastquay',designs:[testShip]};
const story={id:'book',start:'one',nodes:{one:{title:'冰',lines:['药船快赶不上了。'],choices:[
 {label:'请他们上船',if:{jobs:['coldChain']},ending:'heal'},{label:'点狼烟',ending:'signal'}]}},
 endings:{heal:{title:'好起来了'},signal:{title:'春天未到'}}};
const copy=x=>JSON.parse(JSON.stringify(x));
test('扩展包 · 无效条目不会留下半本舰册、重复舰型或无效出处',()=>{
 const before=[TYPES.length,FAMILIES.length,POOLS.yard.length];
 for(const overrides of [{id:'kite'},{id:'constructor'},{frame:'ghost'},{device:'dock'},{jobs:['none']},
  {access:{source:'prize',port:62}},{access:{source:'wild'}},{spec:{guns:30}},{spec:{reload:0}}]){
  const invalid={...testShip,id:'other',...overrides};
  assert.throws(()=>registerFleetPack({...pack,designs:[testShip,invalid]}));
  assert.deepEqual([TYPES.length,FAMILIES.length,POOLS.yard.length],before);
  assert.equal(HULLS.quay,undefined);
 }
});
test('扩展包 · 已有收藏奖励、旧档稳定，外加舰型入籍、商运、故事、战斗、重播和读档独立联通',()=>{
 const c=newCampaign({bonus:true,pack:story});
 const old=newCampaign();
 for(const k of TYPES)if(!old.collection.includes(k))addShip(old,k,'旧册',{join:false});
 const pre=copy(old),ids=TYPES.slice();
 assert.equal(currentScene(c,story).choices.length,1);
 assert.deepEqual(registerFleetPack(pack),['quay']);
 assert.equal(validateState(pre),true);
 assert.deepEqual(TYPES.slice(0,-1),ids);
 assert.equal(repaint(pre,pre.ships[0],0,6),'');
 assert.equal(NOTES.quay,testShip.note);
 assert.ok(POOLS.yard.includes('quay'));
 assert.equal(FAMILIES[TRAITS.quay.family],testShip.family);
 assert.equal(commission(c,'quay'),'');
 const v=c.ships.at(-1),s=stats(v);
 assert.equal(s.key,'quay');assert.equal(s.frame,'kite');assert.equal(s.trait.device,'freight');
 assert.equal(has(c,'coldChain'),true);
 assert.deepEqual(gunLayout(s),gunLayout(stats({...v,type:'kite'})));
 const model=makeShip(v,null,1);assert.ok(model.userData.highest>0);
 assert.equal(scheduleRoute(c,{boat:v.id,to:1,out:{mode:'auto'},back:{mode:'auto'},floor:-9999}),'');
 assert.equal(has(c,'coldChain'),false);
 assert.equal(legInfo(c,0,1,[v.id],'normal',c.day,true).slots,s.cargo+36);
 assert.equal(currentScene(c,story).choices.length,1);
 const q=c.routes[0];pauseRoute(c,q.id);advanceDay(c,q.run.days);
 assert.ok(v.miles>0);assert.equal(q.completed,1);recall(c,q.id);
 assert.equal(roster(c,v.id,'flag'),'');assert.equal(currentScene(c,story).choices.length,2);
 assert.equal(actStory(c,story,0),'');assert.equal(c.story.ending,'heal');
 assert.equal(sortie(c,'patrol',0),'');const b=copy(c.battle.spec),w=createBattle(b);
 assert.equal(order(w,[1],'skill'),'');step(w,20);
 assert.equal(w.ships[0].type,'quay');assert.equal(w.ships[0].device,'freight');
 assert.ok(w.zones.some(z=>z.kind==='decoy'));
 assert.deepEqual(replay(b,w.commands,w.tick).zones,w.zones);
 assert.equal(validateState(copy(c),story),true);
 settle(c,{battleId:c.battle.spec.battleId,won:false,reason:'返航',time:1,prizes:[],log:[{serial:v.id,team:0,kills:0,damage:0,status:'safe',end:410,max:510}]});
 const after=copy(c);
 assert.equal(validateState(after,story),true);assert.equal(ship(after,v.id).type,'quay');
 assert.equal(ship(after,v.id).battles,1);
});
test('扩展包 · 七类来源可追加，专属装置舰复用型线、炮位及战斗指令',()=>{
 const specs=[{source:'wild',nest:NESTS.ray},{source:'auction'},{source:'works',port:3},{source:'prize',port:2},
  {source:'story',count:5},{source:'museum',count:6},{source:'yard'}];
 const designs=specs.map((a,i)=>({...testShip,frame:'lantern',id:'test_'+i,device:'lantern',access:a}));
 registerFleetPack({id:'harvest',designs});
 for(const d of designs)assert.ok(POOLS[d.access.source].includes(d.id));
 assert.equal(NESTS.test_0.at,NESTS.ray.at);assert.equal(PERMITS.test_2,3);
 assert.equal(PRIZE_PORTS.test_3,2);assert.equal(AWARDS.test_4,5);assert.equal(AWARDS.test_5,6);
 const v=vessel('test_0',1);
 assert.ok(makeShip(v,null,2).userData.mechanics.some(m=>m.action.type==='aerostat'));
 const w=createBattle({friends:[v],enemies:['kite']});
 assert.equal(order(w,[1],'skill'),'');step(w,83);assert.ok(w.ships[0].effect>12);
});
test('换季 · 奇数、偶数、小于展位、百种候选均能轮到且同场不重复',()=>{
 for(let n=0;n<=128;n++)for(const count of [1,2,3]){
  const set=Array.from({length:n},(_,i)=>i),seen=new Set();
  for(let i=0;i<=n;i++){
   const sel=rotation(set,i,count);assert.equal(new Set(sel).size,Math.min(n,count));
   for(const k of sel)seen.add(k);
  }
  assert.equal(seen.size,n);
 }
});
