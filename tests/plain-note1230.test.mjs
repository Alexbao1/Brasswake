import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer} from '../src/game/campaign.js';
import {FOUNDERS} from '../src/game/founder.js';
import {stats,TYPES,vessel} from '../src/game/hulls.js';
import {NOTES} from '../src/game/notes.js';
import {dockAction,note,showroom} from '../src/ui/dock.js';

test('四型纯帆切船、试色和恢复原漆，手记跟随船型',()=>{
 const boats=new Map(FOUNDERS.map(lead=>[lead,startCareer({lead,seed:42}).ships[0]]));
 assert.equal(boats.size,4);
 const a={page:'showroom',anchor:{},showTab:'memo',render(){},exhibit(k){this.demo={...boats.get(k)}}};
 a.exhibit('kite');
 for(const k of [...FOUNDERS,'kite']){
  dockAction(a,'cycleType',String(TYPES.indexOf(k)-TYPES.indexOf(a.demo.type)));
  assert.equal(a.demo.type,k);
  const s=stats(a.demo),original=a.demo.paint;
  assert.equal(s.drive,'sail');
  const entry=note(s);
  assert.doesNotMatch(entry,/补丁|旧围裙|破帆/);
  if(k==='kite')assert.match(entry,/两面素麻帆.*追着帆影/);
  else if(k==='swift')assert.match(entry,/借一阵横风/);
  else assert.ok(entry.includes(NOTES[k]));
  for(const [paint,skin] of [[original,0],[original?0:1,1],[original,0]]){
   dockAction(a,'tryPaint',String(paint));
   dockAction(a,'trySkin',String(skin));
   assert.equal(a.demo.paint,paint);
   assert.equal(a.demo.skin,skin);
   assert.ok(showroom(a).includes(entry));
  }
 }
});

test('轮机鸢尾保留原风箱手记',()=>{
 const s=stats(vessel('kite',1));
 assert.notEqual(s.drive,'sail');
 assert.ok(note(s).includes(NOTES.kite));
 assert.match(note(s),/风箱/);
});
