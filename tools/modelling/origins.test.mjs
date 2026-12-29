import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {vessel,TYPES} from '../../src/game/hulls.js';
import {ORIGIN_KEYS} from '../../src/game/shipOrigins.js';
import {originOf,yardPalette} from '../../src/view/shipOrigins.js';
import {makeShip} from '../../src/view/ships.js';
import {likeness} from '../../src/ui/portraits.js';

const ids=ORIGIN_KEYS.filter(x=>x!=='common');
test('yard palette is independent of paint, cold dock plate follows the actual finish',()=>{
 const base=vessel('swift',1),night={...base,faction:'blackflag'};
 for(const v of [base,{faction:'common'},{faction:'founder'},undefined])assert.equal(yardPalette(v),null);
 for(const faction of ids){
  const colors=yardPalette({faction});
  assert.deepEqual(Object.keys(colors),['field','edge','metal']);
  assert.ok(Object.values(colors).every(Number.isInteger));
  assert.deepEqual(yardPalette({s:{faction},paint:4,skin:1}),colors);
  const plate=decodeURIComponent(likeness({...base,faction}));
  for(const color of Object.values(colors))assert.ok(plate.includes('#'+color.toString(16).padStart(6,'0')));
 }
 assert.match(likeness(base),/game\/ships\/swift.webp/);
 assert.match(likeness(night),/swift-stock-blackflag-/);
 for(const v of [{...night,skin:2},{...night,paint:(base.paint+1)%6}]){
  assert.deepEqual(yardPalette(v),yardPalette(night));
  assert.doesNotMatch(decodeURIComponent(likeness(v)),/#14131c|#b11438/);
 }
});
function sample(v,lod,hash=false){
 const m=makeShip(v,undefined,lod),d=m.userData;
 const geometry=createHash('sha256'),paint=createHash('sha256');
 let meshes=0,tris=0;
 m.traverse(o=>{
  if(!o.geometry)return;
  meshes++;
  const g=o.geometry,{position,color}=g.attributes;
  tris+=(g.index?.count??position.count)/3;
  if(hash){
   geometry.update(position.array);
   if(color)paint.update(color.array);
  }
  g.dispose();
 });
 return {meshes,tris,detail:d.originDetail,faction:d.faction,flags:d.flags.map(f=>[f.cut,f.fork,f.c]),
  geometry:geometry.digest('hex'),paint:paint.digest('hex'),eyes:[d.pilotEye,d.bowEye]};
}
test('old and unknown origins retain original geometry, paint and flags',()=>{
 const v=vessel('swift',1),stock=sample(v,2,true);
 for(const faction of ['common','missing','constructor'])assert.deepEqual(sample({...v,faction},2,true),stock);
 assert.equal(originOf({faction:'common',s:{faction:'court'}}),'common');
 assert.deepEqual(sample({...v,s:{faction:'forge'}},1,true),sample({...v,faction:'forge'},1,true));
 assert.deepEqual(sample({...v,faction:'league',team:0},2,true),sample({...v,faction:'league',team:1},2,true));
});
test('all six silhouettes and vertex palettes survive every LOD in a common mesh',()=>{
 for(const type of ['swift','ray','dock'])for(const lod of [0,1,2]){
  const v=vessel(type,1),base=sample(v,lod),models=ids.map(faction=>sample({...v,faction},lod,true));
  assert.equal(new Set(models.map(m=>m.geometry)).size,6);
  assert.equal(new Set(models.map(m=>m.paint)).size,6);
  for(const m of models){
   assert.equal(m.meshes,base.meshes);
   assert.equal(m.tris-base.tris,m.detail.triangles);
   assert.deepEqual(m.eyes,base.eyes);
   assert.deepEqual(m.flags.map(f=>f[2]),base.flags.map(f=>f[2]));
  }
  console.log(type,lod,'added triangles',models.map(m=>m.detail.triangles));
 }
});
test('each hull has two fitted shoulders, no extra mesh or changed sight line',()=>{
 for(const type of TYPES){
  const v=vessel(type,1),base=sample(v,2);
  const m=sample({...v,faction:'survey'},2);
  assert.equal(m.faction,'survey',type);
  assert.equal(m.detail.seats.length,2,type);
  assert.ok(m.detail.seats[0][2]*m.detail.seats[1][2]<0,type);
  assert.ok(m.detail.triangles>0&&m.detail.triangles<=450,type);
  assert.equal(m.meshes,base.meshes,type);
  assert.deepEqual(m.eyes,base.eyes);
 }
});
test('signature paint, rare finish and restored sail rig',()=>{
 const v={...vessel('swift',1),skin:2,paint:3,drivetrain:'sail',relics:['echo']};
 const old=structuredClone(v),base=sample(v,1,true);
 const view=sample({...v,faction:'court'},1,true);
 assert.deepEqual(view.flags,base.flags);
 assert.notEqual(view.paint,sample({...v,paint:1,faction:'court'},1,true).paint);
 assert.deepEqual(v,old);
});
test('portrait cache keys distinguish build origin and relics without rendering',()=>{
 const v={...vessel('swift',1),faction:'harbor',relics:['echo']};
 const plain=vessel('swift',1);
 assert.equal(likeness(plain),likeness({...plain,faction:'common'}));
 assert.doesNotMatch(likeness(plain),/data-print/);
 const key=q=>likeness(q).match(/data-print="([^"]+)"/)?.[1];
 const keys=ids.map(faction=>key({...plain,faction}));
 assert.ok(keys.every(Boolean));
 assert.equal(new Set(keys).size,6);
 assert.equal(key({...plain,s:{faction:'court'}}),key({...plain,faction:'court'}));
 assert.notEqual(key(v),key({...v,relics:[]}));
});

test('large ship, tall rig and ray carry broad factory panels, retain manual swatches',()=>{
 function panels(v,lod){
  const m=makeShip(v,undefined,lod),d=m.userData;
  const colors=d.main.geometry.attributes.color.array;
  const original=colors.slice(0,colors.length-d.originDetail.triangles*9);
  const wing=d.mechanics.find(o=>o.action.style==='swallow')?.mesh.geometry.attributes.color.array;
  m.traverse(o=>o.geometry?.dispose());
  return {original,wing,extra:d.originDetail.triangles};
 }
 for(const type of ['citadel','clipper','ray','swift']){
  const v=vessel(type,1);
  for(const lod of [0,1,2]){
   const a=panels({...v,faction:'court'},lod),b=panels({...v,faction:'blackflag'},lod);
   assert.equal(a.original.length,b.original.length);
   let changed=0;
   for(let i=0;i<a.original.length;i+=3){
    if(Math.abs(a.original[i]-b.original[i])+Math.abs(a.original[i+1]-b.original[i+1])+
       Math.abs(a.original[i+2]-b.original[i+2])>.15)changed++;
   }
   const fraction=changed*3/a.original.length;
   assert.ok(fraction>.12,type+' '+lod+' '+fraction);
   console.log(type,lod,Math.round(fraction*100)+'% main vertices',a.extra,b.extra);
  }
  for(const opts of [{paint:(v.paint+1)%6},{skin:2}]){
   const a=panels({...v,...opts,faction:'court'},2),b=panels({...v,...opts,faction:'blackflag'},2);
   assert.ok(Buffer.from(a.original.buffer).equals(Buffer.from(b.original.buffer)),type);
   if(a.wing)assert.ok(Buffer.from(a.wing.buffer).equals(Buffer.from(b.wing.buffer)),type);
  }
 }
});
