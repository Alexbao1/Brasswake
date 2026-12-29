import test from 'node:test';
import assert from 'node:assert/strict';
import {shores} from '../src/game/archipelago.js';
import {Forge,CLOTH,LEAF,GLASS,ROOF} from '../src/view/forge.js';
import {climates} from '../src/view/shoreCanopy.js';
import {groundPatch} from '../src/view/shoreRelief.js';
import {townLots,trades} from '../src/view/townLots.js';
import {lane,laneTop,ridgeMill} from '../src/view/ridge.js';
import {streetBase,mainStair,market,seawall} from '../src/view/townPaving.js';
import {dwelling} from '../src/view/townHouses.js';
import {townStages,skyline} from '../src/view/towns.js';
import {warehouse} from '../src/view/harbourWorks.js';
import {quayShift,workerPose} from '../src/view/stevedores.js';

function floorAt(b,x,z,ceiling=Infinity){
 let y=-Infinity;
 const p=b.p;
 for(let i=0;i<p.length;i+=9){
  const X=p[i],Z=p[i+2],ax=p[i+3]-X,az=p[i+5]-Z,bx=p[i+6]-X,bz=p[i+8]-Z;
  const det=ax*bz-az*bx;
  if(Math.abs(det)<1e-9)continue;
  const u=((x-X)*bz-(z-Z)*bx)/det,v=(ax*(z-Z)-az*(x-X))/det;
  if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001){
   const Y=p[i+1]+u*(p[i+4]-p[i+1])+v*(p[i+7]-p[i+1]);
   if(Y<ceiling)y=Math.max(y,Y);
  }
 }
 return y;
}
function envelope(b){
 const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 for(let i=0;i<b.p.length;i++){
  const k=i%3;
  bounds[k]=Math.min(bounds[k],b.p[i]);
  bounds[k+3]=Math.max(bounds[k+3],b.p[i]);
 }
 return bounds;
}
function separate(a,b,pad=.15){
 return a[0]>=b[3]+pad||b[0]>=a[3]+pad||a[2]>=b[5]+pad||b[2]>=a[5]+pad;
}

test('all 224 house lots stand on their own terrace and clear neighbouring roofs and storefronts',()=>{
 const roofs=new Set();
 for(const land of shores){
  const {r,port}=land;
  const ground=groundPatch(new Forge('soil',1),land,climates[port],false);
  let layer;
  do layer=ground.next();while(!layer.done);
  const {height}=layer.value;
  const blocks=[[-82.4,0,r-69.5,-33.6,29,r-43.7],[33.6,0,r-69.5,82.4,29,r-43.7]];
  const streets=townLots(land);
  roofs.add(streets[0].homes[0].form);
  assert.equal(streets[0].homes[0].form,trades[port].forms[0]);
  for(const street of streets){
   const platform=new Forge('platform',1);
   streetBase(platform,land,street);
   for(const lot of street.homes){
    const {x,y,z,w,d,h}=lot,b=new Forge('near',1),far=new Forge('far',2);
    dwelling(b,lot);
    dwelling(far,lot,true);
    const edges=envelope(b);
    for(const other of blocks)assert.ok(separate(edges,other),'overlap at '+[port,x,z]);
    blocks.push(edges);
    assert.ok(b.k.includes(GLASS));
    assert.ok(b.k.includes(ROOF)||lot.form==='tent');
    if(lot.shop)assert.ok(b.k.includes(CLOTH));
    for(const u of [-.49,0,.49])for(const v of [-.49,0,.49]){
     const X=x+u*w,Z=z+v*d;
     assert.ok(height(X,Z)<y-.3,'soil intrudes into '+[port,x,z]);
     assert.ok(Math.abs(floorAt(platform,X,Z)-y)<1e-5,'unsupported wall at '+[port,X,Z]);
    }
    const door=x+lot.door*w/(w>17?5:3);
    assert.ok(Math.abs(floorAt(platform,door,z+d*.5+1.21)-y)<1e-5);
    assert.ok(floorAt(b,x,z)>=y+h-.01&&floorAt(far,x,z)>=y+h-.01);
   }
  }
  assert.equal(blocks.length,30);
  for(let x=137.5;x<=168;x+=1)for(const dx of [-2.81,0,2.81]){
   assert.ok(height(x,lane(land,x)+dx)<laneTop(land,x));
  }
  const mill=ridgeMill(land);
  for(let t=0;t<6.28;t+=.2)assert.ok(height(mill.x+12*Math.cos(t),mill.z+12*Math.sin(t))<mill.y);
 }
 assert.equal(roofs.size,8);
});

test('five landings, warehouse steps, market traders, walkers and moving gantries have clearance',()=>{
 for(const land of shores){
  const {r}=land,b=new Forge('quay',1);
  seawall(b,land);
  for(let i=0;i<b.p.length;i+=3){
   const [x,y,z]=b.p.slice(i,i+3);
   if(z<r-16.1||y<=9.5)continue;
   for(const pier of [-96,-48,0,48,96])assert.ok(Math.abs(x-pier)>6.1,'blocked landing at '+pier);
  }
  const start=b.p.length;
  market(b,land);
  for(let i=start;i<b.p.length;i+=3)if(b.p[i+1]>18)assert.ok(Math.abs(b.p[i])<64);
  const front=townLots(land)[0];
  streetBase(b,land,front);
  mainStair(b,land,15.172);
  for(const x of [-58,58]){
   let prev=9.5;
   for(let z=40.6;z<43.51;z+=.1){
    const y=floorAt(b,x,r-z);
    assert.ok(y>=prev-1e-5&&y<=prev+.26,'loading step at '+[x,z]);
    prev=y;
   }
   assert.ok(Math.abs(prev-front.y)<.001);
  }
  const checked=new Set();
  for(const actor of quayShift(land)){
   if(!['market','trader','clerk'].includes(actor.kind))continue;
   const id=actor.kind+actor.x;
   if(checked.has(id))continue;
   checked.add(id);
   const n=actor.speed?56:1;
   for(let i=0;i<n;i++){
    const q=workerPose(actor,actor.speed?actor.loop/actor.speed*i/n:0);
    const level=floorAt(b,q.x,r+q.z);
    if(actor.kind==='trader'){
     assert.ok(level>q.y+3.4);
     assert.ok(Math.abs(floorAt(b,q.x,r+q.z,level-.5)-q.y)<.09);
    }else assert.ok(Math.abs(level-q.y)<.09,'walkway obstruction '+[land.port,actor.kind,q.x,q.z,level,q.y]);
   }
  }
  assert.equal(checked.size,9);
 }
});

test('towns stream in bounded batches with a distinct cheaper distant skyline',()=>{
 for(const land of shores){
  const near=new Forge('district'+land.port,1),far=new Forge('profile'+land.port,2);
  let end=0;
  for(const stage of townStages(near,land)){
   assert.ok((near.k.length-end)/3<5400);
   end=near.k.length;
  }
  skyline(far,land);
  assert.ok(near.k.length/3<31900,'near triangles '+near.k.length/3);
  assert.ok(far.k.length/3<3000,'far triangles '+far.k.length/3);
  assert.ok(near.p.every(Number.isFinite)&&near.c.every(Number.isFinite)&&far.p.every(Number.isFinite));
  assert.ok(near.k.includes(LEAF));
  for(let i=0;i<near.k.length;i++){
   if(near.k[i]!==LEAF)continue;
   const x=near.p[i*3],z=near.p[i*3+2];
   if(z>=land.r-138)continue;
   for(const house of townLots(land)[3].homes){
    assert.ok(Math.abs(x-house.x)>house.w*.5+.2||Math.abs(z-house.z)>house.d*.5+.5);
   }
  }
 }
});

// At bridge height the two watch houses must still break the line of
// the cross-gabled warehouses, even on the distant island mesh. Slice
// each triangle by a vertical sight plane through the actual harbour.
function sight(b,angle,r){
 const p=b.p,eye=r+139;
 let top=-Infinity;
 for(let j=0;j<p.length;j+=9)for(let k=0;k<3;k++){
  const a=j+k*3,c=j+(k+1)%3*3;
  const da=eye-p[a+2],dc=eye-p[c+2],x=p[a]-angle*da,X=p[c]-angle*dc;
  if(x*X>0)continue;
  const t=x===X?0:x/(x-X);
  top=Math.max(top,(p[a+1]+t*(p[c+1]-p[a+1])-16)/(da+t*(dc-da)));
 }
 return top;
}
test('from a 16 metre bridge both watch stations remain distinct above the port shops and sheds',()=>{
 for(const land of shores){
  const {r,port}=land,streets=townLots(land);
  const shops=streets[0].homes;
  assert.equal(new Set(shops.map(q=>q.use)).size,4);
  assert.ok(Math.max(...shops.map(q=>q.h))-Math.min(...shops.map(q=>q.h))>8);
  const front=new Forge('street',1);
  for(const s of [-1,1])warehouse(front,s*58,streets[0].y-.11,streets[0].z,port);
  for(const row of streets.slice(0,2))for(const house of row.homes)dwelling(front,house);
  const stations=streets[2].homes.filter(q=>q.use==='watch');
  assert.equal(stations.length,2);
  for(const house of stations){
   const a=house.x/(r+139-house.z),base=sight(front,a,r);
   for(const far of [false,true]){
    const peak=new Forge('watch',far?2:1);
    dwelling(peak,house,far);
    const slope=sight(peak,a,r);
    assert.ok(Number.isFinite(base)&&slope-base>.046,'watch house obscured in port '+port);
   }
  }
 }
});
