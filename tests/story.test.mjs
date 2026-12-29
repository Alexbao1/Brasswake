import {test} from 'node:test';
import assert from 'node:assert/strict';
import pack from '../src/story/lowtide.json' with {type:'json'};
import trial from '../src/story/example.json' with {type:'json'};
import {newCampaign,validateState,actStory,currentScene,STORY_EFFECTS,settle} from '../src/game/campaign.js';
import {createReader,chapter,chooseLine,read,readVerdict,validatePack} from '../src/game/story.js';
import {TYPES,HULLS} from '../src/game/hulls.js';
import {PORTS} from '../src/game/atlas.js';
import {sail} from '../src/game/calendar.js';

test('两套数据包独立校验，资料引用完整，拒绝悬空跳转',()=>{
 const opts={types:TYPES,events:STORY_EFFECTS,portCount:PORTS.length};
 for(const book of [pack,trial])assert.deepEqual(validatePack(book,opts),[]);
 const broken=structuredClone(trial);broken.nodes.home.choices[0].go='ghost';
 assert.ok(validatePack(broken).length);
});
test('遍历每种可选台词和战果，证明整部作品没有条件死路',()=>{
 const encountered=new Set(),chosen=new Set(),paths=new Set(),finals=new Map(),wins=new Set();
 const conditions=new Map();
 function futureFacts(id,seen=new Set()){
  if(seen.has(id)||!pack.nodes[id])return '';
  seen.add(id);const x=pack.nodes[id];
  return JSON.stringify(x.lines.map(v=>v.if))+JSON.stringify(x.choices.map(v=>v.if))+x.choices.map(q=>[q.go,q.battle?.win,q.battle?.loss].map(k=>futureFacts(k,seen)).join('')).join('');
 }
 for(const id in pack.nodes)conditions.set(id,futureFacts(id));
 const explore=(reader,depth)=>{
  assert.ok(depth<=Object.keys(pack.nodes).length,reader.at);
  if(reader.done){finals.set(reader.ending,Math.min(depth,finals.get(reader.ending)??1e5));return}
  const cond=conditions.get(reader.at);
  const relevant=k=>cond.includes(JSON.stringify(k));
  const clean=o=>Object.entries(o).filter(([k])=>relevant(k)).sort();
  const key=reader.at+':'+JSON.stringify([clean(reader.flags),clean(reader.trust),reader.clues.filter(relevant).sort()]);
  if(paths.has(key))return;
  paths.add(key);encountered.add(reader.at);
  const where=pack.nodes[reader.at].where?.[0]||0;
  const visit=chapter(pack,reader,where);assert.ok(visit.choices.length&&visit.lines.length&&visit.ready);
  const routes=visit.choices.map(c=>c.order);
  for(const i of routes){
   chosen.add(reader.at+'-'+i);
   const next={...reader,flags:{...reader.flags},trust:{...reader.trust},clues:reader.clues.slice(),letters:reader.letters.slice(),history:[],seen:[],index:visit.lines.length-1};
   const out=chooseLine(pack,next,where,i,1);
   if(out.battle){
    for(const won of [true,false]){
     const after={...next,flags:{...next.flags}};
     readVerdict(after,out.battle,won);
     wins.add(out.battle.id+'-'+won);
     explore(after,depth+1);
    }
   }else explore(next,depth+1);
  }
 };
 explore(createReader(pack),0);
 assert.equal(encountered.size,Object.keys(pack.nodes).length);
 const missing=[];
 for(const [k,n] of Object.entries(pack.nodes))for(const [j,q] of n.choices.entries())if(!chosen.has(k+'-'+j))missing.push(k+': '+q.label);
 assert.deepEqual(missing,[]);
 assert.equal(finals.size,Object.keys(pack.endings).length);
 assert.equal(wins.size,6);
 console.log('已检查',paths.size,'种剧情状态与',chosen.size,'个决策入口，结局',Object.fromEntries(finals));
});
test('模拟一条从未打赢的航程。铜筒仍有下文，舰籍保留，结局仍可继续经营',()=>{
 const c=newCampaign({pack});
 for(let i=0;i<23&&!c.story.done;i++){
  const where=pack.nodes[c.story.at].where?.[0];
  if(where!=null&&where!==c.at){
   assert.equal(sail(c,where,'safe'),'');
   c.encounter=null;
  }
  const visit=currentScene(c,pack);
  read(pack,c.story,c.at,999);
  const id=visit.choices[0].order;assert.equal(actStory(c,pack,id),'');
  if(c.battle){
   const log=c.battle.spec.friends.map(v=>({team:0,serial:v.id,max:HULLS[v.type].hp,end:0,kills:0,damage:0,status:'disabled'}));
   assert.equal(settle(c,{battleId:c.battle.spec.battleId,won:false,reason:'失利',log,prizes:[],time:99}),'');
  }
  validateState(c,pack);
 }
 assert.ok(c.story.done);
 assert.ok(c.credits>0);
 assert.ok(c.collection.includes('dawn'));assert.ok(c.collection.includes('abbey'));
 assert.equal(sail(c,0),'');
});
test('换包读档隔离，禁用剧情也能经营，替换全部文本无需改战斗或经济',()=>{
 const c=newCampaign({pack:trial});assert.equal(currentScene(c,pack),null);
 assert.throws(()=>validateState(c,pack));
 read(trial,c.story,0,99);
 assert.equal(actStory(c,trial,0),'');
 assert.equal(currentScene(c,trial).ready,false);
 c.at=1;const cores=c.cores;read(trial,c.story,1,99);actStory(c,trial,0);
 assert.equal(c.cores,cores+1);assert.ok(c.story.done);
 const free=newCampaign();assert.equal(free.story,null);
 assert.equal(sail(free,1),'');assert.ok(free.day>1);validateState(free);
});
