// Fixed course and no gunfire. The target is a marker upwind of the fleet,
// not an attack order. Use the same steps as the real-time battle, including
// contacts, the pilot and the crew after the flagship reaches the mark.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createBattle,tick,order} from '../src/sim/battle.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {vessel} from '../src/game/hulls.js';
import {dist,D,angle} from '../src/math.js';
import {station} from '../src/sim/helm.js';

export const still={x:0,z:0,h:0,speed:0,vx:0,vz:0,hold:true,path:[],holdHeading:0,
 guide:0,auto:false,autoOrders:false,fireAtWill:false,attack:0,throttle:0};
export const fitted=(type,id=1,fit=0)=>({...vessel(type,id),drivetrain:'sail',fit:[0,fit,0,0]});
export function drill(type='kite',fit=0,wind=Math.PI,extra={}){
 return {rules:BATTLE_RULES,seed:326,wind,ai:'cadet',friends:[fitted(type,1,fit)],enemies:['freight'],reefs:[],limit:600,
  deployment:[{...still},{...still,x:1100,z:-1130,released:true}],...extra};
}
const r=(x,d=2)=>+x.toFixed(d);
export function fleetSpec({lead='kite',fit=0,wind=0,escorts=true,duo=false,reefs=[]}={}){
 const fleet=[fitted(lead,1,fit),...(!escorts?[]:duo?[fitted('swift',4)]:[fitted('swift',2),fitted('swift',3)])];
 return drill(lead,fit,Math.PI+wind*D,{friends:fleet,reefs,
  deployment:[...fleet.map((_,i)=>({...still,x:-170-i*128})),{...still,x:1100,z:-1130,released:true}]});
}
export function fleetTrial(options={}){
 const {range=595,form='wake',trace=false}=options;
 const spec=fleetSpec(options),w=createBattle(spec),ships=w.ships.filter(u=>!u.team),u=ships[0];
 const p={x:u.x+range,z:0};
 assert.equal(order(w,ships.map(o=>o.id),'course',{p,form}),'');
 let min=null,impact=false,peak=0,arrival=0,tacks=0,old=0,stop=0,largestStep=0,largestTurn=0;
 const errors=()=>ships.slice(1).map(s=>r(dist(s,station(w,s))));
 const path=[];
 for(let i=0;i<10000&&!w.outcome;i++){
  const x=u.x,z=u.z,h=u.h;
  tick(w);largestStep=Math.max(largestStep,Math.hypot(x-u.x,z-u.z));
  largestTurn=Math.max(largestTurn,Math.abs(angle(h-u.h))/D);
  if(u.tack&&old&&u.tack!==old)tacks++;
  if(u.tack)old=u.tack;
  for(const [j,a] of ships.entries()){
   if(a.spin)impact=true;
   for(let k=0;k<j;k++)min=Math.min(min??Infinity,dist(a,ships[k]));
  }
  if(!u.path.length&&!arrival)arrival=w.time;
  if(!stop&&arrival&&Math.abs(u.speed)<.05)stop=w.time;
  if(w.tick%4===1)peak=Math.max(peak,...errors());
  if(trace&&(w.tick===1||w.tick%100===0))path.push([r(w.time),...ships.map(s=>[r(s.x),r(s.z),r(s.h/D),r(s.speed),s.tack||0]),errors()]);
  if(arrival&&w.time>arrival+80)break;
 }
 return {...options,range,form,tacks,arrival:r(arrival),stop:r(stop),impact,closest:min===null?null:r(min),
  peak:r(peak),mark:r(dist(u,p)),errors:errors(),speeds:ships.map(s=>r(s.speed)),elapsed:r(w.time),
  maxStep:r(largestStep,4),maxTurn:r(largestTurn,4),...(trace?{path}:{})};
}
export function fleetTests(name,mode='three'){
 assert.ok(['duo','three'].includes(mode));
 const rows=[],duo=mode==='duo';
 for(const lead of duo?['swift','kite','winch','freight']:['kite','winch','freight']){
  for(const wind of [0,10,-10,20,-20,25,-25,30,-30,35,-35,40,-40,43,-43,48,-48,51,-51,70,-70,90,-90,135,-135,180]){
   rows.push(fleetTrial({lead,wind,duo,trace:wind===0||wind===35}));
  }
 }
 const solo=['kite','swift','winch','freight'].flatMap(lead=>[135,350,595,915].map(range=>fleetTrial({lead,range,escorts:false,trace:range===595})));
 const summary=[...new Set(rows.map(s=>s.lead))].map(lead=>{
  const a=rows.filter(row=>row.lead===lead);
  return {lead,n:a.length,arrive:a.filter(s=>s.arrival).length,impact:a.filter(s=>s.impact).length,
   settled:a.filter(s=>s.speeds.every(x=>Math.abs(x)<.15)).length,peakGap:Math.max(...a.map(s=>s.peak)),
   endGap:Math.max(...a.flatMap(s=>s.errors)),maxDistance:Math.max(...a.map(s=>s.mark)),maxTurn:Math.max(...a.map(s=>s.maxTurn))};
 });
 console.table(summary);
 if(name){
  assert.match(name,/^[a-z0-9_-]+$/i);
  const note=(duo?'双舰直接编队，四种船带 4 号雨燕。':'三舰直接编队，三种船带两艘雨燕。')+
   '未委任船长。同一开阔水面、航点正东。风 0 表示正顶风，180 为顺风。到达后继续 80 秒，误差为僚舰到各自尾迹阵位的距离。impact 只记录足以触发碰撞偏航的接触。';
  writeFileSync(new URL('../qa/b15/'+name+'.json',import.meta.url),JSON.stringify({rules:BATTLE_RULES,note,summary,rows,solo},null,1)+'\n',{flag:'wx'});
 }
}
if(process.argv[1]?.endsWith('naval-sailing.mjs'))fleetTests(process.argv[2],process.argv[3]);
