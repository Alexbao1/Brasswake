// Small offline paper desk. Tests use a recording context. proof.mjs
// supplies the existing local raster canvas to the same mouse handlers.
import {mountPlotter,plotSpace} from '../../../src/ui/seaChart.js';
import {newCampaign} from '../../../src/game/campaign.js';
import {Convoy} from '../../../src/game/voyage.js';

export function cruise(home=0,byHand=true){
 const c=newCampaign({seed:107});
 c.at=home;c.visited=home?[0,home]:[0];c.openingLetter=true;
 const {n}=new Convoy(c);
 if(byHand)n.plotByHand=true;
 return c;
}

function recording(){
 const sheet={width:1530,height:1200,ink:[]};
 const gradient=()=>({addColorStop(){}});
 const ctx=new Proxy({canvas:sheet,measureText:s=>({width:s.length*26}),
  createLinearGradient:gradient,createRadialGradient:gradient,
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(o,k)=>o[k]??((...args)=>{
   if(['fillText','strokeText','arc','translate','rotate'].includes(k))sheet.ink.push([k,...args]);
  })});
 sheet.getContext=()=>ctx;
 return sheet;
}

export function openDesk(c,create=recording){
 const old=globalThis.document,path=globalThis.Path2D;
 if(!path)globalThis.Path2D=class {};
 const desk={orders:[],feet:[],drafts:[],tabs:[]};
 const node=()=>({textContent:'',setAttribute(k,v){this[k]=v}});
 let ids,rows;
 globalThis.document={
  createElement:()=>create(1530,1200),getElementById:k=>ids[k],
  querySelector:k=>ids[k],querySelectorAll:()=>rows
 };
 desk.close=()=>{
  if(old)globalThis.document=old;else delete globalThis.document;
  if(path)globalThis.Path2D=path;else delete globalThis.Path2D;
 };
 desk.open=(letter=true,{readOnly=false,ink=null,foot=null,level=2}={})=>{
  ids=Object.fromEntries(['scaleReading','paperRun','inkRun','[data-axis="e"] span','[data-axis="n"] span',
   '[data-paper-source]','[data-log-delta]','[data-place-origin]','[data-clear-origin]'].map(k=>[k,node()]));
  rows=[node(),node()];
  const panel={querySelector:k=>ids[k],querySelectorAll:()=>[]};
  const page=create(1530,1200);
  page.dataset={method:letter?'log':'course'};
  page.getBoundingClientRect=()=>({left:23,top:35,width:740,height:582});
  page.closest=()=>panel;
  mountPlotter(page,c,null,true,level,p=>desk.orders.push(p),()=>{},null,
   letter,foot,p=>desk.feet.push(p),ink,p=>desk.drafts.push(p),false,readOnly);
  const event=(p,shiftKey=false,button=0)=>{
   const {left,top,width,height}=page.getBoundingClientRect();
   const [x,y]=plotSpace(page).at(p);
   return {clientX:left+x/page.width*width,clientY:top+y/page.height*height,
    button,pointerId:2,shiftKey,preventDefault(){},stopPropagation(){}};
  };
  const tab={page,ids,rows,click:(p,shift=false)=>page.onclick(event(p,shift)),
   hover:(p,shift=false)=>page.onmousemove(event(p,shift)),event,
   clear:()=>ids['[data-clear-origin]'].onclick?.(),toggle:()=>ids['[data-place-origin]'].onclick?.()};
  desk.tabs.push(tab);return tab;
 };
 return desk;
}
