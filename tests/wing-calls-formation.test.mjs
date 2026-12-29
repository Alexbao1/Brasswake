import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy,holdCourse} from '../src/game/voyage.js';
import {addShip,capacity,deposit} from '../src/game/company.js';
import {D,xy,dist,coords} from '../src/math.js';
import {setPace} from '../src/game/cruisePace.js';
import {fixShip} from '../src/game/reckoning.js';
import {open,cacheAt} from '../src/game/pilotage.js';
import {berths} from '../src/game/archipelago.js';
import {checkStragglers,keepClear} from '../src/game/rightOfWay.js';

function pair({front='swift',wing='freight',sail=false,form='wake',h=.06,initial=0,throttle=100,lag=0,
 pos={x:-57000,z:-77555},time=440,load=false,many=1,cell=48}={}){
 const c=newCampaign({seed:7123,founder:{}});
 const fleet=[];
 for (const type of [front,...Array(many).fill(wing)])fleet.push(addShip(c,type,'试航',{join:false}));
 if(sail)for(const u of fleet.slice(1))u.drivetrain='sail';
 c.fleet=fleet.map(u=>u.id);
 if(load)deposit(c.cargo,'grain',Math.floor(capacity(c)*.95));
 const v=new Convoy(c),{lead,n}=v;
 Object.assign(n,{time,form,anchor:'up',guide:false,lines:false});
 if(form==='custom')n.custom[n.fleet[1].id]=cell;
 Object.assign(lead,pos,{h});
 for(const [i,u] of n.fleet.entries()){
  const mark=i?v.station(i):lead;
  Object.assign(u,mark,xy(mark,i?-lag:0),{anchored:false,speed:initial,shaft:initial,gear:3,vx:Math.cos(h)*initial,vz:Math.sin(h)*initial,canvas:initial/v.info[i].speed});
 }
 assert.ok(open(lead,350));fixShip(n);assert.ok(setPace(n,throttle));assert.ok(holdCourse(n,h));
 return v;
}

// Real helm, orders, currents and station following. Only the initial
// scene is staged. A call must not make the admiral change speed.
function run(v,seconds,{dt=.05,turn,respond}={}){
 const {n,lead}=v,calls=[],start=n.time;
 let last=v.call;
 for(let i=0;i<Math.round(seconds/dt);i++){
  const time=i*dt;
  v.alert=false;
  v.tick(dt,turn?.(time)||0);
  assert.ok(!n.report&&v.forced==null&&!n.impacts);
  if(!v.call||last===v.call)continue;
  last=v.call;
  assert.ok(v.alert);
  const p=n.fleet[last.i],slot=v.station(last.i);
  calls.push({...last,seconds:n.time-start,astern:-coords(lead,p).f,range:dist(p,slot)});
  respond?.(last);
 }
 return calls;
}
const moves=calls=>calls.map(({move,cause})=>[move,cause]);

test('掉队 · 明轮雨燕与驮鲸持续拉开后早报，玩家降速，稳定归队只回一次',()=>{
 for(const dt of [.05,.15]){
  const v=pair(),{n}=v,heading=n.hold;
  const calls=run(v,175,{dt,respond:r=>{
   if(r.move!=='astern')return;
   assert.equal(n.gear,3);assert.equal(n.hold,heading);
   assert.ok(setPace(n,40));
  }});
  assert.deepEqual(moves(calls),[['astern','pace'],['caught','pace']]);
  const [ask,back]=calls;
  assert.ok(ask.seconds>8&&ask.seconds<28&&ask.gap>=85&&ask.gap<200);
  assert.ok(ask.ask&&!ask.urgent);assert.equal(back.ask,false);
  assert.ok(back.seconds>ask.seconds+25&&back.i===ask.i&&back.range<25);
  assert.equal(n.cruiseMark,40);assert.equal(n.hold,heading);
 }
});

test('掉队 · 满速不调令只有一次呼叫，快船不迁就慢船；环护前哨并肩时不催促',()=>{
 const v=pair({form:'screen'});
 const calls=run(v,330,{dt:.15});
 assert.deepEqual(moves(calls),[['astern','pace']]);
 assert.ok(calls[0].astern>40&&calls[0].seconds<36);
 assert.ok(v.lead.speed>15&&v.formation.worst>1000);
 const balanced=pair({throttle:55,load:true});
 assert.deepEqual(run(balanced,140,{dt:.15}),[]);
});

test('掉队 · 迎风帆船看本地风，实际绕外弯看阵位，起步看加速过程',()=>{
 const wind=pair({wing:'swift',sail:true,h:135*D,pos:{x:-27000,z:22000}});
 assert.deepEqual(moves(run(wind,35)),[['upwind','wind']]);
 const outer=pair({wing:'swift',form:'abreast',throttle:80,initial:12,pos:{x:-27000,z:22000}});
 const calls=run(outer,115,{turn:t=>t>=8&&t<18?1:0});
 assert.deepEqual(moves(calls),[['astern','turn'],['caught','turn']]);
 assert.ok(calls[0].seconds>12&&calls[0].seconds<20);
 const load=pair({wing:'citadel',load:true,throttle:45});
 assert.deepEqual(moves(run(load,24)),[['astern','start']]);
 const slow=pair({wing:'citadel',initial:8});
 assert.deepEqual(moves(run(slow,50)),[['astern','pace']]);
});

test('掉队 · 追近中的僚舰、已在后卫阵位的船和被要求绕行的船不催促',()=>{
 const returning=pair({front:'freight',wing:'swift',lag:400,initial:8});
 const escort=returning.n.fleet[1];
 Object.assign(escort,{speed:15,shaft:15,vx:15*Math.cos(escort.h),vz:15*Math.sin(escort.h)});
 // An actual keepClear warning while overtaking remains legitimate.
 assert.ok(!run(returning,44).some(r=>['astern','upwind','caught'].includes(r.move)));
 assert.ok(returning.formation.worst<130);
 const aft=pair({form:'custom',cell:76,throttle:45,initial:7});
 assert.ok(coords(aft.lead,aft.n.fleet[1]).f< -400);
 assert.deepEqual(run(aft,70),[]);
 for(const mode of ['pilot','pilotApproach','haul','anchor','emergency','avoid','passing','newFlag','nearPort','nearCargo','tide','threat']){
  const v=pair({lag:385,initial:8}),{n}=v;
  if(mode==='pilot')n.path=[xy(v.lead,4500)];
  if(mode==='pilotApproach')n.approach={stage:'helm',port:0};
  if(mode==='haul')n.job={kind:'lift'};
  if(mode==='anchor')n.anchor='drop';
  if(mode==='emergency')v.closeUntil=n.time+5;
  if(mode==='avoid')v.avoid[1]={until:n.time+2};
  if(mode==='passing')v.orders[1]={pass:1};
  if(mode==='newFlag')n.signal={form:'screen',at:n.time,replies:[2]};
  if(mode==='tide')n.fleet[1].vx+=1.4;
  if(mode==='threat')v.contact={cap:1};
  if(mode==='nearPort'||mode==='nearCargo'){
   const target=mode==='nearPort'?berths[0]:cacheAt(n,0);
   Object.assign(v.lead,xy(target,42,0,v.lead.h));
   Object.assign(n.fleet[1],xy(v.station(1),-385));
  }
  checkStragglers(v);assert.equal(v.call,undefined,mode);
 }
});

test('掉队 · 旗令把后卫调到前哨，阵位瞬间前移不能算作持续掉速',()=>{
 const v=pair({wing:'swift',initial:8}),{n}=v;
 n.signal={form:'custom',at:n.time,replies:[2]};
 checkStragglers(v);n.time+=3;
 n.signal=null;n.form='custom';n.custom[n.fleet[1].id]=4;
 assert.ok(-coords(v.station(1),n.fleet[1]).f>500);
 for(let i=0;i<6;i++){
  checkStragglers(v);n.time+=2;
  assert.equal(v.call,undefined);
 }
});

test('掉队 · 高倍速多舰同时掉队只报一艘，追上后由原船确认，航行与存档原样',()=>{
 const v=pair({many:3}),{n}=v,calls=[];
 let last;
 for(let i=0;i<45&&n.time<900;i++){
  v.advance(.1,256);
  if(!v.call||v.call===last)continue;
  assert.ok(v.alert);last=v.call;calls.push(last);
  if(last.move==='astern'){
   assert.equal(n.fleet[last.i].id,v.formation.laggard);
   assert.ok(setPace(n,40));
  }
 }
 assert.deepEqual(moves(calls),[['astern','pace'],['caught','pace']]);
 assert.equal(calls[0].i,calls[1].i);assert.equal(n.impacts,0);
 assert.ok(n.time>800&&v.formation.worst<8);
 const speaking=pair(),silent=pair();silent.nextRoll=Infinity;
 assert.equal(run(speaking,90).length,1);assert.deepEqual(run(silent,90),[]);
 assert.deepEqual(speaking.c,silent.c);
});

test('掉队 · 避碰通报可立即抢占，回报需实际求援，换阵或短暂掠过阵位不报平安',()=>{
 const v=pair({lag:420,initial:8}),{n,lead}=v,p=n.fleet[1];
 checkStragglers(v);assert.equal(v.call.move,'astern');
 const warn=v.call;assert.equal(warn.cause,undefined);
 Object.assign(lead,{h:0,vx:9,vz:0,speed:9,shaft:9});
 Object.assign(p,xy(lead,18,-65),{h:Math.PI/2,vx:0,vz:9,speed:9,shaft:9});
 v.lastOrder={speed:9,helm:0};
 keepClear(v,1,{speed:9,helm:0});
 assert.notEqual(v.call,warn);assert.ok(v.call.urgent);
 const q=pair({lag:390,initial:9});
 const saved=structuredClone(q.c);
 checkStragglers(q);assert.deepEqual(q.c,saved);
 const first=q.call;
 assert.ok(first.ask);
 q.n.time+=22;Object.assign(q.n.fleet[1],q.station(1));
 checkStragglers(q);assert.equal(q.call,first);
 q.n.form='abreast';
 for(let i=0;i<6;i++){
  q.n.time+=2;Object.assign(q.n.fleet[1],q.station(1));
  checkStragglers(q);assert.equal(q.call,first);
 }
});
