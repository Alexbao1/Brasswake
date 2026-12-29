import test from 'node:test';
import assert from 'node:assert/strict';
import {contactLayout,shipFootprint} from '../src/ui/contactLayout.js';

const pin={x:460,above:255,below:333,w:138,h:36};

test('海上标签 · 宽屏药箱两侧均被首航说明挡住时收起，驶离后重新出现',()=>{
 const s=1080/876;
 const note={left:44/s,right:458/s,top:138/s,bottom:303/s};
 const c1={x:130/s,above:176/s,below:278/s,w:169/s,h:44/s};
 assert.equal(contactLayout(c1,2560/s,876,[note]),null);
 const clear=contactLayout({...c1,x:651/s},2560/s,876,[note]);
 assert.ok(clear&&!clear.flipped);
 assert.ok(Math.abs(clear.left+clear.tip-651/s)<=.51);
});

test('海上标签 · 首选贴在目标上方，冲突后翻到下方并避开另一枚标签及指针',()=>{
 const a=contactLayout(pin,1536,876,[]);
 assert.equal(a.flipped,false);assert.equal(a.top,pin.above-pin.h);
 const b=contactLayout(pin,1536,876,[a.box]);
 assert.equal(b.flipped,true);assert.equal(b.top,pin.below);
 assert.equal(contactLayout(pin,1536,876,[a.box,b.box]),null);
 assert.equal(contactLayout({...pin,above:28},1536,876,[]).flipped,true);
 assert.equal(contactLayout({...pin,below:855},1536,876,[a.box]),null);
});

test('海上标签 · 不越过视口，不把箭头指向旁边的目标',()=>{
 for(const width of [1536,1752,2076.4444,2790]){
  for(const x of [1,15,27,45,188,width/2,width-50,width-8]){
   const b=contactLayout({...pin,x},width,876,[]);
   if(x<26||x>width-26){assert.equal(b,null);continue}
   assert.ok(b.box.left>=11.5&&b.box.right<=width-11.5);
   assert.ok(Math.abs(b.left+b.tip-x)<=.51);
  }
 }
});

test('首航同伴名牌不能被自己的船体遮挡，遇到上方操作栏可翻到船下',()=>{
 for(const [width,height] of [[1280,720],[1440,900],[1536,876],[1920,1080]]){
  for(let i=0;i<360;i+=7){
   const th=i*Math.PI/180,x=width*.873,y=height*.52;
   const hull=shipFootprint({x,y},{x:x+Math.cos(th)*84,y:y+Math.sin(th)*84});
   const pin={...hull,w:198,h:34};
   const above=contactLayout(pin,width,height,[hull.box]);
   assert.ok(above&&!above.flipped&&above.box.bottom<hull.box.top-9);
   const below=contactLayout(pin,width,height,[hull.box,above.box]);
   assert.ok(below?.flipped&&below.box.top>hull.box.bottom+9);
   assert.equal(contactLayout(pin,width,height,[hull.box,above.box,below.box]),null);
  }
 }
});

test('海上标签 · 扫过罗盘、接战提示、舰队及舵轮时避免相交',()=>{
 const blockers=[
  {left:33,top:27,right:390,bottom:445},{left:510,right:1026,top:8,bottom:94},
  {left:1148,right:1501,top:631,bottom:846},{left:393,right:1083,top:636,bottom:859},
  {left:31,right:352,top:654,bottom:862}
 ];
 let hidden=0,above=0,below=0;
 for(let x=22;x<=1530;x+=13)for(let y=6;y<=876;y+=9){
  const b=contactLayout({...pin,x,above:y-33,below:y+43},1536,876,blockers);
  if(!b){hidden++;continue}
  b.flipped?below++:above++;
  for(const r of blockers){
   assert.ok(b.box.right<=r.left-9||b.box.left>=r.right+9||b.box.bottom<=r.top-9||b.box.top>=r.bottom+9);
  }
 }
 assert.ok(above>1000&&below>100&&hidden>500);
});
