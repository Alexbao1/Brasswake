import test from 'node:test';
import assert from 'node:assert/strict';
import {HULLS,TYPES,vessel,stats} from '../src/game/hulls.js';
import {edition} from '../src/game/keel.js';
import {original} from '../src/game/shipyard.js';
import {supports,socketAt,fairlead,smokePoint,runner,SWEEP} from '../src/game/auxiliary.js';
import {planOf,trial,swap,invoice,savePlan,fitSpec} from '../src/game/loadout.js';
import {dock,resetTrial,trialShip} from '../src/ui/dock.js';
import {driveNames} from '../src/game/propulsion.js';
import {refit,capacity,deposit,equip,fitPrice} from '../src/game/company.js';
import {newCampaign,validateState,sortie} from '../src/game/campaign.js';
import {order,step,replay,createBattle} from '../src/sim/battle.js';
import {operate,payAux} from '../src/sim/auxiliary.js';
import {zone,smokeBetween,STEP} from '../src/sim/world.js';
import {dist} from '../src/math.js';

const copy=c=>JSON.parse(JSON.stringify(c));
test('首航帆装、采购单、账本和改装图显示同一件部件，原有轮机船的配件不变',()=>{
 for(const lead of ['kite','freight','winch','swift']){
  const c=newCampaign({seed:52,lead,founder:{parts:[0]}}),v=c.ships[0];
  assert.equal(c.ledger[0].what,v.name+' · 高桅轻帆');
  assert.equal(c.ledger[0].delta,-920);
  const stock=vessel(lead,1);
  for(const [i,name] of ['海港标准帆','双胀蒸汽机','分轴舵机','高桅轻帆'].entries()){
   const option=fitSpec(v,1,i),legacy=fitSpec(stock,1,i);
   assert.equal(option[0],name);
   assert.deepEqual(option.slice(2),legacy.slice(2));
   assert.equal(fitPrice(v,1,i).name,name);
   assert.equal(fitPrice(stock,1,i).name,['往复式汽机','双胀蒸汽机','分轴舵机','高桅省煤帆'][i]);
  }
  for(const id of [-1,4,NaN,null])assert.equal(fitPrice(v,1,id),null);
  assert.deepEqual(fitPrice(v,1,3),{name:'高桅轻帆',owned:true,credits:0,steel:0,cores:0});
  assert.deepEqual(fitPrice(v,1,0),{name:'海港标准帆',owned:true,credits:0,steel:0,cores:0});
  assert.equal(validateState(copy(c)),true);
 }
});
test('纯帆实舰、改装图和船坞预览按试装动力显示技能。确认才扣款，拆机后还能无损复装',()=>{
 for(const lead of ['kite','freight','winch','swift'])for(const id of [1,4])for(const engine of [1,2]){
  const c=newCampaign({seed:53,lead,founder:{}}),v=c.ships.find(t=>t.id===id);
  const a={c,page:'dock',tab:{dock:'status'},anchor:{},filterDock:-1,trialShip:()=>trialShip(a)};
  resetTrial(a,v);
  const out=stats(v),status=dock(a),keel=copy(v.keel);
  assert.ok(status.includes(out.trait.action)&&status.includes('冷却 '+out.trait.cool+' 秒')&&status.includes(out.trait.job));
  assert.match(status,/标称帆速/);
  assert.doesNotMatch(status,/静风航速|鼓风冲程|差动明轮/);
  assert.equal(fitPrice(v,5,'').name,out.trait.action);
  a.tab.dock='fit';a.fitSlot=1;a.fitOption=3;
  a.plan=planOf(swap(v,1,3));
  assert.equal(savePlan(v,0,a.plan),'');
  const before=copy(c),sails=dock(a),quote=invoice(v,a.plan);
  assert.match(sails,/高桅轻帆/);
  assert.doesNotMatch(sails,/高桅省煤帆|往复式汽机/);
  assert.equal(quote.items[0].name,'高桅轻帆');
  assert.equal(quote.credits,920);assert.equal(quote.steel,2);
  a.plan=planOf(swap(v,1,engine));a.fitOption=engine;
  const preview=stats(a.trialShip()),page=dock(a),r=invoice(v,a.plan);
  assert.notEqual(preview.drive,'sail');
  assert.ok(page.includes(driveNames[preview.drive])&&page.includes(preview.trait.action));
  assert.ok(page.includes(preview.role)&&page.includes('静风航速'));
  assert.deepEqual(copy(c),before);
  assert.equal(refit(c,v,a.trialShip()),'');
  assert.equal(c.credits,before.credits-r.credits);assert.equal(c.steel,before.steel-r.steel);
  assert.equal(c.cores,before.cores-1);
  assert.equal(fitPrice(v,5,'').name,preview.trait.action);
  const stamp=copy(c.ledger);
  assert.equal(refit(c,v,original(v)),'');
  assert.equal(stats(v).drive,'sail');
  assert.equal(stats(v).trait.action,out.trait.action);
  assert.equal(refit(c,v,a.plan),'');assert.deepEqual(copy(c.ledger),stamp);
  assert.deepEqual(copy(v.keel),keel);assert.equal(validateState(copy(c)),true);
 }
});
test('配装图 · 两舷、装甲、机件与外观整单结算。换回原装不收费，换装不伤船契',()=>{
 const c=newCampaign({bonus:true}),v=c.ships[0],old=original(v);
 const paper=structuredClone(v.keel),cash=c.credits;
 const set=planOf(v);
 set.fit=[1,0,2,1];set.paint=4;set.starFit=1;set.mount=1;
 assert.equal(savePlan(v,1,set),'');assert.equal(c.credits,cash);
 const price=invoice(v,set);
 assert.equal(price.credits,1300+1000+1050+1320);
 assert.equal(price.items.length,4);
 set.fit[0]=3;
 assert.equal(v.plans[1].fit[0],1);
 assert.equal(refit(c,v,v.plans[1]),'');
 assert.equal(cash-price.credits,c.credits);
 assert.equal(v.starFit,undefined);assert.equal(v.mount,1);
 assert.equal(v.paint,4);assert.equal(fitPrice(v,4,1).owned,true);
 assert.equal(stats(v).cargo,stats(old).cargo+19);
 assert.equal(refit(c,v,original(v)),'');assert.deepEqual(planOf(v),planOf(old));
 assert.equal(refit(c,v,v.plans[1]),'');
 assert.equal(c.credits,cash-price.credits);assert.deepEqual(v.keel,paper);
 assert.equal(validateState(copy(c)),true);
 assert.equal(sortie(c,'patrol',0),'');
 assert.equal(c.battle.spec.friends[0].mount,1);assert.ok(!('plans' in c.battle.spec.friends[0]));
});
test('配装图 · 混装、货舱不足、缺件与商运冲突均不能部分扣款。旧档自动填补空槽',()=>{
 const c=newCampaign({bonus:true}),v=c.ships[0];
 const alt=swap(swap(swap(v,0,1,-1),0,2,1),4,2);
 assert.equal(stats(alt).starboard.barrel,2);
 assert.equal(stats(alt).barrel,1);
 assert.equal(alt.mount,2);assert.equal(stats(v).mount,0);
 const start=copy(c);
 deposit(c.cargo,'wood',capacity(c)-4);
 let state=copy(c);
 assert.match(refit(c,v,alt),/改装后舱位不足/);assert.deepEqual(copy(c),state);
 c.cargo={};c.steel=0;state=copy(c);
 assert.match(refit(c,v,alt),/还缺/);assert.deepEqual(copy(c),state);
 c.routes.push({boat:v.id});state=copy(c);
 assert.match(refit(c,v,alt),/商队在航/);assert.deepEqual(copy(c),state);
 delete start.ships[0].plans;delete start.ships[0].mount;delete start.ships[0].mounts;
 assert.equal(validateState(start),true);assert.equal(start.ships[0].mount,0);
 const f=copy(start);
 f.ships[0].plans[2]=planOf(v);f.ships[0].plans[2].mount=4;
 assert.throws(()=>validateState(f),/部件/);
 f.ships[0].plans[2]=null;f.ships[0].mount=2;assert.throws(()=>validateState(f),/部件/);
});
test('安装带 · 常备舰均能安装。收藏舰保留原生专长，无适配座的舰型无法套用',()=>{
 const c=newCampaign({bonus:true});
 for(const t of TYPES){
  const v=vessel(t,1),s=stats(v);
  if(edition(s)==='line')assert.ok(supports(s));
  const mounted=swap(v,4,2);
  if(!supports(s)){
   assert.ok(equip(c,v,4,1));assert.equal(invoice(v,mounted),null);assert.equal(stats(mounted).mount,0);
   continue;
  }
  for(const side of [-1,1]){
   const {pivot:p,origin:q}=socketAt(s,side);
   assert.ok(p[0]>0&&p[1]>0&&p[2]*side>0&&q[2]*side>p[2]*side);
   assert.ok(q.every(Number.isFinite));
  }
  const u=stats(trial(v,mounted));
  assert.equal(u.trait.device,HULLS[t].trait.device);
  assert.deepEqual(u.trait.jobs,s.trait.jobs);
  assert.equal(u.cargo,Math.max(6,s.cargo-5));
 }
});
const spec=m=>({friends:[swap(vessel('kite',1),4,m)],enemies:['swift'],ai:'cadet',reefs:[],weather:'fair',wind:.32});
test('侧锚 · 停船无张力，有速才会回转，左右相反，脱缆后收索并继续整备',()=>{
 const w=createBattle(spec(1)),[u]=w.ships;
 u.speed=0;
 assert.equal(operate(w,u,-1),'');
 for(let i=0;i<75;i++)payAux(w,u,STEP);
 assert.equal(u.h,0);assert.equal(u.aux.load,0);
 for(const right of [true,false]){
  const w=createBattle(spec(1)),[u]=w.ships;
  assert.equal(order(w,[1],'aux',{right}),'');
  step(w,10);assert.equal(u.aux.load,0);
  step(w,83);
  assert.ok(u.aux.load>.21);assert.ok(u.h*(right?1:-1)>.395);
  assert.equal(order(w,[1],'aux'),'');assert.equal(u.aux,null);
  assert.match(order(w,[1],'aux'),/整备/);
  step(w,12);assert.deepEqual(replay(spec(1),w.commands,w.tick),w);
 }
});
test('烟臼 · 舷侧、余速、飞行、风与双方视线，发射后母舰离场不收回烟罐',()=>{
 const w=createBattle(spec(2)),[u]=w.ships;
 assert.equal(order(w,[1],'aux',{right:true}),'');
 step(w,12);
 const {at,from}=u.aux;
 assert.ok(dist(from,at)>118&&at.z>from.z);
 assert.equal(w.zones.length,0);assert.ok(smokePoint(u,-1).z<fairlead(u,-1).z);
 step(w,30);assert.deepEqual(replay(spec(2),w.commands,w.tick),w);
 const z=w.zones.find(z=>z.projected);assert.ok(z&&z.life<19);
 const a={x:z.x-98,z:z.z},b={x:z.x+98,z:z.z};
 assert.equal(smokeBetween(w,a,b),z);assert.equal(smokeBetween(w,b,a),z);
 const next=createBattle(spec(2)),v=next.ships[0];operate(next,v,-1);
 payAux(next,v,.53);v.disabled=true;payAux(next,v,1.476);
 assert.equal(next.zones.filter(z=>z.projected).length,1);
});
test('切索 · 只处理切线接触到的敌方已布设雷网，保留侧后方、己方、油带与第四处',()=>{
 const w=createBattle(spec(3)),[u,e]=w.ships;
 const mid=runner(u,1,3);mid.z=u.z;
 assert.equal(order(w,[1],'aux'),'');
 const saved=[zone(w,'mine',mid,17,23,u),zone(w,'mine',mid,17,23,e,{fuse:.41}),zone(w,'oil',mid,19,22,e),zone(w,'mine',u,17,23,e),
  zone(w,'mine',{x:mid.x,z:mid.z+32},17,23,e)];
 const swept=['net','mine','mine','mine'].map((k,i)=>zone(w,k,{x:mid.x,z:mid.z+i*3},11,21,e));
 payAux(w,u,1.4);assert.ok(swept.every(z=>z.life>0));
 payAux(w,u,.69);
 assert.deepEqual(swept.map(z=>z.life),[0,0,0,21]);assert.ok(saved.every(z=>z.life>0));
 assert.equal(u.aux.left,0);assert.ok(u.aux.age>SWEEP.time-2);
});
