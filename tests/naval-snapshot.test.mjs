import test from 'node:test';
import {addScout,approach} from '../tools/naval-trials.mjs';
import {equip,deposit,lading} from '../src/game/company.js';
import assert from 'node:assert/strict';
import {xy} from '../src/math.js';
import {newCampaign,engagePatrol,validateState} from '../src/game/campaign.js';
import {Convoy,targetOf} from '../src/game/voyage.js';
import {createBattle,order,step,replay,SCENARIOS} from '../src/sim/battle.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
function make(extra=false){
 const c=newCampaign({lead:'kite',seed:580324,founder:{}});
 if(extra)addScout(c);
 assert.equal(equip(c,c.ships.find(s=>s.id===c.fleet[1]),1,2),'');
 deposit(c.cargo,'grain',15,733);
 const v=new Convoy(c),n=v.n,p=targetOf(c,'e0');
 Object.assign(n,{anchor:'up',lines:false,wind:2.29,form:'wedge',gear:2,legMiles:1150});
 for(const [i,q] of n.fleet.entries()){
  const h=.4+i*.07,speed=i===1?0:6,leeway=i===1?0:-.23;
  const pos=i?v.station(i):xy(p,-315,0,.4);
  Object.assign(q,pos,{h,speed,leeway,anchored:false,gear:i===1?0:2,
   wheel:.32,rudder:.013,shaft:i===1?0:7,canvas:i===1?0:.72,trim:i===1?0:-.4,pivot:i===1 ? .52 : 0,
   vx:Math.cos(h)*speed-Math.sin(h)*leeway,vz:Math.sin(h)*speed+Math.cos(h)*leeway});
 }
 assert.equal(engagePatrol(c,0,false),'');
 validateState(c);
 return c;
}

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
const fromArchive=c=>parseArchive(serialized(c)).battle;
test('载货的帆船与独立明轮一同进战，保留实速、侧漂、帆角、差动和传令进度',()=>{
 for(const extra of [false,true]){
  const c=make(extra),spec=c.battle.spec,w=createBattle(spec);
  assert.equal(c.version,3);assert.equal(w.marine,true);
  assert.equal(w.wind,2.29);
  assert.deepEqual(w.ships.slice(0,2).map(s=>s.s.drive),['sail','paddle']);
  assert.ok(lading(c)>0);
  for(const [i,q] of c.cruise.fleet.entries()){
   const u=w.ships[i];
   assert.equal(u.serial,q.id);
   close(u.s.lading,lading(c));
   for(const k of ['h','speed','vx','vz','shaft','rudder','wheel'])close(u[k],q[k]);
   if(i===1){
    close(u.pivot,.52);assert.equal(u.canvas,undefined);
   }else for(const k of ['leeway','trim','canvas'])close(u[k],q[k]);
  }
  assert.deepEqual(createBattle(fromArchive(c).spec),w);
  assert.equal(order(w,[1],'helm',{value:-1}),'');
  assert.equal(order(w,[1],'pennant',{ship:2,tactic:'rear'}),'');
  const escort=w.ships[1],due=escort.watch.pending.due;
  step(w,due-1);assert.equal(escort.officerLog.orders,0);
  assert.equal(order(w,[1],'helm',{value:0}),'');
  const check=()=>{
   c.battle.record={at:w.tick,commands:structuredClone(w.commands)};
   const b=fromArchive(c);
   assert.deepEqual(replay(b.spec,b.record.commands,b.record.at),w);
  };
  check();
  step(w,1);assert.equal(escort.officerLog.orders,1);
  step(w,93);check();
  assert.equal(escort.watch.tactic,'rear');
 }
});

test('旧版本号 1 至 6 仍遵守各自舵令和撤离规则，并能按原刻重放',()=>{
 for(const rules of [1,2,3,4,5,6]){
  const spec={...SCENARIOS[0],rules,seed:6123},w=createBattle(spec);
  if(rules<6)assert.ok(order(w,[1],'gear',{value:3}));
  assert.equal(order(w,[1],'turn',{amount:25}),'');
  step(w,63);assert.equal(order(w,[1],'hold'),'');step(w,150);
  assert.equal(order(w,[],'retreat'),'');step(w,6);
  for(const u of w.ships){assert.equal(u.canvas,undefined);assert.equal(u.pivot,undefined)}
  assert.deepEqual(replay(spec,w.commands,w.tick),w);
  if(rules<6)assert.equal(w.outcome.reason,'主动撤离');
  else assert.ok(w.withdrawal&&!w.outcome);
 }
});

test('档案中风向、帆量、侧移、差动和动力类型异常时，在创建舰位前拒绝',()=>{
 const origin=make();
 for(const wind of [null,'bad',false,NaN,Infinity]){
  const c=structuredClone(origin);c.battle.spec.wind=wind;
  assert.throws(()=>validateState(c),/风向/);
  assert.throws(()=>createBattle(c.battle.spec),/风向/);
 }
 for(const [key,value] of [['canvas',-.1],['canvas',1.01],['pivot',-1.1],['leeway',11],['trim',2],['transverse',2],['rudder',NaN]]){
  const c=structuredClone(origin);c.battle.spec.approach.engines[0][key]=value;
  assert.throws(()=>validateState(c),/车钟|舵角/);
 }
 for(const rules of [6,7]){
  const c=structuredClone(origin);
  c.battle.spec.rules=rules;
  if(rules===7)c.battle.spec.friends[0].drivetrain='twin';
  assert.throws(()=>validateState(c),/动力/);
 }
});

test('新档两舰 · 五种阵型仅在主动选择的教学里留出第一炮的射线，自然接触保留实测站位',()=>{
 for(const lead of ['kite','swift','freight','winch'])for(const form of ['screen','wedge','wake','custom','abreast']){
  const spec=approach({lead,form,founder:{},lesson:true}).battle.spec;
  assert.equal(spec.approach.lesson,true);
  const w=createBattle(spec),[flag,escort]=w.ships;
  assert.equal(w.contact,'lesson');
  assert.deepEqual([flag.serial,escort.serial],[1,4]);
  assert.equal(escort.watch.captain,'maeve');
  assert.equal(order(w,[1],lead==='winch'?'skill':'fire',{target:w.priority}),'',lead+' / '+form);
  const real=approach({lead,form,founder:{},lesson:false}).battle.spec;
  const normal=createBattle(real),[f,e]=normal.ships;
  assert.ok(normal.marine);
  close(e.x-f.x,real.approach.stations[1].dx);close(e.z-f.z,real.approach.stations[1].dz);
 }
});
