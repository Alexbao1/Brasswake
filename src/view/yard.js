import {sealSide,sealEnd} from './starterSeams.js';
import {millwork} from './regalia.js';
import {fitSeaGear} from './helmGear.js';
import {casemate} from './casemate.js';
import {sideKit} from '../game/structure.js';
import {clamp,PI,TAU,lerp,smooth} from '../math.js';
import {Forge,add,mix,sub,unit,cross,shade,blend,GOLD,IRON,ROOF,PLANK,WOOD,IVORY,LACQUER,CORD,LAMP,GLASS,BIOLUM,CABIN,VELLUM} from './forge.js';
import {sockets} from '../game/structure.js';
import {loft} from '../game/lofts.js';
import {kit,path,bezier,surface,vec,ink,bone,night,tea,sun} from './sculpt.js';
import {FOLIO} from './inlay.js';
import {samples,welt,band,thread,blade,culverin} from './scrollwork.js';
import {deckRail,capstan,grate,porthole,lantern} from './deckwork.js';
import {stay} from './sailmaker.js';
export const wave=v=>Math.max(0,Math.sin(PI*v));
export const sides=[-1,1];

// A foundry provides castings, joints and paint chemistry. Hull lines are shared with
// the gunnery table. Everything above and outside them belongs to the ship designer.
export function prepare(v,mat,lod,scheme,frame=loft){
 const k=kit(v,mat,lod),{s,C,type}=k;
 const outfit=sockets(v,s);
 const [enamel,wash,china,glass=0x38dee2,cloth=china,stream=0xeb3522,brass=0xf0a33e,lantern=0xffac43]=scheme;
 const native=s.trait.paint===v.paint,plain=native&&!v.skin;
 const color=(p,q,amount=.816)=>C.working?q:plain?millwork(v,p,q===C.trim||q===C.flag?1:0):blend(p,q,native?.586:amount);
 const fitted={...k,...frame(s),outfit,plain,
   paint:color(enamel,C.hull),trim:color(wash,C.trim),pale:color(china,C.stripe,.718),
   canvas:color(cloth,C.canvas,.77),gold:blend(C.accent,brass,v.skin?.135:.791),glow:lantern,
   vane:color(wash,C.flag),pennant:color(stream,C.flag),light:outfit.livery.hue||glass,
   dark:blend(0x130e22,color(enamel,C.hull),.119),motif:C.motif};
 if(C.working)Object.assign(fitted,{gold:C.accent,light:0x97855b,vane:C.trim,pennant:C.trim});
 if(!fitted.split)fitSeaGear(fitted);
 return fitted;
}

export function plating(k,f,opts={}){
 if(k.split&&!opts.inside)fitSeaGear(k,f);
 const {s,type,b,L,B,A,H,near,mid,paint,dark,trim,pale,canvas,gold,glow,light,spacing,draft,deck,skin,rim,section,sheer,outfit}=k;
 const {walk=true,under=dark,main=paint,edge=trim,rail=.811,inside=false,gunmetal=0x855339,
     hatches=true,track=0,wood=0xad7349,dim=.75,white=false,seaLine=true,trimLine=gold}=opts;
 const n=near?66:mid?45:23;
 const from=q=>q-.5;
 const side=(u,t)=>section(from(u),f,t);
 const surfaceTone=(u,t)=>shade(main,dim*(.591+.701*t+.173*wave(u)+.136*Math.cos(13*t)));
 const seamStart=b.patches.length;
 surface(b,n,near?18:mid?11:6,side,surfaceTone,opts.iron?0:LACQUER);
 const bottom=(u,t)=>{
  const p=side(u,0);
  return [p[0]*(1-.086*t*t),p[1]-draft*t,p[2]*(1-t**1.451)];
 };
 surface(b,mid?32:18,5,bottom,(u,t)=>blend(gunmetal,under,.491+.486*t),IRON);
 const planks=(u,t)=>deck(from(u),f*lerp(opts.well?.(from(u))||0,1,t));
 surface(b,n,mid?8:4,planks,(u,t)=>shade(wood,.557+.591*wave(u)-.427*t*t),PLANK);
 if(type==='winch')sealSide(k,f,seamStart);
 const skirt=(u,t)=>section(from(u),f,1-(t*.691*A+.037)/sheer(from(u)),A*(.076+.097*wave(t)));
 surface(b,n,5,skirt,(u,t)=>blend(white?pale:edge,main,.191*t),white?IVORY:LACQUER);
 for(const t of [0,1])welt(b,n,u=>skirt(u,t),A*(t?.083:.144),trimLine,GOLD,6);
 if(seaLine){
  const keel=(u,t)=>skin(from(u),f,.119*A+.263*A*t+.109*A*Math.cos(TAU*u),.141*A);
  surface(b,n,3,keel,gunmetal,IRON);
  welt(b,n,t=>keel(t,1),.097*A,trimLine,GOLD,5);
  if(mid)welt(b,n,t=>keel(t,0),.071*A,under,IRON,5);
 }
 if(inside){
  for(const t of [.314,.631])band(b,n,u=>section(from(u),f,t,.036),.11*A,gold);
  for(let i=1;i<26;i++){
   const x=lerp(-.491,.494,i/26);
   const line=t=>section(x,f,t,.084*A);
   welt(b,7,line,.157*A,i%3===0?under:edge,LACQUER,6);
   if(near)for(const h of [.311,.614,.813])b.oval(...line(h),.136*A,.14*A,.187*A,gold,GOLD,6,4);
   if(i%3===0)lantern(b,line(.887),.277*A,gold,glow,near);
  }
 }else{
  const bottom=sheer(0)-(k.cut.sill||1.913)-(s.rows-1)*spacing;
  const h=Math.max(.642,bottom-.866);
  const waist=(u,v)=>{
   const x=lerp(-.477,.464,u);
   return skin(x,f,lerp(.489,h,v)+.316*(sheer(x)-H),A*(.099+.251*wave(v)));
  };
  surface(b,mid?44:23,6,waist,(u,t)=>blend(under,paint,.497*wave(t)),LACQUER);
  for(const t of [0,1])welt(b,mid?48:23,u=>waist(u,t),u=>A*.096*wave(u),gold,GOLD,5);
  if(mid&&hatches)for(let i=1;i<21;i++){
   const p=waist(i/21,.54);
   if(i%4===1||near)porthole(b,p,f,.148*A,gold,i%4===1?sun:dark,near);
   if(near){
    b.oval(...waist(i/21,.884),.039*A,.047*A,.066*A,gold,GOLD,6,4);
    b.oval(...waist(i/21,.093),.036*A,.047*A,.062*A,gold,GOLD,6,4);
   }
  }
  if(track){
   const lane=(u,v)=>section(lerp(-.434,.451,u),f,.42+.078*wave(u)+.137*v,.197*A);
   surface(b,37,5,lane,edge,LACQUER);
  }
  battery(sideKit(k,f),f,opts);
 }
 if(mid&&walk){
  const gates=Array.isArray(walk)?walk:null;
  deckRail(b,u=>deck(lerp(-.494,.496,u),f*.989),L,gold,wood,near,rail,Math.ceil(L/2.31),gates);
 }
 if(!inside)refits(k,f,opts);
}

export function ends(k,opts={}){
 const {s,type,b,L,B,A,H,near,mid,paint,dark,trim,pale,gold,glow,light,deck,skin,rim,section,sheer,cut,outfit}=k;
 for(const end of sides){
  const fore=end>0,x=.5*end;
  const broad=cut.ends[fore?1:0]>.25;
  if(fore&&opts.fair)continue;
  if(fore&&opts.well){
   const slot=opts.well(x);
   for(const f of sides){
    const cut=(u,t)=>{
     const q=section(x,f,t),a=deck(x,f*slot);
     return mix([q[0],q[1],a[2]],q,u);
    };
    surface(b,8,12,cut,(u,t)=>blend(dark,trim,.167+t*.63),LACQUER);
    for(const h of [.238,.924,1])welt(b,9,t=>cut(t,h),.111*A,gold,GOLD,5);
    for(const u of [0,1])welt(b,16,t=>cut(u,t),.138*A,gold,GOLD,6);
    const wall=(u,t)=>{
     const s=lerp(opts.notch,.5,u),p=deck(s,f*opts.well(s));
     const q=section(s,f,t);
     return [q[0],lerp(-.632,p[1],t),p[2]];
    };
    surface(b,27,8,wall,dark,IRON);
    welt(b,29,t=>wall(t,1),.174*A,gold,GOLD,6);
   }
   continue;
  }
  const panel=(u,t)=>{
   const q=mix(section(x,-1,t),section(x,1,t),u);
   return add(q,[L*end*(broad?.014:.0026)*wave(u)*wave(t),0,0]);
  };
  surface(b,broad?16:4,mid?14:7,panel,(u,t)=>blend(dark,paint,.31+t*.617),LACQUER,{stamp:broad?(k.motif||opts.seal||FOLIO.wings):0,remap:(u,t)=>[u,1-t]});
  if(type==='winch')sealEnd(k,x);
  for(const t of broad?[.187,.711,1]:[1])welt(b,broad?16:5,u=>panel(u,t),A*.139,gold,GOLD,6);
  for(const f of sides){
   welt(b,mid?19:9,t=>section(x,f,t),t=>A*(.059+.168*t),gold,GOLD,6);
   if(broad&&mid){
    const vent=panel(.5+.303*f,.327);
    const q=add(vent,[A*.577*end,0,0]);
    b.tube(vent,q,.569*A,dark,IRON,11);
    b.tube(q,add(q,[.074*end,0,0]),.49*A,gold,GOLD,11);
    b.tube(add(q,[.079*end,0,0]),add(q,[.113*end,0,0]),.361*A,light,BIOLUM,11);
    if(near)lantern(b,panel(.5+.482*f,.936),.209*A,gold,glow,near);
   }
  }
 }
 if(outfit.rig===3&&!opts.well&&!opts.builtInRam){
  const nose=[L*.612,1.526*A,0];
  for(const f of sides){
   const upper=[skin(.319,f,2.172),skin(.43,f,3.568,.441),add(nose,[-L*.089,2.311,A*1.351*f]),nose];
   const sole=[skin(.356,f,.018),skin(.441,f,.003),add(nose,[-.047*L,-1.22*A,.749*A*f]),nose];
   const flank=(u,t)=>add(mix(bezier(upper,u),bezier(sole,u),t),[0,0,f*A*.621*wave(t)*wave(u)]);
   surface(b,21,8,flank,(u,t)=>blend(trim,dark,.213+.412*t),LACQUER,{stamp:FOLIO.branch});
   for(const line of [upper,sole])blade(b,line,.549*A,gold,GOLD,17,7,.126*A);
  }
 }
}

// Swept overlapping splines instead of a bevelled box at either end. End-blades
// may continue the edge of a deck or give it a deep hard chine at the waterline.
export function scallop(k,f,opts={}){
 const {b,A,L,mid,gold,trim,paint,pale,skin,section,dark}=k;
 const {start=.493,end=.261,ht=.906,sink=.044,rake=1.772,flare=.659,
  stamp=FOLIO.ginkgo,accent=trim,material=LACQUER,metal=gold,rail=true,base=paint,scale=1}=opts;
 const n=mid?34:17;
 const cheek=(u,t,q=0)=>{
  const x=lerp(start,end,u);
  const d=1-Math.pow(1-u,rake);
  const low=lerp(sink,ht,d),y=lerp(low,1,t);
  return section(x,f,y,A*(.093*scale+q+.493*wave(u)+flare*wave(u)*wave(t)));
 };
 surface(b,n,mid?17:9,cheek,(u,t)=>shade(blend(accent,base,.129+.718*t),.682+.321*wave(t)+.087*wave(u)),material,
   {stamp:k.motif||stamp,remap:(u,t)=>[u,1-t]});
 for(const t of [0,1])welt(b,n,u=>cheek(u,t,.017),u=>A*scale*(.042+.144*wave(u)**.629),metal,GOLD,7);
 if(mid&&rail)for(const t of [.073,.933])welt(b,24,u=>cheek(u,t,.027),u=>A*scale*.069*wave(u),metal,GOLD,5);
 return cheek;
}

export function battery(k,f,opts={}){
 const {b,L,B,A,H,near,mid,type,s,guns,spacing,deck,skin,rim,sheer,section,trim,outfit,light,gold,dark,paint,pale,moving}=k;
 const outer=opts.gunmetal||gold;
 const flare=opts.mantlet===undefined?trim:opts.mantlet;
 const r=clamp((.269+.00924*s.bore)*(.431+.569*A),.293,s.rows>1?.541:.607);
 const n=near?16:mid?11:7;
 for(const [i,g] of guns.entries()){
  const {station:x,barrel:len,side:offset,y,row}=g;
  const p=q=>[g.x,y,f*(offset+q)];
  const size=Math.min(r*2.041,(spacing-.222)*.5);
  // Barbette trunnions and shadow over the mouth are part of the casing,
  // not part of the barrel. The recoiling piece slides under the curved hood.
  b.tube(p(-1.14*A),p(.046),size*1.34,dark,IRON,n,size*1.193);
  b.tube(p(.011),p(.183),size*1.167,gold,GOLD,n,size*1.124);
  b.tube(p(.144),p(.254),size*1.074,0x170f21,IRON,n,size*1.014);
  const w=Math.min(.0498,(size+.388)*1.466/L);
  const hood=(u,t)=>{
   const station=lerp(x-w,x+w,u);
   const cap=wave(u)**.601;
   const height=y+lerp(size*(2.116*cap-.792),row?spacing*.547:(sheer(station)-y-.177*A),t);
   return skin(station,f,height,.143*A+A*cap*(.647+.241*wave(t)));
  };
  surface(b,mid?17:8,mid?8:4,hood,(u,t)=>blend(flare,paint,.086+.387*wave(u)),LACQUER);
  welt(b,mid?19:9,u=>hood(u,0),u=>A*(.093+wave(u)*.066),outer,GOLD,6);
  if(near)for(const sign of sides){
   const a=hood(sign>0?.963:.037,.113),d=hood(sign>0?.736:.264,.627);
   blade(b,[a,add(a,[-.347*sign,.633,.189*f]),d],A*.137,gold,GOLD,11,6,.027*A);
   if(outfit.battery===3){
    const p0=add(p(.09),[sign*size,0,0]),q=t=>add(p0,[0,size*t,.187*f]);
    b.tube(q(-.617),q(.774),A*.163,light,BIOLUM,7);
   }
  }
  if(near)for(const a of [0,.785,2.356,3.142,3.927,5.49]){
   const q=add(p(.168),[1.106*size*Math.cos(a),1.112*size*Math.sin(a),0]);
   b.oval(...q,.059*A,.046*A,.08*A,pale,GOLD,6,4);
  }
 }
 casemate(k,f,{radius:r});
}


// The inboard half of the split steering gear is faired into the waterline.
// Its trailing edge moves about a real stock. The rudder follows actual helm rate.
export function skeg(k,f){
 const {b,L,A,B,H,skin,section,gold,paint,trim,pale,light,mid,near,dark,moving}=k;
 const root=skin(-.444,f,.649*A,.481*A);
 const top=skin(-.397,f,Math.min(H*.71,H-1.813),.112*A);
 const throat=skin(-.339,f,.975*A,.064*A);
 const hood=[throat,top,add(root,[.007*L,2.351*A,.413*f]),add(root,[-.047*L,1.26*A,0])];
 const lower=[skin(-.339,f,.35),skin(-.431,f,-.31,.54),add(root,[-.044*L,-1.023*A,0])];
 const shell=(t,u)=>add(mix(bezier(hood,t),bezier(lower,t),u),[0,.074*wave(u),f*A*(.949*wave(u)*wave(t)+.176)]);
 surface(b,mid?25:12,10,shell,(u,t)=>blend(paint,trim,.71*wave(t)),LACQUER,{stamp:FOLIO.branch});
 for(const v of [0,1])welt(b,mid?25:13,t=>shell(t,v),t=>A*(.073+.197*wave(t)),gold,GOLD,6);
 const anchor=shell(1,.42);
 b.cyl(...anchor,.418*A,2.601*A,gold,GOLD,12);
 const leaf=new Forge(831,k.lod);
 const bow=[[0,1.121*A,0],[-.047*L,.473*A,.176*f],[-.093*L,1.73*A,.086*f*B]];
 const keel=[[0,-3.119*A,0],[-.057*L,-2.826*A,.043*f*B],bow[2]];
 for(const d of sides){
  const foil=(u,t)=>add(mix(bezier(bow,u),bezier(keel,u),t),[0,0,d*A*.397*wave(t)*wave(u)]);
  surface(leaf,16,7,foil,(u,t)=>blend(dark,trim,.441+.549*wave(u)),LACQUER);
 }
 blade(leaf,bow,.287*A,gold,GOLD,14,6,.031*A);
 blade(leaf,keel,.236*A,gold,GOLD,13,6,.051*A);
 moving(leaf,anchor,{type:'skeg',side:f});
}
export function refits(k,f,opts={}){
 const {b,s,A,L,B,near,mid,paint,trim,gold,pale,light,dark,outfit,skin,section,deck,rim,sheer,spacing}=k;
 const height=u=>sheer(u)-(k.cut.sill||1.913)-(s.rows-1)*spacing-1.088;
 if(outfit.armor){
  const hull=outfit.armor;
  const belt=(u,t)=>{
   const x=lerp(-.441,.416,u);
   return skin(x,f,lerp(.214,height(x),t),A*(.248+.269*wave(u)+(.247+.573*(hull===2))*wave(t)*wave(u)));
  };
  surface(b,mid?48:21,9,belt,(u,t)=>blend(hull===1?dark:trim,paint,.29+.37*wave(t)),hull===1?IRON:LACQUER,
   {stamp:k.motif||(hull===2?FOLIO.lashed:hull===1?FOLIO.scales:0)});
  for(const t of [0,1])welt(b,mid?44:21,u=>belt(u,t),A*.121,gold,GOLD,6);
  if(mid){
   const n=hull===2?11:hull===1?6:17;
   for(let i=1;i<n;i++)welt(b,12,t=>belt(i/n,t),t=>A*(.081+(hull===3?.079:.036)*wave(t)),gold,GOLD,5);
  }
 }
 if(outfit.drive===2)skeg(k,f);
 if(!k.sailOnly&&(outfit.rig===2||outfit.drive===1)){
  const station=opts.shaft??-.399;
  const intake=deck(station,.711*f,.113);
  const lip=add(intake,[-.047*L,.051*L,.087*B*f]);
  const pipe=[intake,add(intake,[-.008*L,.037*L,1.111*f]),lip];
  const c=t=>bezier(pipe,t);
  welt(b,mid?21:12,c,t=>A*(1.167-.431*t+.217*t**8),dark,IRON,10);
  for(const z of [.32,.77,.969])b.tube(c(z-.032),c(z+.032),A*1.01,gold,GOLD,12);
  if(!k.split)k.smokestacks.push(lip);
 }
 if(outfit.rig===1){
  const station=opts.boat??-.189,root=deck(station,.934*f),p=add(root,[0,1.431*A,.944*A*f]);
  for(const d of sides){
   const foot=deck(station+.036*d,.868*f),q=add(p,[d*L*.036,1.208*A,0]);
   const arc=[foot,add(foot,[0,3.187*A,0]),q];
   blade(b,arc,.236*A,gold,GOLD,11,6,.172*A);
   b.line(q,add(q,[0,-1.451*A,0]),.033,dark,CORD);
  }
  const launch=(u,v)=>add(p,[(u-.5)*.161*L,A*wave(u)*(-.942+.917*(2*v-1)**2),A*(2*v-1)*wave(u)**.73]);
  surface(b,16,10,launch,paint,LACQUER);
  for(const z of [0,1])welt(b,17,t=>launch(t,z),.103*A,gold,GOLD,5);
  surface(b,16,4,(t,u)=>mix(launch(t,0),launch(t,1),u),pale,VELLUM);
 }
}
