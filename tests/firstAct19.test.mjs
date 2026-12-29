import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer,currentScene,actStory,validateState} from '../src/game/campaign.js';
import {read,chapterDue} from '../src/game/story.js';
import {meridianChapter as p} from '../src/game/meridianChapter.js';
import legacy from '../src/story/lowtide.json' with {type:'json'};
import {serialized,parseArchive,quickStory,readQuick} from '../src/ui/archive.js';
import {bellIntro,nextBell,boardBell} from '../src/ui/prologue.js';
import {launchFleet} from '../src/game/seaLog.js';
import {startBayPassage} from '../src/game/firstTide.js';
import {createBattle} from '../src/sim/battle.js';
import {stats} from '../src/game/hulls.js';
import {historyLines} from '../src/ui/novel.js';

test('西堤外逐句阅读，首屏看向破堤，玩家有时间辨认局面',()=>{
 const a={page:'bell',options:{},preWatch:{line:0},render(){},launch(s){this.spec=s}};
 for(const phrase of ['西堤','满仓','网机']){assert.ok(bellIntro(a).includes(phrase));nextBell(a)}
 const w=createBattle(a.spec),d={w,a,changeView(k){this.mode=k}};
 boardBell(d);
 assert.equal(d.mode,'pilot');assert.equal(d.targetId,4);assert.ok(d.paused);
 assert.ok(d.look<-.7);assert.equal(w.ships[0].type,'hive');
});
test('西堤成败与跳过只改变证据，首航均为单艘三炮货轮，捞箱前不能跳过任务',()=>{
 for(const bell of [null,{saved:true,nets:1},{saved:false,nets:0}]){
  let c=startCareer({seed:42,lead:'swift',name:'青果',pack:p,bell});
  assert.deepEqual(c.fleet,[1]);assert.equal(c.ships[0].name,'青果');assert.equal(c.ships[0].type,'freight');
  assert.equal(stats(c.ships[0]).guns,3);
  for(const id of ['t_wake','t_ash','t_chart']){
   assert.ok(chapterDue(c,p));assert.equal(c.story.at,id);
   read(p,c.story,c.at,999);c=parseArchive(serialized(c),legacy);
   assert.ok(currentScene(c,p).finalLine);assert.ok(!actStory(c,p,0));
   assert.ok(!historyLines(p,c.story.history.at(-1)).some(row=>row.text===c.story.history.at(-1).answer));
  }
  assert.ok(!chapterDue(c,p));assert.ok(!currentScene(c,p).ready);
  read(p,c.story,0,999);assert.equal(c.story.index,0);
  launchFleet(c);startBayPassage(c);
  assert.ok(c.cruise.passage.bay);assert.equal(c.cruise.fleet.length,1);assert.ok(validateState(c,p));
 }
});
test('快存与五个档位独立，剧情在原行恢复，新旧剧本互相切换',()=>{
 const data=new Map();globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,t)=>data.set(k,t)};
 try{
  const c=startCareer({pack:p,seed:5}),o=startCareer({pack:legacy,seed:6,lead:'kite'});
  read(p,c.story,0,1);c.story.reading=true;
  assert.ok(quickStory(c));read(p,c.story,0,1);
  const q=readQuick(legacy);assert.equal(q.story.index,1);assert.ok(q.story.reading);assert.equal(q.story.pack,p.id);
  assert.equal(data.size,1);assert.ok([...data.keys()][0].endsWith('quick'));
  assert.equal(parseArchive(serialized(o),p).story.pack,legacy.id);
  assert.equal(o.ships[0].type,'kite');
 }finally{delete globalThis.localStorage}
});
