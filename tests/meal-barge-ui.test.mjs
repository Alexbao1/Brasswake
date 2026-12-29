import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mealCue,bargeApproach} from '../src/ui/seaWatch.js';
import {passageText,mapHit} from '../src/ui/seaChart.js';
import {bargeHail,bargeThanks,bargeLine,bargeTip} from '../src/ui/mealBarge.js';

const near={kind:'barge',key:'b0',name:'缺口饭驳',id:0};
function scene(){
 const n={fleet:[{speed:3}],anchor:'up',collected:[],mess:{packed:false,visits:0,news:'unknown'}};
 return {n,c:{cruise:n},convoy:{}};
}
function offshore(){
 const v=scene();
 Object.assign(v.n,{path:[],route:'p0',hold:1.3});
 return Object.assign(v,{lead:{x:0,z:0,h:0},objects:[{...near,x:1100,z:0,inSight:true}],bargeInSight:true});
}
test('远处青白棚 · 跟船头转向，三个视角共用目视接近动作，不接管原航程',()=>{
 const v=offshore();
 v.n.going='p0';v.n.path=[{x:4,z:2}];
 for(const mode of ['chart','pilot','bow']){
  v.mode=mode;
  for(const [h,label] of [[0,'正前'],[-Math.PI/4,'右前'],[Math.PI/2,'左舷'],[Math.PI,'正后']]){
   v.lead.h=h;
   const before=structuredClone(v),html=bargeApproach(v);
   assert.match(html,/nav:contact:b0/);
   assert.ok(html.includes(label)&&html.includes('接近青白棚'));
   assert.doesNotMatch(html,/1100|nav:plot|nav:guide|<kbd/);
   assert.deepEqual(v,before);
  }
 }
 v.n.going='b0';assert.equal(bargeApproach(v),'');
});
test('远处青白棚 · 失去目视、接近、接餐或遇险立即撤下，雾里按目视判断',()=>{
 const v=offshore(),p=v.objects[0];
 v.convoy.weather='fog';p.x=500;
 assert.ok(bargeApproach(v));
 assert.equal(bargeApproach(v,true),'');
 for(const [o,key,value] of [[v,'bargeInSight',false],[v,'objects',[]],[p,'inSight',false],[p,'kind','enemy'],
  [p,'x',mealReach],[v.n.mess,'packed',true],[v.n,'job',{}],[v.n,'report',{}],[v.n,'approach',{}],
  [v.convoy,'contact',{}],[v.convoy,'threat',true],[v.convoy,'bank',{}],[v,'instrument',true],[v,'drill',true]]){
  const old=o[key];o[key]=value;
  assert.equal(bargeApproach(v),'',key);o[key]=old;
 }
 p.x=mealReach+.1;assert.ok(bargeApproach(v));
 p.x=mealReach;v.n.anchor='down';v.n.fleet[0].speed=0;
 assert.equal(bargeApproach(v),'');assert.match(mealCue(v,p).actions,/nav:contact:b0/);
});
test('饭驳 · 抛锚与停稳分开，接驳可中止，接完起锚收声',()=>{
 const v=scene(),{n}=v;
 const read=()=>mealCue(v,near);
 assert.match(read().note,/3.2/);
 n.fleet[0].speed=1.6;
 assert.match(read().note,/Z 抛锚/);
 n.anchor='drop';
 assert.equal(read().actions,'');
 n.anchor='down';
 assert.match(read().note,/停稳/);
 n.fleet[0].speed=.1;
 assert.match(read().actions,/nav:contact:b0/);
 assert.match(read().actions,/伙食 −0\.5 天/);
 n.job={kind:'barge',elapsed:1,total:7,id:0};
 assert.match(mealCue(v,null).actions,/递缆.*progress.*nav:abort/);
 n.job.elapsed=5;
 assert.match(read().actions,/接饭桶/);
 n.job=null;
 n.mess.packed=true;
 assert.equal(read().actions,'');
 assert.ok(read().note.includes(bargeLine(v.c)));
 n.anchor='weigh';
 assert.equal(read(),null);
 n.anchor='up';
 assert.equal(read(),null);
});
test('饭驳 · 目视报告和接敌压过口信，接驳途中保留中止',()=>{
 const v=scene();
 v.n.anchor='down';v.n.mess.packed=true;
 v.n.report={id:0};assert.equal(mealCue(v,near),null);
 v.n.report=null;v.convoy.contact={id:0};assert.equal(mealCue(v,near),null);
 v.n.job={kind:'barge',elapsed:4,total:7};
 assert.match(mealCue(v,near).actions,/nav:abort/);
 assert.doesNotMatch(mealCue(v,near).actions,/接饭桶|递缆/);
 v.n.job={kind:'lift'};v.convoy.contact=null;
 assert.equal(mealCue(v,near),null);
});
test('饭驳 · 三种口信只看快照，旧袖口要捞过才认识',()=>{
 const {n,c}=scene();
 assert.match(bargeTip(c),/饭驳.*L 沿岸见闻/);
 assert.doesNotMatch(bargeTip(c),/西口|往北/);
 assert.doesNotMatch(bargeThanks(c),/袖口/);
 n.collected.push(0);
 assert.match(bargeThanks(c),/袖口/);
 const first=bargeHail(c);
 assert.match(first,/青白棚.*招手/);
 n.mess.visits++;assert.notEqual(bargeHail(c),first);
 assert.match(bargeHail(c),/青白棚.*招手/);
 for(const [news,expected] of [['active',/上回.*黑帆/],['quiet',/没见.*说不准/],['unknown',/没出海/]]){
  n.mess.news=news;
  const before=structuredClone(c);
  assert.match(bargeLine(c),expected);
  assert.doesNotMatch(bargeLine(c),/安全|必定|度|海里|分钟/);
  assert.deepEqual(c,before);
 }
});
test('饭驳 · 不当作零号港，不在纸图命中',()=>{
 const {c,n}=scene();c.at=0;
 assert.match(passageText(c,near),/热饭/);
 n.mess.packed=true;assert.match(passageText(c,near),/接过/);
 const p={...near,x:-999999,z:-999999};
 const canvas={width:200,height:200,_paper:{level:2,...p},_points:[p],getBoundingClientRect:()=>({left:0,top:0,width:200,height:200})};
 assert.notEqual(mapHit(canvas,{clientX:100,clientY:100},c).key,'b0');
});

import {deckFraming} from '../src/ui/deckWatch.js';
import {mealSite,mealTime,mealReach} from '../src/game/mealSite.js';
import {drawWatch} from '../src/ui/seaChart.js';
import {Convoy} from '../src/game/voyage.js';
import {newCampaign} from '../src/game/campaign.js';

test('接驳镜头 · 只在下锚工作期间取旗舰和饭驳中点，不借用零号港',()=>{
 for(const aspect of [1.6,16/9])for(const [dx,dz] of [[0,mealReach],[-90,-50]]){
  const lead={x:mealSite.x+dx,z:mealSite.z+dz};
  const n={anchor:'down',fleet:[lead],job:{id:0,kind:'barge',elapsed:0,total:mealTime}};
  const frame=()=>deckFraming(n,[{length:65}],aspect);
  const first=frame();
  assert.equal(first.x,mealSite.x+dx/2);
  assert.equal(first.z,mealSite.z+dz/2);
  assert.ok(first.distance>=153&&first.distance<=647);
  n.job.elapsed=mealTime-.01;assert.deepEqual(frame(),first);
  n.anchor='weigh';assert.equal(frame(),null);
  n.anchor='down';n.job=null;assert.equal(frame(),null);
 }
});
test('近距图 · 饭驳画金色空心圈，不画红色敌舰',()=>{
 const n=new Convoy(newCampaign({bonus:true})).n;
 const lead={...mealSite,x:mealSite.x+90,h:0};
 n.fleet=[lead];
 const paint=[];
 const g=new Proxy({stroke(){paint.push(this.strokeStyle)},fill(){paint.push(this.fillStyle)}},{get:(o,k)=>o[k]??(()=>{})});
 drawWatch({width:420,height:360,getContext:()=>g},{n,lead,objects:[mealSite],convoy:{info:[{length:65}]}});
 assert.ok(paint.includes('#ffdc8e'));
 assert.ok(!paint.includes('#ff8e72'));
});

