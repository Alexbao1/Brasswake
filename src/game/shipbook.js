// Ship packs describe choices. They cannot mutate a save, execute code or import scenes.
// Physical rails and moving apertures follow the frame. Portable orders can move
// between frames with compatible machinery. All IDs are permanent, never array slots.
import {TRAITS,SOURCES,FAMILIES,specialities} from './registry.js';
import {PORTS,GOODS} from './atlas.js';
import {indexSource} from './origins.js';
import {NOTES} from './notes.js';

const civil=Object.fromEntries(Object.entries(specialities).map(([type,job])=>[job,TRAITS[type]]));
const portable=new Set(['kite','crown','freight','regent','heron','vigil','mint']);
const openFrames=new Set([...portable,'clipper','swift']);
const ranges={
 hp:[100,5000],armor:[10,160],speed:[3,28],turn:[1,22],bore:[4,60],
 arc:[10,56],range:[100,1200],reload:[2,42],cargo:[6,600],wage:[1,1000],
 price:[500,9999999],steel:[1,500],core:[0,60],rank:[0,150],sail:[0,1]
};
const integer=new Set(['cargo','wage','price','steel','core','rank']);
const idOK=k=>typeof k==='string'&&/^[a-z][a-z0-9_]{1,47}$/.test(k)&&!(k in Object.prototype);
const text=s=>typeof s==='string'&&s.trim().length>0&&!/[<>]/.test(s);
const port=i=>Number.isInteger(i)&&PORTS[i]!=null;
const positive=n=>Number.isSafeInteger(n)&&n>0;
function accepts(a){
 if(!a||!Object.hasOwn(SOURCES,a.source))return false;
 if(['prize','works'].includes(a.source))return port(a.port);
 if(['story','museum'].includes(a.source))return positive(a.count);
 if(a.source!=='wild')return true;
 const n=a.nest;
 return n&&port(n.at)&&['title','trace','find','method','offer'].every(k=>text(n[k]))&&
  Array.isArray(n.need)&&Object.hasOwn(GOODS,n.need[0])&&positive(n.need[1]);
}
export const offers=(s,job)=>s.trait.jobs.includes(job);
export function installPack(pack,hulls,types){
 const error=(id,why)=>{throw new Error('舰册 '+(pack?.id||'？')+' · '+(id||'？')+' · '+why)};
 if(!idOK(pack?.id)||!Array.isArray(pack.designs)||!pack.designs.length)error(null,'无有效条目');
 const keys=new Set(),families=[...FAMILIES];
 const prepared=pack.designs.map((d,i)=>{
  const key=d?.id;
  if(!idOK(key)||key in hulls||keys.has(key))error(key,'舰型编号冲突或格式不正确');
  keys.add(key);
  const base=hulls[d.frame];
  if(!base||!Object.hasOwn(specialities,d.frame))error(key,'缺少船体型线');
  if(![d.name,d.first,d.role,d.note].every(text))error(key,'缺少舰名、级名、用途或船匠手记');
  const device=d.device??base.trait.device,order=TRAITS[device];
  if(!Object.hasOwn(specialities,device)||device!==d.frame&&(!portable.has(device)||!openFrames.has(d.frame)))error(key,'装置与船体不兼容');
  const jobs=d.jobs??base.trait.jobs;
  if(!Array.isArray(jobs)||!jobs.length||new Set(jobs).size!==jobs.length||jobs.some(k=>!Object.hasOwn(civil,k)))error(key,'民用专长未登记或重复');
  if(d.edition&&!['capital','line','heritage'].includes(d.edition))error(key,'生产批次未登记');
  if(!accepts(d.access))error(key,'获取线索不完整');
  if(d.family!=null&&!text(d.family))error(key,'船厂无效');
  if(d.family&&!families.includes(d.family))families.push(d.family);
  const paint=d.paint??base.trait.paint;
  if(!Number.isInteger(paint)||paint<0||paint>5)error(key,'涂料不存在');
  for(const [k,v] of Object.entries(d.spec||{})){
   if(!Object.hasOwn(ranges,k)||!Number.isFinite(v)||v<ranges[k][0]||v>ranges[k][1]||integer.has(k)&&!Number.isInteger(v))error(key,'规格不正确 '+k);
  }
  const index=types.length+i;
  const trait={id:key,no:index+1,device,jobs:[...jobs],source:d.access.source,paint,
   family:d.family?families.indexOf(d.family):base.trait.family,action:order.action,cool:order.cool,combat:order.combat,
   job:jobs.map(k=>civil[k].job).join(' · '),peace:jobs.map(k=>civil[k].peace).join('')};
  const record={...base,...d.spec,key,index,trait,edition:d.edition,name:d.name,first:d.first,role:d.role,info:d.info||order.combat,volume:pack.id};
  return {record,note:d.note,access:d.access};
 });
 // Commit only after validating the entire volume. A broken DLC cannot leave half a
 // release in a port or change the order in which objects in existing saves are resolved.
 FAMILIES.push(...families.slice(FAMILIES.length));
 for(const {record,note,access} of prepared){
  const k=record.key;
  hulls[k]=record;types.push(k);TRAITS[k]=record.trait;NOTES[k]=note;indexSource(k,access);
 }
 return [...keys];
}
