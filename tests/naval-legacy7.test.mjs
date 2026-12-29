import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,replay,order,step} from '../src/sim/battle.js';
import {D} from '../src/math.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';

// Recorded on the v7 kernel before prop wash, wind-angle sheet power
// and steering-fin drag. 'plain' is an untrimmed sail, 'sail' also
// covers the short-lived v7 contact request with a line already hauled in.
// Each row is x, z, heading, speed, yaw rate and actual driveshaft speed.
const times=[36,96,151,210];
const recorded={
 plain:[
  [1.914892875,0.056340278,0.007473338,2.29275093,0.011967281,8.382200759],
  [15.623559723,0.909333215,0.0520159,6.787706087,0,10.789632943],
  [35.981302932,1.939994424,-0.014406302,6.049052145,-0.047622718,0],
  [48.42005256,1.434752997,-0.043076592,3.434245513,0.018248337,3.539397551]
 ],
 sail:[
  [1.914535942,0.277748102,0.00746367,2.29275093,0.011946015,8.382200759],
  [15.618773661,1.289448992,0.05168341,6.787706087,-0.000191898,10.346313473],
  [35.732230584,2.357168405,-0.012879092,5.910438374,-0.045919131,0],
  [47.859782573,1.899980313,-0.040267311,3.440701885,0.018294476,3.546326154]
 ],
 winch:[
  [1.948949506,0.007169406,0.008490979,2.326549948,0.013324676,8.419513978],
  [15.798754081,0.617772761,0.05715619,6.841514319,0,12.085555949],
  [36.747485091,1.394725203,-0.024958416,6.330851299,-0.056763796,0],
  [49.657994834,0.61742516,-0.058190161,3.77531911,0.023607526,4.175313345]
 ],
 dawn:[
  [1.100389287,0.004201057,0.009281401,1.324426168,0.016971582,5.228307692],
  [9.333729667,0.477222823,0.078558281,4.128106168,0,10.404182319],
  [23.109887742,1.439217298,0.040546811,4.70442249,-0.041093482,0],
  [33.399890244,1.46082225,-0.002580441,2.779727225,0.021345762,3.485538462]
 ],
 kite:[
  [1.915043652,0.006129982,0.007473338,2.29275093,0.011967281,8.382200759],
  [15.635833833,0.551815437,0.0520159,6.787706087,0,11.857979255],
  [36.471420101,1.2808499,-0.018479306,6.328568789,-0.050879951,0],
  [49.481534553,0.619819863,-0.049773521,3.803178375,0.020444028,4.040481265]
 ],
 swift:[
  [3.392595165,0.037042932,0.024230829,3.992274462,0.035847757,13.93006993],
  [26.585979869,2.742249439,0.146266922,11.462274462,0,15.191153522],
  [58.991638578,6.177115083,-0.033337701,9.036065522,-0.125423034,0],
  [76.227047774,4.403028253,-0.092235066,4.789434422,0.048122784,5.043448553]
 ],
 gyro:[
  [2.010487724,0.009031379,0.010388348,2.401556958,0.016356833,8.708681602],
  [16.313295492,0.783910822,0.070329236,7.071587467,0,12.671030615],
  [37.965785247,1.778940258,-0.029581185,6.554277239,-0.069603513,0],
  [51.342211689,0.801680143,-0.070744961,3.918249748,0.028779066,4.364933935]
 ]
};
const track=u=>[u.x,u.z,u.h,u.speed,u.rudder,u.shaft];
const station={x:0,z:0,h:0,helm:0,speed:0,shaft:0,hold:true,guide:0,auto:false,autoOrders:false,fireAtWill:false,path:[]};
function drill(type,rules){
 const sail=type==='sail'||type==='plain';
 const lead=sail?{id:1,type:'kite',drivetrain:'sail'}:type;
 const cloth=type==='sail'?{sheet:-1,sheetSet:-1,canvas:1}:{};
 return {id:'helm-drift',rules,seed:44549,wind:120*D,ai:'cadet',reefs:[],friends:[lead],enemies:['freight'],
  deployment:[{...station,...cloth},{...station,x:880,z:820}]};
}
const log=[[0,'gear',3],[0,'helm',1],[64,'helm',0],[115,'gear',0],[115,'helm',-1],[162,'helm',0],
 [186,'gear',1],[186,'helm',1]].map(([tick,key,value])=>({tick,ids:[1],key,args:{value}}));

test('规则 7 · 六种动力、七段旧操舵记录保留原航迹和回舵惯性',()=>{
 for(const [type,route] of Object.entries(recorded)){
  const spec=drill(type,7);
  for(const [i,t] of times.entries()){
   const w=replay(spec,log,t);
   assert.equal(w.tick,t);assert.equal(w.rules,7);
   for(const [j,value] of track(w.ships[0]).entries()){
    assert.ok(Math.abs(value-route[i][j])<1e-8,type+' @ '+t+' / '+j+' = '+value);
   }
  }
 }
});

test('规则 8 · 实船与重放同轨，近风收帆索、低速单桨、停推展鳍各有取舍',()=>{
 assert.ok(BATTLE_RULES>=8);
 for(const type of Object.keys(recorded)){
  const spec=drill(type,8),w=createBattle(spec);
  assert.equal(w.rules,8);
  for(const {tick,ids,key,args} of log){
   step(w,tick-w.tick);assert.equal(order(w,ids,key,args),'');
  }
  step(w,times.at(-1)-w.tick);
  const stored=JSON.parse(JSON.stringify({...spec,rules:8}));
  assert.deepEqual(replay(stored,w.commands,w.tick),w);
  const at=(t,rules)=>replay({...spec,rules},log,t).ships[0];
  if(type==='sail'){
   assert.ok(at(96,8).shaft>at(96,7).shaft);
  }else if(type==='winch'){
   assert.ok(at(36,8).h>at(36,7).h);
  }else if(type==='dawn'){
   const a=at(151,8),b=at(151,7);
   assert.ok(a.rudder<b.rudder&&a.speed<b.speed);
  }else{
   assert.deepEqual(track(w.ships[0]),track(at(w.tick,7)));
  }
 }
});
