import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {startCareer} from '../src/game/campaign.js';
import {createReader} from '../src/game/story.js';
import {cutscene,chapterAction,logbook,finale} from '../src/ui/chronicle.js';
import {novelKey,novelWheel,novelAction,novelFrame,mountNovel} from '../src/ui/novel.js';
// Keep the original 1.8 story as a portable fixture for old careers.
const old=JSON.parse(readFileSync(new URL('./fixtures/lowtide-1.8.json',import.meta.url)));
const pack={id:'meridian-v1',start:'t_wake',title:'潮钟',cast:{xm:{name:'小满',companion:true}},endings:{end:{title:'潮平',summary:'归来'}},
 nodes:{
  t_wake:{title:'醒来',place:'舱内',chapter:0,lines:['海还在响。',['xm','醒了吗？'],['i','这是哪？']],choices:[{label:'第一份回答',go:'t_ash'},{label:'另一个回答',go:'t_ash'}]},
  t_ash:{title:'余灰',chapter:0,lines:['第二幕未读'],choices:[{label:'继续',silent:true,go:'t_chart'}]},
  t_chart:{title:'摊图',chapter:1,lines:['航线'],choices:[{label:'我要出海',sail:true,go:'t_bill'}]},
  t_bill:{title:'保密标题',goal:'保密目标',chapter:1,lines:['封存口信'],where:[0],requires:'box',choices:[{label:'收好',ending:'end'}]}
 }};
function scene(p=pack){
 const c=startCareer({pack:old,seed:42});c.story=createReader(p);
 const a={c,pack:p,page:'cut',memory:-1,tab:{log:'story'},calls:[],audio:{play(){}},persist(){},say(){},
  run(commit,msg,done){assert.equal(commit(),'');done()},castOff(){this.sailed=true},
  render(){this.html=cutscene(this);mountNovel(this)},
  go(page){this.page=page;if(page==='cut')this.render()},
  click(s){this.calls.push(s);const [k,v,t]=s.split(':');if(!novelAction(this,k,v,t))chapterAction(this,k,v)}
 };
 a.render();return a;
}
const key=(a,code)=>novelKey(a,{code});
test('1.8 原包按节点显示标题，原句在回答之前，重读无奖励',()=>{
 const a=scene(old);
 assert.match(a.html,/白鲸湾 · 海葬那天/);
 assert.match(a.html,/skipScene.*跳过剧情.*read:999.*跳至选择/s);
 key(a,'End');assert.equal(a.c.story.history.length,0);key(a,'Digit1');
 const h=a.c.story.history[0],before=structuredClone(a.c);
 const log=logbook(a);
 assert.ok(log.includes('<h2>'+old.nodes[h.id].title+'</h2>'));
 assert.ok(log.includes('<b>你　</b>'+h.answer));assert.ok(!log.includes('<h2>'+h.answer+'</h2>'));
 key(a,'ArrowLeft');key(a,'Digit2');assert.deepEqual(a.c,before);
});
test('未读隔离，逐句回看、滚轮、隐藏、上一句均不改变读者',()=>{
 const a=scene();assert.doesNotMatch(a.html,/醒了吗|第二幕未读|第一份回答/);
 key(a,'Space');assert.match(a.html,/vnMate/);
 const before=structuredClone(a.c.story);
 novelWheel(a,{deltaY:-1});assert.match(a.html,/aria-current="true"><b>旁白/);
 assert.doesNotMatch(a.html,/这是哪|第二幕未读/);
 novelWheel(a,{deltaY:1});assert.match(a.html,/aria-current="true"><b>小满/);
 key(a,'Escape');key(a,'KeyH');assert.match(a.html,/vnRestore/);
 key(a,'Space');assert.doesNotMatch(a.html,/vnRestore/);
 assert.deepEqual(a.c.story,before);
});
test('自动不代选，跨幕回顾不重复提交，静默继续不入回忆，起航与箱子门槛',()=>{
 const a=scene();key(a,'KeyA');
 for(let i=0;i<200;i++)novelFrame(a,.2);
 assert.equal(a.c.story.index,2);assert.equal(a.c.story.history.length,0);
 key(a,'Enter');assert.equal(a.c.story.at,'t_wake');
 key(a,'Digit2');assert.equal(a.c.story.at,'t_ash');
 key(a,'ArrowLeft');assert.match(a.html,/aria-current="true"><b>你<\/b><span>另一个回答/);
 a.click('answer:0');assert.equal(a.c.story.history.length,1);
 key(a,'Escape');key(a,'End');assert.equal(a.c.story.at,'t_ash');
 key(a,'Enter');assert.equal(a.c.story.at,'t_chart');key(a,'KeyL');
 assert.doesNotMatch(a.html,/<span>继续<\/span>/);
 assert.doesNotMatch(logbook({...a,tab:{log:'news'}}),/<b>余灰<\/b><p>继续<\/p>/);
 key(a,'Escape');key(a,'Digit1');assert.ok(a.sailed);
 assert.equal(cutscene(a),'');assert.doesNotMatch(logbook(a),/保密标题|封存口信|保密目标/);
 a.c.story.flags.box=true;a.render();assert.match(a.html,/封存口信/);
 key(a,'Digit1');assert.match(finale(a),/第一章终/);assert.doesNotMatch(finale(a),/尾声/);
});
test('读取新读者清除临时状态，菜单键不冲突，专用快存交主线',()=>{
 const a=scene();key(a,'KeyA');a.modal={kind:'options'};
 for(let i=0;i<100;i++)novelFrame(a,.2);
 assert.equal(a.c.story.index,0);assert.equal(key(a,'Space'),false);
 a.modal=null;key(a,'KeyH');a.c.story=structuredClone(a.c.story);a.render();
 assert.doesNotMatch(a.html,/vnRestore|自动中/);
 for(const k of ['KeyS','KeyO','F5','F9'])key(a,k);
 assert.deepEqual(a.calls,['archive','options','vn:qsave','vn:qload']);
 assert.equal(novelAction(a,'vn','qsave'),false);
 assert.equal(novelAction(a,'vn','qload'),false);assert.equal(key(a,'Escape'),false);
});
