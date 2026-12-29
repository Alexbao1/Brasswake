// Compare the measured chart, collision boundaries and actual terrain triangles.
// Static mean water, excluding waves, buildings and decorative shoreline stones.
import assert from 'node:assert/strict';
import {MeshBasicMaterial} from 'three';
import {coasts,coastClearance} from '../src/game/world/coasts.js';
import {inland,crossing} from '../src/game/world/geometry.js';
import {cliffProfile,reliefBanks} from '../src/game/world/cliffRelief.js';
import {berths,shores,islets} from '../src/game/archipelago.js';
import {within} from '../src/game/pilotage.js';
import {Forge} from '../src/view/forge.js';
import {climates} from '../src/view/shoreCanopy.js';
import {groundPatch} from '../src/view/shoreRelief.js';
import {smallIsland} from '../src/view/headlands.js';

const round=x=>Math.round(x*1000)/1000;
const summary=values=>{
 assert.ok(values.length);
 const errors=values.map(Math.abs).sort((a,b)=>a-b);
 return {samples:errors.length,median:round(errors[Math.floor(errors.length/2)]),
  p95:round(errors[Math.ceil(errors.length*.95)-1]),max:round(errors.at(-1))};
};
// Each near or distant triangle crosses mean sea level in a segment. Check
// both ends and the midpoint against the local collision field, in metres.
function intersect(points,length,field){
 const values=[];
 for(let i=0;i<length;i+=9){
  const edges=[];
  for(let j=0;j<9;j+=3){
   const a=i+j,b=i+(j+3)%9,ya=points[a+1],yb=points[b+1];
   if((ya<0)===(yb<0))continue;
   const t=ya/(ya-yb);
   edges.push([points[a]*(1-t)+points[b]*t,points[a+2]*(1-t)+points[b+2]*t]);
  }
  if(!edges.length)continue;
  assert.equal(edges.length,2);
  const [[x,z],[u,v]]=edges;
  values.push(field(x,z),field(u,v),field((x+u)/2,(z+v)/2));
 }
 return values;
}
function measurePorts(far){
 const errors=[];
 const detail=shores.map(shore=>{
  const builder=new Forge();
  for(const step of groundPatch(builder,shore,climates[shore.port],far)){ /* build mesh */ }
  const patch=builder.patches[0];
  assert.equal(patch.start,0);
  const data=intersect(builder.p,patch.n*patch.m*18,(x,z)=>
   Math.min(...shore.parts.map(p=>Math.hypot(p.x-x,p.z-z)-p.r)));
  errors.push(...data);
  return {port:berths[shore.port].name,...summary(data)};
 });
 return {...summary(errors),detail};
}
function measureRocks(far){
 const material=new MeshBasicMaterial(),errors=[];
 const detail=islets.filter(p=>coastClearance(p)>p.r).map(rock=>{
  const mesh=smallIsland(material,rock,far);
  assert.equal(mesh.geometry.index,null);
  // The first ring of faces connects the submerged skirt to the dry shelf.
  const data=intersect(mesh.geometry.attributes.position.array,(far?24:48)*18,(x,z)=>Math.hypot(x,z)-rock.r);
  mesh.geometry.dispose();
  errors.push(...data);
  return {islet:rock.id,...summary(data)};
 });
 material.dispose();
 return {...summary(errors),detail};
}

const errors=[];
let edgeProbes=0;
for(const {bank,points} of reliefBanks){
 const {sections}=cliffProfile(bank,points);
 for(const [j,s] of sections.entries()){
  const [x,y,z]=s.points[1],[u,,v]=sections[(j+1)%sections.length].points[1];
  assert.equal(y,0);
  for(const p of [{x,z},{x:(x+u)/2,z:(z+v)/2}])if(within(p))errors.push(coastClearance(p));
 }
}
for(const {points} of coasts)for(const [i,a] of points.entries()){
 const b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.z-a.z;
 const k=3/Math.hypot(dx,dz);
 const offsets=[-k,k].map(s=>({x:(a.x+b.x)/2+dz*s,z:(a.z+b.z)/2-dx*s}));
 if(!offsets.every(within))continue;
 for(const p of offsets)assert.equal(inland(p),coastClearance(p)<0);
 assert.ok(crossing(offsets[0],offsets[1],.01));
 edgeProbes++;
}
const surveyed={...summary(errors),edgeProbes};
assert.ok(surveyed.max<.001,'Measured coast and mean waterline diverged');
console.log(JSON.stringify({unit:'m',waterLevel:0,surveyed,
 ports:{near:measurePorts(false),far:measurePorts(true)},
 islets:{near:measureRocks(false),far:measureRocks(true)}},null,2));
