import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {CAPTAINS,MATE} from '../src/game/captains.js';
import {RUMORS} from '../src/game/captainStories.js';
import {artFrame,likenessOf} from '../src/ui/marinerArt.js';

const all=Object.values(CAPTAINS);
const sizes=new Map();
function dimensions(sheet){
 if(!sizes.has(sheet)){
  const png=readFileSync(new URL('../assets/'+sheet+'.png',import.meta.url));
  assert.equal(png.toString('ascii',1,4),'PNG');
  sizes.set(sheet,[png.readUInt32BE(16),png.readUInt32BE(20)]);
 }
 return sizes.get(sheet);
}
test('船长绘册 · 二十幅全身像与二十个头像均有独立取景，尺寸正确，不跨到相邻人物',()=>{
 const rare=all.filter(q=>q.rare),common=all.filter(q=>!q.rare);
 assert.equal(rare.length,12);assert.equal(common.length,8);
 assert.equal(new Set(common.map(q=>q.model)).size,4);
 for(const full of [true,false]){
  const unique=new Set();
  for(const p of all){
   const {sheet,size,rows,x,y}=artFrame(p,full);
   const [w,h]=dimensions(sheet);
   assert.ok(Math.abs((w/size)/(h/rows)-(full?.5:1))<.003);
   assert.ok(x>=0&&x<=100&&y>=0&&y<=100);
   const left=x*(size-1)/size/100,top=y*(rows-1)/rows/100;
   const cols=sheet.startsWith('officers')?(p.rare?3:4):p.rare?4:2;
   assert.ok(left*cols>=p.portrait%cols-1e-6);
   assert.ok((left+1/size)*cols<=p.portrait%cols+1+1e-6);
   assert.ok(top+1/rows<=1.000001);
   unique.add([sheet,x,y].join(':'));
   assert.ok(likenessOf(p,full).includes(p.name+(full?'全身像':'头像')));
  }
  assert.equal(unique.size,20);
 }
 assert.ok(likenessOf(MATE,true).includes('reliefFace'));
});
test('船长绘册 · 每位传奇船长的传闻、故事与回应都独立，普通船长保留单独分工',()=>{
 const rare=all.filter(q=>q.rare);
 assert.equal(new Set(rare.map(q=>RUMORS[q.key])).size,rare.length);
 for(const p of rare){
  assert.ok(RUMORS[p.key]?.length>8);assert.equal(p.story.choices.length,2);
  assert.notEqual(p.story.choices[0].order,p.story.choices[1].order);
 }
 for(const p of all.filter(q=>!q.rare)){
  const q=all.find(v=>v.model===p.model&&v.key!==p.key);
  assert.ok(q);assert.notEqual(p.trait,q.trait);
 }
});

test('船长绘册 · 在岗小像沿用本人的海报色块，取景保留旗号和肩线',()=>{
 const frame=p=>{
  const card=artFrame(p,true),face=artFrame(p),cols=card.size;
  assert.equal(face.sheet,card.sheet,p.key);
  const width=cols/face.size;
  const left=face.x/100*(cols-width)-p.portrait%cols;
  const top=face.y/100*(2-width);
  assert.ok(left>=0&&left+width<=1&&top>=0&&top+width<=1.05,p.key);
  assert.ok(width>=.38&&width<=.8,p.key);
  return {left,top,right:left+width,width};
 };
 all.forEach(frame);
 // The signal flag starts near the upper right, outside the old crop.
 const remy=frame(CAPTAINS.remy),luis=frame(CAPTAINS.luis);
 assert.ok(remy.right>.84&&remy.top<.04);
 assert.ok(remy.width>luis.width*1.4);
});
