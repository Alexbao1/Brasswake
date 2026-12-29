// A flagship under the player's helm crosses an ordered consort. Fixed
// headings, mirrored trials and a real battle tick. Initial positions and
// velocity are fixtures. No pilot controls are injected after deployment.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createBattle,tick} from '../src/sim/battle.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {vessel} from '../src/game/hulls.js';
import {footprints} from '../src/sim/cradle.js';
import {nearest} from '../src/sim/ram.js';
import {trafficAlert} from '../src/sim/navalTraffic.js';
import {dist,D} from '../src/math.js';

const idle={x:0,z:0,h:0,speed:0,vx:0,vz:0,hold:true,path:[],holdHeading:0,guide:0,auto:false,autoOrders:false,fireAtWill:false,attack:0,throttle:0};
const sail=(type,id,fit)=>({...vessel(type,id),drivetrain:'sail',fit:[0,fit,0,0]});
const r=(x,d=2)=>+x.toFixed(d);
export function crossingSpec({type='kite',wing='swift',side=1,seconds=10,drive=0,wind=side*Math.PI/4,rules=BATTLE_RULES}={}){
 const craft=(key,id)=>drive==='steam'?vessel(key,id):sail(key,id,drive);
 const vel=8.6,leg=vel*seconds,start={...idle,speed:vel,hold:false,throttle:.68,shaft:vel};
 return {rules,seed:326,wind,ai:'cadet',friends:[craft(type,1),craft(wing,2)],enemies:['freight'],reefs:[],limit:600,deployment:[
  {...start,x:-leg,vx:vel,helm:0},
  {...start,z:-leg*side,h:side*Math.PI/2,vz:side*vel,holdHeading:side*Math.PI/2,path:[{x:0,z:side*550}]},
  {...idle,x:1100,z:-1130,released:true}]};
}
export function crossingTrial(options){
 const spec=crossingSpec(options),w=createBattle(spec);
 const [f,u]=w.ships;
 let min=Infinity,time=0,spin=false,gap=Infinity,alert=0;
 const path=[];
 for(let i=0;i<30*20;i++){
  if(trafficAlert(w,f))alert++;
  tick(w);const d=dist(f,u);
  for(const h of footprints(f))for(const k of footprints(u)){
   const separation=Math.min(dist(h.a,nearest(h.a,k.a,k.b)),dist(h.b,nearest(h.b,k.a,k.b)),
    dist(k.a,nearest(k.a,h.a,h.b)),dist(k.b,nearest(k.b,h.a,h.b)))-h.r-k.r;
   gap=Math.min(gap,separation);
  }
  if(d<min){min=d;time=w.time}
  if(f.spin||u.spin)spin=true;
  if(w.tick%20===0)path.push([r(w.time,1),r(f.x,1),r(f.z,1),r(u.x,1),r(u.z,1),r(u.speed,2),r(u.h/D),r(u.goal.speed),r(u.goal.h/D)]);
 }
 return {...options,wind:spec.wind,closestAt:r(time),min:r(min),spin,clearance:r(gap,3),alert:r(alert/20),
  flagTurn:r(f.h/D),finish:r(u.z*options.side),speed:r(u.speed),path};
}
export function trafficTrials(name){
 const rows=[];
 for(const drive of [0,2,'steam'])for(const side of [-1,1])for(const seconds of [7,10,14,18]){
  rows.push(crossingTrial({drive,side,seconds}));
 }
 const summary=[0,2,'steam'].map(drive=>{
  const a=rows.filter(row=>row.drive===drive);
  return {drive,n:a.length,impact:a.filter(row=>row.spin).length,min:Math.min(...a.map(row=>row.min)),
   edge:Math.min(...a.map(row=>row.clearance)),passed:a.filter(row=>row.finish>0).length};
 });
 console.table(summary);
 if(name){
  assert.match(name,/^[a-z0-9_-]+$/i);
  const note='每秒输出时间、旗舰 x/z、僚舰 x/z、僚舰实速、艏向、航令、目标艏向。spin 表示足以诱发偏航的碰撞。clearance 取每 0.05 秒物理解算后的最小船体外缘间距，无法排除两个采样点间的瞬间接触。';
  writeFileSync(new URL('../qa/b15/'+name+'.json',import.meta.url),JSON.stringify({rules:BATTLE_RULES,note,summary,rows},null,1)+'\n',{flag:'wx'});
 }
}
if(process.argv[1]?.endsWith('naval-traffic.mjs'))trafficTrials(process.argv[2]);
