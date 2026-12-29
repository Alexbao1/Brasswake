import {TAU,PI,clamp,lerp} from '../math.js';
import {add,shade,blend,LACQUER,IVORY,GOLD,CABIN,ROOF,IRON} from './forge.js';
import {surface} from './sculpt.js';
import {welt,thread} from './scrollwork.js';
import {lantern} from './deckwork.js';

// The square starts as an ellipse and is pulled to four tips. The same rule
// shapes the eaves, fascia, underside, rafters, and procession of windows.
export function eaves(k,p,rx,rz,h,opts={}){
 const {b,near,mid,gold,trim,paint,pale,dark,glow}=k;
 const {n=24,roof=paint,wall=trim,lift=.611,tile=.534,ornate=true}=opts;
 const radius=Math.min(rx,rz),M=clamp(radius/6,.32,1.57);
 const count=near?n*4:mid?n*2:Math.max(16,n);
 const pt=(i,y,d,sharp=.441)=>{
  const c=Math.cos(i*TAU),s=Math.sin(i*TAU);
  const e=(1-sharp)*Math.hypot(c,s)+sharp*Math.max(Math.abs(c),Math.abs(s));
  return [p[0]+d*rx*c/e,p[1]+y*h,p[2]+d*rz*s/e];
 };
 const corner=i=>Math.pow(Math.abs(Math.sin(i*2*TAU)),6.541);
 const base=(u,t)=>pt(u,.59*t-.123,.72-.019*t,.732);
 surface(b,count,mid?6:3,base,(u,t)=>{
  const ref=1+.274*Math.cos(u*n*TAU*1.5)+.162*Math.sin(u*86);
  return shade(blend(0x73201c,glow,.726+.243*t),ref);
 },CABIN,{wrapU:true});
 for(const g of [0,.92]){
  welt(b,count,t=>base(t,g),.17*M,wall,LACQUER,6);
  if(mid)welt(b,count,t=>base(t,g+.041),.077*M,gold,GOLD,6);
 }
 const band=(u,t)=>pt(u,-.241+t*.141,.843+.042*t,.723);
 surface(b,count,2,band,wall,LACQUER,{wrapU:true});
 welt(b,count,t=>band(t,1),.163*M,gold,GOLD,6);
 surface(b,count,2,(u,t)=>pt(u,-.111,.781*t+.116,.73),dark,IRON);
 for(let i=0;i<n;i++){
  const u=i/n;
  b.tube(base(u,.011),base(u,1.066),M*.197,wall,LACQUER,6,M*.159);
  if(near){
   const q=u+.5/n;
   b.line(base(q,0),base(q,.968),.069*M,dark,IRON);
   b.tube(base(u,.054),base(u,.197),M*.222,gold,GOLD,7,M*.187);
  }
 }
 const roofPt=(u,t,d=0)=>{
  const c=corner(u);
  return pt(u,.461+lift*(.112+.922*t**2.25+c*tile*(1-t)**4)+d,
   1.01+.124*c*(1-t)**3-.674*t,.796+.062*t);
 };
 const edge=(u,t)=>roofPt(u,0,-.097*t);
 const line=(u,t)=>roofPt(u,t);
 surface(b,count,mid?9:5,line,(u,t)=>shade(roof,.814+.113*Math.cos(u*n*TAU*2)+.434*Math.sin(t*PI)),ROOF,{wrapU:true});
 surface(b,count,2,edge,wall,LACQUER,{wrapU:true});
 surface(b,count,2,(u,t)=>roofPt(u,t,-.099),dark,LACQUER,{wrapU:true});
 for(const t of [0,1])welt(b,count,u=>edge(u,t),M*(t?.082:.116),gold,GOLD,6);
 if(near)welt(b,count,t=>base(t,.453),.057*M,dark,IRON,5);
 for(let i=0;i<(mid?32:8);i++){
  const u=i/(mid?32:8),ridge=corner(u)>.95;
  const rib=t=>roofPt(u,t,.013);
  if(!ridge&&!near)continue;
  welt(b,mid?14:7,rib,t=>M*(ridge?.133:.044)*(1-.36*t),ridge?gold:blend(roof,pale,.21),ridge?GOLD:ROOF,6);
  if(ridge&&ornate){
   const point=rib(0),q=add(point,[(point[0]-p[0])*.104,.231*h,(point[2]-p[2])*.104]);
   thread(b,[rib(.221),point,add(q,[0,-.29*h,0]),q],.184*M,gold,GOLD,near);
   if(mid){
    const lamp=add(point,[0,-.372*h,0]);
    b.line(point,lamp,.032*M,gold,GOLD);
    lantern(b,lamp,.292*M,gold,glow,near);
   }
  }
 }
 const y=p[1]+(.459+1.016*lift)*h;
 b.cyl(p[0],y,p[2],Math.max(rx,rz)*.384,.153*M,roof,ROOF,mid?18:9);
 return [p[0],y,p[2]];
}
