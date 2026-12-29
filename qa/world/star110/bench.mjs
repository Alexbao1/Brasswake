// Minimal DOM for the frozen, offline acceptance run. Native canvases can
// be supplied for the contact sheets. The test suite uses a recording stub.
import assert from 'node:assert/strict';
import {starBoard,mountStarBoard} from '../../../src/ui/starBoard.js';

function fakeCanvas(width,height){
 const canvas={width,height,labels:[]};
 const noop=()=>{};
 const gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({
  canvas,measureText:t=>({width:String(t).length*18}),
  createImageData:()=>({data:new Uint8ClampedArray(506*396*4)}),
  createLinearGradient:gradient,createRadialGradient:gradient,
  fillText:(s,x,y)=>canvas.labels.push([s,x,y])
 },{get:(s,k)=>s[k]??noop});
 canvas.getContext=()=>ctx;
 return canvas;
}

export function bench(n,rule,{width=1280,height=720,readOnly=false,create=fakeCanvas,
 direct=false,mark,close}={}){
 const html=starBoard(n,readOnly);
 const sc=direct?1:Math.min(width/1536,height/876);
 const w=Math.min(1440,width/sc-36,(height/sc-36)*16/9)*sc,h=w*810/1440;
 const parent={left:(width-w)/2,top:(height-h)/2,width:w,height:h};
 const doc={createElement:()=>create(1,1),activeElement:null};
 const prior={document:globalThis.document,path:globalThis.Path2D};
 globalThis.document=doc;
 if(!prior.path)globalThis.Path2D=class {moveTo(){}lineTo(){}closePath(){}};
 const controls={},listeners=new Map(),marks=[],exits=[],lookup={};
 const rect=s=>{
  const [x,y,a,b]=[...s.matchAll(/([\d.]+)%/g)].map(m=>Number(m[1])/100);
  return {left:parent.left+x*w,top:parent.top+y*h,width:a*w,height:b*h};
 };
 function adopt(obj,box,dataset={}){
  const captures=new Set();
  return Object.assign(obj,{style:{},dataset,ownerDocument:doc,
   attrs:{},setAttribute(k,v){this.attrs[k]=String(v)},
   getBoundingClientRect:()=>box,
   focus(){doc.activeElement=this},select(){this.selection=true},
   hasPointerCapture:id=>captures.has(id),
   setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id)});
 }
 const desk=adopt({
  addEventListener(type,f){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(f)},
  removeEventListener(type,f){listeners.get(type)?.delete(f)},
  querySelector:k=>lookup[k]
 },parent,{readonly:String(readOnly)});
 for(const [_,key,a,b,c] of html.matchAll(/<canvas id="(\w+)" width="(\d+)" height="(\d+)"([^>]*)>/g)){
  lookup['#'+key]=adopt(create(+a,+b),c.includes('style=')?rect(c):parent);
 }
 for(const [_,type,k,style] of html.matchAll(/<(button|input) [^>]*?data-star="(\w+)"[^>]*?style="([^"]+)"/g)){
  const node=controls[k]=adopt({value:'',tagName:type.toUpperCase()},rect(style),{star:k});
  lookup['[data-star="'+k+'"]']=node;
 }
 lookup.output={};
 lookup['#crossDesk']=desk;
 const face=lookup['#crossFace'],sheet=lookup['#crossSheet'];
 function fire(type,target,fields={}){
  const e={type,target:typeof target==='string'?controls[target]:target,button:0,
   pointerId:1,isPrimary:true,isTrusted:true,stopPropagation(){this.stopped=true},
   preventDefault(){this.prevented=true},...fields};
  assert(e.target,'unknown control '+target);
  for(const f of [...listeners.get(type)??[]])f(e);
  return e;
 }
 const node=target=>typeof target==='string'?controls[target]:target;
 function point(target,x=.5,y=.5){
  const b=node(target).getBoundingClientRect();
  return {clientX:b.left+x*b.width,clientY:b.top+y*b.height};
 }
 function key(code,target=desk,fields={}){return fire('keydown',target,{code,...fields})}
 function enter(k,value){
  controls[k].focus();
  controls[k].value=String(value);
  return fire('input',k);
 }
 function type(i,parts){
  parts.forEach((v,j)=>enter('digit'+i+j,v));
 }
 function tap(target,x=.5,y=.5,button=0){
  const pos={...point(target,x,y),button};
  fire('pointerdown',target,pos);fire('pointerup',target,pos);
  if(button===0)fire('click',target,pos);
 }
 const opts={readOnly,mark:(p,plate)=>{marks.push({p,plate});return mark?.(p,plate)},
  close:()=>{exits.push(1);return close?.()}};
 const mount=()=>mountStarBoard(desk,n,rule,opts);
 const release=mount();
 return {sheet,face,controls,html,desk,marks,exits,listeners,fire,tap,point,enter,type,key,mount,
  speech:()=>lookup.output.textContent,release,
  dispose(){release();globalThis.document=prior.document;globalThis.Path2D=prior.path}};
}
