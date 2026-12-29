import {newCampaign,validateState} from '../game/campaign.js';
import legacyStory from '../story/lowtide.json' with {type:'json'};
import {meridianChapter} from '../game/meridianChapter.js';
import {restoreCrossing} from '../game/world/story.js';
import {PORTS} from '../game/atlas.js';
import {hash} from '../math.js';
const prefix='brasswake.library.3.';
export const OPTIONS={autoCruise:true,shorterSea:true,fullHUD:false,quality:2,sfx:.45,music:.39,ambience:.58,mute:false,slow:false,reduced:false,pause:true,shake:true,tips:true,arc:true,showNames:true,sensitivity:1,invertLookX:false,invertLookY:false};
export const desktop=globalThis.location?.hostname==='brasswake.example'&&!!globalThis.chrome?.webview;
const files=()=>globalThis.chrome.webview.hostObjects.sync.brasswake;
const read=(key,bak=false)=>desktop?files().Read(key,bak):bak?null:localStorage.getItem(prefix+key);
function write(key,value){
 if(desktop)return files().Write(key,value);
 localStorage.setItem(prefix+key,value);return true;
}
function get(key){
 try{return read(key)}catch{return null}
}
function record(i){
 let raw='',damaged=false;
 for(const previous of desktop?[false,true]:[false]){
  try{
   raw=read('slot.'+i,previous);
   if(!raw)continue;
   const m=JSON.parse(raw);
   if(m.app==='brasswake'&&m.c&&m.check===token(m.c))return {raw,m,previous};
   damaged=true;
  }catch{damaged=true}
 }
 return damaged?{corrupt:true}:null;
}
export function preferences(){
 try{
  const stored=JSON.parse(get('settings')),state={...OPTIONS};
  for(const [k,v] of Object.entries(state))if(typeof stored?.[k]===typeof v)state[k]=stored[k];
  return state;
 }catch{return {...OPTIONS}}
}
export function savePrefs(s){
 try{return write('settings',JSON.stringify(s))}catch{return false}
}
export function archivePack(c,fallback){
 const k=c?.story?.pack;
 return k===meridianChapter.id?meridianChapter:k===legacyStory.id?legacyStory:fallback;
}
export const slots=[0,1,2,3,4,5];
export const slotName=i=>i===0?'自动存档':'航海档案 '+String(i).padStart(2,'0');
export function summary(i){
 const saved=record(i);
 if(!saved||saved.corrupt)return saved;
 try{
  const {m,previous}=saved;
  const c=m.c;
  return {previous,day:c.day,at:c.battle?'海战中':c.cruise?.underway?'航行中':PORTS[c.at].name,company:c.company,credits:c.credits,chapter:c.story?.at,pack:c.story?.pack,done:c.story?.done,count:c.collection.length,time:m.time,hull:c.ships.find(v=>v.id===c.fleet[0])?.type};
 }catch{return {corrupt:true}}
}
const token=c=>hash('brasswake/3/'+JSON.stringify(c)).toString(16);
export function serialized(c){return JSON.stringify({app:'brasswake',time:new Date().toISOString(),check:token(c),c})}
export function parseArchive(raw,pack){
 if(!raw||typeof raw!=='string'||raw.length>6000000)throw new Error('无法读取或档案过大');
 const snap=JSON.parse(raw,(k,v)=>{
  if(['__proto__','prototype','constructor'].includes(k))throw new Error('档案字段异常');
  return v;
 });
 if(snap.app!=='brasswake'||!snap.c||snap.check!==token(snap.c))throw new Error('存档校验失败，请选择完整的烬潮存档');
 pack=archivePack(snap.c,pack);
 validateState(snap.c,pack);
 // Repair legacy crossings once, never on every load or near-shore stop.
 // Validate before consulting geometry, and again after any relocation.
 const n=snap.c.cruise;
 if(n?.v===2&&(n.coastEdition??0)<2){
  if(restoreCrossing(snap.c)){
   n.coastRecovered=true;
   if(n.anchor==='down'){n.navigation=null;n.sight=0;delete n.sightingLight}
   validateState(snap.c,pack);
  }
  n.coastEdition=2;
 }
 return snap.c;
}
// A separate story bookmark must never replace one of the player's five files.
export function quickStory(c){
 if(!c?.story||c.battle||c.cruise?.underway||c.story.done)return false;
 try{const raw=serialized(c);return write('quick',raw)&&get('quick')===raw}catch{return false}
}
export function readQuick(pack){
 for(const backup of desktop?[false,true]:[false]){
  try{const c=parseArchive(read('quick',backup),pack);
   if(c.story&&!c.story.done&&!c.cruise?.underway&&!c.battle)return c;
  }catch{}
 }
 return null;
}
export function saveFile(c,i=0){
 if(!slots.includes(i))return false;
 try{
  const raw=serialized(c);
  return write('slot.'+i,raw)&&get('slot.'+i)===raw;
 }catch{return false}
}
export const loadFile=(i,pack)=>parseArchive(record(i)?.raw,pack);
export function download(c){
 if(desktop){globalThis.chrome.webview.postMessage('export:'+serialized(c));return}
 const url=URL.createObjectURL(new Blob([serialized(c)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='Brasswake-D'+c.day+'-'+c.collection.length+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),5000);
}
export function removeFile(slot){
 if(!slots.includes(slot)||!slot)return;
 if(desktop){if(!files().Remove('slot.'+slot))throw new Error('删除失败')}
 else localStorage.removeItem(prefix+'slot.'+slot);
}
