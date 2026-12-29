import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {bottomWatch} from '../src/game/world/shoals.js';
import {Convoy,localFlow} from '../src/game/voyage.js';
import {fronts,movingFront,weatherField,waterWeather,heavyWeather,windStrength} from '../src/game/weather.js';
import {afterActionPlot} from '../src/game/afterActionPlot.js';
import {windAt} from '../src/game/atlas.js';
import {sailFactor,CLOSE_HAUL,windAngle} from '../src/game/propulsion.js';
import {crossCurrent,steerShip} from '../src/game/shiphandling.js';
import {D,angle,dist,xy} from '../src/math.js';

const peak=Math.PI/(2*.029),day=1;
const storm=movingFront(fronts.find(b=>b.outer),day,peak);
const edge=(d,h=Math.PI)=>xy(storm,storm.r+d,0,h);
const close=(a,b,tolerance=1e-7)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);

function transit(d,other,heading,polar=heading){
 const c=newCampaign({founder:{}}),v=new Convoy(c),n=v.n;
 Object.assign(n,{time:peak-.05,gear:3,anchor:'up',wake:[],legMiles:300,cleared:true});
 for(const [i,p] of n.fleet.entries()){
  Object.assign(p,edge(i?other:d,polar),{h:heading,anchored:false,gear:3,canvas:1,speed:9,shaft:9,
   vx:9*Math.cos(heading),vz:9*Math.sin(heading)});
 }
 return v;
}

test('雨脚内外 · 风速、方向、流速和舵压连续，见雨和瞭望仍认原边界',()=>{
 const c=newCampaign({founder:{}}),v=new Convoy(c);
 const [s]=v.info;
 v.n.time=peak;
 const readings=d=>{
  const p=edge(d),field=weatherField(c,peak,p),kind=field.zone?.kind||'';
  const flow=localFlow(p,peak,day,field);
  assert.deepEqual(localFlow(p,peak,day,kind),flow);
  assert.deepEqual(localFlow(p,peak,day,waterWeather(p,peak,day)),flow);
  Object.assign(v,{cloud:field.bank,weather:kind,wind:flow.wind});
  Object.assign(v.lead,p,{h:Math.PI/2,canvas:1});
  const order={speed:s.speed,helm:0};
  heavyWeather(v,v.lead,s,order);
  return {...flow,force:order.seaForce||0,helm:order.helm,strength:windStrength(v),kind};
 };
 const clear=readings(400),outside=readings(.01),inside=readings(-.01),core=readings(-400);
 assert.equal(clear.strength,7);close(angle(clear.wind-windAt(day)),0);
 assert.equal(outside.kind,'');assert.equal(inside.kind,'wind');
 assert(core.strength>16&&core.strength<20&&outside.strength>9&&outside.strength<core.strength);
 assert(angle(core.wind-clear.wind)>65*D&&outside.force>0&&outside.force<core.force);
 assert(Math.abs(angle(inside.wind-outside.wind))<.01*D);
 assert(dist(inside.current,outside.current)<.002);
 for(const k of ['strength','force','helm'])close(inside[k],outside[k],.002);
});

test('满帆与收帆 · 手操或保向保留帆令，领航减到二档，抛锚后不再吃舵',()=>{
 const downwind=localFlow(edge(-550),peak,day).wind,h=angle(downwind+Math.PI/2);
 const manual=transit(-550,-730,h,Math.PI),pilot=transit(-550,-730,h,Math.PI);
 manual.n.hold=h;
 pilot.n.going='chart';pilot.n.path=[xy(pilot.lead,3400,0,h)];
 for(const v of [manual,pilot])v.tick(.05,0);
 close(manual.lastOrder.speed,manual.info[0].speed);assert.equal(manual.n.gear,3);
 close(pilot.lastOrder.speed,pilot.info[0].speed*.65);assert.equal(pilot.n.gear,2);
 const ship=manual.lead,s=manual.info[0],trimmed={speed:s.speed*.65,helm:0};
 ship.canvas=.65;
 heavyWeather(manual,ship,s,trimmed);
 assert(trimmed.seaForce<manual.lastOrder.seaForce*.5);
 assert(Math.abs(trimmed.helm)<Math.abs(manual.lastOrder.helm));
 for(const key of ['anchor','lock']){
  const order={speed:0,helm:0,[key]:true},before={...order};
  heavyWeather(manual,ship,s,order);assert.deepEqual(order,before);
 }
});

test('雨墙内原逆行航迹穿过浅滩，先提醒船底、让倍速降下来',()=>{
 const h=angle(localFlow(edge(-440),peak,day).wind+Math.PI);
 const v=transit(-440,440,h,h+Math.PI);
 v.tick(.05,0);
 assert.equal(bottomWatch(v)?.stage,'ahead');
 assert.equal(v.slow,true);assert.equal(v.call?.move,undefined);
});

test('舰队跨雨墙 · 舵手取各船的风和流，落后报告只看落后那艘是否迎风',()=>{
 const h=angle(localFlow(edge(-440),peak,day).wind+Math.PI);
 for(const rainAft of [true,false]){
  // The exact reciprocal track now reaches the shallow reef before the
  // straggler report. Keep this isolated weather test in deep water.
  const v=rainAft?transit(440,-440,h):transit(-440,440,h,h+Math.PI-21*D);
  const {n,c,lead}=v,wing=n.fleet[1];
  const here=localFlow(lead,peak,day,weatherField(c,peak,lead));
  const there=localFlow(wing,peak,day,weatherField(c,peak,wing));
  const before=wing.shaft,expected={...wing};
  v.tick(.05,0);
  assert.equal(v.call?.move,rainAft?'upwind':'astern');
  assert.equal(v.weather,rainAft?'':'wind');
  assert.equal(v.wind,here.wind);assert.equal(n.wind,here.wind);
  assert.deepEqual(v.current,here.current);
  const order=v.orders[1];
  assert.equal(order.wind,there.wind);assert.notEqual(order.wind,n.wind);
  assert.equal(sailFactor(h,order.wind)===0,rainAft);
  if(rainAft){
   close(Math.abs(windAngle(order.aim,order.wind)),CLOSE_HAUL);
   assert(wing.shaft<before&&wing.gear===2);
  }else assert(wing.shaft>before);
  assert(!('seaForce' in order));
  const applied={...order};
  heavyWeather({wind:there.wind,n,lead},expected,v.info[1],applied,there.pressure);
  steerShip(expected,v.info[1],applied,.05,there.current,n.time);
  close(wing.vx,expected.vx);close(wing.vz,expected.vz);
  const command={...order};
  v.tick(.05,0);
  assert.equal(v.orders[1].helm,command.helm);assert.equal(v.orders[1].speed,command.speed);
 }
});

test('接战横穿雨墙 · 战后随移动雨区逐段采流，和航海领航共用一片水',()=>{
 const {n,c,lead}=transit(740,850,0,Math.PI);
 const reference={...lead},dry={...lead},time=140,run=1600;
 // Subsecond reference on the western, unobstructed side of the shoal.
 for(let i=0;i<time*20;i++){
  const at=n.time+(i+.5)/20,field=weatherField(c,at,reference);
  const {current}=localFlow(reference,at,c.day,field);
  reference.x+=(run/time+current.x)/20;reference.z+=current.z/20;
  const u=crossCurrent(dry,at,windAt(c.day));
  dry.x+=(run/time+u.x)/20;dry.z+=u.z/20;
 }
 afterActionPlot(c,{limit:420,seaTrack:true},{time,atSea:{x:run,z:0,h:0,run,turn:0}});
 assert(dist(lead,reference)<1);assert(dist(lead,dry)>10);
 // Returning to the voyage resets the battle's wind. A second contact
 // before the first tick must inherit the rain at this point.
 n.wind=null;
 const resumed=new Convoy(c),flow=localFlow(lead,n.time,c.day);
 assert(flow.pressure>0);assert.equal(resumed.wind,flow.wind);
 assert.equal(n.wind,flow.wind);assert.deepEqual(resumed.current,flow.current);
});

test('练习航道 · 同一片雾与雨的视界边界一致，雾不会像阵风一样推舵',()=>{
 const v=new Convoy(newCampaign({founder:{}})),{n,c,lead}=v;
 n.exerciseFront={...xy(lead,790),r:800,kind:'fog',id:storm.id};
 const fog=weatherField(c),still=localFlow(lead,n.time,c.day,fog);
 assert.equal(fog.zone.kind,'fog');assert.equal(still.pressure,0);
 assert.equal(windStrength({cloud:fog.bank,n,weather:'fog'}),7);
 n.exerciseFront.kind='wind';
 const rain=weatherField(c);
 assert.equal(rain.zone.kind,'wind');close(rain.bank.range,fog.bank.range);
 assert(rain.pressure>.4&&rain.pressure<.6);
 assert.equal(waterWeather(lead,n.time,c.day,n.exerciseFront).pressure,rain.pressure);
});
