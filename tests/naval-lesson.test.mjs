import test from 'node:test';
import assert from 'node:assert/strict';
import {approach,seeds} from '../tools/naval-trials.mjs';
import {createBattle,tick,order,replay} from '../src/sim/battle.js';
import {bridgeSolution,bridgeHUD} from '../src/ui/bridge.js';
import {bridgeCue,bridgeAlarm} from '../src/ui/bridgeOrders.js';
import {firstWatch,lessonStep,lessonPennant,lessonCue} from '../src/ui/navalLesson.js';
import {watchViews} from '../src/ui/officers.js';

const input=(lead,seed=seeds[0],lesson=true)=>approach({lead,founder:{},lesson,seed,wind:7*Math.PI/4}).battle.spec;
function panel(w,options={}){
 const leader=w.ships[0],paused=options.paused??!w.tick;
 const d={w,leader,paused,showTip:true,...options};
 const s=bridgeSolution(w,leader,null,w.ships[2]),alarm=bridgeAlarm(leader,w);
 const cue=bridgeCue({paused,tick:w.tick,device:leader.device,goal:w.goal},s,alarm);
 return lessonStep(d,s,cue,alarm);
}

test('首战侧栏 · 四种真实开局各 24 种子，按当前一句能开火，随后可在暂停或实战中看旗令',()=>{
 for(const lead of ['kite','swift','freight','winch'])for(const seed of seeds){
  const spec=input(lead,seed),w=createBattle(spec),[u]=w.ships,whale=lead==='winch';
  const initial=structuredClone(w),open=panel(w);
  assert.equal(open?.key,whale?'G':'Q');
  assert.equal(open.action,whale?'skill':'fire');
  assert.deepEqual(w,initial);
  assert.equal(order(w,[u.id],open.action,{target:0}),'');
  assert.notEqual(panel(w)?.key,'Tab');
  let step;
  while(w.time<9&&!w.outcome){
   tick(w);
   if(w.tick%3)continue;
   step=panel(w);
   if(step?.key==='Tab')break;
  }
  assert.equal(step?.key,'Tab',lead+' '+seed);
  assert.equal(panel(w,{paused:true})?.key,'Tab');
  assert.ok(whale?w.cables.some(c=>c.owner===u.id&&c.phase==='bound'):u.score.shots>0);
  const d={w,leader:u,flagLesson:true,flagVisited:true,showTip:true};
  const before=structuredClone(w),html=watchViews.signals({d});
  const intercept=whale||lead==='freight';
  const wanted=intercept?'strike':'focus',target=intercept?0:w.priority;
  assert.match(html,new RegExp('pennant:send:'+wanted+':'+target+'"[^>]+data-reveal="lessonFlag"'));
  assert.equal((html.match(/data-reveal="lessonFlag"/g)||[]).length,1);
  if(intercept)assert.match(html,/护卫/);
  assert.doesNotMatch(watchViews.signals({d},{ship:2}),/lessonFlag/);
  assert.deepEqual(w,before);
  assert.equal(order(w,[u.id],'pennant',{tactic:wanted,target,division:0,ship:0}),'');
  assert.equal(panel(w,{paused:true,flagVisited:true})?.key,'空格');
  assert.equal(panel(w,{paused:false,flagVisited:true}),null);
  const b=w.ships[1],due=b.watch.pending.due;
  while(w.tick<due)tick(w);
  assert.equal(b.officerLog.orders,1);
  assert.equal(b.watch.tactic,wanted);
  assert.equal(panel(w,{flagVisited:true}),null);
  assert.deepEqual(w,replay(spec,w.commands,w.tick));
 }
});

test('驮鲸首战 · 返回桥楼后可看到浮桶原理，警报、暂停、瞭望中断和真冷却优先',()=>{
 for(const seed of seeds){
  const spec=input('freight',seed),w=createBattle(spec),[u,v,t]=w.ships;
  const d={w,leader:u,showTip:true,paused:false};
  const read=(over={},cue={},extra={})=>{
   const s={...bridgeSolution(w,u,null,t),...extra},alarm=bridgeAlarm(u,w);
   const normal=bridgeCue({paused:false,tick:w.tick,device:u.device,goal:w.goal},s,alarm);
   return lessonCue({...d,...over},s,{...normal,...cue},alarm);
  };
  assert.equal(read().key,'Q');
  assert.equal(order(w,[u.id],'fire',{target:0}),'');
  while(w.time<1.5)tick(w);
  assert.doesNotMatch(read().text,/浮桶/);
  d.flagVisited=true;
  const before=structuredClone(w),tip=read();
  assert.equal(tip.key,'G');assert.match(tip.text,/浮桶/);assert.doesNotMatch(tip.text,/[A-Z]|必定|一定/);
  assert.deepEqual(w,before);
  for(const o of [{paused:true},{lessonDismissed:true},{showTip:false},{ordersOpen:true},{a:{c:{cruise:{guide:false}}}}])
   assert.doesNotMatch(read(o).text,/浮桶/);
  assert.equal(read({},{key:'Q'}).key,'Q');
  assert.equal(read({},{tone:'warning',text:'火警'}).text,'火警');
  assert.doesNotMatch(read({},{},{level:'silhouette'}).text,/浮桶/);
  assert.equal(order(w,[u.id],'pennant',{tactic:'strike',target:0,division:0,ship:0}),'');
  assert.equal(order(w,[u.id],'skill',{target:0,right:false}),'');
  assert.doesNotMatch(read().text,/浮桶/);
  const buoy=w.zones.find(z=>z.kind==='decoy'&&z.team===0);
  assert.ok(buoy);
  while(!w.outcome&&buoy.life>0&&w.time<29)tick(w);
  assert.equal(buoy.count,0);
  assert.equal(v.officerLog.orders,1);
  assert.deepEqual(w,replay(spec,w.commands,w.tick));
 }
});

test('首战侧栏 · H 真实接战、练习、旧局、关提示、手动跳过、撤离、船损和新目标不受引导控制',()=>{
 const spec=input('kite'),w=createBattle(spec),[u]=w.ships;
 const shown=q=>bridgeHUD({w:q,spec,leader:q.ships[0],a:{options:{}}});
 assert.match(shown(w),/id="battleLesson"/);
 const free=createBattle(input('kite',seeds[0],false));
 assert.equal(free.contact,'approach');
 for(const other of [free,{...w,scenarioId:'training'},{...w,contact:'drill'},...[1,2,3,4,5,6].map(rules=>({...w,rules}))]){
  assert.equal(firstWatch({w:other}),false);
  assert.doesNotMatch(shown(other),/id="battleLesson"/);
  assert.equal(panel(other),null);
 }
 for(const opts of [{showTip:false},{photo:true},{lessonDismissed:true},{ordersOpen:true},{a:{c:{cruise:{guide:false}}}}])
  assert.equal(panel(w,opts),null);
 const dimmed={a:{c:{cruise:{guide:true,lessonLight:false}}}};
 assert.equal(panel(w,dimmed)?.key,'Q');
 assert.equal(lessonPennant({...dimmed,w,leader:u,flagLesson:true},[w.ships[1]],w.ships[2],()=>true),null);
 assert.doesNotMatch(shown({...w,contact:'approach'}),/battleLesson/);
 assert.equal(panel({...w,withdrawal:{auto:true}}),null);
 u.fire=1;assert.equal(panel(w),null);u.fire=0;
 u.port=3;assert.equal(panel(w),null);u.port=0;
 const {x,z}=w.ships[2];
 Object.assign(w.ships[2],{x:u.x+1700,z:u.z});
 Object.assign(w.ships[3],{x:u.x+1750,z:u.z+100});
 assert.equal(panel(w),null);
 Object.assign(w.ships[2],{x,z});
 assert.equal(panel(w)?.key,'Q');
});

test('首战侧栏 · 收回未发射的鲸叉不算开火，不提前提示僚舰配合',()=>{
 const w=createBattle(input('winch')),u=w.ships[0];
 assert.equal(order(w,[1],'skill',{target:0}),'');
 assert.equal(u.score.casts,1);
 assert.equal(w.cables[0].phase,'aim');
 u.blind=12;u.fireAtWill=false;
 while(w.cables.length&&w.time<9){
  tick(w);
  assert.notEqual(panel(w)?.key,'Tab');
 }
 assert.equal(w.cables.length,0);
 assert.notEqual(panel(w)?.key,'Tab');
});
