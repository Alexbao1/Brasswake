import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HULLS} from '../../src/game/hulls.js';
import {hullArt} from '../../src/game/hullArt.js';

// Independent row-major visual inventory. The order in HULLS differs.
const plates={
 shipyard:'kite swift freight clipper',admiralty:'crown regent heron vigil',
 rescue:'winch dock dredge tug',aviary:'osprey gull lantern roost',
 legacy:'leviathan dawn ray choir',shell:'crab diver nautilus hive',
 meridian:'prism clock gyro fog',palace:'citadel abbey mirror skiff',
 orchard:'garden revel weaver cyclone',impact:'manta bastion lance auger',
 arsenal:'organ mortar layer raft',ironheart:'forge furnace mint ark'
};
test('48 unique type-to-plate associations, actual PNG dimensions and safe seams',()=>{
 const seen=new Set();
 for(const [file,types] of Object.entries(plates)){
  const png=readFileSync(new URL('../../assets/'+file+'.png',import.meta.url));
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const W=png.readUInt32BE(16),H=png.readUInt32BE(20);
  const [sx,sy]=({shell:[835,469],orchard:[835,469],impact:[835,470]})[file]??[836,470];
  for(const [i,type] of types.split(' ').entries()){
   assert.ok(HULLS[type]&&!seen.has(type));seen.add(type);
   const art=hullArt(type);
   assert.equal(art,hullArt({type,skin:1,paint:3,faction:'forge'}));
   assert.equal(art.file,file);assert.ok(art.caption.trim());
   const {x,y,w,h}=art;
   assert.ok(x*W>(i%2?sx:0)&&(x+w)*W<(i%2?W:sx));
   assert.ok(y*H>(i>1?sy:0)&&(y+h)*H<(i>1?H:sy));
   assert.ok(Math.abs(w*W/(h*H)-16/9)<.02);
  }
 }
 assert.equal(seen.size,48);
});
test('no filename, frame, faction or prototype fallback',()=>{
 for(const v of [undefined,null,{},'constructor','__proto__','ships/kite.webp','dawn.png',{frame:'swift'},{type:'missing',s:{type:'kite'}}])assert.equal(hullArt(v),null);
});
