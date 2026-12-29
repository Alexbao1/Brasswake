import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {shores,islets,groundSample} from '../src/game/archipelago.js';
import {beaconGlass,beaconStation} from '../src/game/beaconGeometry.js';
import {ridgeMill,lane,laneTop,inVillage} from '../src/view/ridge.js';
import {Forge,ROCK,LEAF} from '../src/view/forge.js';
import {headland,terrainStages,smallIsland} from '../src/view/headlands.js';

// Reconstruct the height under a footprint from the six emitted vertices,
// independently of the hypothetical height at that point on the island.
function terrainProbe(b){
 const {m,n}=b.patches[0],p=b.p;
 return (x,z)=>{
  let col=0,row=0;
  while(col<m-1&&p[col*18+6]<x)col++;
  while(row<n-1&&p[row*m*18+8]<z)row++;
  const i=(row*m+col)*18;
  const u=(x-p[i])/(p[i+6]-p[i]),v=(z-p[i+2])/(p[i+8]-p[i+2]);
  if(u>v)return p[i+1]*(1-u)+p[i+16]*(u-v)+p[i+7]*v;
  return p[i+1]*(1-v)+p[i+4]*(v-u)+p[i+7]*u;
 };
}
test('八港近远景 · 山坡共享法线，林木扎入实际网格，海墙、排屋与磨坊不穿地',()=>{
 for(const land of shores){
  const b=new Forge('terrain'+land.port,1),trunks=[],shrubs=[],stem=b.tube;
  b.tube=function(a,d,r,color,...args){
   if(color===0x61412c||color===0x775139)trunks.push(a);
   if(color===0x6d4931)shrubs.push(a);
   stem.call(this,a,d,r,color,...args);
  };
  let stages=0;
  for(const stage of terrainStages(b,land))stages++;
  assert.ok(stages>10&&stages<65);
  assert.ok(b.k.length/3<67000,'近景地形 '+land.port);
  const far=new Forge('profile'+land.port,2);headland(far,land,true);
  assert.ok(far.k.length/3<5200);
  const height=terrainProbe(b),{r}=land;
  assert.ok(trunks.length>100&&shrubs.length>450);
  assert.ok(trunks.some(([,y])=>y>land.peak*.62),'山腰林线缺失');
  for(const [x,y,z] of [...trunks,...shrubs]){
   assert.ok(height(x,z)>y+.5&&height(x,z)<y+3.5);
   assert.ok(!inVillage(land,x,z));assert.ok(Math.abs(x)>=151||z<=r-151);
  }
  for(let x=-118;x<=118;x+=2){
   assert.ok(height(x,r-13.3)<0);
   for(let d=14;d<=43;d++)assert.ok(height(x,r-d)<9.5);
   if(Math.abs(x)<=112)for(let d=43;d<=136;d+=2){
    const level=d<74?58:d<105?89:121;
    assert.ok(height(x,r-d)<groundSample(land,0,r-level).height+1.61);
   }
  }
  for(let x=-140;x<=173;x++)for(const offset of [-3,0,3])assert.ok(height(x,lane(land,x)+offset)<laneTop(land,x));
  const mill=ridgeMill(land);
  for(let k=0;k<20;k++)assert.ok(height(mill.x+13*Math.cos(k),mill.z+13*Math.sin(k))<mill.y);
  const g=b.geometry(),{normal,position,kind}=g.attributes;
  const stands=[new Set(),new Set(),new Set()];
  for(let i=0;i<kind.count;i++)if(kind.getX(i)===LEAF){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   if(y>0)stands[Math.min(2,Math.floor(3*y/land.peak))].add(Math.floor(x/16)*1000+Math.floor(z/16));
   assert.ok(Math.abs(x)>=118||z<r-139,'树冠侵入海墙或平台');
   assert.ok(x< -140||x>172||Math.abs(z-lane(land,x))>3,'树冠遮挡山路');
   assert.ok(Math.hypot(x-mill.x,z-mill.z)>13,'树冠与磨坊重叠');
  }
  assert.ok(stands.every(band=>band.size>=80),'林木只分布在低坡');
  const {n,m}=b.patches[0],a=new Vector3(),d=new Vector3();
  for(let j=0;j<n;j++)for(let i=0;i<m-1;i++){
   const v=(j*m+i)*6;
   a.fromBufferAttribute(normal,v+2);d.fromBufferAttribute(normal,v+7);
   assert.ok(a.y>0&&a.distanceTo(d)<1e-5,'两侧接缝光照不连续');
  }
  g.dispose();
 }
});
test('礁岛远近景 · 水线贴合航行边界，八座实体灯室仍与仪器标定点一致',()=>{
 let beacons=0;
 for(const rock of islets)for(const far of [false,true]){
  const m=smallIsland(null,rock,far),g=m.geometry;
  try{
   const {position:p,kind,normal,color}=g.attributes;
   assert.ok(p.count/3<(far?2150:14000));
   for(let i=0;i<p.count;i++){
    if(kind.getX(i)===ROCK&&p.getY(i)>0)assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=rock.r+2);
    const len=normal.getX(i)**2+normal.getY(i)**2+normal.getZ(i)**2;
    assert.ok(len>.98&&len<1.02,'无效的礁岛法线');
   }
   for(let i=0;i<(far?24:48)*6;i+=6){
    const t=-p.getY(i)/(p.getY(i+1)-p.getY(i));
    assert.ok(t>0&&t<1);
    const x=(1-t)*p.getX(i)+t*p.getX(i+1),z=(1-t)*p.getZ(i)+t*p.getZ(i+1);
    assert.ok(Math.abs(Math.hypot(x,z)-rock.r)<2.05);
   }
   if(!rock.beacon)continue;
   const station=beaconStation(rock);
   for(let i=0;i<p.count;i++)if(kind.getX(i)===LEAF){
    assert.ok(Math.hypot(p.getX(i)-station.x,p.getZ(i)-station.z)>9,'枝叶穿过灯塔');
    assert.ok(station.y-p.getY(i)>10,'灯室被树冠遮挡');
   }
   const box=new Box3(),point=new Vector3();
   m.userData.watchLight(.2,360,'fair');
   for(const {start,count} of color.updateRanges){
    for(let i=start/3;i<(start+count)/3;i++)box.expandByPoint(point.fromBufferAttribute(p,i));
   }
   assert.ok(!box.isEmpty());
   assert.ok(m.localToWorld(box.getCenter(point)).distanceTo(beaconGlass(rock))<.0001);beacons++;
  }finally{g.dispose();m.material?.dispose()}
 }
 assert.equal(beacons,16);
});
test('海岸生成 · 不同帧切片、周围场景的随机种子均不改变岸岩和林木',()=>{
 const a=new Forge('terrain0',1),b=new Forge('other-scene',1);
 headland(a,shores[0]);
 b.box(0,-2,0,2,2,2,0xcccccc,ROCK);
 const before=b.k.length;
 for(const stage of terrainStages(b,shores[0]))b.R();
 assert.equal(a.k.length,b.k.length-before);
 assert.ok(a.p.every((x,i)=>x===b.p[i+before*3]));assert.ok(a.c.every((x,i)=>x===b.c[i+before*3]));
});
