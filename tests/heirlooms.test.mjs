import {test} from 'node:test';
import {Vector3,Group} from 'three';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {relicRoom,relicAction,relicPreview} from '../src/ui/heirlooms.js';
import {makeShip} from '../src/view/ships.js';
import {mountHeirlooms} from '../src/view/heirlooms.js';
import {updateMachines} from '../src/view/sculpt.js';
import assert from 'node:assert/strict';
import {HULLS,TYPES,stats,vessel} from '../src/game/hulls.js';
import {newCampaign,validateState,settle,sortie} from '../src/game/campaign.js';
import {capacity,free,deposit,moveCargo,addShip,ship,roster,equip,refit} from '../src/game/company.js';
import {sign,trade,deliver} from '../src/game/market.js';
import {advanceDay,evade,sail} from '../src/game/calendar.js';
import {scheduleRoute,pauseRoute,recall} from '../src/game/routes.js';
import {production,make} from '../src/game/industry.js';
import {bid} from '../src/game/collection.js';
import {single} from '../src/game/keel.js';
import {planOf,savePlan,trial} from '../src/game/loadout.js';
import {RELICS,RELIC_KEYS,checkRelics,validRelicFit,relicSlots,integralPart,relicOwner,quoteRelic,changeRelic} from '../src/game/heirlooms.js';
import {makeUnit,waterSpeed} from '../src/sim/world.js';
import {armorPass} from '../src/sim/guns.js';
import {createBattle,order,replay,step} from '../src/sim/battle.js';

const fresh=()=>newCampaign({bonus:true});
const fitted=(type,...relics)=>({...vessel(type,1),relics});
const clone=c=>JSON.parse(JSON.stringify(c));
const inventory=c=>RELIC_KEYS.filter(key=>RELICS[key].earned(c));
function unchanged(c,act,reason){
 const before=structuredClone(c);
 assert.match(act(),reason);
 assert.deepEqual(c,before);
}
test('老舰籍既无新增库存也无额外属性，首日两件可同装常备舰',()=>{
 const c=fresh(),legacy=clone(c),v=c.ships[0],original=stats(v);
 assert.ok(checkRelics(c));assert.deepEqual(clone(c),legacy);
 assert.deepEqual(inventory(c),['echo','lamp']);
 assert.equal(Object.hasOwn(makeUnit(v,1),'relics'),false);
 assert.deepEqual(stats({...v,relics:[]}),original);
 const before=structuredClone(c);
 assert.deepEqual(quoteRelic(c,1,'echo').preview.relics,['echo']);
 assert.deepEqual(c,before);
 for(const k of ['echo','lamp'])assert.equal(changeRelic(c,1,k),'');
 assert.deepEqual(v.relics,['echo','lamp']);assert.equal(c.seed,legacy.seed);
 assert.equal(c.credits,legacy.credits);assert.deepEqual(c.watch,legacy.watch);
 assert.equal(stats(v).smokes,original.smokes+1);
 assert.equal(stats(v).sail,original.sail+.12);
 assert.ok(checkRelics(clone(c)));assert.ok(validateState(clone(c)));
 for(const k of ['echo','lamp'])assert.equal(changeRelic(c,1,'',k),'');
 assert.deepEqual(stats(v),original);assert.ok(!Object.hasOwn(v,'relics'));
});
test('所有舰型共用两处预算，典藏实物只说明原能力，不加第二份',()=>{
 const types=structuredClone(HULLS);
 for(const type of TYPES){
  const v=vessel(type,1),s=HULLS[type],core=integralPart(v);
  assert.equal(relicSlots(v),single(s)?1:2);
  assert.equal(!!core,single(s));
  if(core){
   assert.equal(core.action,s.trait.action);
   assert.equal(core.text,s.trait.combat);assert.ok(core.name);
   assert.equal(validRelicFit(fitted(type,core.name)),false);
  }
  for(const k of RELIC_KEYS){
   assert.ok(validRelicFit(fitted(type,k)));
   assert.equal(makeUnit(fitted(type,k),1).device,s.trait.device);
   for(const j of RELIC_KEYS){
    const pair=fitted(type,k,j);
    assert.equal(validRelicFit(pair),k!==j&&!core);
    if(k!==j&&!core)assert.deepEqual(stats(pair),stats(fitted(type,j,k)));
   }
  }
 }
 assert.deepEqual(HULLS,types);
});
test('跨舰换装和移交一次提交，陈旧确认、无证收藏及第三件均不能越权',()=>{
 const c=fresh(),x=addShip(c,'lance','试验');
 unchanged(c,()=>changeRelic(c,1,'wheel'),/海战/);
 assert.equal(changeRelic(c,1,'echo'),'');assert.equal(changeRelic(c,2,'lamp'),'');
 const q=quoteRelic(c,2,'echo','lamp');
 assert.equal(q.donor.id,1);assert.deepEqual(q.preview.relics,['echo']);
 assert.equal(changeRelic(c,x.id,'echo'),'');
 unchanged(c,()=>changeRelic(c,2,'echo','lamp',q.seal),/有变/);
 unchanged(c,()=>changeRelic(c,x.id,'lamp'),/替换件未指定/);
 assert.equal(changeRelic(c,x.id,'lamp','echo'),'');
 assert.equal(relicOwner(c,'echo'),undefined);assert.equal(relicOwner(c,'lamp'),x);
 assert.ok(!ship(c,2).relics);assert.ok(checkRelics(c));
 assert.equal(changeRelic(c,1,'echo'),'');assert.equal(changeRelic(c,1,'lamp'),'');
 c.victories=1;
 unchanged(c,()=>changeRelic(c,1,'wheel'),/替换件未指定/);
 unchanged(c,()=>changeRelic(c,1,'','wheel'),/不在本舰/);
 unchanged(c,()=>changeRelic(c,1,'echo'),/已装/);
 assert.equal(changeRelic(c,1,'wheel','echo'),'');
 assert.deepEqual(ship(c,1).relics,['wheel','lamp']);assert.ok(checkRelics(c));
});
test('无效键、空洞、重复配件、未知舰型、串改来源均无法验收',()=>{
 for(const relics of [null,{},3,'echo',new Array(1),[undefined],['constructor'],['__proto__'],[['echo']],['lamp','lamp'],['echo','lamp','wheel']]){
  assert.equal(validRelicFit({type:'swift',relics}),false);
 }
 assert.equal(validRelicFit({type:'constructor'}),false);
 const c=fresh();ship(c,1).relics=['lamp'];ship(c,3).relics=['lamp'];
 assert.equal(checkRelics(c),false);
 unchanged(c,()=>changeRelic(c,1,'','lamp'),/异常/);
 ship(c,3).relics=['locker'];
 for(const value of [0,-2,NaN,Infinity,'1',true,1.5]){
  c.ordersDone=value;assert.equal(checkRelics(c),false);
 }
 c.ordersDone=1;assert.ok(checkRelics(c));
});
test('满载拆浮舱、转往预备队、替换均被拒绝，队内移交按净容量核算',()=>{
 const c=fresh(),before=capacity(c);c.ordersDone=1;
 assert.equal(changeRelic(c,1,'locker'),'');assert.equal(capacity(c),before+10);
 deposit(c.cargo,'grain',free(c),720);const hold=clone(c.cargo);
 unchanged(c,()=>changeRelic(c,1,'','locker'),/主队超载 10 箱/);
 unchanged(c,()=>changeRelic(c,3,'locker'),/超载/);
 unchanged(c,()=>changeRelic(c,1,'lamp','locker'),/超载/);
 assert.equal(changeRelic(c,2,'locker'),'');assert.equal(free(c),0);
 assert.deepEqual(c.cargo,hold);assert.ok(checkRelics(c));
 const broken=clone(c);delete ship(broken,2).relics;assert.throws(()=>validateState(broken),/超载|珍藏/);
 assert.equal(moveCargo(c,'grain',10),'');assert.equal(changeRelic(c,3,'locker'),'');
 assert.equal(capacity(c),before);assert.equal(free(c),0);assert.ok(validateState(c));
 const little={...vessel('swift',1),fit:[3,1,3,0],mount:3};
 assert.ok(stats(little).shortHold>0);
 assert.equal(stats({...little,relics:['locker']}).shortHold,stats(little).shortHold);
});
test('海上、事件中、交战中和在役商路禁止换装，暂停的护卫不例外',()=>{
 const c=fresh();
 for(const [field,data] of [['cruise',{underway:true}],['encounter',{}],['battle',{}]]){
  c[field]=data;unchanged(c,()=>changeRelic(c,1,'echo'),/靠港/);delete c[field];
 }
 assert.equal(changeRelic(c,2,'echo'),'');assert.equal(changeRelic(c,3,'lamp'),'');
 assert.equal(roster(c,2,'reserve'),'');
 assert.equal(scheduleRoute(c,{boat:3,guard:2,to:1,out:{mode:'auto'},back:{mode:'auto'}}),'');
 const route=c.routes[0];assert.ok(route.run);
 for(const [id,key] of [[2,'lamp'],[1,'echo'],[1,'lamp'],[3,'echo']])unchanged(c,()=>changeRelic(c,id,key),/在商路上/);
 assert.equal(pauseRoute(c,route.id),'');advanceDay(c,route.run.days);
 unchanged(c,()=>changeRelic(c,1,'echo'),/在商路上/);
 assert.equal(recall(c,route.id),'');assert.equal(changeRelic(c,1,'echo'),'');
 assert.ok(validateState(c));
});
test('六条独立解锁线由真实结算触发，重复达成不会增加第二份',()=>{
 const game=fresh();
 const req=game.requests.find(o=>o.at===1);
 assert.equal(sign(game,req.id),'');assert.equal(trade(game,req.k,req.n),'');assert.equal(sail(game,1,'safe'),'');
 if(game.encounter)assert.equal(evade(game,'dodge'),'');
 assert.equal(deliver(game,req.id,1),'');assert.ok(!RELICS.locker.earned(game));
 assert.equal(deliver(game,req.id),'');assert.ok(RELICS.locker.earned(game));
 const batch=production(game,0,4);
 for(const [key,n] of Object.entries(batch.input))deposit(game.ports[1].hold,key,n);
 assert.equal(make(game,0,4),'');advanceDay(game,batch.days-1);assert.ok(!RELICS.launch.earned(game));
 advanceDay(game);assert.ok(RELICS.launch.earned(game));
 assert.equal(sail(game,5,'safe'),'');assert.ok(RELICS.dial.earned(game));
 const market=fresh();market.credits=1e6;
 for(let i=0;i<24&&!market.auctions[0].sold;i++)assert.equal(bid(market,0,4),'');
 assert.ok(RELICS.scale.earned(market));
 const transport=fresh();
 assert.equal(scheduleRoute(transport,{boat:3,to:1,out:{mode:'auto'},back:{mode:'auto'},floor:-10000}),'');
 for(let d=0;d<40&&transport.autoTrips<3;d++)advanceDay(transport,1);
 assert.ok(RELICS.still.earned(transport));
 const c=fresh();
 for(let i=0;i<2;i++){
  assert.equal(sortie(c,'patrol',0),'');
  assert.equal(settle(c,{battleId:c.battle.spec.battleId,won:true,reason:'演算',time:89,log:[],prizes:[]}),'');
  assert.ok(RELICS.wheel.earned(c));assert.equal(changeRelic(c,1+i,'wheel'),'');
  assert.equal(c.ships.filter(v=>v.relics?.includes('wheel')).length,1);
 }
 for(const state of [game,c,market,transport])assert.ok(checkRelics(state)&&validateState(state));
});
test('常规配装方案不占有、不复制、不覆盖珍藏，普通装配开支不变',()=>{
 const c=fresh(),v=ship(c,1);
 assert.equal(changeRelic(c,1,'echo'),'');
 assert.equal(savePlan(v,0,v),'');assert.equal(v.plans[0].relics,undefined);
 assert.equal(equip(c,v,1,2),'');assert.deepEqual(v.relics,['echo']);
 const cash=c.credits;
 assert.equal(changeRelic(c,3,'echo'),'');
 assert.equal(refit(c,v,v.plans[0]),'');assert.equal(c.credits,cash);
 assert.equal(v.relics,undefined);
 assert.equal(trial(v,{...planOf(v),relics:['echo']}).relics,undefined);
 assert.equal(relicOwner(c,'echo').id,3);assert.ok(validateState(c));
});
test('受风、分轴、炮架、抢修、浮箱、油耗与截断深穿各自走原有规则',()=>{
 const v=fitted('kite'),s=stats(v),u=makeUnit(v,1),w={strength:1,wind:0};
 const echo=makeUnit(fitted('kite','echo'),1);
 assert.ok(waterSpeed(w,echo,0)>waterSpeed(w,u,0));
 assert.ok(waterSpeed(w,echo,Math.PI)<waterSpeed(w,u,Math.PI));
 assert.equal(stats({...fitted('clipper','echo'),fit:[0,3,0,0]}).sail,.94);
 const wheel=stats(fitted('kite','wheel'));
 assert.ok(wheel.split&&wheel.turn>s.turn&&wheel.speed<s.speed);
 const locker=stats(fitted('kite','locker'));assert.ok(locker.cargo===s.cargo+10&&locker.turn<s.turn);
 const still=stats(fitted('kite','still'));assert.ok(still.wage<s.wage&&still.speed<s.speed);
 const lamp=makeUnit(fitted('kite','lamp'),1);assert.equal(lamp.smokes,u.smokes+1);assert.equal(lamp.s.wage,s.wage+3);
 const launch=makeUnit({...fitted('kite','launch'),fit:[0,0,0,1]},1);assert.equal(launch.kits,3);assert.equal(launch.s.armor,s.armor-5);
 const asym={...v,fit:[1,0,0,0],starFit:2},old=stats(asym),newer=stats({...asym,relics:['dial']});
 for(const [left,right] of [[old,newer],[old.starboard,newer.starboard]]){
  assert.equal(right.arc,left.arc+5);assert.equal(right.reload,left.reload*1.09);
  assert.equal(right.bore,left.bore);assert.equal(right.range,left.range);
 }
 const armoured=makeUnit(fitted('kite','scale'),1);
 const shot={kind:'lance',power:55},trace={normal:1,side:0,incidence:1,from:-s.length/2,length:s.length,df:1};
 assert.ok(armoured.s.turn<s.turn&&armoured.s.armor>s.armor);
 assert.equal(armorPass(u,trace,shot).count,5);assert.equal(armorPass(armoured,trace,shot).count,2);
});
test('战斗副本和存档独立，拒绝偷换、删除或重复的战场配件，重放一致',()=>{
 const c=fresh();
 assert.equal(changeRelic(c,1,'echo'),'');assert.equal(changeRelic(c,1,'lamp'),'');assert.equal(sortie(c,'patrol',0),'');
 const spec=c.battle.spec,f=spec.friends[0];
 assert.deepEqual(f.relics,['echo','lamp']);
 assert.notEqual(f.relics,ship(c,1).relics);
 assert.ok(checkRelics(clone(c)));assert.ok(validateState(clone(c)));
 for(const edit of [a=>a[0].relics.reverse(),a=>delete a[0].relics,a=>a.shift(),a=>a.push(clone(a[0])),a=>a[1].relics=['lamp'],a=>a.push({id:-1,type:'crab',relics:['lamp']})]){
  const bad=clone(c);edit(bad.battle.spec.friends);assert.equal(checkRelics(bad),false);
 }
 const live=createBattle(spec),captain=live.ships[0];
 assert.deepEqual(captain.relics,f.relics);assert.notEqual(captain.relics,f.relics);
 unchanged(c,()=>changeRelic(c,1,'','echo'),/靠港/);
 order(live,[captain.id],'auto',{value:true});step(live,610);
 const again=replay(clone(spec),clone(live.commands),live.tick);
 assert.deepEqual(clone(again.ships),clone(live.ships));assert.equal(again.seed,live.seed);
});
test('旧档、在港、海战和篡改后重新封装的档案走真实读档器，未触及玩家磁盘',()=>{
 const c=fresh(),read=v=>parseArchive(serialized(v));
 assert.ok(read(c).ships.every(v=>v.relics===undefined));
 assert.equal(changeRelic(c,1,'echo'),'');assert.equal(changeRelic(c,1,'lamp'),'');
 assert.deepEqual(read(c).ships[0].relics,['echo','lamp']);
 const duplicate=clone(c);duplicate.ships[3].relics=['lamp'];
 assert.throws(()=>read(duplicate),/珍藏/);
 assert.equal(sortie(c,'patrol',0),'');
 assert.deepEqual(read(c).battle.spec.friends[0].relics,['echo','lamp']);
 const renamed=clone(c);renamed.battle.spec.friends[0].relics.reverse();
 assert.throws(()=>read(renamed),/珍藏/);
 const lost=clone(c);delete lost.battle.spec.friends[0].relics;
 assert.throws(()=>read(lost),/珍藏/);
});
test('装配面板只预览、不赠物，恶意舰名被转义，退出试装和取消不提交',()=>{
 const c=fresh(),v=ship(c,1),other=ship(c,3);
 v.name='<i>旗舰</i>';other.name='&"名字<video>';
 assert.equal(changeRelic(c,3,'lamp'),'');
 const a={page:'dock',tab:{dock:'relics'},focus:1,c,plan:planOf(v),render(){},say(){},confirm(title,body,callback){this.modal={title,body,callback}}};
 const prev=clone(c);relicAction(a,'pick','scale');
 assert.deepEqual(relicPreview(a,v).relics,['scale']);
 assert.doesNotMatch(relicRoom(a,v),/relic:apply:scale/);relicAction(a,'apply','scale');
 assert.equal(a.modal,undefined);
 relicAction(a,'pick','lamp');
 assert.match(relicRoom(a,v),/失灯寻迹/);assert.doesNotMatch(relicRoom(a,v),/<video>/);
 relicAction(a,'apply','lamp');assert.match(a.modal.body,/移交/);
 assert.doesNotMatch(a.modal.body,/<video>|<i>旗舰/);assert.match(a.modal.body,/&amp;&quot;名字&lt;video&gt;/);
 assert.deepEqual(clone(c),prev);
 a.plan=planOf(v);
 assert.equal(relicPreview(a,v),v);
 a.modal.callback();assert.deepEqual(clone(c),prev);
});
test('活动母舰的珍藏固定在左右船体，展开全程跟随真实铰接点',()=>{
 for(const type of ['dock','skiff']){
  const v=fitted(type,'echo','lamp'),s=stats(v),model=makeShip(v,null,1);
  const item={model,v:{...v,s,x:0,z:0,h:0,effect:1,deployment:0},speed:0,s};
  const moving=model.userData.mechanics.filter(m=>['spread','railHull'].includes(m.action.type));
  assert.equal(moving.length,2);
  const seat=model.userData.relicSeats.echo;assert.notEqual(seat.parent,model);
  for(const {mesh} of moving)assert.equal(mesh.children.filter(m=>m.name==='珍藏舷装').length,1);
  const origin=new Vector3(...seat.point),start=seat.parent.localToWorld(origin.clone());
  const parent=moving.find(m=>m.mesh===seat.parent);
  for(let i=0;i<=12;i++){
   item.v.deployment=i/12;updateMachines(item,i*.25,.25);model.updateMatrixWorld(true);
   const now=seat.parent.localToWorld(origin.clone());
   assert.ok(Math.abs(now.z-start.z-parent.action.span*i/12)<1e-5);
   assert.equal(now.x,start.x);assert.equal(now.y,start.y);
  }
  model.traverse(m=>m.geometry?.dispose());
 }
});
test('八件实体细部有独立轮廓，远景保留，合批后不创建成百个节点',()=>{
 const shapes=new Set();
 for(const key of RELIC_KEYS){
  const v=fitted('kite',key);
  let previous=Infinity;
  for(const lod of [0,1,2]){
   const model=new Group();model.userData={wheels:[],mechanics:[]};
   mountHeirlooms(model,v,HULLS.kite,null,lod);
   const seat=model.userData.relicSeats[key];assert.ok(seat&&seat.extent.every(n=>n>1));
   if(!lod)shapes.add(seat.extent.map(n=>n.toFixed(1)).join(':'));
   assert.ok(model.children.length<=(key==='wheel'&&lod<2?3:1));
   let triangles=0;
   model.traverse(m=>{
    if(!m.geometry)return;
    const attrs=m.geometry.attributes;
    for(const a of Object.values(attrs))assert.ok(a.array.every(Number.isFinite));
    triangles+=attrs.position.count/3;
    m.geometry.dispose();
   });
   assert.ok(triangles>100&&triangles<previous,key+' LOD '+lod+' 三角形 '+triangles);
   assert.ok(triangles<[15000,6000,2200][lod]);
   previous=triangles;
  }
 }
 assert.equal(shapes.size,RELIC_KEYS.length);
});
test('商路在途舱位含护航与空运能力，船位记录不得替换珍藏归属',()=>{
 const c=fresh();c.ordersDone=1;
 const type=TYPES.find(k=>HULLS[k].trait.jobs.includes('airFreight'));
 const guard=addShip(c,type,'航运测试',{join:false});
 assert.equal(changeRelic(c,3,'locker'),'');
 const n=capacity(c,[3,guard.id])+36;
 deposit(c.ports[c.at].hold,'ore',n);
 assert.equal(scheduleRoute(c,{boat:3,guard:guard.id,to:1,out:{mode:'transfer',k:'ore'},back:{mode:'empty'}}),'');
 assert.equal(c.routes[0].run.n,n);assert.ok(checkRelics(c));
 const forged=clone(c);
 ship(forged,1).relics=ship(forged,3).relics;
 delete ship(forged,3).relics;
 assert.equal(checkRelics(forged),false);
 assert.equal(checkRelics({...c,cruise:{fleet:[{id:1,relics:['echo']}]}}),false);
});
