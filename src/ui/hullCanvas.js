import {hullArt} from '../game/hullArt.js';
import {esc} from '../math.js';

// Deliberately not part of the campaign or vessel record.
const preferences=new WeakMap();
export function printRect({x,y,w,h}){
 if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1||y+h>1)return null;
 return {size:100/w+'% '+100/h+'%',position:(w===1?0:x/(1-w)*100)+'% '+(h===1?0:y/(1-h)*100)+'%',ratio:w/h};
}

// The caller supplies the same already-authorized boat as the model window.
// Place alongside, never inside, the live renderer's canvas host.
export function hullCanvas(a,boat,scope='gallery'){
 if(!boat)return '';
 const art=hullArt(boat);
 if(!art||!/^[-a-zA-Z0-9_]+$/.test(art.file))return '';
 const rect=printRect(art);
 if(!rect)return '';
 const file=art.originFile&&/^[-a-zA-Z0-9_]+$/.test(art.originFile)?art.originFile:art.file;
 const caption=esc([art.port,art.caption||'舰船设定画'].filter(Boolean).join('　·　'));
 const type=typeof boat==='string'?boat:boat.type;
 return `<div class="hullCanvas" data-hull-art="${esc(type)}" data-scope="${esc(scope)}" data-ratio="${rect.ratio}" hidden>
  <img hidden alt="" src="assets/${file}.png"${file!==art.file?' data-fallback="assets/'+art.file+'.png"':''}>
  <div class="hullPrint" hidden>
   <div class="hullPaper"><div class="hullPlate" role="img" aria-label="${caption}" style="background-image:url(assets/${file}.png);background-size:${rect.size};background-position:${rect.position}"></div></div>
   <div class="hullCaption"><i></i><span>${caption}</span><i></i></div>
  </div>
  <div class="hullSwitch" role="group" aria-label="展示方式">
   <button type="button" data-print-mode="model" aria-pressed="true">实舰</button>
   <button type="button" data-print-mode="art" aria-pressed="false">设定画</button>
  </div>
 </div>`;
}

function bindPrint(a,node){
 if(node.dataset.bound)return;
 node.dataset.bound='yes';
 const scope=node.dataset.scope,img=node.querySelector('img'),paper=node.querySelector('.hullPrint');
 const buttons=node.querySelectorAll('[data-print-mode]');
 if(!preferences.has(a))preferences.set(a,new Map());
 const pref=preferences.get(a);
 function select(mode){
  const show=mode==='art';
  paper.hidden=!show;
  node.dataset.mode=mode;
  for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn.dataset.printMode===mode));
 }
 for(const btn of buttons)btn.onclick=()=>{
  pref.set(scope,btn.dataset.printMode);
  select(btn.dataset.printMode);
 };
 function unavailable(){
  const other=img.dataset?.fallback;
  if(other){
   delete img.dataset.fallback;
   const plate=node.querySelector('.hullPlate');
   if(plate)plate.style.backgroundImage='url("'+other+'")';
   img.src=other;return;
  }
  select('model');node.hidden=true;
 }
 function ready(){
  if(!img.naturalWidth||!img.naturalHeight)return unavailable();
  node.style.setProperty('--print-ratio',String(img.naturalWidth/img.naturalHeight*Number(node.dataset.ratio)));
  select(pref.get(scope)||'model');
  node.hidden=false;
 }
 img.onload=ready;
 img.onerror=unavailable;
 if(img.complete)ready();
}
export function mountHullCanvas(a){
 for(const node of a.screen.querySelectorAll('[data-hull-art]'))bindPrint(a,node);
}
