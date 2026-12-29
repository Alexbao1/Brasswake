// Fixed seabed in chart metres. Grounding tests, soundings on the sheet
// and the patches of broken water off the islands use the same ledges.
// Nothing here is a waypoint, a survey observation or a solid land mass.
import {islands,shores,islets,localPoint} from '../archipelago.js';
import {hasCoastNear,keepOffBanks} from './geometry.js';
import {clamp} from '../../math.js';
import {sightRange} from '../survey.js';
import {poorVisibility} from '../weather.js';

// Weather has different names on the water renderer and at the wheel.
export const reefSight=w=>sightRange(poorVisibility(w)||w==='mist'||w==='squall');

const alluvium=new Set(['根河','花汊','根须','鳐床','舟市','雨脚']);
const sandyPorts=[0,2,3,6];
export function bottomKind(b){
 if(b.kind==='reef'||b.kind==='sand')return b.kind;
 if(b.points)return alluvium.has(b.name)?'sand':'reef';
 return (b.port==null?b.id%4===0:sandyPorts.includes(b.port))?'sand':'reef';
}
export const slope=kind=>kind==='sand' ? .16 : .235;
export const headRise=.3,headDepth=.42;
export const isobath=(b,depth)=>b.crest?Math.max(0,depth-headDepth)/headRise:depth/slope(bottomKind(b));

// A dredged cut across the face and a deeper pocket under the quay.
// Neither the pier's collision circles nor anchored boats grow a shelf.
export function cutDepth(p,land){
 const q=localPoint(land,p),x=Math.abs(q.x),z=q.z-land.r;
 return 9*clamp(Math.max((z+3)/19,Math.min((175-x)/31,(z+66)/28)));
}

// Water deeper than the given isobath. Paired with cutDepth above so
// the chart never lays the natural sand colour across a dredged berth.
export function cutProfile(land,depth){
 const z=land.r-3+19*depth/9,x=175-31*depth/9,floor=land.r-66+28*depth/9;
 return [[-640,z],[-x,z],[-x,floor],[x,floor],[x,z],[640,z],[640,z+590],[-640,z+590]];
}

// At the exposed end of a cape the rock runs on beneath the water.
// Three overlapping high spots, all well inside the planner's 53 m
// short-leg clearance even after allowing for a loaded ship's beam.
export const shoalHeads=[];
function ledge(source,h){
 const nx=Math.cos(h),nz=Math.sin(h);
 const top={source,h,nx,nz,teeth:[]};
 for(const [d,l,r] of [[10,-11,4],[18,0,4.5],[13,8,3]]){
  const x=source.x+nx*(source.r+d)-nz*l,z=source.z+nz*(source.r+d)+nx*l;
  const tooth={x,z,r,kind:'reef',crest:true,nx,nz,port:source.port,marked:source.port!=null||!!source.beacon};
  top.teeth.push(tooth);
 }
 const {x,z}=top.teeth[1];
 shoalHeads.push({...top,x,z});
}
for(const b of islets){
 if(bottomKind(b)==='reef')ledge(b,.41+b.id*2.3999632297);
}
for(const land of shores){
 // Right or left headland, away from both the crane and the two
 // approaches. Select by the outside support of the actual island union.
 const side=land.port%2?-1:1,h=land.yaw+(side>0?-.34:Math.PI+.34);
 const score=b=>(b.x-land.x)*Math.cos(h)+(b.z-land.z)*Math.sin(h)+b.r;
 const caps=islands.filter(b=>b.port===land.port&&!b.jetty);
 const source=caps.reduce((a,b)=>score(a)>score(b)?a:b);
 ledge(source,h);
}
const width=1100,fields=new Map();
const index=(x,z)=>Math.floor(x/width)+Math.floor(z/width)*512;
const pool=p=>fields.get(index(p.x,p.z));
for(const b of [...islands.filter(b=>!b.jetty),...shoalHeads.flatMap(q=>q.teeth)]){
 const span=b.r+800;
 for(let i=Math.floor((b.x-span)/width);i<=Math.floor((b.x+span)/width);i++)
  for(let j=Math.floor((b.z-span)/width);j<=Math.floor((b.z+span)/width);j++){
   const key=i+j*512;
   if(!fields.has(key))fields.set(key,[]);
   fields.get(key).push(b);
  }
}
export const nearShelf=p=>pool(p)!=null||hasCoastNear(p);

// Metres below still water, measured at the shallowest point of a
// rounded keel. The same query accepts a point, or an extended sweep for
// the lookout. A null result means no shoal within the sounding radius.
export function sounding(p,ux=1,uz=0,half=0,r=0,sweep=false){
 const shoals=pool(p),banks=hasCoastNear(p);
 if(!shoals&&!banks)return null;
 const span=58;
 let nearest=null;
 const keep=(source,d,nx,nz,depth)=>{
  if(depth>=9||nearest&&depth>=nearest.depth)return;
  const kind=bottomKind(source);
  nearest={kind,depth:Math.max(0,depth),nx,nz,gap:d,rise:source.crest?headRise:slope(kind),
   knuckle:!!source.crest,marked:!!source.marked};
 };
 if(shoals)for(const b of shoals){
  const x=p.x-b.x,z=p.z-b.z;
  if(Math.abs(x)>b.r+half+r+span||Math.abs(z)>b.r+half+r+span)continue;
  const t=clamp(-x*ux-z*uz,-half,half);
  const dx=x+t*ux,dz=z+t*uz,len=Math.hypot(dx,dz);
  const d=len-b.r-r;
  if(d>span)continue;
  const nx=len>1e-6?dx/len:b.nx??-uz,nz=len>1e-6?dz/len:b.nz??ux;
  let depth=b.crest?headDepth+Math.max(0,d)*headRise:d*slope(bottomKind(b));
  if(b.port!=null)depth=Math.max(depth,cutDepth({x:p.x+t*ux-r*nx,z:p.z+t*uz-r*nz},shores[b.port]));
  keep(b,d,nx,nz,depth);
 }
 if(banks)keepOffBanks(p,ux,uz,half,r+span,(nx,nz,overlap,kind,coast)=>{
  const d=span-overlap;
  keep(coast,d,nx,nz,d*slope(bottomKind(coast)));
 },sweep);
 return nearest;
}
