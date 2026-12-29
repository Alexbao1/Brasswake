import {fleetSpec,still} from './naval-sailing.mjs';
import {approach,addScout} from './naval-trials.mjs';
import {createBattle,order,tick} from '../src/sim/battle.js';
import {D,dist,xy} from '../src/math.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {NavalCalls} from '../src/ui/navalCalls.js';
import {newCampaign} from '../src/game/campaign.js';
import {watchSnapshot} from '../src/game/captains.js';
const r=(v,n=2)=>+v.toFixed(n);
const rig=(w,value)=>order(w,[1],'gear',{value});
const rudder=(w,value)=>order(w,[1],'helm',{value});

// Keep the measured approach, hulls and command book. Move enemy ships
// outside the exercise and suppress fire so the only impacts are friendly.
export function chartTrial(type,wind,form,duo=false,speed=7.2,mirror=false){
 const bearing=(Math.PI+wind*D)%(2*Math.PI);
 const spec=approach({lead:type,founder:{},scout:!duo,seed:310739,form,h:0,wind:bearing,speed,range:345}).battle.spec;
 if(mirror)for(const s of spec.approach.stations)s.dz=-s.dz;
 // This controlled drill compares port/starboard under a fixed wind.
 // Live campaign fronts would overwrite the test bearing on tick one.
 delete spec.skyOrigin;
 spec.reefs=[];spec.ai='cadet';
 spec.deployment=[...spec.friends.map(()=>({fireAtWill:false})),...spec.enemies.map((_,i)=>({...still,x:1185,z:-1150+i*200,released:true}))];
 return spec;
}
function synthetic(type,wind,fit,style,side){
 const c=addScout(newCampaign({founder:{},lead:type,seed:310739}));
 const spec=fleetSpec({lead:type,wind,fit});
 spec.officers=watchSnapshot(c);
 spec.friends.forEach((v,i)=>{v.id=c.fleet[i]});
 const front={x:-190,z:-240*side,h:0},speed=7.2;
 for(const [i,o] of spec.deployment.slice(0,3).entries()){
  const far=style==='ahead';
  const loc=xy(front,i?(far?65:style==='wake'?-128*i:-96):0,i&&style!=='wake'?(i===1?1:-1)*(far?100:63):0);
  Object.assign(o,loc,{speed,vx:speed,vz:0,hold:false,throttle:.68,shaft:speed,canvas:.68});
 }
 return spec;
}
export function turnTrial({type='kite',wind=0,side=1,fit=0,degrees=122,signal=false,view=false,style='wedge',chart=false,duo=false,speed=7.2,mirror=false}={}){
 const spec=chart?chartTrial(type,wind,style,duo,speed,mirror):synthetic(type,wind,fit,style,side);
 const w=createBattle(spec),all=w.ships.filter(u=>!u.team),[f,v,s]=all;
 assert.equal(all.length,duo?2:3);
 if(chart)assert.equal(w.marine,true);
 const calls=new NavalCalls();
 let finish=0,impact=false,first=null,gap=1e5,peak=0,heard=[],traces=[],avoid=0,pending=0,receipt=0;
 rig(w,3);
 const limit=degrees>122?2800:2140;
 for(let i=0;i<limit&&!w.outcome;i++){
  if(i===120)rudder(w,side);
  if(i===155&&signal){order(w,[1],'pennant',{tactic:'rear',ship:2});pending=v.watch.pending?.due;}
  if(!finish&&f.h*side>=degrees*D){rudder(w,0);finish=w.time}
  tick(w);
  if(v.officerLog?.orders&&!receipt)receipt=w.tick;
  const call=calls.sample(w,f,1);
  if(call&&call.until!==heard.at(-1)?.until)heard.push({...call,t:w.time});
  if(!impact&&all.some(a=>a.spin)){impact=true;first={at:r(w.time),who:all.filter(a=>a.spin).map(a=>a.id)}}
  if(all.some(a=>a.intent==='避让友舰'))avoid++;
  gap=Math.min(gap,dist(f,v),s?Math.min(dist(f,s),dist(v,s)):Infinity);
  peak=Math.max(peak,dist(f,v),s?dist(f,s):0);
  if(view&&i%100===0)traces.push([r(w.time),...all.map(a=>[r(a.x,0),r(a.z,0),r(a.h/D,0),r(a.speed,1),a.intent==='避让友舰'?'避':a.tack||0].join(',')),r(gap,1)].join('  '));
  if(finish&&w.time-finish>35)break;
 }
 
 return {type,wind,side,fit,degrees,signal,style,chart,duo,turn:r(finish),gap:r(gap),peak:r(peak),impact,first,avoid:r(avoid/20),heard:heard.map(c=>c.kind),pending,receipt,tail:s?r(dist(f,s)):null,rear:r(dist(f,v)),...(view?{traces,voices:heard}:{})};
}
export function watchTests(name,mode='fixture'){
 const chart=mode!=='fixture',mixed=mode==='holdout'||mode==='duo-check',duo=mode==='duo'||mode==='duo-check';
 const rows=[],styles=chart?['wedge','screen','abreast','wake']:['wedge','ahead','wake'];
 const winds=[0,45,90,135,180,-45,-90,-135].map(v=>mixed?v+22.5:v);
 const degrees=mixed?98:122;
 for(const style of styles)for(const signal of [false,true]){
  for(const type of duo?['kite','swift','winch','freight']:['kite','winch','freight'])for(const wind of winds)for(const side of [1,-1]){
   rows.push(turnTrial({type,wind,side,signal,style,degrees,chart,duo,view:side===1&&type==='kite'&&[0,45,135].includes(wind)}));
  }
 }
 const summary=styles.map(style=>{
  const a=rows.filter(q=>q.style===style);
  return {style,n:a.length,turned:a.filter(q=>q.turn).length,impact:a.filter(q=>q.impact).length,
   flag:a.filter(q=>q.first?.who.includes(1)).length,reply:a.filter(q=>q.receipt===q.pending&&q.pending).length,
   yield:a.filter(q=>q.avoid).length,warn:a.filter(q=>q.heard.includes('crossing')).length,
   maxSeparation:Math.max(...a.map(q=>q.peak))};
 });
 console.table(summary);
 if(name){
  assert.match(name,/^[a-z0-9_-]+$/i);
  const count=duo?64:48;
  const note=(duo?'新档两舰，梅芙护卫。':'开局补入前哨组成三舰，严海护卫，梅芙接敌。')+
   '手舵先直行 6 秒，持续压舵到转过 '+degrees+'°，观察 35 秒。每种阵位 '+count+' 个常令、'+count+' 个急转中对首艘僚舰发后卫令。只读观测首次有船体偏航的碰撞。';
  writeFileSync(new URL('../qa/b15/'+name+'.json',import.meta.url),JSON.stringify({rules:BATTLE_RULES,note,summary,rows},null,1)+'\n',{flag:'wx'});
 }
}
if(process.argv[1]?.endsWith('naval-watch.mjs'))watchTests(process.argv[2],process.argv[3]);
