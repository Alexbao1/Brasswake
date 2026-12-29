import {FLIGHT_DECK,ENVELOPE} from './shipSurface.js';
import {LIFT,aerostat} from '../game/observer.js';
import {crystalWell,slit} from './lantern.js';
import {PI,TAU,lerp,smooth,clamp} from '../math.js';
import {runway,cradle} from '../game/flightDeck.js';
import { Forge,add,mix,sub,unit,shade,blend,GOLD,IRON,WOOD,SAIL,LAMP,GLASS,PLANK,IVORY,LACQUER,VELLUM,BIOLUM,CORD,CABIN,SMOKED,LANTERN } from './forge.js';
import {surface,bezier,vec,bone,sun,night} from './sculpt.js';
import {welt,band,blade,thread} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {deckhouse,crownGallery,stack,deckRail,capstan,lantern,grate} from './deckwork.js';
import {pennantStaff,stay,stepMast,pennon} from './sailmaker.js';
import {prepare,plating,scallop,ends,wave,sides} from './yard.js';
import {wheel,drum,goose} from './hoists.js';
import {park} from './aircraft.js';

const schemes={
 osprey:[0x0b3989,0x1557b5,0xffebc3,0x84f0fe,0xffedd2,0xeb3025,0xeeb657],
 gull:[0xf7edd8,0xd64612,0xfdf6cd,0x42cbff,0xffdcb7,0xed5228,0xc79039],
 lantern:[0x0d2b5b,0x094584,0xe9d99c,0xff9331,0xfa7e39,0xe33328,0xd99837],
 roost:[0x28173f,0x83284f,0xfbe4d4,0xff9664,0xd92c38,0xb71b30,0xf5aa59]
};
export function aviary(v,mat,lod){
 const k=prepare(v,mat,lod,schemes[v.frame]);
 if(v.frame==='osprey')osprey(k);
 if(v.frame==='gull')gull(k);
 if(v.frame==='lantern')beacon(k);
 if(v.frame==='roost')roost(k);
 if(v.frame!=='lantern')park(k);
 return k.finish();
}

function osprey(k){
 const {b,A,L,B,s,v,near,mid,dark,light,paint,trim,pale,gold,glow,canvas,deck,skin,section,outfit,flags,moving}=k;
 ends(k,{seal:FOLIO.wings});
 // The runway and steam catapult follow the exact same elevation law as the
 // wheels of the aircraft. They overhang reinforced shoulders at the bow.
 const flight=(u,f,h=0)=>{
  const x=lerp(-.236,.541,u),half=B*(.444-.274*smooth((u-.732)*3.76));
  return [x*L,runway(s,x)+h,half*f];
 };
 const n=near?73:mid?46:23;
 surface(b,n,9,(u,v)=>flight(u,v*2-1),(u,t)=>shade(0x193569,.633+.218*wave(t)+.313*wave(u)),FLIGHT_DECK);
 for(const f of sides){
  plating(k,f,{walk:[.241,.986],main:paint,edge:pale,white:true,under:dark,wood:0x92613e,gunmetal:gold});
  scallop(k,f,{start:.494,end:.213,sink:.028,ht:.948,rake:1.747,base:pale,accent:trim,stamp:FOLIO.storm});
  scallop(k,f,{start:-.49,end:-.264,ht:.774,base:trim,accent:paint,stamp:FOLIO.wings});
  const flyline=(u,t)=>{
   const x=lerp(-.236,.5,u);
   const q=deck(x,f*.899);
   return mix(add(q,[0,-.227*A,0]),flight(u,f),t);
  };
  surface(b,n,8,flyline,(u,t)=>blend(dark,trim,.147+.634*t),LACQUER,{stamp:FOLIO.veil});
  for(const t of [0,1])welt(b,n,u=>flyline(u,t),.179*A,gold,GOLD,6);
  for(const mult of [.063,.222,.92]){
   const accent=t=>flight(t,mult*f,.019);
   welt(b,n,accent,A*(mult===.063?.09:.048),mult===.92?pale:gold,GOLD,6);
  }
  for(let i=0;i<=14;i++){
   const u=.037+.066*i,p0=flight(u,f,.131);
   b.tube(add(p0,[0,-.126,0]),add(p0,[0,.32,0]),.079*A,gold,GOLD,5);
   b.oval(...add(p0,[0,.34,0]),.127*A,.137*A,.134*A,i%3?light:0xf83826,BIOLUM,7,5);
   if(mid){
    const p=flight(u,f*.891,.048);
    b.line(p,flight(u-.008,f*.719,.056),.063*A,0xffeed7,VELLUM);
    const q=flight(u,f,.04);
    b.tube(q,add(q,[0,-.499*A,0]),.151*A,trim,LACQUER,6,.211*A);
   }
  }
  // Ram air comes in under the lip. Six longitudinal casings support the track
  // and house the braided steam lines leading to the launch vanes.
  for(let i=0;i<6;i++){
   const x=-.301+.121*i;
   const upper=(u,t)=>{
    const a=lerp(x,x+.173,u);
    const w=wave(u)**.649;
    const h=1-.118*w*(1-t);
    return section(a,f,h,A*(.114+w*(.433+.121*i+.367*wave(t))));
   };
   surface(b,mid?21:11,8,upper,(u,t)=>blend(i%3===1?pale:trim,paint,.296*wave(t)),LACQUER,{stamp:k.motif||FOLIO.branch});
   for(const t of [0,1])welt(b,mid?21:11,u=>upper(u,t),u=>A*(.084+.131*wave(u)),gold,GOLD,6);
  }
  const p0=deck(.073,f*.957,.31);
  const p1=add(p0,[.047*L,.08*L,.139*B*f]);
  const h=deck(-.126,.958*f,.307*A);
  const truss=[p0,add(p0,[-.042*L,.112*L,.167*B*f]),add(p1,[-.249*L,.042*L,.033*B*f]),h];
  const truss2=[p0,add(p0,[-.054*L,.046*L,.133*B*f]),add(h,[-.041*L,.071*L,.017*B*f]),h];
  goose(k,null,truss,truss2,{depth:A*.287,base:paint,stamp:FOLIO.wings});
  for(let j=1;j<4;j++){
   const a=bezier(truss,j/4),q=bezier(truss2,j/4);
   const plate=deck(lerp(.024,-.109,j/4),f*.957);
   blade(b,[plate,add(plate,[.077,2,.081*f]),q],.187*A,gold,GOLD,9,6,.142*A);
   wheel(b,add(mix(a,q,.531),[0,0,f*.381*A]),A*(.771+.139*j),k,near,mid,{sectors:7,geared:near});
  }
  const pin=add(p0,[.027*L,.036*L,.126*B*f]);
  const arc=[deck(.178,.962*f),add(p0,[.107*L,.071*L,.097*B*f]),pin];
  const root=[p0,add(p0,[-.019*L,.041*L,.054*B*f]),pin];
  for(const q of [arc,root])blade(b,q,.589*A,gold,GOLD,17,8,.337*A);
  const brace=[h,add(p0,[.033*L,.063*L,.152*B*f]),pin];
  blade(b,brace,.286*A,paint,LACQUER,15,6,.226*A);
  const plate=(u,t)=>add(mix(bezier(root,u),bezier(arc,u),t),[0,0,.613*f*wave(u)*wave(t)]);
  surface(b,19,11,plate,trim,LACQUER,{stamp:FOLIO.branch});
  // The return spring sweeps outboard. The actual catapult lane stays open.
  featherWing(k,pin,f);
 }
 const solid=(u,t)=>add(mix(deck(.5,u*2-1),flight(1,u*2-1),t),[A*.257*wave(t)*wave(u),0,0]);
 surface(b,12,7,solid,trim,LACQUER,{stamp:FOLIO.wings});
 for(const x of [0,.5,1])welt(b,15,t=>solid(x,t),.127*A,gold,GOLD,6);
 welt(b,13,t=>flight(1,2*t-1),.16*A,gold,GOLD,6);
 const roof=deckhouse(k,deck(-.377,0,.011*L),.118*L,B*.418,L*.068,{cap:.541,glassRoof:true,roof:0x64b4c9,windows:21});
 const p=crownGallery(k,add(roof,[-.034*L,-.019*L,0]),.069*L,.261*B,L*.042,2);
 const flag=add(p,[-.014*L,.061*L,0]);
 pennantStaff(k,p,flag,.164);
 for(const f of sides){
  const q=deck(-.293,.562*f);
  deckhouse(k,q,L*.062,B*.197,L*.051,{cap:.527,windows:10,glassRoof:true,roof:0xb66729});
  const vent=stack(k,add(q,[0,.041*L,0]),L*.089,L*.014,.128,{color:dark});
  stay(k,flag,vent,.046,.294);
 }
}

function featherWing(k,pivot,f){
 const {b,mid,near,A,L,B,light,trim,pale,canvas,dark,paint,gold,outfit,moving}=k;
 const shell=new Forge('osprey'+f,k.lod);
 const h=L*.217*(outfit.drive===3?1.258:1);
 const p=(a,d,z=0)=>[a*L,d*h,z*B*f];
 const tip=p(-.467,.871,.881);
 const front=[[0,0,0],p(-.083,.951,.319),p(-.248,1.412,.646),tip];
 const after=[[0,0,0],p(-.13,.431,.247),p(-.26,.543,.458),tip];
 const wing=(u,t)=>{
  const q=mix(bezier(front,u),bezier(after,u),t);
  return add(q,[0,h*.048*wave(u)*wave(t),B*f*.166*wave(u)*wave(t)]);
 };
 surface(shell,mid?43:21,mid?15:7,wing,(u,t)=>shade(blend(canvas,0x8ae3f6,.338*wave(u)),.778+.273*wave(t)+.113*Math.cos(u*42)),VELLUM,{stamp:k.motif||FOLIO.branch});
 for(const t of [0,.137,.833,1])welt(shell,mid?43:21,u=>wing(u,t),u=>A*(t===0?.313-.233*u:t===1?.133:.066),gold,GOLD,6);
 for(let j=0;j<8;j++){
  const s=j/8;
  const a=wing(.068+s*.85,.566),q=wing(.176+s*.889,.587);
  const peak=add(wing(.129+.877*s,.967),p(-.082*(1-s),-.166*wave(.141+.833*s),.033));
  const crest=[a,mix(a,peak,.574),peak];
  const edge=[q,add(q,p(-.031,-.053,.019)),peak];
  const leaf=(u,t)=>add(mix(bezier(crest,u),bezier(edge,u),t),[0,.113*A*wave(u),f*A*.596*wave(t)*wave(u)]);
  surface(shell,mid?15:8,7,leaf,(u,t)=>blend(canvas,0xb6c8ff,clamp(.619*u+.211*wave(t))),IVORY);
  for(const t of [0,1])welt(shell,13,v=>leaf(v,t),v=>A*(.037+.099*wave(v)),gold,GOLD,5);
  const rib=t=>wing(s+.096*wave(t)*(1-s),t);
  welt(shell,13,rib,A*.104,gold,GOLD,5);
 }
 b.oval(...pivot,A*.714,A*1.037,A*.933,gold,GOLD,mid?14:8,9);
 moving(shell,pivot,{type:'airfoil',side:f});
}


function gull(k){
 const {b,L,A,B,H,s,near,mid,base,paint,trim,pale,gold,dark,glow,canvas,deck,section,outfit}=k;
 const width=s.beam;
 // These two pumps are completely separate hulls. The water lane between
 // them has open sky through to the elevator, even under a full refit.
 for(const f of sides)k.joint(k,[0,0,base*f],{type:'fixed'},d=>{
  const {b}=d;
  plating(d,f,{walk:[.173,.781],white:true,gunmetal:dark,mantlet:paint,edge:trim,dim:1.07,boat:-.239});
  plating(d,-f,{inside:true,walk:[.157,.611],white:true,gunmetal:dark,dim:.91});
  ends(d);
  // A band across both faces continues over the gunwale.
  for(const x of [.299,-.181]){
   for(const [offset,size] of [[0,.057],[-.023,.013]]){
    const mask=(u,t)=>section(x+offset+size*u+.059*(t-1),f,t,A*(.066+.269*t+.474*wave(t)));
    surface(b,7,13,mask,trim,LACQUER);
    for(const t of [0,1])welt(b,14,u=>mask(t,u),.052*A,gold,GOLD,5);
   }
  }
  scallop(d,f,{start:-.487,end:-.307,sink:.016,rake:1.921,base:paint,accent:trim,stamp:FOLIO.branch});
  // Two painted slashes bridge the davit track and continue across the strake.
  for(const [offset,size] of [[0,.057],[-.023,.013]]){
   const slash=(u,t)=>deck(.299+offset+size*u,2*t-1,.089*A);
   surface(b,7,9,slash,trim,LACQUER);
  }
  for(const side of sides){
   const cover=(u,t)=>{
    const x=lerp(.347,.5,u);
    const sole=section(x,side,.061+.9*(1-u)**1.327);
    const crest=add(deck(x,0,.039*A+L*.032*wave(.863*u)),[L*.054*u*u,0,0]);
    const toe=add(section(x,side,.99),[u*u*L*.097,L*.018*u,side*A*(.347*wave(u)+1.173*u*u)]);
    const q=mix(crest,toe,.68);
    const base=add(sole,[.057*L*u*u,0,0]);
    return bezier([base,add(sole,[.091*L*u*u,L*.021*u,side*A*1.581*u]),add(toe,[0,.021*L,side*A*1.715]),add(q,[.009*L*u,.834*u,u*side]),crest],t);
   };
   surface(b,mid?27:13,13,cover,(u,t)=>blend(paint,canvas,.551*wave(u)*wave(t)),IVORY,{stamp:FOLIO.branch});
   for(const v of [0,.188,.878])welt(b,25,u=>cover(u,v),u=>A*(.084+.117*wave(u)),gold,GOLD,5);
   welt(b,19,t=>cover(1,t),.218*A,gold,GOLD,7);
   const throat=(u,t)=>{
    const sidewall=cover(1,t);
    return mix([sidewall[0]-1.14*A,sidewall[1],0],sidewall,u);
   };
   surface(b,9,16,throat,(u,t)=>blend(0x05093b,0x176b90,.622*wave(t)),SMOKED);
   for(let j=0;j<5;j++){
    const tongue=u=>add(throat(j/5,u),[A*.317,0,0]);
    welt(b,17,tongue,t=>A*(.061+.036*wave(t)),gold,GOLD,5);
   }
  }
  capstan(b,deck(.269,0,.014),.874*A,near,gold);
  const base=deck(-.428);
  deckhouse(d,base,.059*L,.329*B,.042*L,{roof:paint,cap:.47,windows:9});
  const pole=add(base,[0,.148*L,0]);
  pennantStaff(d,base,pole,.157);
 });
 // Broad elliptical girders bridge the hulls. The visible seam follows
 // the glazed rescue ward below the crane pedestal.
 const roof=H+.026*L;
 const slab=(u,t,h=0)=>{
  const z=2*t-1,x=lerp(-.403,.038,u)+.028*(1-2*u)*Math.pow(z,4);
  return [x*L,roof-.878*z*z+h,z*width*.859];
 };
 for(const t of [0,1])surface(b,mid?24:9,14,(u,v)=>slab(u,v,t?0:-.046*L),t?0xa97349:dark,t?PLANK:IRON);
 for(const c of [0,1]){
  const face=(u,t)=>slab(c,u,-.046*L*(1-t));
  surface(b,34,6,face,(u,t)=>blend(dark,paint,t),LACQUER);
  for(let j=1;j<15;j++){
   const q=face(j/15,.519);
   b.oval(...q,.19*A,.689*A,.58*A,glow,CABIN,7,6);
   if(mid)b.tube(face((j-.5)/15,0),face((j-.5)/15,1),.068*A,gold,GOLD,5);
  }
  const side=(u,t)=>slab(t,c,-.046*L*(1-u));
  surface(b,7,23,side,paint,LACQUER,{stamp:FOLIO.feather});
  for(const j of [0,.917,1]){
   welt(b,22,u=>face(u,j),.111*A,gold,GOLD,6);
   welt(b,22,u=>side(j,u),.126*A,gold,GOLD,6);
  }
  deckRail(b,u=>face(u,1),width*1.74,gold,paint,near,.821,17);
 }
 const ward=deckhouse(k,[-.172*L,roof-.017,0],.182*L,.732*width,.082*L,{cap:.518,roof:0x637a97,glassRoof:true,windows:32});
 const p=crownGallery(k,add(ward,[-.044*L,-.013*L,0]),.077*L,.297*width,L*.043,1);
 const aft=add(p,[-.012*L,.089*L,0]);
 pennantStaff(k,p,aft,.213);
 for(const f of sides){
  const h=[-.344*L,roof-.4,width*.319*f];
  deckhouse(k,h,.049*L,.227*width,.036*L,{windows:8,roof:pale});
  const lip=stack(k,add(h,[0,.026*L,0]),L*.133,L*.017,.173,{color:dark});
  stay(k,lip,aft,.043,.641);
  const fin0=slab(.31,.5+.487*f),fin1=slab(.686,.5+.485*f);
  const arch=[fin0,add(fin0,[.079*L,.11*L,0]),add(fin1,[-.033*L,.084*L,0]),fin1];
  const low=[fin0,add(fin0,[.068*L,.085*L,0]),add(fin1,[-.013*L,.069*L,0]),fin1];
  goose(k,null,arch,low,{depth:A*.398,painted:paint,base:pale});
  for(let i=1;i<8;i++)b.tube(slab(.31+.376*i/8,.5+.487*f),bezier(low,i/8),.151*A,gold,GOLD,6);
 }
 const heel=[-.042*L,roof+.044*L,0],head=[.323*L,H+.273*L,0];
 const crest=[add(heel,[-.119*L,.017*L,0]),add(heel,[.026*L,.092*L,0]),add(head,[-.157*L,.133*L,0]),add(head,[0,.023*L,0])];
 const sole=[add(heel,[.046*L,-.031*L,0]),add(heel,[.042*L,.089*L,0]),add(head,[-.147*L,.091*L,0]),add(head,[0,-.019*L,0])];
 const rib=goose(k,null,crest,sole,{depth:L*.029,base:canvas,painted:paint,stamp:FOLIO.feather});
 drum(k,head,1.59*A,1.863*A,{turns:11,speed:.327});
 for(const f of sides){
  const side=add(heel,[0,0,.298*width*f]);
  b.tube(add(side,[0,-.059*L,0]),side,.036*L,paint,LACQUER,16);
  b.tube(add(side,[0,0,-.012*L*f]),add(side,[0,0,.018*L*f]),L*.044,trim,LACQUER,17);
  wheel(b,add(side,[0,0,.021*L*f]),.043*L,k,near,mid,{sectors:11,geared:mid});
  const leg=[slab(.831,.5+.417*f),add(side,[.032*L,.042*L,.096*width*f]),rib(.274,.792,f)];
  const back=[slab(.562,.5+.414*f),add(side,[-.088*L,.073*L,0]),rib(.176,.096,f)];
  goose(k,null,back,leg,{depth:A*.762,painted:trim,base:paint,stamp:FOLIO.wings});
  const ribbon=u=>rib(u,.09,1.028*f);
  welt(b,27,ribbon,.149*A,gold,GOLD,6);
  for(let i=0;i<4;i++){
   const edge=t=>rib(.152+.161*i+.096*t,.913-.716*wave(t),1.121*f);
   welt(b,19,edge,.113*A,gold,GOLD,5);
  }
  const anchor=deck(-.434,0,.073*L);
  anchor[2]=base*f;
  stay(k,anchor,rib(.617,.131,f),.079,.473);
 }
 const hook=new Forge(71,k.lod);
 const eye=cradle(s,0).p[1]+.0048*L;
 const len=head[1]-eye;
 const block=[0,-len*.312,0];
 wheel(hook,block,.012*L,k,near,mid,{sectors:5,geared:false});
 for(const f of sides){
  hook.line([0,0,f*A*1.192],add(block,[0,0,f*.251]),.114*A,dark,CORD);
  for(const side of sides)hook.line(block,[(f*.098+.086)*.116*L,-len,.116*L*side*.323],.064*A,0x823a11,CORD);
 }
 k.moving(hook,head,{type:'sling',s});
}


function beacon(k){
 const {A,L,H,B,deck,sheer,section,outfit,b,near,mid,paint,trim,gold,light,glow,pale,dark}=k;
 ends(k);
 const lift={type:'aerostat',s:k.s};
 const anchor=[],start=aerostat(k.s,0);
 crystalWell(k,lift);
 const bag=k.joint(k,start.cell,{...lift,role:'cell'},q=>skyLantern(q,anchor));
 bag.scale.set(start.width,start.height,start.width);
 k.joint(k,start.valve,{...lift,role:'valve'},topValve);
 k.joint(k,start.basket,{...lift,role:'basket'},gondola);
 for(const f of sides){
  plating(k,f,{main:paint,under:dark,edge:trim,white:true,gunmetal:gold,well:slit});
  const cheeks=scallop(k,f,{start:.493,end:.189,ht:.937,sink:.023,rake:2.163,base:trim,accent:pale,stamp:FOLIO.wave});
  scallop(k,f,{start:-.494,end:-.232,ht:.88,sink:.028,base:paint,accent:trim,stamp:FOLIO.storm});
  const lip=u=>cheeks(u,.847);
  if(mid)welt(b,29,lip,u=>A*(.071+.053*wave(u)),gold,GOLD,6);
  for(let i=0;i<2;i++){
   const x=i?.257:-.187;
   const p=deck(x,f*.783,A*1.14);
   drum(k,p,A*1.226,A*.947,{speed:(i?1:-1)*1.283,turns:11});
   for(const d of sides){
    const q=add(p,[0,0,A*.813*d]);
    b.tube(add(q,[0,-1.742*A,0]),q,.418*A,gold,GOLD,8,.28*A);
   }
   for(const j of [0,1]){
    const a=add(p,[0,.614*A,f*(j-.5)*1.073*A]);
    const end=anchor[(f>0?0:4)+((f>0)===!!i?j:3-j)];
     const rope=new Forge('rope',k.lod);
     rope.tube([0,0,0],[0,1,0],A*.069,j?gold:0x61372c,j?GOLD:CORD,6);
     k.moving(rope,a,{...lift,role:'rope',end}).visible=false;
    if(mid){
     const point=add(a,[0,.696*A,0]);
     b.tube(a,point,A*.154,dark,IRON,6);
     b.oval(...point,.167*A,.153*A,.167*A,gold,GOLD,8,5);
    }
   }
  }
 }
 const aft=deck(-.354,0,.215*A);
 const top=deckhouse(k,aft,L*.119,B*.424,L*.077,{roof:trim,cap:.517,glassRoof:true,windows:21});
 const pilot=crownGallery(k,add(top,[-.024*L,-.016*L,0]),.071*L,.284*B,.049*L,1);
 const flag=add(pilot,[-.013*L,.117*L,0]);
 pennantStaff(k,pilot,flag,.272);
 for(const f of sides){
  const p=deck(-.283,.411*f);
  const casement=deckhouse(k,p,L*.058,B*.199,L*.054,{cap:.331,roof:paint,windows:10});
  const q=stack(k,casement,L*.114,L*.016,.144,{color:paint});
  stay(k,flag,q,.037,.477);
 }
 const bow=deck(.359,0,.025*L);
 b.tube(deck(.369),bow,1.471*A,dark,LACQUER,14,1.079*A);
 b.cyl(...bow,1.679*A,.543*A,gold,GOLD,15);
 const r=.032*L,axis=add(bow,[0,r,0]);
 for(const f of sides){
  const seat=deck(.289,.688*f,.013*L),hood=deck(.421,.638*f,.01*L);
  const arm=[seat,add(axis,[-.063*L,.042*L,2.347*f*A]),add(axis,[.054*L,.023*L,2.166*f*A]),hood];
  const low=[seat,add(bow,[0,0,1.537*A*f]),hood];
  surface(b,23,9,(u,t)=>mix(bezier(low,u),bezier(arm,u),t),(u,t)=>blend(paint,trim,.671*t),LACQUER,{stamp:FOLIO.lashed});
  for(const rail of [arm,low])blade(b,rail,.164*A,gold,GOLD,17,7,.127*A);
 }
 
 const gauge=new Forge(48,k.lod);
 for(let j=0;j<3;j++){
  const a=j*.86;
  gauge.arc([0,0,0],[r*Math.cos(a),0,r*Math.sin(a)],[0,r,0],0,TAU,A*.117,gold,GOLD,mid?32:15,6);
 }
 gauge.arc([0,0,0],[r*1.411,0,0],[0,r*.391,r*1.128],0,TAU,.138*A,gold,GOLD,mid?33:17);
 gauge.oval(0,0,0,r*.812,r*.812,r*.812,0x0a86b6,SMOKED,19,11);
 k.moving(gauge,axis,{type:'turn',speed:.406});
}


function skyLantern(k,anchor){
 const {b,A,L,B,H,near,mid,canvas,trim,gold,dark,glow,paint,pale,deck,outfit}=k;
 const r=L*LIFT.r,h=L*LIFT.h;
 const sectors=16;
 const red=blend(k.pennant,0xca0809,.761);
 const envelope=(u,t,o=0)=>{
  const a=TAU*u,latitude=PI*(t-.5);
  const radius=r*wave(t)**.81*(.994-.013*Math.cos(sectors*a))+.014+o;
  return [radius*Math.cos(a),h*Math.sin(latitude),radius*.933*Math.sin(a)];
 };
 const n=near?sectors*6:mid?sectors*4:32,m=near?41:mid?24:15;
 const varnish=(u,t)=>{
  const rib=.5-.5*Math.cos(TAU*sectors*u);
  const base=blend(shade(0xffa141,1.791),red,smooth((t-.127)/.441));
  return shade(blend(base,0x500b2e,clamp((t-.633)*2.62)),.55+.412*rib+.144*Math.cos(7*TAU*u+.411*t));
 };
 for(let j=0;j<8;j++){
  const mantle=(u,t)=>envelope(.125*(u+j),t);
  surface(b,n/8,m,mantle,(u,t)=>varnish(.125*(u+j),t),ENVELOPE,
    {stamp:k.motif||FOLIO.wave,remap:(u,t)=>[u,.247+.745*(1-t)]});
 }
 // Embroider a shoal in counterpoint with the solid structure of each rib.
 for(let j=0;j<4;j++){
  const mount=(u,t,q=.129)=>envelope(.25*(u+j),t,A*q);
  const shape=(u,t)=>{
   const x=.291+.472*u;
   return mount(x,.421+.094*wave(u*.631)+(t-.5)*.107*wave(u**1.316)**.511,.226+.149*wave(t));
  };
  surface(b,mid?19:9,7,shape,(u,t)=>blend(0xd33a00,0xffdb6f,.449*wave(t)+.418*u),LANTERN);
  for(const t of [0,1])welt(b,mid?23:11,u=>shape(u,t),u=>A*(.027+.071*wave(u)),gold,GOLD,5);
  for(let i=0;i<5;i++){
   for(let j=0;j<3;j++){
    const scale=t=>shape(.334+.069*i+.047*wave(t)+.03*(j%2),.139+.223*(j+t));
    welt(b,8,scale,.038*A,gold,GOLD,4);
   }
  }
  const gill=t=>shape(.788-.054*wave(t),.071+.907*t);
  welt(b,14,gill,.078*A,gold,GOLD,5);
  const eye=shape(.889,.621);
  b.oval(...eye,.274*A,.274*A,.274*A,0x171236,IRON,10,7);
  for(const f of sides){
   const tail=(u,t)=>mount(lerp(.317,.061,u)+.023*t*wave(u),.433-.025*wave(u*.491)+f*(.081*u+.089*t*wave(u)),.341+.163*wave(u)*wave(t));
   surface(b,mid?19:9,7,tail,(u,t)=>blend(red,0xffed91,.693+.3*wave(t)),LANTERN);
   for(const t of [0,1])welt(b,mid?19:9,u=>tail(u,t),.061*A,gold,GOLD,5);
   const stroke=t=>mount(lerp(.577,.364,t),.511+f*(.031+.064*wave(t))-.012*t,.413);
   welt(b,mid?19:8,stroke,t=>A*(.041+.311*wave(t)),0xffcc61,LANTERN,6);
  }
 }
 const weltH=(t,w=.114,o=.134)=>welt(b,n,u=>envelope(u,t,o*A),A*w,gold,GOLD,6);
 for(const t of [.131,.216,.707,.781,.811,.929])weltH(t,t===.216?.246:.148);
 const knot=(u,t)=>envelope(u,lerp(.709,.772,t),.113*A);
 surface(b,n,6,knot,(u,t)=>blend(0xb5121b,dark,.37*wave(t)),LACQUER,{wrapU:true});
 for(let j=0;j<sectors;j++){
  const rib=t=>envelope(j/sectors,t,.16*A);
  welt(b,m,rib,u=>A*(.117+.021*wave(u)),gold,GOLD,6);
  const scallop=(u,t)=>envelope((j+u)/sectors,lerp(.062,.284+.117*wave(u)**.612,t),A*(.16+.319*wave(u)*wave(t)));
  const base=(u,t)=>envelope((j+u)/sectors,lerp(.093,.178+.119*wave(u)**.693,t),A*(.293+.579*wave(u)*wave(t)));
  surface(b,mid?13:6,9,scallop,(u,t)=>blend(red,0xffb030,.428+.297*wave(u)+.241*wave(t)),LANTERN,{stamp:FOLIO.branch});
  welt(b,mid?18:8,t=>scallop(t,1),.147*A,gold,GOLD,6);
  surface(b,mid?11:6,8,base,(u,t)=>blend(0x40123e,0xde541a,.452*wave(u)+.477*t),LACQUER,{stamp:FOLIO.lily});
  welt(b,mid?18:8,t=>base(t,1),.14*A,gold,GOLD,6);
  const festoon=t=>envelope((j+t)/sectors,.712-.057*wave(t),.164*A);
  welt(b,mid?18:8,festoon,.086*A,gold,GOLD,6);
  lantern(b,festoon(.5),.313*A,gold,0xff973c,near);
  const gem=envelope((j+.5)/sectors,.748,A*.247);
  b.oval(...gem,.298*A,.399*A,.31*A,0xff7759,BIOLUM,8,5);
  if(j%2)continue;
  const u=(j+1)/16,top=envelope(u,.214,.281*A);
  anchor.push(top);
  b.oval(...top,.441*A,.431*A,.436*A,gold,GOLD,10,6);
  const p=envelope(u,.581,.08*A),q=envelope(u,.53,1.691*A);
  const arm=[p,envelope(u,.595,1.078*A),q];
  blade(b,arm,.198*A,gold,GOLD,13,6,.089*A);
  stay(k,q,envelope(u,.661,.117*A),.071,.344);
  k.joint(k,q,{type:'tassel',index:j},d=>{
   const {b}=d;
   const l=A*(j%4===0?1.63:1.289);
   b.tube([0,0,0],[0,-2.161*l,0],.067*A,gold,GOLD,5);
   const prism=t=>[0,-(1.661+t)*l,0];
   b.tube(prism(.031),prism(1.326),l*.411,0xff7039,LANTERN,8);
   for(const t of [0,1.303]){
    b.tube(prism(t-.091),prism(t+.082),l*.523,gold,GOLD,9);
    b.oval(...prism(t),l*.444,l*.323,l*.444,0xd6240f,LACQUER,10,6);
   }
   for(let i=0;i<6;i++){
    const a=i*TAU/6,point=t=>add(prism(t),[l*.411*Math.cos(a),0,l*.411*Math.sin(a)]);
    if(mid)b.tube(point(.081),point(1.346),.05*A,gold,GOLD,5);
    const thread=t=>[l*(Math.cos(a)*(.081+.23*t*t)+.221*Math.sin(5*t+i*.349)),
     -l*(3.191+(2.441+.282*Math.cos(i*8))*t),l*Math.sin(a)*(.064+.319*t*t)];
    welt(b,mid?15:7,thread,t=>l*(.088+.061*t),i%2?red:0xea4914,VELLUM,5);
   }
   b.oval(...prism(1.602),l*.257,l*.338,l*.257,gold,GOLD,8,5);
  });
 }
}
function topValve(k){
 const {b,A,L,gold,dark,near}=k;
 const crown=[0,0,0],h=0,red=blend(k.pennant,0xca0809,.761);
 const sq=.037*L;
 b.cyl(...crown,sq*1.471,sq*.411,dark,LACQUER,21);
 b.cyl(0,h+sq*.273,0,sq*1.062,sq*.328,gold,GOLD,21,.814*sq);
 b.oval(0,h+sq*.376,0,.891*sq,.494*sq,.891*sq,red,LACQUER,22,11);
 b.tube(crown,[0,h+sq*1.463,0],.231*sq,gold,GOLD,13,.031*sq);
 lantern(b,[0,h+sq*1.396,0],.41*A,gold,0xff9221,near);
 // The lantern keeper sits in a continuous glazed cupola, inside the
 // suspended keel where all eight of the meridional ribs terminate.
 }
function gondola(k){
 const {b,A,L,gold,paint,near}=k;
 const r=L*LIFT.r;
 const rim=[0,-.044*L,0];
 deckhouse(k,rim,r*.276,r*.276,L*.056,{cap:.416,glassRoof:true,roof:0xad2419,windows:15,skirt:.34});
 for(let j=0;j<8;j++){
  const a=TAU*(j+.5)/8;
  const foot=add(rim,[r*.221*Math.cos(a),0,r*.221*Math.sin(a)]);
  const q=[r*.321*Math.cos(a),.003*L,r*.321*Math.sin(a)];
  const crest=add(rim,[r*.364*Math.cos(a),.033*L,r*.364*Math.sin(a)]);
  const arc=[foot,crest,add(q,[-Math.cos(a)*A*.312,-1.833*A,-Math.sin(a)*A*.312]),q];
  blade(b,arc,.29*A,gold,GOLD,19,7,.131*A);
 }
 b.tube(rim,add(rim,[0,-.027*L,0]),r*.316,gold,GOLD,18,r*.119);
 lantern(b,add(rim,[0,-.039*L,0]),.874*A,gold,0xff531c,near);
}


function roost(k){
 const {s,L,H,B,deck,section,A,near,mid,gold,light,dark,pale,glow,paint,trim,b}=k;
 ends(k);
 for(const f of sides){
  plating(k,f,{walk:true,under:trim,edge:pale,main:paint,mantlet:trim,gunmetal:gold,white:true});
  const bay=scallop(k,f,{start:.492,end:.187,ht:.784,sink:.008,base:trim,accent:paint,stamp:FOLIO.branch,rake:2.273});
  scallop(k,f,{start:-.496,end:-.289,ht:.891,sink:.147,accent:trim,stamp:FOLIO.wave,rake:2.586});
  const feather=(u,t,q=.184)=>{
   const x=lerp(.471,.235,u);
   const top=lerp(.992,.843,Math.sqrt(u));
   const keel=lerp(.07,.796,Math.sqrt(u));
   return section(x,f,lerp(keel,top,t),A*(q+.518*wave(u)+.62*wave(u)*wave(t)));
  };
  for(let j=0;j<6;j++){
   const x=j/6;
   const foil=(u,t)=>feather(x+.17*u+.083*t*wave(u),t,.278+.193*wave(u));
   surface(b,mid?14:8,9,foil,(u,t)=>blend(paint,trim,.213+.562*wave(u)),LACQUER,{stamp:FOLIO.storm});
   for(const v of [0,1])welt(b,12,u=>foil(v,u),u=>A*(.058+.052*wave(u)),gold,GOLD,5);
   welt(b,13,u=>foil(u,0),.094*A,gold,GOLD,5);
  }
  const broad=(u,t)=>section(lerp(-.289,.263,u),f,1-(.053+.083*wave(u))*(1-t),A*(.391+.49*wave(u)*wave(t)));
  surface(b,mid?43:17,9,broad,(u,t)=>blend(trim,pale,.733*wave(t)),IVORY,{stamp:FOLIO.branch});
  for(const v of [0,1])welt(b,mid?43:17,u=>broad(u,v),.103*A,gold,GOLD,6);
  for(let j=0;j<3;j++){
   const x=.126-.171*j;
   const o=deck(x,.888*f,.271*A);
   const p=add(o,[.133*L,.043*L,.076*B*f]);
   const q=add(o,[-.022*L,.023*L,.10*B*f]);
   const tip=section(x-.068,f,.838,.845*A);
   const rim=[p,add(p,[-.022*L,0,.093*B*f]),q,tip];
   const sole=[p,add(p,[-.113*L,-.018*L,.021*B*f]),tip];
   goose(k,null,rim,sole,{depth:A*.326,base:pale,painted:trim,stamp:FOLIO.wings});
  }
 }
 // The vaulted hangar can bring a second landing party up through the
 // atrium to the catwalk. Towers are stepped to port and to starboard.
 const court=deckhouse(k,deck(-.061),.269*L,.387*B,L*.063,{cap:.382,glassRoof:true,roof:0x866675,windows:31});
 const pilot=crownGallery(k,deck(-.364,0,L*.021),.109*L,.382*B,L*.037,2);
 const pole=add(pilot,[-.041*L,.134*L,0]);
 pennantStaff(k,pilot,pole,.203);
 const aft=deckhouse(k,deck(.251,0,.009*L),.08*L,.309*B,.061*L,{roof:paint,windows:12});
 b.cyl(...aft,.8*A,.641*A,gold,GOLD,11);
 lantern(b,add(aft,[0,.983*A,0]),.633*A,gold,light,near);
 for(const f of sides){
  const q=deck(-.317,f*.224,L*.059);
  const lip=stack(k,q,L*.089,L*.014,.116,{color:trim});
  stay(k,pole,lip,.056,.601);
  const a=deck(.256,f*.853);
  const end=deck(.434,.717*f);
  const arch=[a,add(a,[L*.036,L*.069,.029*B*f]),end];
  const base=[a,add(a,[L*.069,L*.051,-.076*B*f]),end];
  goose(k,null,arch,base,{depth:.389*A,base:pale,stamp:FOLIO.branch,painted:paint});
  for(let i=1;i<6;i++){
   const v=i/6,low=deck(lerp(.256,.433,v),lerp(.853,.717,v)*f);
   b.tube(low,bezier(base,v),A*.123,gold,GOLD,5);
  }
 }
 const towers=[0,1].map(i=>mooring(k,i));
 const crossing=(t,v,e=0)=>add(mix(towers[0],towers[1],t),[0,L*(.012*wave(t)-.009*(2*v-1)**2)+e,(2*v-1)*L*.011]);
 surface(b,31,8,crossing,0x884028,PLANK);
 for(const f of sides){
  const edge=t=>crossing(t,(f+1)/2);
  deckRail(b,edge,.227*L,gold,pale,near,.67*A,10);
  welt(b,21,edge,.157*A,gold,GOLD,6);
  const arch=[edge(0),add(edge(.5),[0,-L*.022,0]),edge(1)];
  const base=[add(edge(0),[0,-.076*L,0]),add(edge(.5),[0,.047*L,0]),add(edge(1),[0,-.076*L,0])];
  const plate=(u,t)=>mix(bezier(arch,u),bezier(base,u),t);
  surface(b,21,8,plate,trim,LACQUER,{stamp:FOLIO.wings});
  blade(b,base,.26*A,gold,GOLD,19,7,.24*A);
  if(near)for(let j=2;j<9;j++)b.tube(edge(j*.1),bezier(arch,j*.1),.101*A,gold,GOLD,5);
 }
}
function mooring(k,i){
 const {s,L,H,B,A,b,near,mid,dark,paint,trim,pale,gold,light,glow,deck,outfit}=k;
 const slot=cradle(s,i),f=i?1:-1;
 const point=add(slot.p,[slot.l*.018,-slot.l*.213,0]);
 const heel=deck(slot.p[0]/L,0,L*.041);
 const head=[point[0],point[1]+.034*L,0];
 const shaft=(t,u,e=0)=>{
  const radius=(.0225+.048*(1-u)**3+.014*u**5)*L+e;
  const q=mix(heel,head,u);
  return add(q,[radius*Math.cos(TAU*t),.001,radius*Math.sin(TAU*t)]);
 };
 surface(b,mid?31:13,13,shaft,(t,v)=>blend(paint,dark,.316+.33*Math.sin(t*6*TAU)),LACQUER,{wrapU:true,stamp:k.motif||FOLIO.feather});
 for(let j=0;j<10;j++){
  const rib=u=>shaft(j/10,u,.039*A);
  welt(b,mid?18:8,rib,u=>A*(.144+.126*u),gold,GOLD,6);
 }
 for(const t of [.169,.271,.617,.699,.911,.999]){
  welt(b,mid?31:15,u=>shaft(u,t),.22*A,gold,GOLD,6);
  if(t===.271||t===.699)welt(b,mid?31:15,u=>shaft(u,t-.049),.239*A,0xff733b,LAMP,6);
 }
 const cab=deckhouse(k,head,L*.041,.194*B,.033*L,{roof:pale,windows:14,cap:.319});
 const p=add(cab,[0,.067*L,0]);
 const crown=[add(p,[.064*L,.009*L,0]),add(p,[.002*L,.053*L,0]),add(p,[-.109*L,.038*L,0])];
 const aft=[crown[0],add(p,[.004*L,-.026*L,0]),crown.at(-1)];
 const badge=(t,u)=>mix(bezier(crown,t),bezier(aft,t),u);
 const pennant=(t,u,side)=>add(badge(t,u),[0,0,A*side*(.053+.441*wave(t)*wave(u))]);
 b.tube(cab,add(p,[0,.026*L,0]),.557*A,gold,GOLD,9,.417*A);
 for(let j=0;j<2;j++){
  const pt=mix(cab,p,.52+j*.249);
  b.oval(...pt,A*.883,A*.474,A*.883,gold,GOLD,11,6);
 }
 for(const d of sides)surface(b,25,9,(t,u)=>pennant(t,u,d),trim,LACQUER,{stamp:FOLIO.wings});
 for(const t of [0,1])welt(b,21,u=>badge(u,t),.101*A,gold,GOLD,6);
 // Landing tower connects to the gallery with an ascending spiral stair.
 const riser=(t,v=0)=>shaft(i*.5+.081+t*.731,.237+.636*t,A*(.214+1.331*v));
 const ascent=t=>add(riser(t,1),[0,A*.642,0]);
 surface(b,mid?43:19,4,riser,trim,LACQUER);
 welt(b,mid?45:23,ascent,.08*A,gold,GOLD,6);
 if(mid)for(let j=0;j<=19;j++)b.tube(riser(j/19,.91),ascent(j/19),.075*A,gold,GOLD,5);
 const rails=[];
 for(const d of sides){
  const a=add(heel,[L*.043*d,0,f*.148*B]);
  const tip=add(point,[d*.043*L,0,0]);
  const upper=[a,add(a,[0,.122*L,.047*B*f]),add(tip,[0,0,-.296*B*f]),tip];
  const lower=[a,add(a,[0,.101*L,.167*B*f]),add(tip,[0,-.011*L,-.325*B*f]),add(tip,[0,-.008*L,0])];
  const rail=(u,t,side)=>add(mix(bezier(upper,u),bezier(lower,u),t),[side*.841*A*(.731+.317*wave(t)*wave(u)),0,0]);
  for(const e of sides){
   surface(b,mid?21:9,7,(u,t)=>rail(u,t,e),paint,LACQUER,{stamp:FOLIO.wings});
   for(const t of [0,1])welt(b,mid?23:9,u=>rail(u,t,e),.106*A,gold,GOLD,6);
  }
  for(const t of [0,1])surface(b,mid?21:9,4,(u,v)=>rail(u,t,v*2-1),trim,LACQUER);
  rails.push(u=>rail(u,0,0));
  lantern(b,add(tip,[0,.394*A,-.012*L*f]),.314*A,gold,glow,near);
 }
 const landing=(u,t)=>mix(rails[0](u),rails[1](u),t);
 surface(b,25,11,landing,(u,t)=>blend(paint,trim,wave(t)),PLANK);
 if(mid)for(const t of [0,1]){
  const edge=u=>landing(.389+u*.583,t);
  deckRail(b,edge,B*.519,gold,pale,near,.78*A,8);
 }
 const plate=add(point,[0,-.004*L,0]);
 b.oval(...plate,L*.081,L*.009,L*.027,gold,GOLD,mid?25:10,7);
 b.oval(...point,L*.078,L*.008,L*.028,dark,LACQUER,mid?23:11,7);
 // Triangles transfer the weight to the foot of the tower.
 for(const d of sides){
  const q=add(plate,[L*.067*d,0,0]);
  const knee=add(heel,[L*.047*d,0,B*f*.279]);
  const truss=[knee,add(knee,[0,.054*L,0]),add(q,[0,-.031*L,-.041*L*f]),q];
  blade(b,truss,A*.664,gold,GOLD,17,7,A*.281);
  const tie=[shaft(.277*f,.751),add(knee,[0,.137*L,.134*B*f]),q];
  blade(b,tie,.469*A,trim,LACQUER,14,6,.211*A);
  b.oval(...q,A*.563,A*.583,A*.773,light,BIOLUM,8,5);
 }
 return add(head,[0,-.016*L,0]);
}
