import {PortraitPrinter} from './portraitPrinter.js';
import {originOf,usesYardPaint,yardPalette} from '../view/shipOrigins.js';
import {HULLS,PAINTS} from '../game/hulls.js';
import {pic} from './kit.js';
import {shipTitle} from '../game/shipNames.js';
import {esc} from '../math.js';
import {driveOf} from '../game/propulsion.js';

// Standard plates can have a funnel. A chart engraving stands in for
// the planned sailboat until the live hull model is ready to display.
const rigSketch=(hull='#754f35',canvas='#d6bd8b')=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 135">
 <g stroke="#e3c184" stroke-width="1.7" stroke-linejoin="round" fill="none" opacity=".79">
  <path d="M45 98L102 103L192 96L169 110H69Z" fill="${hull}"/>
  <path d="M99 102V22L120 27L99 33M148 99V35L166 41L148 45M51 98L99 34L147 45L190 96"/>
  <path d="M99 38Q117 53 138 91Q111 95 99 91ZM94 48L59 92L94 93ZM149 49L181 90L149 92Z" fill="${canvas}" opacity=".6"/>
  <path d="M45 117Q57 113 69 117T93 117T117 117T141 117T165 117T189 117" stroke="#75bfc0"/>
 </g></svg>`);
const sailPlate=rigSketch();

// Before the first idle slot, show a small ink sketch in the ship's colours.
// Keep collector finishes neutral until their actual decorated model is ready.
function pendingPlate(v,faction){
 const drive=driveOf(v);
 if(faction==='common'||!HULLS[v.type])return drive==='sail'?sailPlate:'';
 const paint=PAINTS[v.paint];
 const tones=usesYardPaint(v,HULLS[v.type])?yardPalette(v):
  paint&&!v.skin?{field:paint.hull,edge:paint.trim,metal:paint.accent}:
  {field:0x48515a,edge:0xbaab88,metal:0xe3c184};
 const hex=n=>'#'+n.toString(16).padStart(6,'0');
 const field=hex(tones.field),edge=hex(tones.edge),metal=hex(tones.metal);
 if(drive==='sail')return rigSketch(field,edge);
 const paddle=drive==='paddle';
 const deck=paddle?'<path d="M116 78Q57 77 14 26Q45 22 103 57Q68 27 53 13Q91 16 128 70Z"/>':
  drive==='living'?'<path d="M155 84Q137 3 36 25Q86 39 66 81Z"/>':
  '<path d="M73 83V54H93V31H108V54H129V44H162V83Z"/>';
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 135">
  <g stroke="${metal}" stroke-width="3" fill="${field}">${deck}
  <path d="M18 60Q100 94 224 66L199 108H40Z"/>
  <path fill="${edge}" d="M27 75Q95 95 215 79L209 89Q91 105 32 85Z"/>
  ${paddle?'<circle cx="118" cy="90" r="25"/><path d="M118 66V114M94 90H142M101 73L135 107M101 107L135 73"/>':''}
  </g></svg>`);
}

// The shipping manifest is often much larger than the visible fleet. Spend
// time only on visible cards, and keep the printed plate as a fallback.
const studio=new PortraitPrinter();
let queued=false;
// One budget across all yards. The queue holds plain build descriptions,
// never meshes or renderers. Only the visible-card pass produces images.
const models=new Map(),cache=new Map();
const imageLimit=96,descriptionLimit=4096;
function keep(map,key,v,max=imageLimit){
 map.delete(key);map.set(key,v);
 if(map.size>max)map.delete(map.keys().next().value);
}
const code=(v,faction)=>[v.type,v.drivetrain||'stock',faction,v.keel?.stamp,Math.floor((v.strain||0)/50),
 v.paint,v.skin,v.mount,v.work,v.starFit,...(v.fit||[]),'relics',...(v.relics||[])].join('-');
export function likeness(v,featured=false){
 const faction=originOf(v);
 if(faction==='common'&&!v?.keel&&!v?.drivetrain)return pic(v?.type,'',shipTitle(v));
 const key=code(v,faction),img=pic(v.type,'',shipTitle(v)),cached=cache.get(key);
 if(cached)keep(cache,key,cached);
 // A former thumbnail must be upgraded when selected as the flagship.
 const ready=cached&&(!featured||cached.featured);
 if(!ready)keep(models,key,models.get(key)??{type:v.type,faction,drivetrain:v.drivetrain,fit:v.fit?.slice()??[0,0,0,0],
  relics:v.relics?.slice(),skin:v.skin,paint:v.paint,starFit:v.starFit,keel:v.keel,strain:v.strain,mount:v.mount,work:v.work},descriptionLimit);
 const url=cached?.url||pendingPlate(v,faction);
 const live=url?img.replace(/src="[^"]+"/,'src="'+url+'"'):img;
 return ready?live:live.replace('<img ',`<img data-print="${esc(key)}" data-feature="${featured?1:0}" `);
}
export function printBoats(view){
 if(!view||studio.unavailable||queued||!document.querySelector('[data-print]'))return;
 queued=true;
 const run=async()=>{
  const jobs=[...document.querySelectorAll('img[data-print]')];
  // Promote only this idle slot. A selected row still uses the thumbnail LOD.
  const selected=document.querySelector('.dockCard.on img[data-print]');
  const priority=img=>img.dataset.feature==='1'?2:img===selected?1:0;
  jobs.sort((a,b)=>priority(b)-priority(a));
  const target=jobs.find(img=>{
   if(!img.isConnected||!img.offsetWidth)return false;
   const scroll=img.closest('.scroll');
   if(!scroll)return true;
   const r=img.getBoundingClientRect(),v=scroll.getBoundingClientRect();
   return r.top<v.bottom+72&&r.bottom>=v.top-72;
  });
  if(!target){queued=false;return}
  const key=target.dataset.print,v=models.get(key);
  try{
   if(v){
    const featured=target.dataset.feature==='1';
    const url=await studio.draw(v,featured?0:1);
    keep(cache,key,{url,featured});
    // A report may already have closed, or the player may have selected
    // another hull. Never apply a result to the previously captured nodes.
    let pending=false;
    for(const img of document.querySelectorAll('img[data-print]'))if(img.dataset.print===key){
     img.src=url;
     if(featured||img.dataset.feature!=='1')delete img.dataset.print;
     else pending=true;
    }
    if(!pending)models.delete(key);
   }else delete target.dataset.print;
  }catch(err){
   console.warn('实舰肖像绘制失败，保留舰型画',err.message);
   for(const img of document.querySelectorAll('img[data-print]'))if(img.dataset.print===key)delete img.dataset.print;
   models.delete(key);
  }finally{
   queued=false;
   printBoats(view);
  }
 };
 if(window.requestIdleCallback)requestIdleCallback(run,{timeout:136});else requestAnimationFrame(run);
}
