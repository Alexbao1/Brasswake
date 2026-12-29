import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,dist,D} from '../src/math.js';
import {newCampaign,moor,validateState} from '../src/game/campaign.js';
import {addShip,roster} from '../src/game/company.js';
import {TYPES} from '../src/game/hulls.js';
import {FOUNDERS} from '../src/game/founder.js';
import {coastRun} from '../src/game/maneuver.js';
import {hullResponse} from '../src/game/shipSize.js';
import {makePilotDrill,drillFeedback} from '../src/game/pilotDrill.js';
import {Convoy,launchFleet,checkCruise,chartObjects,brake,toggleAnchor} from '../src/game/voyage.js';
import {approachPier,requestLines,landingSummary,startSalvage} from '../src/game/roadstead.js';
import {globalPoint,shores,localPoint,QUAY_EDGE} from '../src/game/archipelago.js';
import {within,open,caches,raiders} from '../src/game/pilotage.js';
import {keelGap} from '../src/game/shiphandling.js';
import {skyPosition} from '../src/game/reckoning.js';
import {gearFraction} from '../src/sim/navalMotion.js';
import {sailFactor} from '../src/game/propulsion.js';

function inPort(lead='kite',id=0){
 const c=newCampaign({lead,founder:{},seed:1731});
 c.at=id;launchFleet(c);assert.equal(moor(c,id),'');
 return c;
}
function flotilla(){
 const c=inPort();
 for(const type of ['freight','regent','dawn','skiff','osprey','dock','ark','roost','leviathan','citadel']){
  c.nextShip+=7;addShip(c,type,'阵位练习',{name:'试航艇'+c.nextShip});
 }
 assert.equal(roster(c,c.fleet.at(-1),'flag'),'');
 const corners=[0,8,72,80,4,76,36,44,1,3,5];
 c.cruise.form='custom';
 c.cruise.custom=Object.fromEntries(c.fleet.slice(1).map((id,i)=>[id,corners[i]]));
 return c;
}
function checkStart(c,s){
 const n=s.cruise,land=shores[c.at],v=new Convoy(s);
 const a=localPoint(land,v.lead);
 assert.equal(checkCruise(s),true);
 assert.equal(validateState(s,null),true);
 assert.equal(s.day,c.day);assert.equal(s.at,c.at);
 assert.equal(n.underway,true);assert.equal(n.anchor,'up');assert.equal(n.gear,1);
 assert.equal(n.route,'p'+c.at);assert.equal(n.home,c.at);assert.equal(n.going,'');
 assert.deepEqual(n.path,[]);assert.equal(n.hold,null);assert.equal(n.job,null);
 assert.deepEqual(n.approach,{port:c.at,side:-1,stage:'helm',time:n.time});
 assert.deepEqual(n.fleet.map(u=>u.id),c.fleet);
 assert.ok(Math.abs(a.x+420)<1e-7&&Math.abs(a.z-land.r-82)<1e-7);
 if(v.info[0].drive==='sail'){
  const area=gearFraction(1),limit=v.info[0].speed*area;
  assert.equal(v.lead.canvas,area);
  assert.equal(v.lead.speed,Math.max(2.5,limit*sailFactor(v.lead.h,v.wind)));
 }else assert.ok(Math.abs(v.lead.speed/v.info[0].speed-gearFraction(1))<.06);
 assert.equal(v.lead.gear,1);assert.equal(n.impacts,0);
 assert.equal(dist(n.plot,v.lead),0);
 assert.equal(n.legMiles,0);assert.equal(n.handMiles,0);
 assert.ok(chartObjects(s).every(p=>p.kind==='port'));
 for(const [i,u] of n.fleet.entries()){
  const hull=v.info[i];
  assert.ok(within(u)&&open(u,hull.length/2),'ship '+u.id+' is not in open water');
  assert.ok(!u.anchored&&u.speed>0&&u.shaft===u.speed&&Math.hypot(u.vx,u.vz)>0);
  assert.ok(u.canvas>0&&u.canvas<=1);
  if(i)assert.ok(dist(u,v.station(i))<1e-6);
  for(let j=0;j<i;j++)assert.ok(keelGap(u,n.fleet[j],hull,v.info[j]).gap>0);
 }
 return v;
}

// Correct using the visible quay gap and alignment. Only fleeting full
// rudder orders, coasting, anchor and lines. No path pilot or pose edits.
function berth(v){
 const {c,n,lead,info}=v;
 const reading=()=>approachPier(c,c.at,info[0]);
 // Keep a comparable amount of wheel travel on fast and heavy hulls.
 const pulse=1.25*hullResponse(info[0]);
 let taps=0;
 for(let i=0;i<112;i++){
  const q=reading();
  if(q.x>=-coastRun(info[0],lead.speed,lead.shaft).distance)break;
  const desired=q.facing+Math.atan2(6-q.gap,Math.max(60,-q.x));
  const turn=angle(desired-lead.h);
  if(Math.abs(turn)>1.4*D){v.step(pulse,Math.sign(turn));taps++}
  v.step(2.4);
 }
 brake(n);
 for(let i=0;i<720&&lead.speed>=1.4;i++)v.step(.1);
 assert.equal(toggleAnchor(n),'');v.step(4);
 assert.equal(requestLines(c,c.at),'',JSON.stringify(drillFeedback(c)));
 v.step(2);assert.equal(n.lines,false);
 assert.match(drillFeedback(c).hint,/收缆/);
 v.step(3);
 assert.equal(n.lines,true);assert.equal(n.impacts,0);
 assert.equal(n.report,null);assert.equal(v.forced,null);
 assert.ok(taps<=20,'too many corrections');
 assert.ok(n.handMiles>390&&n.handMiles===n.legMiles);
 assert.equal(landingSummary(c,c.at).ratio,0);
 const out=drillFeedback(c);
 assert.match(out.title,/双缆/);
 assert.match(out.text,/中线.*离岸.*夹角.*碰撞 0 次/);
 assert.ok(out.text.endsWith(out.hint)&&out.hint.length<50);
 return out;
}

test('中小型四种初始旗舰在八港灯标交舵，微速修舵后均可无碰撞带缆',()=>{
 for(const type of FOUNDERS)for(const {port} of shores){
  const c=inPort(type,port),s=makePilotDrill(c);
  assert.equal(s.ships.find(v=>v.id===s.fleet[0]).type,type);
  berth(checkStart(c,s));
  assert.deepEqual(s.ledger,c.ledger);
  assert.deepEqual(s.cargo,c.cargo);assert.equal(s.credits,c.credits);
  assert.equal(s.cruise.deliveries,c.cruise.deliveries);
 }
});

test('十二艘异型舰、转任大型旗舰、稀疏舷号与极端阵位都沿用港内跟队规则',()=>{
 const c=flotilla();
 assert.equal(c.fleet.length,12);assert.ok(c.fleet[0]>12);
 assert.equal(c.ships.find(v=>v.id===c.fleet[0]).type,'citadel');
 for(const {port} of shores){
  c.at=port;
  c.cruise.form=['custom','wake','abreast','wedge'][port%4];
  const s=makePilotDrill(c);
  assert.deepEqual(s.cruise.custom,c.cruise.custom);assert.equal(s.cruise.form,c.cruise.form);
  berth(checkStart(c,s));
 }
});

test('每种可用旗舰在八港不同风向与昼夜下都能从灯标开始运动',()=>{
 for(const type of TYPES){
  const c=inPort();
  if(!c.ships.some(v=>v.type===type))addShip(c,type,'试航演练');
  const id=c.ships.find(v=>v.type===type).id;
  if(id!==c.fleet[0])assert.equal(roster(c,id,'flag'),'');
  for(const {port} of shores){
   c.at=port;c.day=port*3+1;c.cruise.time=port*1037;
   const s=makePilotDrill(c),v=checkStart(c,s);
   assert.deepEqual(skyPosition(s.cruise),skyPosition(c.cruise));
   v.step(3);
   assert.ok(v.n.handMiles>0);
   assert.equal(v.n.impacts,0);assert.equal(v.forced,null);assert.equal(v.n.report,null);
  }
 }
});

test('独立副本不共享嵌套引用，旧船位、半途打捞和追兵不进入练习，重来可复现同一时刻',()=>{
 const c=inPort();
 c.cargo.grain={q:4,cost:72};
 const n=c.cruise;
 Object.assign(n,{time:5591,lines:true,tiedAt:0,legMiles:874,handMiles:803,impacts:2,viewMode:'bow',
  cacheRest:{0:4},signal:{form:'wake',at:5100,replies:[2,4]},seen:{0:5588},pursuit:{0:{...raiders[0],h:1,speed:3}},
  job:{kind:'lift',id:0,worker:4,total:6,elapsed:1},report:{id:0,ship:1,at:5580}});
 const original=structuredClone(c),s=makePilotDrill(c),t=makePilotDrill(c);
 const roots=(o,seen=new Set())=>{
  if(o&&typeof o==='object'&&!seen.has(o)){seen.add(o);for(const v of Object.values(o))roots(v,seen)}
  return seen;
 };
 const own=roots(s);
 for(const ref of [...roots(c),...roots(t)])assert.equal(own.has(ref),false);
 assert.deepEqual(c,original);assert.deepEqual(s,t);
 assert.deepEqual(skyPosition(s.cruise),skyPosition(n));
 assert.equal(s.cruise.signal,null);assert.equal(s.cruise.lines,false);
 assert.equal(s.cruise.report,null);assert.deepEqual(s.cruise.pursuit,{});
 assert.deepEqual(s.cruise.cacheRest,{});
 for(const p of caches)assert.ok(startSalvage(s,p.id));
 const pilot=checkStart(c,s);
 pilot.step(6,1);
 assert.notDeepEqual(s,t);
 assert.deepEqual(makePilotDrill(c),t);
 assert.deepEqual(c,original);
});

test('没有航行记录的旧港档和单船可以开练，不重发船只和货物',()=>{
 const c=newCampaign({seed:52,lead:'kite',founder:{}});
 for(const id of c.fleet.slice(1))assert.equal(roster(c,id,'reserve'),'');
 assert.ok(!c.cruise);
 const s=makePilotDrill(c);
 assert.equal(s.fleet.length,1);assert.ok(!c.cruise);
 assert.ok(skyPosition(s.cruise).clock>16,'白鲸湾的旧港档应沿用晚霞时段');
 assert.deepEqual(s.ships,c.ships);assert.deepEqual(s.cargo,c.cargo);
 const v=checkStart(c,s);v.step(5);
 assert.ok(s.cruise.handMiles>0);
});

test('反馈区分外锚地、偏近偏远、两侧偏航、超标、落锚、双缆及碰撞，不改写测量结果',()=>{
 const s=makePilotDrill(inPort()),v=new Convoy(s),n=v.n;
 const land=shores[0],lead=v.lead;
 const at=(x,gap,degrees=0)=>{
  Object.assign(lead,globalPoint(land,x,land.r+QUAY_EDGE+v.info[0].beam*.5+gap),{h:land.yaw+degrees*D,speed:0});
  const before=structuredClone(n),result=drillFeedback(s);
  assert.deepEqual(n,before);
  return result;
 };
 n.anchor='down';
 assert.match(at(4,23).title,/外锚地/);
 assert.match(at(4,23).hint,/偏远/);
 assert.match(at(4,-2).hint,/太近/);
 assert.match(at(4,5,19).hint,/左/);
 assert.match(at(4,5,-17).hint,/右/);
 assert.match(at(-44,6).hint,/还没到/);
 assert.match(at(44,6).hint,/越过/);
 assert.match(at(4,6).hint,/F/);
 n.anchor='drop';assert.match(at(4,6).hint,/抓底/);
 n.anchor='down';n.lines=true;
 assert.match(at(-8,7,7).text,/8\.0 米.*7\.0 米.*7\.0°/);
 n.impacts=2;n.lastImpact={kind:'船队擦撞'};
 const scratch=at(2,4,6);
 assert.match(scratch.title,/擦碰/);
 assert.match(scratch.hint,/僚舰/);assert.match(scratch.text,/碰撞 2 次/);
 assert.doesNotMatch(at(51,3).title,/双缆/);
});
