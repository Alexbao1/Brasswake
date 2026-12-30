import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../src/game/campaign.js';
import {stats,vessel} from '../src/game/hulls.js';
import {makeShip} from '../src/view/ships.js';
import {HEMP,JIB,OAK} from '../src/view/canvasWear.js';
import {OPTIC,ENVELOPE,surfaceOf} from '../src/view/shipSurface.js';
import {CLOTH,GLASS,WOOD,PLANK,IRON,CORD,GOLD,LACQUER,IVORY,BIOLUM,VELLUM,BRUSHED,PEARL,SILVER} from '../src/view/forge.js';

const classes=['kite','swift','freight','winch'];
const gilding={GOLD,LACQUER,IVORY,BIOLUM,VELLUM,BRUSHED,PEARL,SILVER};
const starters=type=>newCampaign({lead:type,founder:{},seed:42}).ships;
const lead=type=>starters(type).find(v=>v.id===1);
const refit=(v,drive)=>{
 const copy=structuredClone(v);
 copy.fit[1]=drive;
 return copy;
};

// Count the actual per-vertex shader channels, including nested guns and
// running rigging. The removable rail fittings and the
// mounted optical instrument are audited independently of the hull.
function inspect(v,lod){
 const model=makeShip(v,null,lod),d=model.userData;
 const label=[v.type,'LOD'+lod,'drive '+v.fit[1],'skin '+v.skin].join(' · ');
 const counts=new Uint32Array(256),relic=new Uint32Array(256);
 const tool=d.helmSeat?.walk?.tools?.find(o=>o.key==='glass');
 const instrument=new Uint32Array(256);
 const allowed=new Set([WOOD,IRON,CLOTH,GOLD,GLASS,LACQUER]);
 let stamped=0,sails=0;
 try{
  model.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const {kind,position,uv}=mesh.geometry.attributes;
   const part=mesh===d.runningLines?'活动帆索':mesh.name||d.mechanics.find(p=>p.mesh===mesh)?.action.type||'船体';
   assert.equal(kind.count,position.count,label+' '+part);
   const stand=tool&&(mesh===tool.bench||mesh===tool.head||
    mesh.parent===tool.head||mesh.parent===tool.bench);
   const totals=stand?instrument:mesh.name==='珍藏舷装'?relic:counts;
   if(stand){
    const optic=mesh.name==='鲸膜'?ENVELOPE:mesh.name==='观察镜玻璃'?OPTIC:null;
    assert.ok(['甲板观星仪','观星仪转架','分度指针','鲸膜','观察镜玻璃'].includes(mesh.name));
    assert.ok(tool.bench.parent===model&&tool.head.parent===tool.bench);
    for(const k of new Set(kind.array)){
     assert.ok(surfaceOf(k));
     if(optic!==null)assert.equal(k,optic);
     else assert.ok(allowed.has(k),part+' '+k);
    }
    if(optic!==null)assert.ok(mesh.material.transparent&&!mesh.material.depthWrite);
    else assert.equal(uv.count,position.count);
   }
   let flax=0,u0=1,u1=0,v0=1,v1=0;
   for(let i=0;i<kind.count;i++){
    const k=kind.array[i];
    totals[k]++;
    if(totals===relic||stand&&!uv)continue;
    if(k===HEMP||k===JIB){
     const x=uv.getX(i),y=uv.getY(i);
     u0=Math.min(u0,x);u1=Math.max(u1,x);v0=Math.min(v0,y);v1=Math.max(v1,y);
     flax++;
    }else if(uv.array[2*i]||uv.array[2*i+1])stamped++;
   }
   if(flax){
    sails++;
    // Patches and seams need the full fabric coordinates, not a cell of
    // the gold-leaf atlas or a default coordinate on every vertex.
    assert.deepEqual([u0,u1,v0,v1],[0,1,0,1],label+' 帆布纹理坐标');
   }
   if(d.working&&totals===counts)for(const [name,key] of Object.entries(gilding)){
    assert.equal(counts[key],0,label+' '+part+' '+name+' 顶点');
   }
  });
  if(tool){
   for(const k of [WOOD,CLOTH,GLASS,GOLD,LACQUER,ENVELOPE])assert.ok(instrument[k]>0,label+' 仪器 '+surfaceOf(k).label);
   assert.equal(instrument[OPTIC]>0,lod===0);
   assert.equal(surfaceOf(GOLD).label,'brass');
   assert.ok(instrument.reduce((a,b)=>a+b,0)<[42000,5700,2400][lod]);
  }
  assert.equal(d.drive,stats(v).drive,label);
  assert.ok(d.flags.length>0,label+' 缺少信号旗');
  assert.ok(d.flags.every(f=>!!f.plain===d.working),label+' 旗帜饰面与船体不一致');
  return {label,counts,relic,stamped,sails,working:d.working,only:d.sailOnly,
   lines:d.runningLines?.geometry.attributes.position.count||0};
 }finally{
  model.traverse(o=>o.geometry?.dispose());
 }
}

function checkTimber(v,lod,only){
 const r=inspect(v,lod),{label,counts}=r;
 assert.equal(r.working,true,label);
 assert.equal(r.only,only,label);
 assert.equal(r.stamped,0,label+' 船厂部件不应残留装饰图集坐标');
 for(const [name,k] of Object.entries({WOOD,PLANK,OAK,IRON,CORD})){
  assert.ok(counts[k]>0,label+' 缺少 '+name);
 }
 if(only){
  assert.ok(counts[HEMP]>0&&counts[JIB]>0,label+' 主帆与前帆需要各自的布料');
  assert.ok(r.sails>=2&&r.lines>0,label+' 缺少帆面或活动帆索');
 }
 return r;
}

test('四款开局旗舰与赠送的绞盘雨燕从近景到远景均为原木麻帆，含活动帆索与炮架',()=>{
 for(const type of classes){
  const v=lead(type);
  assert.equal(v.type,type);assert.equal(v.drivetrain,'sail');
  for(const lod of [0,1,2])checkTimber(v,lod,true);
 }
 const tender=starters('kite').find(v=>v.id===4);
 assert.equal(tender.type,'swift');assert.equal(tender.mount,1);
 for(const lod of [0,1,2])checkTimber(tender,lod,true);
});

test('工作船改装两款轮机或高桅轻帆后，各级精度均保留原木饰面',()=>{
 for(const type of classes){
  const v=lead(type);
  for(const engine of [1,2,3]){
   const p=refit(v,engine);
   for(const lod of [0,1,2])checkTimber(p,lod,engine===3);
  }
 }
});

test('旧船与收藏涂装仍有鎏金和漆面，换船漆不把工作船变成收藏涂装',()=>{
 for(const type of classes){
  const v=lead(type);
  checkTimber({...v,paint:(v.paint+1)%6},2,true);
  for(const original of [vessel(type,5),{...v,skin:1}]){
   const r=inspect(original,2);
   assert.equal(r.working,false,r.label);
   assert.ok(r.counts[GOLD]>0&&r.counts[LACQUER]>0,r.label);
   if(original.skin)assert.ok(r.stamped>0,r.label+' 收藏涂装缺少图案');
  }
 }
});

test('珍藏舷装保留装饰，只改变珍藏件自身网格，不给普通船体或帆索镀金',()=>{
 for(const type of classes){
  const v=lead(type),bare=checkTimber({...v,relics:[]},2,true);
  const fitted=checkTimber({...v,relics:['echo','lamp']},2,true);
  assert.equal(bare.relic.reduce((n,k)=>n+k,0),0);
  assert.deepEqual(fitted.counts,bare.counts,type+' 基础船体材质被珍藏件修改');
  assert.ok(fitted.relic[GOLD]>0&&fitted.relic[IVORY]>0&&fitted.relic[BIOLUM]>0,type+' 珍藏件装饰丢失');
 }
});
