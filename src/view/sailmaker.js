import { TAU,PI,clamp,lerp,smooth } from '../math.js';
import { Forge,add,sub,mix,unit,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM } from './forge.js';
import { bezier,path,surface,vec,bone } from './sculpt.js';
import { band,welt,thread,blade } from './scrollwork.js';
import { FOLIO } from './inlay.js';
import { HEMP,JIB } from './canvasWear.js';
import { lantern } from './deckwork.js';
const bell=t=>Math.max(0,Math.sin(PI*t));
export const copper=0xb6753c;
export function pennon(k,p,length,width,color=k.pennant,fork=true){
 k.flags.push({p,len:length,wide:width,c:color,fork,emblem:k.C.motif||FOLIO.ginkgo});
}
export function stepMast(k,foot,peak,weight=.431,opts={}){
 const {b,A,L,near,mid,gold,paint,trim,light,deck,glow,pale}=k;
 const r=A*weight,q=t=>mix(foot,peak,t);
 b.tube(foot,peak,r,opts.color||0x523226,WOOD,mid?11:6,r*.303);
 for(const v of mid?[.014,.119,.529,.644,.746,.891,.983]:[.063,.74,.982]){
  const thickness=(1.33-.877*v)*r;
  b.tube(q(v),q(v+.0143),thickness,gold,GOLD,8,thickness*1.016);
 }
 if(!opts.low){
  b.tube(q(.637),q(.681),r*1.171,paint,LACQUER,9,2.626*r);
  b.tube(q(.681),q(.693),r*2.696,gold,GOLD,10);
  b.tube(q(.695),q(.719),r*2.357,trim,LACQUER,10,2.42*r);
  b.tube(q(.716),q(.723),r*2.51,gold,GOLD,10);
  if(mid)lantern(b,add(q(.724),[0,r*.363,r*2.124]),r*.469,gold,glow);
 }
 b.oval(...peak,r*.647,r*.727,r*.647,gold,GOLD,8,6);
 if(opts.flag)pennon(k,peak,L*opts.flag,L*(opts.wide||.0181),opts.pen||k.pennant);
 if(opts.stay!==undefined){
  b.filterStays=true;
  for(const f of [-1,1]){
   const u=opts.stay;
   const a=deck(u-.038,f*.911),d=deck(u+.018,f*.94);
   b.line(a,q(.732),.063*A,0x31283a,CORD);
   b.line(d,q(.81),.058*A,0x382839,CORD);
   if(near){
    for(let j=1;j<=3;j++)b.line(mix(a,d,j/4),q(.722+j*.021),.032*A,0x614737,CORD);
    const count=clamp(Math.floor((peak[1]-foot[1])*.872),4,34);
    for(let j=2;j<count;j++){
     b.line(mix(a,q(.732),j/count),mix(d,q(.81),j/count*.902),.021*A,gold,CORD);
    }
   }
  }
  b.filterStays=false;
 }
 return q;
}

// The canvas is swept between two custom edge splines in the plane of the wind.
// A pointed clew joins their two curves. The pressure spar and cords share these edges.
export function seasail(k,opts){
 const {A,L,near,mid,b,gold,pale,trim,canvas,vane,light,outfit,moving}=k;
 const {crest,after,forward,knee=.523,bulge=3.2,ribs=8,weight=.147,accent=vane,silk=canvas,
   color,stamp=k.C.motif||FOLIO.bouquet,stiff=false,rig=true,edgeShade=gold,gravity=.21,side=1}=opts;
 const loft=t=>bezier(crest,t);
 const bottom=t=>t<=knee?bezier(after,t/knee):bezier(forward,(t-knee)/(1-knee));
 const skin=(t,v,pressure=1)=>{
  const sail=mix(loft(t),bottom(t),v);
  const falloff=bell(t)**.693,q=bell(v),lip=bell(t);
  const shape=q*falloff*(1+.047*Math.cos(t*ribs*TAU+v*1.733));
  const foot=opts.sheetTravel?v*opts.sheetTravel*(t<knee?t/knee:(1-t)/(1-knee)):0;
  const bend=(bulge*shape+foot)*pressure;
  if(opts.crossyard)return add(sail,[bend+.11*A*Math.sin(v*11+t*9)*q*lip,-A*gravity*q*lip,0]);
  return add(sail,[.167*bend-.061*q*lip,-A*gravity*q*lip,side*(bend+.11*A*Math.sin(v*11+t*9)*q*lip)]);
 };
 const station=opts.pin||loft(.5),piece=stiff?b:new Forge('silk',k.lod);
 const relative=p=>stiff?p:sub(p,station);
 const point=(t,v)=>relative(skin(t,v));
 const main=opts.mainSail??(opts.style==='gaff');
 const working=k.C.working;
 const paint=(u,v)=>{
  const fold=.105*Math.cos(u*TAU*ribs+v*1.762);
  if(working){
   const flax=main?canvas:blend(canvas,0xe0d4b9,.44);
   const hem=Math.min(u,1-u,v,1-v);
   const shadeBand=hem<.052?.49*(1-hem/.052):0;
   return shade(blend(flax,trim,shadeBand),.864+.148*bell(v)+fold*.68);
  }
  const tint=color?color(u,v):blend(silk,accent,clamp(.04+.98*smooth((.357-u)*3.7)+.038*v));
  return shade(tint,.764+.231*bell(v)+fold-.112*(1-bell(u)));
 };
 const n=near?52:mid?35:20,m=near?23:mid?13:6;
 const sew=(piece,point)=>{
  if(working)surface(piece,n,m,point,paint,main?HEMP:JIB,{flax:true});
  else surface(piece,n,m,point,paint,VELLUM,{stamp,remap:opts.remap});
  const r=A*weight;
  for(const v of [0,1]){
   welt(piece,n,u=>point(u,v),t=>r*(v===0?1.074:.69)*(.54+.647*bell(t)),edgeShade,GOLD,6);
   if(mid&&!working)welt(piece,n,u=>point(u,v?.944:.048),t=>A*.061*bell(t)**.44,gold,GOLD,4);
  }
  if(mid&&rig&&!working)for(let j=1;j<ribs;j++){
   const t=j/ribs;
   const vein=v=>point(t+.031*bell(v)*(1-t),v);
   welt(piece,mid?13:7,vein,t=>r*(.28+.291*t),j%3===0?gold:blend(gold,silk,.342),j%3===0?GOLD:VELLUM,4);
  }
  if(opts.darts&&!working){
   for(const t of opts.darts)welt(piece,17,v=>point(t+.107*bell(v)*bell(t),v),t=>r*(.39+.39*bell(t)),pale,GOLD,5);
  }
  if(opts.spar)opts.spar(piece,t=>relative(loft(t)));
 };
 sew(piece,point);
 const action={type:'canvas',style:opts.style||'fin',splay:opts.splay??.121,tack:side,
    phase:opts.phase||0,ripple:opts.ripple??.017,slide:opts.slide,ties:[],
    sweep:opts.sweep,crossyard:opts.crossyard,furlTilt:opts.furlTilt};
 const clew=after.at(-1);
 // The raised and reefed panels use identical stitches, raised seams and
 // spars. A clew travels to its own point on the curved yard as it is hauled.
 const gathered=(t,v)=>{
  const seam=mix(loft(t),bottom(t),v*.034);
  const curl=A*bell(t)*(.81+.19*Math.cos(t*TAU*ribs));
  return add(seam,[0,-curl*(.462*v+.107*bell(v)),side*curl*(.22*Math.sin(v*TAU*3)+.15*bell(v))]);
 };
 if(opts.slide){
  const packed=new Forge('bunt',k.lod);
  sew(packed,(t,v)=>relative(gathered(t,v)));
  action.reef=new Float32Array(packed.p);
  // A sheet crossing the wind first goes slack, then fills to leeward.
  // Both shapes share their mast and yard attachments. The jib clew
  // moves across the deck and its sheet follows the same interpolation.
  if(k.sailOnly&&!opts.crossyard){
   const reverse=new Forge('backed canvas',k.lod);
   sew(reverse,(t,v)=>relative(skin(t,v,-1)));
   action.back=new Float32Array(reverse.p);
  }
 }
 if(!stiff)moving(piece,station,action);
 // One small dynamic buffer per ship. Ends at the deck stay fixed and only
 // the paid-out span follows the live spar. The hull stays on the GPU.
 const tie=(fixed,point,draw,reefPoint)=>{
  const {lines}=k,start=lines.p.length;
  draw(lines);
  const rest=new Float32Array(lines.p.slice(start)),weights=new Float32Array(rest.length/3);
  const [dx,dy,dz]=sub(point,fixed),len2=dx*dx+dy*dy+dz*dz||1;
  for(let i=0;i<rest.length;i+=3){
   weights[i/3]=clamp(((rest[i]-fixed[0])*dx+(rest[i+1]-fixed[1])*dy+(rest[i+2]-fixed[2])*dz)/len2);
  }
  const hauled=reefPoint??(point===clew&&opts.slide?gathered(knee,1):point);
  action.ties.push({start,rest,weights,origin:point,local:relative(point),bunt:relative(hauled)});
 };
 const brace=(fixed,point,r,sag,metal)=>tie(fixed,point,lines=>stay({...k,b:lines},fixed,point,r,sag,metal));
 const sheet=(fixed,t,r,sag)=>{
  const p=skin(t,1);
  tie(fixed,p,lines=>stay({...k,b:lines},fixed,p,r,sag),gathered(t,1));
  if(opts.sheetTravel)action.ties.at(-1).travel=sub(skin(t,1,-1),p);
 };
 return {skin,loft,bottom,tip:crest[0],front:crest.at(-1),clew,tie,brace,sheet};
}
export function stay(k,p,d,load=.047,sag=.312,metal=false){
 const {b,A}=k;
 // Short lashings stay against the painted hull. Reserve coverage data
 // for exposed stays and the mobile sheets (including furled poses).
 b.filterStays=!metal&&(b===k.lines||Math.abs(p[1]-d[1])>10);
 b.sag(p,d,sag*A,A*load,metal?k.gold:0x483234,metal?GOLD:CORD,k.near?13:7);
 b.filterStays=false;
}
export function pennantStaff(k,p,q,len=.141,r=.178,flag){
 const {b,A,gold,L,near}=k;
 b.tube(p,q,r*A,0x60351d,WOOD,7,r*.49*A);
 b.oval(...q,r*.867*A,r*1.241*A,r*.866*A,gold,GOLD,7,5);
 pennon(k,q,len*L,.0177*L,flag);
}
