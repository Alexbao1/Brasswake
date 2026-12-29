// Synthetic encounter positions, real new-career ownership, fittings,
// officers, enemies, formation, sight and damage. The first headings
// are not a regression target for win rate. No campaign is persisted.
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {approach,engagement,seeds,stamp} from './naval-trials.mjs';
import {stats} from '../src/game/hulls.js';
import {BATTLE_RULES} from '../src/game/battleRules.js';
import {D} from '../src/math.js';

const summary=rows=>{
 const groups=new Map();
 for(const row of rows){
  const key=[row.options.lead,row.kind,row.policy].join('/');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
 }
 return [...groups].map(([caseName,items])=>{
  const times=items.map(q=>q.time).sort((a,b)=>a-b);
  return {caseName,n:items.length,wins:items.filter(q=>q.won).length,blocked:items.filter(q=>q.opening?.error).length,
   received:items.filter(q=>q.received).length,
   escaped:items.filter(q=>q.reason.includes('脱离交火区')).length,
   escapedAll:items.filter(q=>q.reason.includes('脱离交火区')&&q.remaining===q.blue.length).length,
   wonAll:items.filter(q=>q.won&&q.remaining===q.blue.length).length,
   lost:items.filter(q=>!q.remaining).length,lostIn10:items.filter(q=>q.lostFlag<=10).length,
   timed:items.filter(q=>q.time>=420).length,median:(times[(times.length-1)>>1]+times[times.length>>1])*.5,max:times.at(-1)};
 });
};
const count=Number(process.argv[2]||8),name=process.argv[3];
const tactic=process.argv[4];
const dawn=tactic==='dawn';
if(tactic)assert.ok(['guard','strike','dawn'].includes(tactic));
assert.ok(Number.isInteger(count)&&count>0&&count<=seeds.length);
const rows=[],inputs=stamp();
for(const lead of ['swift','kite','winch','freight'])for(const [i,seed] of seeds.slice(0,count).entries()){
 for(const kind of dawn?['lesson']:['lesson','patrol','danger']){
  const options={lead,seed,mission:kind==='danger'?4:0,founder:{},lesson:kind==='lesson',
   h:(i*3%8)*45*D,wind:(i*2%8)*45*D,azimuth:((i+1)%8)*45*D,range:[250,312,345][i%3],
   form:['screen','wedge','wake','custom'][i%4],time:(i%6)*8};
  if(dawn)Object.assign(options,{h:0,wind:7*Math.PI/4,form:'screen',azimuth:0,range:310,time:0});
  else if(tactic)options.post={captain:'maeve',tactic};
  const c=approach(options),spec=c.battle.spec;
  assert.equal(spec.rules,BATTLE_RULES);assert.ok(spec.officers);
  assert.equal(spec.approach.lesson,options.lesson);
  assert.deepEqual(spec.friends.map(q=>[q.id,q.type,stats(q).drive]),[[1,lead,'sail'],[4,'swift','sail']]);
  assert.equal(spec.officers.posts[0].captain,'maeve');
  for(const policy of dawn?['idle','open','pursue','focus','intercept','retreat']:kind==='lesson'?['auto','open','idle','retreat']:['auto','retreat']){
   const result=engagement(spec,policy);
   if(!options.lesson)assert.ok(result.marine);
   rows.push({options,kind,crew:spec.officers.posts,...result});
  }
 }
}
const report={rules:BATTLE_RULES,inputs,unchanged:JSON.stringify(inputs)===JSON.stringify(stamp()),
 note:'四种新档旗舰，每种只带四号拾潮。auto 开局下自主接敌，retreat 下撤离令。教学的 open 先用首轮 Q（捕鲸船用 G）再自主接敌，idle 只解除暂停。dawn 取首日风与初始编队，pursue 换为追击首舰，focus / intercept 在 open 前提下让僚舰集火敌首舰 / 主动截击。海图初始位置和速度为可重复布置，非玩家胜率。',summary:summary(rows),rows};
console.table(report.summary);
if(name){
 assert.match(name,/^[a-z0-9_-]+$/i);
 writeFileSync(new URL('../qa/b15/'+name+'.json',import.meta.url),JSON.stringify(report,null,1)+'\n',{flag:'wx'});
}
