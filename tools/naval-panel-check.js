// Only included in the private comparison page. The reference is the
// pre-change HUD saved once by naval-panel.mjs, with identical dependencies.
import * as old from 'before-panel';
import * as next from '../src/ui/helmUI.js';
import {SCENARIOS,createBattle,step} from '../src/sim/battle.js';
import {TYPES,vessel} from '../src/game/hulls.js';
import {practiceSpec} from '../src/game/battleRules.js';

function values(root){
 // Ignore formatting-only empty nodes between flex children; compare
 // all text, command ids, labels, classes, inline styles and disabled states.
 const list=[];
 function visit(n){
  if(n.nodeType===3){if(n.data.trim())list.push(n.data);return}
  list.push('<'+n.localName);
  for(const k of n.getAttributeNames().sort()){
   const s=k==='style'?n.style.cssText:k==='class'?n.getAttribute(k).trim():n.getAttribute(k);
   if(s||k!=='class'&&k!=='style')list.push(k+'='+s);
  }
  for(const child of n.childNodes)visit(child);
  list.push('>');
 }
 visit(root);
 return list;
}
const enter=html=>{
 const t=document.createElement('template');t.innerHTML=html;return t.content.firstElementChild;
};
export function comparePanels(){
 const d=window.__brass.d;
 const out={comparisons:0,mini:0,states:0,stable:0,types:TYPES.length,aux:0,dual:0,errors:[],levels:{}};
 const full=document.querySelector('.fightHud');
 let root=full;
 function mount(node){root.replaceWith(node);root=node}
 const check=(tag,w)=>{
  const mine=w.ships.filter(u=>!u.team).map(u=>u.id),other=w.ships.find(u=>u.team).id;
  const [u,v]=w.ships;
  const pair=[old,next].map(api=>{
   const c=Object.assign(Object.create(d),{w,key:null,brief:null,paused:true,selection:[u.id],targetId:other});
   return {c,api,dom:enter(api.warHUD(c))};
  });
  function draw(label,change={},mini=false,stable=false){
   const state=JSON.stringify(w);
   const [a,b]=pair.map(({dom,c,api},i)=>{
    mount(dom);Object.assign(c,change);
    const previous=dom.querySelector('#batteryDetail .coolRow');
    api.updateHUD(c);
    if(JSON.stringify(w)!==state)throw Error('HUD modified '+tag+' '+label);
    out.states++;
    if(i===1&&stable){
     if(!previous||!dom.contains(previous))throw Error('Cool row replaced '+tag+' '+label);
     out.stable++;
    }
    const level=dom.querySelector('[data-level]')?.dataset.level||'none';
    if(i===1)out.levels[level]=(out.levels[level]||0)+1;
    return {items:values(dom),bounds:JSON.stringify(c.mapBounds),map:mini&&dom.querySelector('#miniSea').toDataURL()};
   });
   if(a.map!==b.map||a.bounds!==b.bounds)throw Error('Different minimap '+tag+' '+label);
   if(mini)out.mini++;
   out.comparisons++;
   const index=a.items.findIndex((t,i)=>t!==b.items[i]);
   if((index>=0||a.items.length!==b.items.length)&&out.errors.length<6){
    const k=index<0?a.items.length:index;
    out.errors.push({tag,label,k,a:a.items.slice(k-2,k+2).map(s=>s.slice(0,130)),b:b.items.slice(k-2,k+2).map(s=>s.slice(0,130))});
   }
  }
  if(u.mount)out.aux++;if(u.s.starboard)out.dual++;
  draw('open',{},true);
  draw('repeat',{},false,true);
  step(w,3);
  draw('advance',{paused:false,rate:.5});
  // Explicit presentation edge cases. These are not simulated victories.
  u.port=7.13;u.star=.03;u.cool=4.21;u.speed=-2.37;u.h+=.42;
  u.unlash={port:{at:w.tick+13,target:other},star:{at:w.tick+22,target:0}};
  draw('prepare',{rate:2},false,true);
  w.tick+=15;u.auxCool=3.4;u.hull=u.s.hp*.27;u.fire=1.3;u.snare=2;
  draw('damage',{},false,true);
  w.tick+=12;u.hot=11.4;u.hotSide=1;u.division=3;u.repair=2;
  if(u.mount)u.aux={load:.5,left:2};
  draw('hot',{targetId:0,showTip:true,advice:2},true);
  u.star=2.21;u.port=0;u.hotSide=-1;u.cool=0;
  draw('swap',{rate:4},false,true);
  draw('multi',{selection:mine,forms:true,spacing:1.31,rate:1});
  draw('photo',{photo:true});
  u.disabled=true;
  draw('other',{photo:false,selection:[v.id],targetId:other,paused:true,forms:false});
  draw('none',{selection:[]},true);
  draw('again',{selection:[v.id]});
 };
 try{
  check('fleet',structuredClone(d.w));
  for(const rules of [1,2,3,4,5,6,7])check('rules'+rules,createBattle({...SCENARIOS[2],rules}));
  for(const [i,type] of TYPES.entries()){
   const lead=vessel(type,1);
   lead.mount=i%3+1;
   if(type==='kite'||type==='swift')lead.drivetrain='sail';
   if(type==='winch'||type==='kite')lead.starFit=1;
   lead.name='第 '+(i+1)+' 艘 <舰&名>';
   const w=createBattle(practiceSpec({...SCENARIOS[0],friends:[lead,'swift'],enemies:['manta','freight'],bearing:i%2?'line':'bow'}));
   if(i%4){
    const [u,,t]=w.ships;
    t.x=u.x+[0,435,655,1100][i%4];t.z=u.z;
   }
   check(type,w);
  }
 }finally{mount(full)}
 return out;
}

// After measurement, freeze only the dedicated QA page. Both versions
// see the exact same paused sea, fonts, camera, selection and elapsed time.
export async function stillPanel(version){
 const d=window.__brass.d;
 d.frame=()=>{};
 const c=Object.assign(Object.create(d),{w:structuredClone(d.w),key:null,brief:null,paused:true});
 const api=version==='prior'?old:next;
 const root=enter(api.warHUD(c));
 document.querySelector('.fightHud').replaceWith(root);
 api.updateHUD(c);
 api.updateHUD(c);
 await document.fonts.ready;
 await Promise.all([...root.querySelectorAll('img')].map(el=>el.decode()));
 await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
 const button=root.querySelector('[data-act="b:fire"]'),r=button.getBoundingClientRect();
 if(Number(getComputedStyle(document.querySelector('#wash')).opacity)>0||
    !button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error('HUD is covered');
 const geometry=[root,...root.querySelectorAll('*')].map(el=>{
  const b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height];
 });
 return {tick:c.w.tick,geometry};
}

// Compare lossless browser captures, including the unchanged controls as
// a noise floor. A/A can differ by several hundred one-code-value pixels.
export async function panelPixels(images){
 const rgba=async base64=>{
  const b=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const i=await createImageBitmap(new Blob([b],{type:'image/png'}));
  const c=document.createElement('canvas');
  c.width=i.width;c.height=i.height;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(i,0,0);i.close();
  return ctx.getImageData(0,0,c.width,c.height).data;
 };
 const prior=await rgba(images.prior),out={};
 for(const key of ['current','repeat','warm']){
  const data=await rgba(images[key]);
  if(data.length!==prior.length)throw Error('Different viewport');
  let total=0,changed=0,max=0,above=0;
  for(let i=0;i<data.length;i+=4){
   let error=0;
   for(let j=i;j<i+3;j++){
    const d=Math.abs(prior[j]-data[j]);
    total+=d*d;error=Math.max(error,d);
   }
   if(error)changed++;
   if(error>3)above++;
   max=Math.max(max,error);
  }
  out[key]={area:prior.length/4,changed,max,above,rms:Math.sqrt(total/(prior.length*.75))};
 }
 return out;
}
