import test from 'node:test';
import assert from 'node:assert/strict';
import {D,dist,xy} from '../src/math.js';
import {newCampaign,engagePatrol} from '../src/game/campaign.js';
import {roster,equip} from '../src/game/company.js';
import {Convoy,drive,holdCourse,brake} from '../src/game/voyage.js';
import {hoist,lowerFlag} from '../src/game/seaOrders.js';
import {fixShip} from '../src/game/reckoning.js';
import {orderEscort} from '../src/game/stationKeeping.js';
import {reach,setCanvas,rigLimit} from '../src/game/sailing.js';
import {sailFactor,windAngle} from '../src/game/propulsion.js';
import {setSheet,sheetDrive} from '../src/game/seamanship.js';
import {hullResponse} from '../src/game/shipSize.js';
import {parseArchive,serialized} from '../src/ui/archive.js';
import {createBattle,replay,step} from '../src/sim/battle.js';
import {advanceDrive} from '../src/sim/navalMotion.js';

const dt=.15,sea={x:99000,z:44000};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' / '+b);
// P + B in open water. Only the initial states are placed by the test.
function pair({lead='swift',sheet=1,h=.06,p={x:-57000,z:-77555},lag=0,swap=false,motor=false}={}){
 const c=newCampaign({founder:{},lead,openingLetter:true});
 if(swap)assert.equal(roster(c,c.fleet[1],'flag'),'');
 if(motor)assert.equal(equip(c,c.ships.find(s=>s.id===c.fleet[1]),1,2),'');
 const v=new Convoy(c),{n}=v;
 Object.assign(n,{time:440,anchor:'up',lines:false,guide:false});
 n.fleet.forEach((o,i)=>Object.assign(o,xy(p,i*117,i*88,h),{h,anchored:false,speed:6,gear:3,shaft:6,canvas:1}));
 const station=v.station(1);
 Object.assign(n.fleet[1],station,xy(station,-lag));
 if(sheet!=null)assert.ok(setSheet(v.lead,sheet));
 fixShip(n);assert.equal(drive(n,3),'');assert.ok(holdCourse(n,h));
 return v;
}
function run(v,seconds,interval=dt){
 const {n}=v,p=n.fleet[1],s=v.info[1],marks=[];
 let max=0;
 for(let i=0;i<Math.round(seconds/interval);i++){
  const old=p.sheet??0,mark=p.sheetSet??0,x=p.x,z=p.z;
  v.tick(interval,0);
  assert.ok(!n.report&&v.forced==null);
  if((p.sheetSet??0)!==mark)marks.push(p.sheetSet);
  assert.ok(Math.abs((p.sheet??0)-old)<=interval/(3.2*hullResponse(s))+1e-10);
  assert.ok(Math.hypot(p.x-x,p.z-z)<interval*(s.speed*1.1+2));
  if(s.drive==='sail')assert.ok(v.orders[1].speed<=rigLimit(v,1)+1e-10);
  max=Math.max(max,v.formation.worst);
 }
 assert.equal(n.impacts,0);
 return {marks,max};
}

test('编队后帆 · 双雨燕松一格定向航行十分钟，僚舰只调一次，旗舰航迹不受干预',()=>{
 const v=pair(),p=v.n.fleet[1],held=v.n.hold;
 const {marks,max}=run(v,600);
 assert.ok(max<12,'最大离位 '+max);
 assert.deepEqual(marks,[1]);assert.equal(p.sheet,1);
 assert.equal(v.lead.sheetSet,1);assert.equal(v.n.hold,held);
 assert.ok(v.n.sailed>9400);assert.ok(!v.call);
 const other=pair({motor:true});run(other,600);
 assert.deepEqual(v.lead,other.lead);
 setSheet(v.lead,0);
 assert.deepEqual(run(v,15).marks,[0]);assert.equal(p.sheet,0);
});

test('编队后帆 · 迎斜风、顺风、帆效越过额定水速的小角区间，均由实际张帆推进',()=>{
 for(const [h,sheet] of [[77*D,-1],[-39*D,2],[22*D,1]]){
  const v=pair({p:sea,h,sheet}),p=v.n.fleet[1];
  const {max,marks}=run(v,150,.05);
  assert.ok(max<12,'风角 '+windAngle(h,v.wind)/D+' 离位 '+max);
  assert.deepEqual(marks,[sheet]);assert.equal(p.sheet,sheet);
  if(h===22*D)assert.ok(p.shaft>v.info[1].speed);
 }
});

test('编队后帆 · 常位、动力僚舰、余速够用的快船不动后帆，慢船在满帆下仍会落后',()=>{
 for(const options of [{sheet:null},{motor:true},{lead:'freight'},{lead:'kite'},{lead:'winch'}]){
  const v=pair(options),p=v.n.fleet[1];
  assert.deepEqual(run(v,85).marks,[]);
  assert.ok(!('sheetSet' in p)&&!('sheet' in p));
 }
 const v=pair({lead:'freight',swap:true}),p=v.n.fleet[1];
 const {marks}=run(v,95);
 assert.deepEqual(marks,[1]);
 assert.ok(p.speed<v.lead.speed-4&&v.formation.worst>400);
 assert.equal(v.call?.move,'astern');
});

test('编队后帆 · 离位快船按本舰风向追赶，不照搬旗舰的帆位，横风不滥调',()=>{
 for(const [a,k] of [[58,-1],[91,0],[132,1],[174,2]]){
  const v=pair({lag:175,p:sea}),p=v.n.fleet[1];
  v.wind=p.h+Math.PI-a*D;
  const before=structuredClone(p);
  orderEscort(v,1);
  assert.equal(p.sheetSet??0,k);
  for(const field of ['x','z','h','speed','shaft','wheel','sheet'])assert.equal(p[field],before[field]);
  assert.equal(v.lead.sheetSet,1);
 }
 const v=pair({lead:'kite',lag:175,p:sea});
 assert.deepEqual(run(v,125).marks,[1,0]);
 assert.ok(v.formation.worst<5);
});

test('编队后帆 · 同一个雨带内外，旗舰松一格而迎斜风的僚舰收紧',()=>{
 const h=77*D,v=pair({p:sea,h,lag:1020}),{n,lead}=v,p=n.fleet[1];
 n.time=480;
 n.exerciseFront={x:lead.x,z:lead.z,r:400,id:0,kind:'wind'};
 v.tick(dt,0);
 assert.ok(Math.abs(windAngle(h,n.wind))>120*D);
 assert.ok(Math.abs(windAngle(h,v.orders[1].wind))<60*D);
 assert.equal(lead.sheetSet,1);assert.equal(p.sheetSet,-1);
 assert.ok(lead.sheet>0&&lead.sheet<1&&p.sheet<0&&p.sheet> -1);
});

test('编队后帆 · 定向离位才主动追赶，追上或收帆后逐渐回常位',()=>{
 const v=pair({p:sea,sheet:null,lag:100});
 assert.deepEqual(run(v,180).marks,[1,0]);
 assert.ok(v.formation.worst<8);
 const stopped=pair({p:sea}),p=stopped.n.fleet[1];
 run(stopped,8);assert.equal(p.sheet,1);
 brake(stopped.n);
 assert.deepEqual(run(stopped,8).marks,[0]);assert.equal(p.sheet,0);
});

test('编队后帆 · 迎风航向和换挡交界上下摆动半度，水手不会反复换索',()=>{
 // Isolate trim and steering at a fixed gap. Only the local wind varies
 // about the boundary, while the same drive advances the sheet and helm.
 for(const [a,sheet] of [[48.7,-1],[51,-1],[70,-1],[109.5,1],[160,1],[160,2]]){
  const v=pair({p:sea,lag:175,sheet}),p=v.n.fleet[1];
  let changes=0;
  for(let i=0;i<600;i++){
   v.n.time+=dt;
   v.wind=p.h+Math.PI-(a+.5*Math.sin(i*dt))*D;
   const old=p.sheetSet??0,order=orderEscort(v,1);
   if((p.sheetSet??0)!==old)changes++;
   advanceDrive(p,v.info[1],{...order,wind:v.wind},dt);
  }
  assert.ok(changes<=1,a+'° 换索 '+changes+' 次');
 }
});

test('编队后帆 · 按正在传动的实索换算帆量，避让和换阵旗令具有优先权',()=>{
 const v=pair({p:sea}),p=v.n.fleet[1];
 p.sheet=.43;p.sheetSet=2;
 const power=sheetDrive(p.sheet,Math.sin(v.wind-p.h),Math.abs(windAngle(p.h,v.wind)));
 const factor=sailFactor(p.h,v.wind)*power;
 close(reach(v,1,p.h),factor*rigLimit(v,1));
 close(setCanvas(v,1,8,.15).speed*factor,8);
 p.sheet=2;
 const order={helm:.4,speed:0,move:'ease',aim:p.h+.1};
 v.avoid[1]={j:0,order,until:v.n.time+1};
 assert.equal(hoist(v.c,'wake'),'');
 const signal=structuredClone(v.n.signal);
 v.tick(.05,0);
 assert.equal(p.sheetSet,2);assert.equal(v.orders[1].speed,0);assert.ok(v.orders[1].helm>0);
 assert.deepEqual(v.n.signal,signal);assert.ok(lowerFlag(v.n));assert.equal(v.n.form,'screen');
 run(v,8);const here={...p};assert.equal(lowerFlag(v.n),'');
 assert.equal(v.n.form,'wake');assert.equal(dist(here,p),0);
});

test('编队后帆 · 僚舰拉索半途读档，继续航行与转入战斗各自保留实索、帆令和惯性',()=>{
 const v=pair(),{n,c}=v,p=n.fleet[1];
 for(let i=0;i<60&&!p.sheet;i++)v.tick(dt,0);
 assert.ok(p.sheet>0&&p.sheet<1);assert.equal(p.sheetSet,1);
 const copy=new Convoy(parseArchive(serialized(c)));
 run(v,1.05);run(copy,1.05);
 assert.deepEqual(copy.n.fleet,n.fleet);
 assert.ok(p.sheet>0&&p.sheet<1);
 n.pursuit[0]={...xy(v.lead,315,60),h:v.lead.h-3,speed:3};n.seen[0]=n.time;
 assert.equal(engagePatrol(c,0,false),'');
 const {spec}=parseArchive(serialized(c)).battle,w=createBattle(spec);
 const q=w.ships.find(u=>u.serial===p.id&&u.team===0);
 assert.ok(q);
 for(const k of ['sheet','sheetSet','speed','shaft','rudder','wheel'])close(q[k],p[k]);
 step(w,1);assert.ok(q.sheet>p.sheet&&q.sheet<1);
 step(w,145);assert.deepEqual(replay(spec,[],w.tick),w);
});
