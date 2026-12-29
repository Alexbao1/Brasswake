import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,validateState} from '../src/game/campaign.js';
import {launchFleet} from '../src/game/voyage.js';
import {CAPTAINS,recruit,assignCaptain,watchAt} from '../src/game/captains.js';
import {STORIES,ELITES,RUMORS} from '../src/game/captainStories.js';
import {shipmateLine} from '../src/game/shipmates.js';
import {watchViews} from '../src/ui/officers.js';

// The save stores the index of the reply. The handbook, illustration,
// and the line remembered after three outings refer to the same meeting.
const notes={
 lin:['一只湿手套','guard','rear','金绳','手套'],
 kestrel:['一寸黄铜','strike','guard','望远镜','镜筒'],
 ember:['饭桌上空着的椅子','rear','guard','手杖','铜钱'],
 brann:['把欠条烧了','strike','guard','拖钩','欠条'],
 aziz:['多出来的一颗星','strike','guard','星盘','孔'],
 zhu:['第三声敲管','guard','rear','护目镜','扳手'],
 shi:['借一根簪子','guard','rear','竹杖','长簪'],
 indigo:['紫帆上的白羽','strike','guard','紫帆','白鸽'],
 winter:['第四趟的乘客','guard','rear','红羽','孩子'],
 sable:['刺青里的海口','strike','guard','断缆','刺青'],
 kiran:['末班渡船','guard','rear','渡旗','红丝带'],
 tide:['第九个名字','guard','rear','白帆布','印']
};

test('旧船长手册的标题、画面线索、关键道具和两种回应的顺序都保留',()=>{
 assert.deepEqual(ELITES,{2:'indigo',4:'sable',5:'kiran'});
 assert.deepEqual(Object.keys(STORIES),Object.keys(notes));
 for(const [key,[title,one,two,image,motif]] of Object.entries(notes)){
  const story=STORIES[key];
  assert.equal(CAPTAINS[key].story,story);
  assert.equal(story.title,title);
  assert.deepEqual(story.choices.map(choice=>choice.order),[one,two]);
  assert.ok(story.scene.includes(image),key+' 缺少立绘线索');
  assert.ok((story.scene+story.line).includes(motif),key+' 在分支前未交代关键道具');
  assert.ok(shipmateLine(key).trim(),key+' 缺失回访台词');
 }
});

test('每句可直接朗读，两个回应和结尾不同，在原有船长名册的文字空间内',()=>{
 const voices=new Set();
 for(const [key,{scene,line,choices}] of Object.entries(STORIES)){
  voices.add(line);
  assert.doesNotMatch(line,/[「」]/,key);
  assert.ok(scene.length+line.length<=104,key);
  assert.notEqual(choices[0].answer,choices[1].answer);
  assert.notEqual(choices[0].ending,choices[1].ending);
  for(const {answer,ending} of choices){
   // The profile inserts its own quotes and appends the duty to the button.
   for(const [part,max] of [[scene,72],[line,42],[answer,18],[ending,34],[RUMORS[key],36]]){
    assert.ok(part.trim()===part&&part.length>0&&part.length<=max,key+' '+part);
    assert.doesNotMatch(part,/[<>&\n\r]/,key);
    assert.equal(part.split('「').length,part.split('」').length,key);
   }
  }
 }
 assert.equal(voices.size,12);
});

test('12 位船长的 24 种回应都能从首航双船档招募、指定工作并经存档还原',()=>{
 const base=newCampaign({founder:{}});
 for(const key of Object.keys(notes))assert.ok(recruit(base,key,0),key+' 不应开局即加入');
 Object.assign(base,{victories:1,batches:3,ordersDone:1,autoTrips:4,freightTrips:4,visited:[0,1,2,3,4,5,6,7]});
 const sea=launchFleet(base);
 sea.collected.push(0);sea.won.push(2,4,5);sea.underway=false;
 for(const [key,[,a,b]] of Object.entries(notes))for(const reply of [0,1]){
  const c=structuredClone(base),id=c.fleet[1];
  const s=STORIES[key],choice=s.choices[reply];
  const first=watchViews.profile({c},{key,id});
  assert.ok(first.includes(s.scene)&&first.includes(s.line));
  assert.ok(first.indexOf(s.line)<first.indexOf(choice.answer)&&first.indexOf(choice.answer)<first.indexOf('<details'));
  assert.ok(first.includes('data-voice-key="captain-'+key+'"'));
  assert.equal(recruit(c,key,reply),'',key);
  const signed=watchViews.profile({c},{key,id,signed:key}).split('<details')[0];
  assert.ok(signed.includes(choice.answer)&&!signed.includes(s.line));
  assert.ok(signed.replace(/<[^>]+>/g,'').includes(choice.ending));
  // A nod, an action or the player's reply must not be read aloud.
  const spoken=Array.from(signed.matchAll(/data-speaker="([^"]+)"[^>]*>([^<]+)</g),m=>[m[1],m[2]]);
  assert.deepEqual(spoken,Array.from(choice.ending.matchAll(/「[^」]+」/g),m=>[key,m[0]]));
  const back=watchViews.profile({c},{key,id});
  assert.ok(back.includes('初次见面')&&back.indexOf('<details')<back.indexOf(s.line));
  assert.ok(!back.includes('data-voice-key="reply-'));
  assert.deepEqual(c.watch.posts,base.watch.posts,'答应入队不能自动调走在任船长');
  const order=STORIES[key].choices[reply].order;
  assert.equal(assignCaptain(c,id,key,order,2),'');
  const saved=JSON.parse(JSON.stringify(c));
  assert.ok(validateState(saved),key);
  assert.deepEqual(saved.watch.meetings[key],{day:base.day,at:base.at,reply});
  assert.deepEqual(watchAt(saved,id),{captain:key,tactic:reply?b:a});
 }
});
