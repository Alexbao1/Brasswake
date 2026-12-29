// The two plotters are deliberately independent. Nothing in this file
// compares a setting to the observation, or solves for a meeting point.
import {bounds} from '../game/archipelago.js';
import {clamp} from '../math.js';

export const units=[3600,60,1];
export const inside=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&
 p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;

export function impressions(n){
 const list=n?.ember?.prints;
 return Array.isArray(list)?list.slice(-6).filter(p=>
  Number.isFinite(p?.at)&&p.at>=0&&Number.isFinite(p.t)&&p.t>=0&&
  Array.isArray(p.pair)&&p.pair.length===2&&p.pair[0]?.body!==p.pair[1]?.body&&
  p.pair.every(q=>typeof q?.body==='string'&&typeof q.name==='string'&&
   Number.isFinite(q.alt)&&q.alt>=0&&q.alt<=90)):[];
}

// Whole five-minute graduations just outside the extent of the atlas.
// The limits depend on the sky at the edges of the published sheet,
// never on the measured altitude, departure buoy or estimated position.
function span(rule,plate,i){
 const a=[];
 for(const x of [bounds.left,bounds.right])for(const z of [bounds.top,bounds.bottom]){
  const d=rule.altitude(plate,i,{x,z});
  if(Number.isFinite(d))a.push(3600*d);
 }
 if(!a.length)return [0,90*3600];
 const low=clamp(300*(Math.floor(Math.min(...a)/300)-1),0,89*3600);
 const high=clamp(300*(Math.ceil(Math.max(...a)/300)+1),low+600,90*3600);
 return [low,high];
}

// Clip one segment to the printed coast sheet. Off-sheet stubs do not
// imply the instrument is set correctly, and cannot be pencil targets.
function cut(a,b,frame=bounds){
 const dx=b.x-a.x,dz=b.z-a.z;
 let l=0,r=1;
 for(const [d,t] of [[-dx,a.x-frame.left],[dx,frame.right-a.x],
  [-dz,a.z-frame.top],[dz,frame.bottom-a.z]]){
  if(!d){if(t<0)return null;continue}
  if(d<0)l=Math.max(l,t/d);else r=Math.min(r,t/d);
  if(l>=r)return null;
 }
 if(!dx&&!dz)return null;
 const at=t=>({x:a.x+dx*t,z:a.z+dz*t});
 return [at(l),at(r)];
}

function trace(rule,plate,i,sec){
 const path=rule.line(plate,i,sec/3600);
 const lines=[];
 if(!Array.isArray(path))return lines;
 let tail;
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j];
  if(![a?.x,a?.z,b?.x,b?.z].every(Number.isFinite)){tail=null;continue}
  const segment=cut(a,b);
  if(!segment){tail=null;continue}
  const [p,q]=segment;
  if(tail&&Math.abs(tail.x-p.x)<.001&&Math.abs(tail.z-p.z)<.001)lines.at(-1).push(q);
  else lines.push([p,q]);
  tail=q;
 }
 return lines;
}
export function inFrame(arc,frame){
 return arc.lines.some(path=>path.some((p,i)=>i&&cut(path[i-1],p,frame)));
}

const parts=sec=>[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60]
 .map(n=>String(n).padStart(2,'0'));

export function newArc(rule,plate,i){
 const [lo,hi]=span(rule,plate,i);
 const arc={lo,hi,sec:null,digits:['','',''],lines:[],fault:''};
 function apply(){
  const d=arc.digits;
  arc.lines=[];arc.sec=null;arc.fault='';
  if(d.some(v=>v!==''&&!/^\d{1,2}$/.test(v))||+d[0]>90||+d[1]>59||+d[2]>59){
   arc.fault='度为 0–90，分和秒为 0–59';return;
  }
  if(d.includes(''))return;
  const t=3600*d[0]+60*d[1]+Number(d[2]);
  if(t>90*3600){arc.fault='高度不能超过 90°';return}
  arc.sec=t;
  arc.lines=trace(rule,plate,i,t);
  if(!arc.lines.length)arc.fault='这条线在海图之外';
 }
 arc.input=(field,value)=>{
  arc.digits[field]=value;apply();
 };
 arc.set=t=>{
  if(!Number.isFinite(t))return;
  const sec=clamp(Math.round(t),0,90*3600);
  if(sec===arc.sec)return;
  arc.digits=parts(sec);apply();
 };
 arc.turn=(field,ticks)=>{
  // A not-yet-set drum starts at the middle graduation. Partial numeric
  // entries are left alone until the navigator expressly turns a drum.
  const base=arc.sec??(arc.digits.every(v=>!v)?Math.round((hi+lo)/600)*300:
   arc.digits.reduce((sum,v,j)=>sum+(Number(v)||0)*units[j],0));
  arc.set(base+ticks*units[field]);
 };
 arc.slide=f=>arc.set(lo+clamp(f)*(hi-lo));
 arc.pull=p=>rule.altitude(plate,i,p)*3600;
 return arc;
}

// Pick an individual stroke for dragging, never a crossing for marking.
export function strokeDistance(arc,at,[u,v]){
 let best=Infinity;
 for(const line of arc.lines){
  let [x,y]=at(line[0]);
  for(let i=1;i<line.length;i++){
   const [a,b]=at(line[i]),dx=a-x,dy=b-y;
   const t=clamp(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1));
   best=Math.min(best,Math.hypot(x+t*dx-u,y+t*dy-v));
   x=a;y=b;
  }
 }
 return best;
}
