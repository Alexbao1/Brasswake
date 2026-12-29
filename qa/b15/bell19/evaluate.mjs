import {createBattle,order,tick} from '../../../src/sim/battle.js';
import {drillCommand} from '../../../src/game/drillCommand.js';
import {dist} from '../../../src/math.js';
export function run(spec,{horizon=90,plan='watch',manual=false,detail=false}={}){
 const w=createBattle(drillCommand(spec,manual)),first={},crashes=[],early=[],stalled={},intents={};
 const enemy=spec.friends.length+1;
 if(plan==='strike'||plan==='focus')order(w,[1],'pennant',{tactic:plan,target:plan==='focus'?enemy:0});
 if(plan==='auto')order(w,[1],'auto',{value:true});
 let offset=0,gap=10000,contact=10000;
 const moments=[];
 while(!w.outcome&&w.time<horizon){
  tick(w);
  for(let i=w.events.length-1;i>=0&&w.events[i].id>offset;i--){
   const e=w.events[i];
   if(e.kind==='crash'){
    if(e.reef||!e.b){
     crashes.push({t:w.time,a:e.a,b:0,team:3,loss:Math.round(e.hitA||0),speed:+(e.closing||0).toFixed(2)});
     continue;
    }
    const a=w.ships[e.a-1],b=w.ships[e.b-1],same=a.team===b.team;
    crashes.push({t:w.time,a:a.id,b:b.id,team:same?a.team:2,loss:Math.round((e.hitA||0)+(e.hitB||0)),speed:+e.closing.toFixed(2),
     ...(detail?{types:[a.type,b.type],intent:[a.intent,b.intent],heading:[a.h,b.h].map(h=>Math.round(h*57.2958)),at:[a.x,a.z].map(Math.round)}:{})});
   }
   if((e.kind==='hit'||e.kind==='volley'||e.kind==='device'||e.kind==='gun')&&first[e.kind]==null)first[e.kind]=w.time;
  }
  offset=w.event;
  if(w.tick%5===0){
   for(const u of w.ships){
    if(u.disabled){if(u.outTime<=30&&!early.includes(u.id))early.push(u.id);continue}
    if(u.speed<.35&&u.speed>-.35)stalled[u.id]=(stalled[u.id]||0)+.25;
    if(detail&&u.intent)(intents[u.id]??=new Set()).add(u.intent);
    for(const v of w.ships)if(v.id>u.id&&!v.disabled){
     const d=dist(u,v);
     if(u.team!==v.team)contact=Math.min(contact,d);else gap=Math.min(gap,d);
    }
   }
  }
  if(detail&&w.tick%200===0)moments.push([w.time,w.ships.map(u=>u.disabled?'×':[u.id,Math.round(u.x),Math.round(u.z),Math.round(u.speed),Math.round(u.hull),u.intent].join(':'))]);
 }
 const ships=w.ships.map(u=>[u.id,u.type,Math.round(u.hull),u.score.shots,u.score.hits,u.score.casts,u.defeat||'',u.outTime??0,+((stalled[u.id]||0).toFixed(1))]);
 return {id:spec.id,rules:w.rules,plan,seed:spec.seed||345276,time:w.time,first,early,gap:+gap.toFixed(1),contact:+contact.toFixed(1),crashes,ships,
  ...(detail?{intents:Object.fromEntries(Object.entries(intents).map(([id,a])=>[id,[...a]])),moments}:{})};
}
