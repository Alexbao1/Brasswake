import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {Convoy} from '../src/game/voyage.js';
import {entry} from '../src/game/company.js';
import {recordBargeTip,noticeCoast,titles,validCoast} from '../src/game/coastJournal.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {journeyCard} from '../src/ui/journey.js';

function leavingFurnace(){
 const c=newCampaign({lead:'kite',founder:{},seed:492});
 Object.assign(c,{at:1,day:5,visited:[0,1]});
 new Convoy(c);
 return c;
}
const pages=c=>journeyCard({c,modal:{arg:{coast:true}}});
const reload=c=>parseArchive(serialized(c));

test('赤炉口信只记一次，L 页和商会有同一天的原话，不替船长认灯、设向或标记接驳',()=>{
 const c=leavingFurnace(),n=c.cruise;
 n.survey.lights[1]=3;
 const before=structuredClone(n),page=recordBargeTip(c);
 assert.equal(page.day,5);
 assert.match(page.text,/三道白痕.*旧梯.*一对黄灯.*一海里.*东南.*北偏西约 8 度.*5 海里.*青白棚/);
 assert.match(page.text,/隔远了可不准.*顶风别硬拐.*看不清就等/);
 assert.doesNotMatch(page.text,/归帆灯|灯岛|从塔|东北|A3|浮子|幼鲸|\d{4}/);
 assert.match(titles[page.key],/饭驳/);
 assert.deepEqual(n,{...before,coastBook:{[page.key]:true},coastNotes:[page]});
 assert.deepEqual(c.log[0],{day:5,title:titles[page.key],text:page.text,category:'见闻'});
 assert.ok(validCoast(n));
 const html=pages(c);
 assert.match(html,/沿岸见闻/);
 assert.ok(html.includes(titles[page.key])&&html.includes('第 5 天')&&html.includes(page.text));
 assert.equal(recordBargeTip(c),null);
 assert.equal(c.log.filter(e=>e.title===titles[page.key]).length,1);
 // A later sighting cannot rewrite what the apprentice heard.
 n.survey.lights[0]=5;
 for(let i=0;i<190;i++)entry(c,'港务');
 const saved=reload(c);
 assert.ok(!saved.log.some(e=>e.title===titles[page.key]));
 assert.equal(recordBargeTip(saved),null);
 assert.deepEqual(saved.cruise.coastNotes,[page]);
 assert.ok(pages(saved).includes(page.text));
});

test('旧档只存柳婶发现位也能添口信，已认归帆灯才提东北两海里，不抢下一句',()=>{
 const old=leavingFurnace();
 old.cruise.coastBook={forge:true,last:'forge'};
 old.cruise.survey.lights[0]=2;
 old.cruise.mess={tip:true};
 const c=reload(old),n=c.cruise,page=recordBargeTip(c);
 assert.match(page.text,/归帆灯.*绕开灯岛.*从塔.*东北.*两海里/);
 assert.equal(n.coastBook.last,'forge');
 assert.deepEqual(n.mess,{tip:true});
 assert.deepEqual(n.coastNotes,[page]);
 const saved=reload(c);
 assert.equal(saved.cruise.coastBook.last,'forge');
 assert.equal(recordBargeTip(saved),null);
 saved.cruise.underway=false;
 assert.equal(noticeCoast(saved).key,'horn');
 assert.equal(noticeCoast(saved),null);
 assert.ok(validCoast(saved.cruise)&&pages(saved).includes(page.text));
});

test('练习海域不留口信，听过口信仍能正常触发柳婶的吊钩',()=>{
 const c=leavingFurnace(),n=c.cruise;
 n.practiceShift=0;
 assert.equal(recordBargeTip(c),null);
 assert.ok(!n.coastBook&&!n.coastNotes&&!n.mess);
 delete n.practiceShift;
 assert.ok(recordBargeTip(c));
 n.underway=false;
 n.collected.push(0);
 assert.equal(noticeCoast(c).key,'forge');
 assert.equal(n.coastBook.last,'forge');
 assert.equal(recordBargeTip(c),null);
 assert.equal(n.coastBook.last,'forge');
 assert.ok(validCoast(n));
});
