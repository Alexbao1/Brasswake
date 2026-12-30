// The two edge scales are independent. There is deliberately no operation
// combining an altitude and a meridian offset to generate a pencil point.
import {bounds,berths} from '../../game/archipelago.js';
import {zeroPoint} from '../../game/world/meridian.js';

export const tools=['pin','lat','mer','rule','del'];
export const axisTool=t=>t==='lat'||t==='mer';
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export const inside=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&
 p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;
export const copy=p=>p?{x:p.x,z:p.z}:null;
export const same=(p,q)=>p===q||!!p&&!!q&&p.x===q.x&&p.z===q.z;

export const metres={lat:111120,mer:91024.175};
export const degrees=(tool,v)=>tool==='lat'?35-v/metres.lat:(v-zeroPoint.x)/metres.mer;
export const station=(tool,deg)=>tool==='lat'?(35-deg)*metres.lat:zeroPoint.x+deg*metres.mer;
export const inScale=(tool,v)=>Number.isFinite(v)&&(tool==='lat'
 ?v>=bounds.top&&v<=bounds.bottom:v>=bounds.left&&v<=bounds.right);
export const component=(tool,p)=>tool==='lat'?p.z:p.x;
export const pad=n=>String(n).padStart(2,'0');
export function parts(deg,decimals=0){
 const factor=10**decimals;
 const t=Math.round(Math.abs(deg)*3600*factor);
 const sec=(t%(60*factor))/factor;
 return [String(Math.floor(t/(3600*factor))),pad(Math.floor(t/(60*factor))%60),
  (sec<10?'0':'')+String(sec)];
}
export function dialLabel(tool,v,short=false,decimals=0){
 const deg=degrees(tool,v),[d,m,s]=parts(deg,decimals);
 if(tool==='mer'&&d==='0'&&m==='00'&&s==='00')return '旧都';
 const side=tool==='lat'?'':deg<0?'西 ':'东 ';
 return side+(d==='0'?'':d+'°')+m+'′'+(short&&s==='00'?'':s+'″');
}
export const blank=()=>({digits:['','',''],side:1});
export function entry(tool,value){
 const a=degrees(tool,value),side=a<0?-1:1;
 let digits=parts(a,2);
 // At the physical paper edge the nearest hundredth may round *outside*.
 // Display the inboard hundredth, leaving the unrounded stroke untouched.
 if(inScale(tool,value)&&readEntry(tool,{digits,side}).v==null){
  const inward=tool==='lat'?(value<0?-1:1):(value<zeroPoint.x?1:-1);
  digits=parts(a+inward/360000,2);
 }
 return {digits,side};
}
export function readEntry(tool,{digits,side}){
 const [d,m,s]=digits;
 if((d&&!/^\d{1,2}$/.test(d))||(m&&!/^\d{1,2}$/.test(m))||(s&&!/^\d{1,2}([.]\d{0,2})?$/.test(s))
  ||+m>=60||+s>=60)return {error:'刻度无效'};
 if(!d&&!m&&!s||tool==='lat'&&!d||s.endsWith('.'))return {};
 const deg=(+d+(+m)/60+(+s)/3600)*(tool==='mer'?side:1);
 const v=station(tool,deg);
 return inScale(tool,v)?{v}:{error:'图外'};
}
// Carry minutes and seconds through zero, including west to east. Avoid a
// forced round trip through a formatted label when dragging or nudging.
export function stepEntry(tool,form,seconds){
 const r=readEntry(tool,form);
 if(r.v==null)return null;
 const next=station(tool,degrees(tool,r.v)+seconds/3600);
 return inScale(tool,next)?entry(tool,next):null;
}

export function leg(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,range=Math.hypot(dx,dz);
 const direction=range?(Math.atan2(dx,-dz)*180/Math.PI+360)%360:null;
 const bearing=direction==null?'—':String(Math.round(direction)%360).padStart(3,'0')+'°';
 const length=range>926?(range/1852).toFixed(range>7408?1:2)+' 海里':Math.round(range)+' 米';
 return {direction,range,label:bearing+'   '+length};
}

// The frame may be CSS-scaled by the desktop. Its on-screen box, not the
// world's internal pixel density, defines every pointer and tick position.
export class WindowOnPaper {
 constructor(w,h,saved){
  this.w=w;this.h=h;
  this.min=Math.min(w/(bounds.right-bounds.left+12000),h/(bounds.bottom-bounds.top+12000));
  this.max=Math.max(2,Math.min(w,h)/400);
  if(saved)this.move(saved.x,saved.z,saved.k);
  else this.local();
 }
 move(x,z,k=this.k){
  this.x=clamp(x,bounds.left,bounds.right);
  this.z=clamp(z,bounds.top,bounds.bottom);
  this.k=clamp(k,this.min,this.max);
 }
 local(){
  const [a,b]=berths;
  this.move((a.x+b.x)/2,(a.z+b.z)/2,Math.min(this.w/92200,this.h/52100));
 }
 fit(){
  this.move((bounds.left+bounds.right)/2,-10000,Math.min(this.w/202000,this.h/143000));
 }
 project(p){return {x:this.w/2+(p.x-this.x)*this.k,y:this.h/2+(p.z-this.z)*this.k}}
 world(p){return {x:this.x+(p.x-this.w/2)/this.k,z:this.z+(p.y-this.h/2)/this.k}}
 anchor(p,world,scale){
  const k=clamp(scale,this.min,this.max);
  this.move(world.x-(p.x-this.w/2)/k,world.z-(p.y-this.h/2)/k,k);
 }
 zoom(p,ratio){this.anchor(p,this.world(p),this.k*ratio)}
 ensure(tool,v){
  const lat=tool==='lat',center=lat?this.z:this.x;
  if(Math.abs(v-center)*this.k<(lat?this.h:this.w)/2-128)return;
  this.move(lat?this.x:v,lat?v:this.z);
 }
}

const books=new WeakMap();
const newest=marks=>marks.findLast(a=>a.kind==='pin')?.p??null;
const initial=marks=>({marks,history:[],tool:'pin',selected:null,temp:null,form:blank(),view:null});
export function pageFor(state){
 const {key,readOnly}=state;
 let pages=books.get(key);
 if(!pages){
  pages={};
  if(key&&(typeof key==='object'||typeof key==='function'))books.set(key,pages);
 }
 const pencil=inside(state.pencil)?copy(state.pencil):null;
 const normal=pages.ink??=initial([]);
 if(readOnly){
  // Start with a copy of filed ink. Subsequent war-room sketches never
  // replace a voyage position or enter the civilian undo stack.
  if(!pages.trial||!same(pages.from,pencil)||pages.original!==normal.marks){
   pages.from=pencil;pages.original=normal.marks;
   const marks=normal.marks.slice();
   if(!same(newest(marks),pencil)){
    for(let i=marks.length-1;i>=0;i--)if(marks[i].kind==='pin')marks.splice(i,1);
    if(pencil)marks.push({kind:'pin',p:pencil});
   }
   pages.trial=initial(marks);
   pages.trial.view=normal.view&&{...normal.view};
  }
  return pages.trial;
 }
 // A deliberate change on the other paper takes precedence on re-entry.
 if(!same(newest(normal.marks),pencil)){
  normal.marks=normal.marks.filter(m=>m.kind!=='pin');
  if(pencil)normal.marks.push({kind:'pin',p:pencil});
  normal.history=[];
  if(normal.selected?.kind==='pin')normal.selected=null;
 }
 return normal;
}
export function select(page,mark=null){
 page.selected=mark;
 page.form=mark&&axisTool(mark.kind)?entry(mark.kind,mark.v):blank();
}
export function editor(page,mark){
 // Marks are immutable. A pointer drag has a separate preview and becomes
 // one edit on release, even when many frame events were coalesced.
 function write(marks,selected,undo){
  const old=page.marks,before=newest(old),after=newest(marks);
  const prior={marks:old,selected:page.selected,form:page.form};
  page.marks=marks;select(page,selected);
  if(!same(before,after)&&mark?.(copy(after))===false){
   Object.assign(page,prior);
   return false;
  }
  if(undo)page.history.pop();
  else{
   page.history.push({marks:old,selected:prior.selected});
   if(page.history.length>120)page.history.shift();
  }
  return true;
 }
 return {
  commit(next,replace=null){
   const i=replace?page.marks.indexOf(replace):-1;
   if(replace&&i===-1)return false;
   const marks=page.marks.slice();
   if(i<0)marks.push(next);
   else marks[i]=next;
   return write(marks,next,false);
  },
  erase(old){
   if(!page.marks.includes(old))return false;
   return write(page.marks.filter(m=>m!==old),null,false);
  },
  undo(){
   if(page.temp){page.temp=null;return true}
   const prev=page.history.at(-1);
   if(!prev)return false;
   return write(prev.marks,prev.selected?.kind===page.tool?prev.selected:null,true);
  }
 };
}

export function hit(marks,tool,view,p,tolerance=10){
 let nearest=null,best=tolerance;
 const dist=q=>Math.hypot(q.x-p.x,q.y-p.y);
 for(let i=marks.length-1;i>=0;i--){
  const mark=marks[i];
  if(tool!=='del'&&tool!==mark.kind)continue;
  let gap,end='p';
  if(mark.kind==='lat')gap=Math.abs(view.h/2+(mark.v-view.z)*view.k-p.y);
  else if(mark.kind==='mer')gap=Math.abs(view.w/2+(mark.v-view.x)*view.k-p.x);
  else{
   const a=view.project(mark.p);
   gap=dist(a);
   if(mark.kind==='rule'){
    const b=view.project(mark.q),other=dist(b);
    if(other<gap){gap=other;end='q'}
    if(tool==='del'){
     const dx=b.x-a.x,dy=b.y-a.y;
     const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
     gap=dist({x:a.x+t*dx,y:a.y+t*dy});
    }
   }
  }
  if(gap<best){best=gap;nearest={mark,end}}
 }
 return nearest;
}
export function translate(mark,end,dx,dz){
 if(mark.kind==='lat')return {...mark,v:clamp(mark.v+dz,bounds.top,bounds.bottom)};
 if(mark.kind==='mer')return {...mark,v:clamp(mark.v+dx,bounds.left,bounds.right)};
 const p=mark[end];
 return {...mark,[end]:{x:clamp(p.x+dx,bounds.left,bounds.right),z:clamp(p.z+dz,bounds.top,bounds.bottom)}};
}
