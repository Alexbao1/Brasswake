import test from 'node:test';
import assert from 'node:assert/strict';
import {shores,islets} from '../../src/game/archipelago.js';
import {Forge,WOOD,LEAF} from '../../src/view/forge.js';
import {headland,smallIsland} from '../../src/view/headlands.js';
import {groveTree} from '../../src/view/shoreCanopy.js';
import {archipelago,buildReef,dockyard} from '../../src/view/coast.js';
test('ports',()=>{
 for(const land of shores){
  const counts=[];
  for(const far of [false,true]){
   const b=new Forge((far?'profile':'terrain')+land.port,far?2:1);
   let trees=0;const tube=b.tube;
   b.tube=function(a,d,r,c,...args){if(c===0x61412c||c===0x775139)trees++;tube.call(this,a,d,r,c,...args)};
   headland(b,land,far);counts.push(b.k.length/3,trees);
  }
  assert.ok(counts[0]<67000&&counts[1]>100);
  assert.equal(counts[2],[4928,4932,4512,4932,4932,4424,4704,4932][land.port]);
  console.log(land.port,counts);
 }
});
test('islets',()=>{
 console.log('islets',islets.length);
 for(const far of [false,true]){
  let max=0;
  for(const rock of islets){
   const m=smallIsland(null,rock,far),g=m.geometry;
   max=Math.max(max,g.attributes.position.count/3);
   assert.equal(g.groups.length,0);
   g.dispose();
  }
  console.log('far',far,max);
  assert.ok(max<(far?2150:14000));
 }
 const b=new Forge(8);
 buildReef(b,{x:0,z:0,r:110},0);
 const m=archipelago(null,7,false);
 console.log('reef',b.k.length/3,'battle',m.geometry.attributes.position.count/3);
 assert.ok(b.k.length/3<4000&&m.geometry.attributes.position.count/3<32000);
 const {mesh}=dockyard(null,1);
 for(const g of [m.geometry,mesh.geometry,b.geometry()]){
  let count=0,min=Infinity;
  const {kind,position}=g.attributes;
  for(let i=0;i<kind.count;i++)if(kind.getX(i)===LEAF){
   min=Math.min(min,position.getY(i));count++;
  }
  console.log('legacy',position.count/3,count/3,min);
  assert.ok(count&&min>1.79);
  assert.equal(g.groups.length,0);
  g.dispose();
 }
});
test('isolated silhouettes by climate and altitude',()=>{
 for(let id=0;id<8;id++)for(const kind of [1,2]){
  const counts=[];
  for(const [y,far] of [[9,false],[72,false],[9,true]]){
   const b=new Forge('plant',1);
   groveTree(b,11,y,-9,16,id,kind,far);
   const g=b.geometry(),{normal}=g.attributes;
   for(let i=0;i<normal.count;i++)
    assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.98);
   counts.push(b.k.filter(k=>k===WOOD).length/3);
   assert.ok(b.k.length/3<=151);
   if(far)assert.equal(b.k.length/3,12);
   g.dispose();
  }
  assert.ok(counts[0]>counts[1]&&counts[2]===0);
 }
});
