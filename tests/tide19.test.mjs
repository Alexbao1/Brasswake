import test from 'node:test';
import assert from 'node:assert/strict';
import {HULLS} from '../src/game/hulls.js';
import {meridianChapter as p} from '../src/game/meridianChapter.js';
import {validatePack,chooseLine,createReader,chapter,read} from '../src/game/story.js';
import {hullHeritage,nativeType} from '../src/game/heritage.js';
import {startTide,startBayPassage,validTide,liftLog,compareLights,landTide,logSkirmish,seeCalf} from '../src/game/firstTide.js';

const sample=()=>({story:createReader(p),at:0,credits:100,day:1,ledger:[],log:[],report:{},totalIncome:0,
 cruise:{underway:true,time:90,passage:{coasts:[2]}}});
const pick=(r,i=0)=>{read(p,r,0,999);assert.ok(chooseLine(p,r,0,i,1))};
test('每艘都有型名来历，保持注册名和现涂装',()=>{
 for(const [type,h] of Object.entries(HULLS)){
  const a=hullHeritage(type);assert.ok(a?.story&&a.port&&a.origin,type);
  assert.equal(nativeType({type,faction:'court',name:'家船'}),a.className);
  assert.ok(a.className.endsWith(h.name.replace(/型$/,'')+'型'));
 }
 assert.equal(hullHeritage('toString'),null);
});
test('剧情可达，三个序章结果，报时钟和浮鲸来自不同证据',()=>{
 assert.deepEqual(validatePack(p,{portCount:8,types:Object.keys(HULLS),arts:['clockfall','ashwhale','whitequay']}),[]);
 for(const bell of [null,{saved:true,nets:2},{saved:false,nets:0}]){
  const c=sample(),r=c.story;
  assert.ok(startTide(c,bell));assert.ok(!startTide(c,null));assert.ok(validTide(c));
  assert.equal(chapter(p,r,0).lines.length,bell?.nets?4:3);pick(r);pick(r);pick(r);
  assert.equal(r.at,'t_bill');assert.ok(!r.flags.box);
  assert.ok(seeCalf(c));assert.ok(!seeCalf(c));assert.deepEqual(r.clues,['skin']);
  assert.equal(landTide(c,0),0);
 }
});
test('局部起货可返港，核对塔线、收据与远洋委托均只付一次',()=>{
 for(const answer of [0,1])for(const light of ['white','yellow',null]){
  const c=sample(),r=c.story;
  startTide(c,{saved:true});pick(r);pick(r);pick(r);
  startBayPassage(c);assert.deepEqual(c.cruise.passage.coasts,[2]);
  assert.ok(!liftLog(c,1,12));assert.ok(!liftLog(c,0,0));assert.ok(liftLog(c,0,1));assert.ok(!liftLog(c,0,11));
  if(light)assert.ok(compareLights(c,light));
  assert.ok(!compareLights(c,'__proto__'));
  logSkirmish(c,'evaded');assert.ok(validTide(JSON.parse(JSON.stringify(c))));
  c.cruise.underway=false;assert.equal(landTide(c,1),0);
  assert.equal(landTide(c,0),light==='white'?460:340);assert.equal(landTide(c,0),0);
  assert.equal(!!r.flags.verified,light==='white');assert.ok(r.flags.evaded);assert.ok(r.flags.box);
  pick(r,answer);pick(r);assert.equal(r.ending,['morning','lanterns'][answer]);
  c.at=1;c.cruise.home=0;assert.equal(landTide(c,1),2400);assert.equal(landTide(c,1),0);
  assert.equal(c.ledger.length,2);assert.ok(validTide(c));c.tide.solved.push('moon');assert.ok(!validTide(c));
 }
});
test('独立演练、旧约及自由模式无新章副作用',()=>{
 for(const story of [null,{pack:'lowtide'}]){
  const c={...sample(),story},old=structuredClone(c);
  startTide(c);startBayPassage(c);seeCalf(c);liftLog(c,0,1);landTide(c,0);
  assert.deepEqual(c,old);assert.ok(validTide(c));
 }
});
