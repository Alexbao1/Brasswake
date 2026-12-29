// The log is a sparse bit field. Sailing an already explored crossing for
// months costs no additional space. World positions, never screen pixels,
// determine the ink a lookout can put on a chart.
import {bounds,berths} from './archipelago.js';
import {caches,cacheAt,cargoReach,raidersFor,within,clear} from './pilotage.js';
export {cargoReach};
import {clamp} from '../math.js';
import {lights,fileLights} from './lights.js';
import {estimated} from './chartPosition.js';
import {paperPointOf} from './paperLog.js';

export const cellSize=320;
export const cols=Math.ceil((bounds.right-bounds.left)/cellSize);
export const rows=Math.ceil((bounds.bottom-bounds.top)/cellSize);
const total=cols*rows,limit=Math.ceil(total/32);
const rowOf=p=>clamp(Math.floor((p.z-bounds.top)/cellSize),0,rows-1);
const colOf=p=>clamp(Math.floor((p.x-bounds.left)/cellSize),0,cols-1);
export const coastRadius=fog=>fog?1020:2400;
export const sightRange=fog=>fog?505:1040;
const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
const index=(k,n)=>Number.isInteger(+k)&&String(+k)===k&&+k>=0&&+k<n;
function count(word){
 let x=word>>>0;
 x-=(x>>>1)&0x55555555;
 x=(x&0x33333333)+((x>>>2)&0x33333333);
 return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;
}
function validWord(i,word){
 return index(i,limit)&&Number.isInteger(word)&&word>0&&word<=0xffffffff&&
  (+i!==limit-1||total%32===0||word<2**(total%32));
}
export function validSurvey(q,n,day){
 const pencil=n?.plot?.pencil;
 if(q==null)return pencil===undefined;
 if(q.v!==1||!record(q.tiles)||!record(q.reports)||!Array.isArray(q.finds)||q.finds.length>caches.length||
    new Set(q.finds).size!==q.finds.length||!q.finds.every(i=>Number.isInteger(i)&&i>=0&&i<caches.length))return false;
 if(q.lights!==undefined&&(!record(q.lights)||!Object.entries(q.lights).every(([i,d])=>
  index(i,lights.length)&&Number.isSafeInteger(d)&&d>=1&&d<=day)))return false;
 let actual=0;
 for(const [i,word] of Object.entries(q.tiles)){
  if(!validWord(i,word))return false;
  actual+=count(word);
 }
 // Ink and pending observations form disjoint subsets of one bounded grid.
 if(pencil!==undefined){
  if(!record(pencil))return false;
  for(const [i,word] of Object.entries(pencil)){
   if(!validWord(i,word)||(q.tiles[i]&word))return false;
  }
 }
 return q.count===actual&&Object.entries(q.reports).every(([k,r])=>index(k,raidersFor(n).length)&&within(r)&&
   Number.isFinite(r.at)&&r.at>=0&&r.at<=n.time+.001&&Number.isSafeInteger(r.day)&&r.day>=1&&r.day<=day);
}
export const percentMapped=q=>((q?.count||0)*100/total).toFixed(2)+'%';
export function charted(q,p){
 if(!q||!within(p))return false;
 const i=rowOf(p)*cols+colOf(p);
 return !!(q.tiles[i>>>5]&(1<<(i&31)));
}
// The renderer calls this once per sheet, never on a simulation tick.
export function forEachCell(q,visit){
 if(!q)return;
 for(const [i,bits] of Object.entries(q.tiles)){
  let word=bits;
  while(word){
   const bit=31-Math.clz32(word&-word),at=(+i<<5)+bit;
   visit(at%cols,Math.floor(at/cols));word&=word-1;
  }
 }
}
// Keep new observations in real chart cells, never cells around the
// navigator's estimate. Until a fix, only the old ink may reach the map.
function trace(q,x,y,r,plot){
 const d=Math.floor(r);
 let pending=plot?.pencil;
 for(let j=Math.max(0,y-d);j<=Math.min(rows-1,y+d);j++){
  const half=Math.floor(Math.sqrt(r*r-(j-y)**2));
  for(let i=Math.max(0,x-half);i<=Math.min(cols-1,x+half);i++){
   const id=j*cols+i,slot=id>>>5,b=1<<(id&31);
   if((q.tiles[slot]&b)||(pending?.[slot]&b))continue;
   if(plot){
    if(!pending)pending=plot.pencil={};
    pending[slot]=(pending[slot]|b)>>>0;
   }else{
    q.tiles[slot]=(q.tiles[slot]|b)>>>0;q.count++;
   }
  }
 }
}
export function commitSurvey(n){
 const q=n.survey,pencil=n.plot?.pencil;
 if(!q||!pencil)return;
 for(const [slot,bits] of Object.entries(pencil)){
  const old=q.tiles[slot]||0;
  q.tiles[slot]=(old|bits)>>>0;
  q.count+=count(bits&~old);
 }
 delete n.plot.pencil;
}
export function openLog(c){
 const n=c.cruise;
 if(!n.survey){
  const q=n.survey={v:1,tiles:{},count:0,finds:[],reports:{}};
  for(const i of c.visited||[]){
   const port=berths[i];
   if(port)trace(q,colOf(port),rowOf(port),3.2);
  }
  for(const p of caches)if(n.collected.includes(p.id)||n.cacheRest?.[p.id])q.finds.push(p.id);
 }
 return n.survey;
}
export function observer(n,p,reach){
 let range=Infinity,spotter=-1;
 for(let i=0;i<n.fleet.length;i++){
  const u=n.fleet[i],x=u.x-p.x,z=u.z-p.z;
  if(Math.abs(x)>reach||Math.abs(z)>reach)continue;
  const d=Math.hypot(x,z);
  if(d<range&&d<=reach&&clear(u,p,2)){range=d;spotter=i}
 }
 return {range,spotter};
}
// The range and bearing are measured on deck. Offshore the paper copy
// inherits our own uncertain fix. Never move a past observation when we
// later correct our position, change heading, or lose the other vessel.
export function contactOnPaper(n,p){
 const lead=n.fleet[0];
 if(!estimated(n))return {x:p.x,z:p.z};
 const here=paperPointOf(n);
 return {x:clamp(here.x+(p.x-lead.x),bounds.left,bounds.right),
  z:clamp(here.z+(p.z-lead.z),bounds.top,bounds.bottom)};
}
export function markContact(n,p){
 if(n.survey)n.survey.reports[p.id]={...contactOnPaper(n,p),at:n.time,day:n.day};
}
export function updateSurvey(v,dt=0){
 const {c,n}=v;
 // The fastest crossing covers much less than one cell per two seconds.
 // Sampling by the ship's clock gives the same line at 1x and 256x.
 if(dt&&Math.floor(n.time*.5)===Math.floor((n.time-dt)*.5))return;
 const q=n.survey||openLog(c),fog=v.weather==='fog'||v.weather==='wind';
 const plot=estimated(n)?n.plot:null;
 if(!plot)commitSurvey(n);
 fileLights(v,fog);
 const sampled=v.sampled??=[];
 for(let i=0;i<n.fleet.length;i++){
  const p=n.fleet[i],col=colOf(p),row=rowOf(p),mark=(row*cols+col)*2+Number(fog);
  if(sampled[i]===mark)continue;
  trace(q,col,row,coastRadius(fog)/cellSize,plot);sampled[i]=mark;
 }
 for(const {id} of caches){
  if(q.finds.includes(id)||n.collected.includes(id))continue;
  const p=cacheAt(n,id);
  if(observer(n,p,cargoReach(n,p,fog)).spotter<0)continue;
  q.finds.push(id);
  if(dt)v.discovery=p;
 }
 // A firm report becomes a memory when its ship disappears. Once a search
 // actually reaches the last mark, the empty water also conveys information.
 for(const id of Object.keys(q.reports)){
  const r=q.reports[id];
  if(n.respite[id]>c.day||r.day<c.day||n.time-r.at>900||
    n.time-r.at>4&&observer(n,r,130).spotter>=0)delete q.reports[id];
 }
}
