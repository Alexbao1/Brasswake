import test from 'node:test';
import assert from 'node:assert/strict';
import pack from '../src/story/lowtide.json' with {type:'json'};
import {currentScene,startCareer,actStory,validateState} from '../src/game/campaign.js';
import {read,chapterDue,markPresented} from '../src/game/story.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {launchFleet} from '../src/game/voyage.js';

test('海上不强插回忆，靠岸触发一次。跳过不代选、不结算，读档后能接着看',()=>{
 const c=startCareer({seed:42,lead:'kite',pack,founder:{}});
 launchFleet(c);
 assert.equal(chapterDue(c,pack),false);
 c.cruise.underway=false;
 assert.equal(chapterDue(c,pack),true);
 for(const k of ['encounter','battle']){
  c[k]={};assert.equal(markPresented(c,pack),false);c[k]=null;
 }
 const before=structuredClone(c.story),silver=c.credits;
 assert.ok(markPresented(c,pack));assert.equal(markPresented(c,pack),false);
 assert.deepEqual(c.story,{...before,presented:before.at});
 read(pack,c.story,c.at);
 const next=parseArchive(serialized(c),pack);
 assert.equal(next.story.index,1);assert.equal(next.credits,silver);
 assert.equal(chapterDue(next,pack),false);
 assert.ok(currentScene(next,pack).ready);
 read(pack,next.story,next.at,99);
 assert.ok(!actStory(next,pack,currentScene(next,pack).choices[0].order));
 assert.equal(next.story.history.length,1);assert.notEqual(next.story.at,before.at);
 assert.ok(chapterDue(next,pack));
 next.story.presented='unknown';assert.throws(()=>validateState(next,pack),/剧情/);
});

test('有指定地点的剧情只在该港自动触发，自由航海不触发',()=>{
 const c=startCareer({seed:12,pack,founder:{}});
 c.story.at='dock';c.at=0;assert.equal(chapterDue(c,pack),false);
 c.at=1;assert.equal(chapterDue(c,pack),true);
 c.story=null;assert.equal(chapterDue(c,pack),false);
});
