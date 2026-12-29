import {canFit,originalTool,INSTRUMENTS} from './instruments.js';
import {FITS,HULLS,SLOTS,PAINTS,stats} from './hulls.js';
import {driveOption} from './propulsion.js';
import {LIVERIES} from './structure.js';
import {supports,REELS} from './auxiliary.js';
import {selected,fitting} from './battery.js';

// Plans are value objects. They never own gear and never carry the copy's
// identity, wear, crew, hull damage, or operational history into the outfitter.
export const planOf=v=>({fit:[...v.fit],starFit:v.starFit??v.fit[0],mount:v.mount??0,work:v.work??'',paint:v.paint,skin:v.skin});
export const trial=(v,p)=>{
 const out={...v,fit:[...p.fit],mount:p.mount||0,work:p.work||'',paint:p.paint,skin:p.skin};
 if(p.starFit!=null&&p.starFit!==p.fit[0])out.starFit=p.starFit;
 else delete out.starFit;
 return out;
};
const accepts=(n,length)=>Number.isInteger(n)&&n>=0&&n<length;
export function compatible(v,p){
 return !!p&&Array.isArray(p.fit)&&p.fit.length===SLOTS.length&&
  SLOTS.every((k,i)=>accepts(p.fit[i],FITS[k].length))&&accepts(p.starFit??p.fit[0],FITS.battery.length)&&
  accepts(p.mount??0,REELS.length)&&(!p.mount||supports(HULLS[v.type]))&&
  canFit(HULLS[v.type],p.work??'')&&accepts(p.paint,PAINTS.length)&&accepts(p.skin,LIVERIES.length);
}
export function validateGear(v){
 const stock=n=>accepts(n,16)&&(n&1);
 const stockTools=v.tools??[];
 return Array.isArray(stockTools)&&stockTools.every(id=>id&&canFit(HULLS[v.type],id))&&
  new Set(stockTools).size===stockTools.length&&(!v.work||stockTools.includes(v.work))&&compatible(v,v)&&Array.isArray(v.owned)&&v.owned.length===SLOTS.length&&
  v.owned.every((n,i)=>stock(n)&&n&(1<<v.fit[i]))&&stock(v.mounts)&&
  !!(v.mounts&(1<<v.mount))&&!!(v.owned[0]&(1<<selected(v,0,1)))&&
  Array.isArray(v.plans)&&v.plans.length<=3&&v.plans.every(p=>p===null||compatible(v,p));
}
export const partAt=(v,slot,side=0)=>slot===5?v.work||'':slot===4?v.mount||0:selected(v,slot,side);
export const swap=(v,slot,i,side=0)=>slot===5?{...v,work:i}:slot===4?{...v,mount:i}:fitting(v,slot,i,side);
// Keep parts, price quotes and saved plan labels on the same drive variant.
export function fitSpec(v,slot,i){
 const base=FITS[SLOTS[slot]]?.[i];
 return slot===1&&base?driveOption(v,i,base):base;
}
export function fitPrice(v,slot,i){
 if(slot===5){
  const s=HULLS[v.type];if(!canFit(s,i))return null;
  const {name,price}=i?INSTRUMENTS[i]:originalTool(v.drivetrain==='sail'?stats({...v,work:''}):s);
  const owned=!i||!!v.tools?.includes(i);
  const [credits,steel,cores]=owned?[0,0,0]:price;
  return {owned,name,credits,steel,cores};
 }
 if(!accepts(slot,5)||!Number.isInteger(i))return null;
 const ext=slot===4;
 if(ext&&(!supports(HULLS[v.type])||!REELS[i]))return null;
 const spec=ext?REELS[i]:fitSpec(v,slot,i);
 if(!spec)return null;
 const [credits,steel,cores]=ext?spec.price:spec.slice(2);
 const owned=!!((ext?(v.mounts??1):v.owned[slot])&(1<<i));
 return {owned,name:ext?spec.name:spec[0],credits:owned?0:credits,steel:owned?0:steel,cores:owned?0:cores};
}
export function invoice(v,p){
 if(!compatible(v,p))return null;
 const items=[];
 for(let slot=0;slot<6;slot++){
  const left=partAt(p,slot);
  if(slot===4&&!supports(HULLS[v.type]))continue;
  const ids=slot?[left]:[...new Set([left,partAt(p,0,1)])];
  for(const i of ids)items.push({...fitPrice(v,slot,i),slot,i});
 }
 const r={owned:true,items:[],credits:0,steel:0,cores:0};
 for(const item of items)if(!item.owned){
  r.owned=false;r.items.push(item);
  for(const k of ['credits','steel','cores'])r[k]+=item[k];
 }
 r.changes=Array.from({length:6},(_,i)=>i).filter(i=>partAt(p,i)!==partAt(v,i)||!i&&partAt(p,i,1)!==partAt(v,i,1));
 r.color=p.paint!==v.paint||p.skin!==v.skin;
 r.changed=r.changes.length+Number(r.color);
 return r;
}
export function savePlan(v,slot,p){
 if(!accepts(slot,3)||!compatible(v,p))return '配装方案无效';
 v.plans??=[null,null,null];v.plans[slot]=planOf(p);return '';
}
