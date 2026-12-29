import {installStarterDeck,prepareFreight} from './starterDeck.js';
import {freightRig} from './freightDeck.js';
import {sealSide,sealEnd} from './starterSeams.js';
import {millwork} from './regalia.js';
import {gallerySkin,galleryGuns} from './carriage.js';
import {skeg} from './yard.js';
import {fitSeaGear} from './helmGear.js';
import { PI,TAU,clamp,lerp,smooth } from '../math.js';
import { stations } from '../game/stations.js';
import { sockets,sideKit } from '../game/structure.js';
import { Forge,rgb,shade,blend,add,sub,mix,unit,cross,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,PLANK,IVORY,LACQUER,BIOLUM,VELLUM } from './forge.js';
import { kit,path,surface,bezier,vec,night,ink,bone,sun } from './sculpt.js';
import { samples,band,welt,blade,thread,culverin } from './scrollwork.js';
import { FOLIO } from './inlay.js';
import { lineRig } from './lineRig.js';
import { lantern,grate,deckRail,capstan,porthole,crownGallery } from './deckwork.js';

import { cleats } from './workingFinish.js';
const bell=t=>Math.max(0,Math.sin(t*PI));
const soot=0x14172c;
const timbers={
 // Merchant ships use bright topsides, service warships use dense dark colour below a fine sheer.
 swift:  [0xffedc3,0x143fa4,0xfdeed0,0x123d9c,0xf24321],
 freight:[0x0c493f,0x137463,0xdca84e,0x286354,0xdb3d20],
 kite:   [0x0d2b50,0x086b8b,0xffefd1,0x049da8,0xed3925],
 heron:  [0xeff4ee,0x263760,0xd8cbb2,0x356bae,0x213c87],
 clipper:[0xf4e4b9,0xa83e26,0xf6d77f,0xe62c20,0xc82a1d],
 crown:  [0x0f343e,0x148787,0xfbdfaa,0x0c897d,0xda342b],
 regent: [0x10203c,0x20325b,0xffe7bf,0xc55325,0xc22f26],
 vigil:  [0x1c1732,0x4c224c,0xb77988,0x532358,0x80345e]
};

export function lineShip(v,material,lod=0){
 const k=kit(v,material,lod),{s,L,B,C,H,near,mid,detail:n,type,b}=k,profile=stations(s),outfit=sockets(v,s);
 const {height,beam,sheer,camber,width,root}=profile;
 const [base,second,fabric,dyed,stream]=timbers[type];
 const native=v.paint===s.trait.paint,plain=native&&!v.skin,A=L/74;
 const color=(c,t,a=.788)=>C.working?t:plain?millwork(v,c,t===C.trim||t===C.flag?1:0):blend(c,t,native?.48:a);
 const paint=color(base,C.hull,.885),dark=blend(soot,paint,.13),trim=color(second,C.trim),canvas=color(fabric,C.canvas,.749);
 const gold=C.working?C.accent:type==='vigil'?blend(C.accent,0x85556e,.671):blend(C.accent,0xf8b85f,v.skin?.117:.453),pale=color(0xffebc5,C.stripe,.455);
 const vane=C.working?C.trim:color(dyed,C.flag),pennant=C.working?C.trim:color(stream,C.flag),light=C.working?0xb08c57:outfit.livery.hue||(type==='vigil'?0xff1d52:0x42e9df);
 const artillery=s.rows>1,silk=type!=='vigil',glow=type==='vigil'?0xb51c3d:0xffac46;
 const section=(u,f,t,offset=0)=>{
  const z=beam(u),x=u*L,base=sheer(u);
  const stem=clamp((u-.305)/.195)**2.531,stern=clamp((-u-.317)/.183)**2.348;
  const flare=t**(type==='freight'?2.17:type==='clipper'?5.462:4.211);
  const slant=({swift:.142,heron:.116,clipper:.078,freight:.071,vigil:.174,regent:.087,crown:.098})[type]||.10;
  const upSweep=type==='freight'?.073:type==='regent'?.053:.044;
  const sheerX=x+L*(stem*slant*(flare*.819+.34*t-.68)-stern*upSweep*(t-.426));
  const side=z*(.936+.127*Math.sin(PI*t*.891)-.071*flare+.142*flare*stem);
  return [sheerX,lerp(-.51,base,t),f*(side+offset)];
 };
 const rim=(u,f,offset=0)=>section(u,f,1,offset);
 const deck=(u,t=0,off=0)=>{
  const p=rim(u,t<0?-1:1),v=Math.abs(t);
  return [p[0],p[1]+.103+(.113+.092*A)*(1-v*v)+off,p[2]*v*.972];
 };
 const skin=(u,f,y,off=0)=>section(u,f,clamp((y+.51)/(sheer(u)+.51)),off);
 const params={...k,...profile,A,outfit,paint,trim,canvas,gold,pale,vane,pennant,dark,light,glow,artillery,section,rim,deck,skin,n,plain};
 const res=near?69:mid?47:26;
 const layers=near?14:mid?9:5;
 for(const f of [-1,1]){
  // The sheer line, boot top and fine streak of metal all follow one loft.
  const wall=(u,t)=>section(u-.5,f,t);
  const seamStart=b.patches.length;
  gallerySkin(params,f,res,layers);
  const keel=(u,t)=>{
   const p=wall(u,0);return [p[0]+.03*L*t*(.5-u),-.51-t*B*.372,p[2]*(1-t**1.37)];
  };
  surface(b,mid?34:19,5,keel,(u,t)=>shade(0x62373a,1-.75*t),IRON);
  const deckSkin=(u,t)=>deck(u-.5,f*t);
  surface(b,res,6,deckSkin,(u,t)=>blend(0x654032,0xb8844e,bell(u)*(.899-.48*t)),PLANK);
  sealSide(params,f,seamStart);
  const roll=(u,t)=>section(u-.5,f,1-.38*t/sheer(u),.024*A);
  surface(b,res,3,roll,(u,t)=>blend(pale,gold,.69*t),IVORY);
  if(!C.working)for(const [t,r,c] of [[1,.142,gold],[.051,.13,0x9c4e27],[.126,.084,gold]]){
   welt(b,res,u=>wall(u,t),r*Math.max(A,.83),c,GOLD,near?7:5);
  }
  const step=root+1.132+width*(s.rows-1);
  const channel=(u,t)=>section(lerp(-.441,.457,u),f,1-(step*bell(u)**.048+t*.537+.079)/(sheer(lerp(-.441,.457,u))+.51),.091*A);
  surface(b,res,5,channel,(u,t)=>shade(trim,.33+.67*bell(t)),LACQUER);
  for(const t of [0,1])band(b,res,u=>channel(u,t),(.065+.045*t)*A,gold);
  if(mid){
   const tone=s.rows>1?blend(dark,trim,.109):blend(dark,paint,.484);
   const boot=(u,v)=>section(lerp(-.406,.428,u),f,.142+v*(1-(step+.789)/height-.192)*bell(u)**.62,.067);
   surface(b,41,8,boot,(u,t)=>shade(tone,.733+.286*bell(t)),0);
   for(const t of [0,1])welt(b,37,s=>boot(s,t),s=>.067*A*bell(s),gold,GOLD,5);
   for(let i=0;i<19;i++){
    const u=i/19+.019,p=boot(u,.568);
    if(i%3===1&&near)porthole(b,p,f,.121*A,gold,0x273444);
   }
  }
  const line=(u,t)=>section(u,f,t);
  if(near&&!C.working)for(let i=0;i<46;i++){
   const u=i/46*.83-.415,q=line(u,.216),p=line(u,.469);
   b.oval(...q,.046,.054,.061,gold,GOLD,6,4);
   if(i%2===1&&artillery&&Math.abs(u)>.335)porthole(b,p,f,.196,gold,i%4===1?glow:trim,1);
  }
  // The chisel bow retakes the topside just beyond the last port. A second,
  // inverted scroll grows out of the stern rather than a decorative figure glued to it.
  if(C.working)cleats(params,f);
  else for(const end of [-1,1]){
   const from=end<0?-.493:.496,to=end<0?-.365:.361;
   const style=({swift:FOLIO.branch,freight:FOLIO.ginkgo,clipper:FOLIO.branch,heron:FOLIO.feather,crown:FOLIO.wreath,vigil:FOLIO.storm})[type]||FOLIO.ginkgo;
   const cheek=(u,v,q=0)=>{
    const x=lerp(from,to,u);
    const floor=.037+.669*(1-(1-u)**(type==='swift'?1.79:type==='clipper'?1.664:1.394)),t=lerp(1,floor,v);
    const em=A*bell(u)**.66*(.114+(.527+.343*(1-v))*bell(v))+.039*A;
    return section(x,f,t,em+q);
   };
   const color=end<0&&type==='swift'?trim:type==='regent'?blend(trim,paint,.34):paint;
   surface(b,mid?24:12,mid?14:7,cheek,(u,v)=>shade(color,.673+.382*bell(v)),LACQUER,
    {stamp:C.motif||style,remap:(u,v)=>[u,v]});
   for(const v of [.021,1])welt(b,mid?29:14,t=>cheek(t,v,.042),t=>A*(.061+.148*bell(t)**.721),gold,GOLD,6);
   // A curved stem rib carries the deck into the water. The small inked line
   // shadows it, so even the light-lacquered bows have a readable outline.
   if(end>0){
    if(mid){
     const scroll=(u,o)=>{
      const pt=cheek(u,o,.049);
      return pt;
     };
     for(const v of [.113,.914]){
      welt(b,23,t=>scroll(t,v),t=>A*.071*bell(t),gold,GOLD,5);
     }
    }
    const hollow=(u,t)=>{
     const p=section(.5-u*.124,f,lerp(.153,.633,u)+bell(u)*.133*(1-t),.032*A);
     return p;
    };
    surface(b,19,5,hollow,(u,t)=>blend(trim,light,clamp(.42*bell(t))),LACQUER);
    welt(b,26,t=>section(.5,f,t),t=>A*(.131+.146*t),gold,GOLD,6);
    welt(b,23,t=>hollow(t,0),t=>A*(.064+.132*bell(t)),gold,GOLD,6);
   }
  }
  galleryGuns(sideKit(params,f),f);
  if(mid)deckRail(b,t=>deck(t-.491,f*.989),L,gold,0x704128,near,type==='vigil'?.544:.768,Math.ceil(L/2.31),type==='swift'&&!params.sailOnly?[.343,.649]:null);
  mouldings(params,f);
 }
 // Close both transoms. The rounded counter contains stores and stern lanterns.
 for(const u of [-.5,.5]){
  const aft=u<0;
  const panel=(t,v)=>mix(section(u,-1,t),section(u,1,t),v);
  surface(b,12,7,panel,(t,v)=>blend(dark,paint,.76*t),LACQUER,{stamp:aft?C.motif||FOLIO.wings:0,remap:(s,t)=>[t,1-s]});
  sealEnd(params,u);
  if(aft&&!C.working){
   for(const t of [1,.197,.661])band(b,7,j=>panel(t,j),.113*A,gold);
   if(mid)for(const f of [-1,1]){
    const q=panel(.682,.5+f*.372);
    const r=add(q,[-.23*A,.017,0]);
    b.tube(q,r,.564*A,gold,GOLD,10,.552*A);
    b.tube(r,add(r,[-.098,0,0]),.463*A,light,LAMP,9);
   }
  }
 }
 if(mid){
  capstan(b,deck(.353,0),.64*A,near,gold);
  if(type!=='freight')grate(b,deck(.232,0),L*.068,B*.393,gold,near);
 }
 if(outfit.rig===3){
  const point=[.604*L,2.21,0];
  for(const f of [-1,1]){
   const a=[skin(.283,f,1.33),skin(.431,f,2.491),add(point,[-3.41,2.221,1.43*f]),point];
   const d=[skin(.32,f,.11),skin(.433,f,.12),point];
   const cheek=(u,t)=>add(mix(bezier(a,u),bezier(d,u),t),[0,0,A*.741*f*bell(t)*bell(u)]);
   surface(b,21,7,cheek,paint,LACQUER,{stamp:FOLIO.branch});
   welt(b,21,t=>bezier(a,t),t=>A*(.617*(1-t)+.077),gold,GOLD,7);
   welt(b,21,t=>bezier(d,t),t=>A*(.541*(1-t)+.06),trim,LACQUER,7);
  }
 }
 const starter=k.sailOnly&&['kite','freight','swift'].includes(type);
 // Painted sails retain the same load-bearing afterhouse as the workboat.
 const rig=starter&&!C.working?{...params,C:{...C,working:true}}:params;
 lineRig(starter&&type==='freight'?freightRig(rig):rig);
 if(starter&&type==='freight')prepareFreight(params);
 fitSeaGear(params);
 const model=k.finish();
 if(starter)installStarterDeck(model,params);
 return model;
}


function mouldings(k,f){
 const {b,s,L,B,A,type,mid,near,gold,light,pale,dark,trim,paint,outfit,skin,rim,deck,sheer,beam,root,width}=k;
 const y=u=>sheer(u)-root-width*(s.rows-1)-1.172*A;
 if(outfit.armor===1||outfit.armor===2){
  const hold=outfit.armor===2;
  const casing=(t,v)=>{
   const u=lerp(-.388,.355,t),r=bell(t)**.672;
   return skin(u,f,lerp(y(u)+.308,.429,v),r*A*(.142+(hold?1.299:.722)*bell(v))+.121);
  };
  surface(b,31,9,casing,(t,v)=>blend(hold?trim:dark,paint,.48*bell(v)),LACQUER,{stamp:hold?FOLIO.lashed:FOLIO.scales});
  for(const t of [0,.96])band(b,31,u=>casing(u,t),.151*A,gold);
  if(mid)for(let i=1;i<12;i++)band(b,9,t=>casing(i/12,t),A*.079,gold);
 }
 if(outfit.armor===3)for(let j=0;j<10;j++){
  const u=lerp(-.381,.352,j/9),p=rim(u,f);
  const bracket=t=>skin(u,f,lerp(.488,y(u)+.149,t),.231);
  welt(b,7,bracket,.173*A,trim,LACQUER,6);
  b.line(p,deck(u,f*.41),.137*A,gold,GOLD);
 }
 if(outfit.rig===1){
  const p=deck(-.335,.873*f,.051),q=add(p,[-L*.032,1.32,1.058*f]);
  for(const d of [-1,1]){
   const foot=add(p,[d*.038*L,0,0]),up=add(q,[d*.038*L,1.34,0]);
   blade(b,[foot,add(foot,[0,3,.22*f]),up],.162*A,gold,GOLD,11,6,.109*A);
   b.line(up,add(up,[0,-1.37,0]),.033,soot,CORD);
  }
  const launch=(t,v)=>{
   const w=bell(t)**.71;
   return add(q,[(t-.5)*.139*L,(-1.081+.816*Math.abs(2*v-1)**2)*w,(2*v-1)*w*A*1.057]);
  };
  surface(b,18,10,launch,trim,LACQUER);
  for(const u of [0,1])band(b,17,t=>launch(t,u),.082*A,pale);
 }
 if(outfit.drive===2)skeg(k,f);
 if(!k.sailOnly&&(outfit.drive===1||outfit.rig===2)){
  // The iris chart room extends over the old exhaust sockets. Seat
  // the elbows on the counter, keeping the outlets clear of its windows.
  const iris=type==='kite';
  const p=iris?deck(-.476,.68*f,0):deck(-.418,.529*f,0);
  const q=add(p,[-(iris?.041:.084)*L,L*.047,f*B*.109]);
  const e=add(q,[-.035*L,1.118,-.19*f]);
  blade(b,[p,add(p,[-.89,2,0]),q,e],.77*A,trim,LACQUER,12,9,.62*A);
  b.tube(q,e,A*.724,gold,GOLD,11);
  b.tube(e,add(e,[-.143,.067,0]),A*.55,soot,IRON,11);
  k.smokestacks.push(e);
 }
}
