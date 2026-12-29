import {PI,TAU,lerp} from '../math.js';
import {Forge,add,shade,blend,mix,GOLD,CABIN,IVORY,LACQUER,CRYSTAL,IRON,LAMP} from './forge.js';
import {surface} from './sculpt.js';
import {wave,sides} from './yard.js';
import {welt,thread} from './scrollwork.js';
import {lantern,deckRail} from './deckwork.js';
import {FOLIO} from './inlay.js';

// Load-bearing side aisles and a ribbed barrel-vault. The beam spacing, not a
// repeating texture, determines the size of the lights and roof panels.
export function gallery(k,opts){
 const {b,A,near,mid,H,paint,gold,trim,pale,dark,light,glow}=k;
 const {x,end,w,h,depth,y=H,cells=9,roof=light,border=pale,front=trim,
   pointed=.13,crown=.33,over=1.192,clear=true,stamp=FOLIO.lily,shadeRoof=.921}=opts;
 const glass=clear?new Forge('vault',k.lod):b;
 const z=t=>Math.cos(PI*t),r=t=>1-pointed*(2*t-1)**2;
 const top=(t,u)=>[lerp(x,end,t),y+h+depth*(wave(u)*r(t)+crown*wave(t)),w*z(u)*r(t)];
 const eave=(t,f)=>top(t,f>0?0:1);
 const foot=(t,f)=>[lerp(x,end,t),y,w*r(t)*f];
 const n=near?33:mid?21:11,m=mid?cells*4:cells*2;
 surface(glass,m,n,top,(u,t)=>shade(roof,shadeRoof*(.815+.092*Math.cos(cells*TAU*u)+.312*wave(t))),clear?CRYSTAL:LACQUER,{wrapV:false});
 if(clear)k.moving(glass,[0,0,0],{type:'skin',film:true});
 for(let i=0;i<=cells;i++){
  const t=i/cells,heavy=i===0||i===cells||i%4===0;
  welt(b,n,v=>top(t,v),A*(heavy?.273:.141),gold,GOLD,7);
  if(heavy){
   const side=i===0?1:-1;
   const rail=(a,d)=>add(top(t+a*side*.289/cells,d),[0,.192*A*wave(a),0]);
   surface(b,6,n,rail,border,IVORY);
   welt(b,n,v=>rail(1,v),.113*A,gold,GOLD,5);
   if(mid)welt(b,n,v=>rail(.671,v),.057*A,gold,GOLD,5);
  }
 }
 for(const d of mid?[.134,.286,.384,.5,.616,.714,.866]:[.285,.5,.715]){
  welt(b,m,t=>top(t,d),(d===.5?.194:.057)*A,gold,GOLD,5);
 }
 for(const f of sides){
  const fringe=(t,u)=>mix(eave(t,f),foot(t,f),u);
  surface(b,m,6,(u,t)=>add(fringe(u,t),[0,0,-f*A*.268]),front,LACQUER);
  for(let i=0;i<cells;i++){
   const border=(u,t)=>add(fringe((i+.031+.938*u)/cells,lerp(.427-.391*wave(u)**.627,.958,t)),[0,0,f*A*.022]);
   surface(b,mid?11:6,4,border,(u,t)=>shade(blend(0x420e27,glow,.348+.638*wave(t)*wave(u)**.512),.776+.252*wave(t)-.19*Math.cos(u*TAU*2)),CABIN);
   const c=add(border(.5,.631),[0,0,.067*f]);
   if(mid){
    const arch=v=>border(v,0);
    const sill=v=>border(v,.789);
    welt(b,11,sill,.129*A,front,LACQUER);
    const lower=(v,t)=>add(border(v,.716+.284*t),[0,.278*A,.147*f]);
    surface(b,11,5,lower,front,LACQUER,{stamp:FOLIO.branch});
    welt(b,11,t=>lower(t,0),.086*A,gold,GOLD);
    welt(b,12,arch,.104*A,gold,GOLD);
    for(const j of [.189,.5,.811])b.tube(border(j,0),border(j,.982),A*.063,paint,IRON,5);
    for(const j of [.333,.881])welt(b,9,u=>border(u,j),A*.051,gold,GOLD,5);
    if(near){
     b.oval(...c,A*.146,A*.127,A*.138,gold,GOLD,7);
     lantern(b,add(foot(i/cells,f),[0,h*.547,.34*f]),A*.236,gold,glow,false);
    }
   }
  }
  for(let i=0;i<=cells;i++){
   const t=i/cells,major=i%3===0||i===cells;
   const bot=foot(t,f),tip=eave(t,f);
   b.tube(bot,tip,A*(major?.289:.151),border,IVORY,mid?9:5,A*(major?.274:.126));
   if(mid)for(const j of [.057,.887])b.tube(fringe(t,j),fringe(t,j+.076),A*(major?.357:.231),gold,GOLD,9);
  }
  const rim=(t,u)=>add(eave(t,f),[0,A*(.648-.882*u),f*A*over*(.467+.194*(1-u)+.077*wave(u))]);
  surface(b,m,5,rim,front,LACQUER,{stamp});
  for(const u of [0,1]){
   surface(b,m,3,(t,v)=>mix(eave(t,f),rim(t,u),v),border,IVORY);
   welt(b,m,t=>rim(t,u),.104*A,gold,GOLD);
  }
  if(mid)deckRail(b,u=>rim(u,0),Math.abs(end-x),gold,trim,near,A*.591,2*cells);
 }
 for(const f of [0,1]){
  const side=f?1:-1;
  const fill=(t,u)=>mix([lerp(x,end,f),y,w*z(t)*r(f)],top(f,t),u);
  surface(b,n,8,fill,front,LACQUER,{stamp});
  for(const t of [.188,.349,.5,.651,.812]){
   const p=add(fill(t,.721),[side*.049,0,0]);
   b.oval(...p,A*.116,A*1.802,A*.639,glow,CABIN,9);
   b.arc(p,[0,1.81*A,0],[0,0,.645*A],0,TAU,.083*A,gold,GOLD,mid?24:10,5);
  }
 }
 return {top,foot,eave};
}
