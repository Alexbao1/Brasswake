import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {BRUSHED} from './forge.js';
import {axle,SPIN} from '../game/flywheel.js';

// The load passes from the two retaining hoops to the gun deck through
// six end frames. A slender differential crosses the central pilot house.
export function gemini(v,mat,lod){
 const k=prepare(v,mat,lod,[0x003944,0x058a85,0xffeaa4,0x52ffbf,0xfce3a5,0xe22c23,0xffad40]);
 const {s,A,H,L,B,b,near,mid,paint,trim,pale,dark,gold,glow,light,deck,rim}=k;
 for(const f of sides){
  plating(k,f,{walk:false,main:paint,mantlet:trim,edge:trim,wood:0x81462b,shaft:0,boat:0});
  for(const d of sides){
   scallop(k,f,{start:d*.496,end:d*.318,sink:.011,rake:2.634,ht:.938,flare:1.132,stamp:FOLIO.feather,accent:trim});
  }
 }
 ends(k);
 const root=[0,H+.011*L,0];
 const cabin=deckhouse(k,add(root,[0,.047*L,0]),L*.048,B*.263,L*.082,{roof:paint,cap:.246,skirt:1.1,windows:17});
 const helm=deckhouse(k,add(cabin,[.012*L,-.012*L,0]),L*.073,B*.227,.064*L,{roof:trim,cap:.39,windows:15});
 const peak=add(helm,[-.029*L,.157*L,0]);
 stepMast(k,helm,peak,.263,{low:true});
 pennon(k,peak,.316*L,.04*L);
 pennon(k,mix(peak,helm,.317),.211*L,.019*L);
 for(const f of sides){
  const bed=deck(-.028,.723*f,.94*A);
  b.tube(deck(0,.657*f),bed,1.562*A,paint,LACQUER,11);
  const lid=stack(k,bed,.183*L,.0169*L,.197,{color:0x172438});
  const link=[bed,add(bed,[0,L*.091,.013*B*f]),add(helm,[0,-.117*L,.061*B*f]),helm];
  blade(b,link,.267*A,gold,GOLD,22,7,.144*A);
  stay(k,peak,lid,.042,.29);
  if(mid){
   const pipes=[add(lid,[.561*A,-1.382*A,0]),add(bed,[-.159*A,5.723*A,.136*f]),add(bed,[1.117*A,1.881*A,.374*A*f]),deck(.03,.699*f,.359*A)];
   blade(b,pipes,.143*A,gold,GOLD,22,6,.114*A);
   const view=add(helm,[.022*L,-.037*L,.234*B*f]);
   lantern(b,view,.313*A,gold,glow,near);
  }
  const pod=deck(.04,.581*f,1.891*A);
  b.tube(deck(0,.62*f),pod,.926*A,trim,LACQUER,13,.757*A);
  const grate=add(pod,[0,.016*L,0]);
  b.tube(pod,grate,.761*A,gold,GOLD,12,.646*A);
  b.oval(...grate,.499*A,.507*A,.511*A,light,BIOLUM,10,6);
  const arm=[deck(.012,.741*f),add(deck(.026,.811*f),[0,.147*L,0]),add(helm,[0,-.054*L,.134*B*f])];
  blade(b,arm,.594*A,trim,LACQUER,18,9,.213*A);
  if(mid)for(const d of sides)blade(b,arm.map(p=>add(p,[d*.424*A,0,.287*A*f])),.091*A,gold,GOLD,21,6,.057*A);
 }
 for(const d of sides){
  const q=axle(s,d);
  tumbler(k,q);
  buttress(k,q);
  for(const f of sides)rail(k,q,f);
 }
 return k.finish();
}
function lathe(p,r){
 return (u,t,y)=>add(p,[t*r*Math.cos(TAU*u),r*y,t*r*Math.sin(TAU*u)]);
}
function tumbler(k,{origin:p,r,d}){
 const {b,paint,pale,trim,light,glow,gold,dark,A,B,L,near,mid}=k;
 const n=near?72:mid?48:24;
 const point=lathe(p,r);
 const belt=(q,y,radius,height,c,m,w=radius,mesh=b)=>{
  const shell=(t,u)=>q(t,lerp(radius,w,u),y+height*u);
  surface(mesh,n,2,shell,c,m,{wrapU:true,fixed:true});
 };
 // Fixed flanged bearing and its bowl.
 const bowl=(u,t)=>point(u,.517+.591*Math.pow(t,.728),-.301+.224*t);
 surface(b,n,mid?11:5,bowl,(u,t)=>blend(dark,trim,.361+.233*wave(t)),LACQUER,{wrapU:true});
 belt(point,-.087,1.104,.131,paint,LACQUER,1.081);
 for(const [t,y,z] of [[.992,-.134,.013],[1.101,-.08,.023],[1.1,.009,.011],[1.08,.048,.018]]){
  welt(b,n,u=>point(u,t,y),r*z,gold,GOLD,7);
 }
 const flange=(u,t)=>point(u,lerp(.956,1.089,t),.043+.034*wave(t));
 surface(b,n,6,flange,(u,t)=>blend(paint,gold,.079+.281*wave(t)),LACQUER,{wrapU:true});
 welt(b,n,u=>flange(u,0),.173*A,gold,GOLD,6);
 for(let j=0;j<(near?48:mid?24:8);j++){
  const t=j/(near?48:mid?24:8);
  const peg=flange(t,.467);
  b.tube(peg,add(peg,[0,.117*A,0]),.111*A,gold,GOLD,6,.142*A);
  if(j%(near?6:mid?3:1)===0){
   const x=point(t,1.084,-.023);
   const y=point(t,1.092,.063);
   b.tube(x,y,.247*A,gold,GOLD,8,.193*A);
   if(mid)lantern(b,y,.147*A,gold,glow,near);
  }
 }
 // Flywheel: most of the mass is in the bronze rim, with milled grooves.
 const rotor=new Forge(781,k.lod);
 const local=lathe([0,0,0],r);
 const face=(u,t)=>local(u,.189+.773*t,.077+.029*wave(t)+.068*(1-t)**3);
 const sheen=(u,t)=>blend(0x251c37,0xb55624,.181+.458*wave(t)+.087*Math.cos(t*41));
 surface(rotor,n,mid?18:9,face,sheen,BRUSHED,{wrapU:true,fixed:true});
 belt(local,-.13,.973,.211,dark,IRON,.961,rotor);
 for(const w of [.078,.223,.741,.904,.971,.997]){
  welt(rotor,n,u=>face(u,w),(.004+.006*w)*r,gold,GOLD,mid?6:4);
 }
 const leaf=(u,t)=>add(face(d*(u*.229+.121*t*(1-u)),.104+.737*u),[0,.082*A,0]);
 for(let j=0;j<6;j++){
  const vanish=(u,t)=>{
   const a=leaf(u,t),c=Math.cos(j*PI/3),s=Math.sin(j*PI/3);
   return [c*a[0]-s*a[2],a[1],s*a[0]+c*a[2]];
  };
  surface(rotor,mid?22:11,4,vanish,(u,t)=>blend(trim,dark,.611+.37*t),BRUSHED);
  welt(rotor,mid?24:12,t=>vanish(t,0),t=>wave(t)*.131*A,gold,GOLD,5);
  if(near)welt(rotor,24,t=>vanish(t,1),t=>wave(t)*.074*A,gold,GOLD,5);
  if(mid){
   const arc=(u,t)=>add(face(d*(j/6+.114*u),.843+.044*t*wave(u)),[0,.191*A,0]);
   surface(rotor,18,5,arc,(u,t)=>blend(gold,0xcc652c,.657*t),GOLD);
  }
 }
 for(let j=0;j<3;j++){
  const start=j/3;
  const tail=t=>add(face(start+.162*t,.813),[0,.171*A,0]);
  welt(rotor,22,tail,t=>A*(.027+.081*wave(t)),light,BIOLUM,6);
 }
 k.moving(rotor,p,{type:'rotorMass',d});
 // The hub stays fixed. The upper oil cap can be removed without unshipping the wheel.
 const ax=y=>add(p,[0,r*y,0]);
 b.tube(ax(-.332),ax(.197),.188*r,dark,IRON,mid?23:10,.206*r);
 for(const [h,w,t] of [[.137,.237,.031],[.161,.223,.037],[.188,.199,.088],[.274,.21,.018],[.304,.126,.03]]){
  b.tube(ax(h),ax(h+t),w*r,h===.188?paint:gold,h===.188?LACQUER:GOLD,mid?33:14,r*w*(h===.188?.73:.947));
 }
 const veil=(u,t)=>point(u,.011+.207*(1-smooth(.168+.891*t)),.289+.149*t);
 surface(b,mid?32:16,9,veil,(u,t)=>blend(trim,paint,.121+.341*wave(t)),LACQUER,{wrapU:true});
 for(const t of [.151,.483,.769])welt(b,28,u=>veil(u,t),.131*A,gold,GOLD,6);
 if(mid)for(let j=0;j<12;j++){
  const a=j/12;
  welt(b,9,t=>veil(a,t),.061*A,gold,GOLD,5);
  b.oval(...point(a,.195,.228),.161*A,.183*A,.161*A,glow,LAMP,7,4);
 }
 b.tube(ax(.396),ax(.486),.05*r,gold,GOLD,mid?13:7,.032*r);
 lantern(b,ax(.489),.251*A,gold,glow,near);
}

function rail(k,{origin:p,r,d},f){
 const {b,A,B,L,H,near,mid,trim,paint,pale,gold,dark,light,deck,rim,outfit}=k;
 const at=lathe(p,r),n=near?61:mid?44:26;
 // Fore and after shoulders grow out of a shared waist. They pass through
 // the beam station of each rotor and taper around both brake drums.
 const foot=deck(0,.971*f,.059*A);
 const end=deck(.491*d,.321*f,.137*A);
 const tip=add(end,[d*(d>0?.084:.041)*L,L*(d>0?.041:.044),d>0?-end[2]:B*.041*f]);
 const upper=[foot,add(deck(.026*d,.954*f),[0,.097*L,.711*A*f]),
  add(p,[-.367*r*d,.397*r,f*r*1.696]),add(p,[.619*r*d,.013*r,f*r*1.203]),
  add(end,[-.023*L*d,.003*L,f*.493*B]),tip];
 const lower=[foot,rim(.077*d,f),add(rim(.289*d,f),[0,.766*A,.226*B*f]),
  add(rim(.364*d,f),[0,.113*A,.169*B*f]),rim(.481*d,f),tip];
 const arc=(u,t,q=0)=>add(mix(bezier(lower,u),bezier(upper,u),t),[0,.47*A*wave(u)*wave(t),f*(q+1.032*A*wave(u)*wave(t))]);
 surface(b,n,mid?14:7,arc,(u,t)=>blend(0x03364b,trim,.293+.58*wave(t)),LACQUER,{stamp:k.motif||FOLIO.branch});
 for(const t of [0,1])welt(b,n,u=>arc(u,t,.021*A),u=>A*(.131+.145*wave(u)),gold,GOLD,7);
 const curl=(u,t)=>arc(.547+.423*u,.31+.586*u-.729*wave(u)*(.55-t),.053*A);
 surface(b,mid?27:14,7,curl,(u,t)=>blend(trim,pale,.769*wave(t)),IVORY,{stamp:FOLIO.lashed});
 if(near)for(const t of [0,1])welt(b,21,u=>curl(u,t),u=>.091*A*wave(u),gold,GOLD,6);
 const fairing=t=>at(f*(d>0?.5*(1-t):.5*t),1.064,-.071);
 for(const a of [.134,.278,.487,.711,.836]){
  const base=rim(lerp(.083,.436,a)*d,f);
  const pad=fairing(a);
  const leg=[base,add(base,[0,.63*A,f*A*1.448]),mix(base,pad,.711),pad];
  blade(b,leg,.449*A,paint,LACQUER,13,7,.391*A);
  if(mid)blade(b,leg.map(p=>add(p,[0,.347*A,f*.203*A])),.109*A,gold,GOLD,13,6,.116*A);
 }
 // A brass calliper turns inboard, on a spindle carried by the outer rib.
 const hinge=add(p,[0,.083*r,1.071*r*f]);

 b.tube(add(hinge,[0,-.119*r,0]),hinge,.316*A,paint,LACQUER,10,.418*A);
 const pad=new Forge(663,k.lod);
 const toe=t=>[r*t,.041*r,-f*(.055+(.153-t*t*.7))*r];
 const heel=t=>[r*t,.017*r,0];
 const shoe=(t,u)=>mix(heel(lerp(-.213,.213,t)),toe(lerp(-.163,.163,t)),u);
 surface(pad,19,7,shoe,(t,u)=>blend(dark,trim,.364+.514*wave(t)),LACQUER,{stamp:FOLIO.wings});
 for(const t of [0,1])welt(pad,21,u=>shoe(u,t),.136*A,gold,GOLD,6);
 for(const g of sides)pad.tube(heel(g*.166),toe(g*.129),.294*A,gold,GOLD,8,.247*A);
 b.tube(add(hinge,[-.232*r,0,0]),add(hinge,[.232*r,0,0]),.347*A,gold,GOLD,9);
 k.moving(pad,hinge,{type:'pawl',d,f});
}
function buttress(k,q){
 const {origin:p,d,r}=q;
 const {b,deck,H,B,L,A,near,mid,paint,dark,trim,pale,gold,light,glow,section,skin}=k;
 const end=deck(.491*d,0,.137*A);
 const stem=add(end,[d*(d>0?.084:.041)*L,L*(d>0?.041:.044),0]);
 const P=lathe(p,r);
 // The broad outer fairing grows into the wheel bearing just below
 // the running surface. The forward edges meet on a central cutwater.
 for(const f of sides){
  const flare=[deck(.316*d,.99*f),add(deck(.431*d,.88*f),[0,.699*A,1.417*A*f]),add(deck(.489*d,.542*f),[0,.314*A,.71*A*f]),add(stem,[0,0,d>0?0:1.343*f*A])];
  const heel=[section(.321*d,f,.974),section(.434*d,f,.774,.211),section(.491*d,f,.279,.147),stem];
  const beak=(u,t)=>add(mix(bezier(heel,u),bezier(flare,u),t),[0,0,.831*f*A*wave(t)*wave(u)]);
  surface(b,mid?32:17,12,beak,(u,t)=>blend(paint,trim,.72*wave(t)+.17*t),LACQUER,{stamp:FOLIO.lashed});
  for(const t of [0,1])welt(b,31,u=>beak(u,t),u=>A*(.1+.097*wave(u)),gold,GOLD,6);
  const crown=(u,t)=>{
   const p=beak(u,1);
   return [p[0],p[1]+(.733-.31*t)*wave(u)*A,t*p[2]];
  };
  surface(b,31,10,crown,(u,t)=>blend(0x1b2031,paint,.334+.431*t),LACQUER);
  welt(b,26,t=>crown(t,.623),.096*A,gold,GOLD,6);
  const outer=t=>P(f*(d>0?.5*(1-t):.5*t),1.094,-.055);
  const web=(u,t)=>{
   const v=outer(u);
   const old=deck(lerp(.054,.469,u)*d,.897*f);
   return add(mix(old,v,t),[0,.887*A*wave(t),1.323*A*wave(u)*wave(t)*f]);
  };
  surface(b,31,7,web,(u,t)=>blend(dark,trim,.461*t),LACQUER,{stamp:FOLIO.wings});
  for(const t of [.211,.744])welt(b,28,u=>web(u,t),.091*A,gold,GOLD,6);
  if(mid)for(let i=0;i<8;i++){
   const p=outer((i+.314)/8);
   b.oval(...p,.133*A,.142*A,.133*A,gold,GOLD,6,5);
   if(near&&i%3===0)lantern(b,add(p,[0,.081*A,.094*A*f]),.181*A,gold,glow,near);
  }
 }
 const fin=deck(.46*d,0,1.371*A);
 const piece=[skin(.463*d,0,1.81),add(fin,[.069*d*L,-1.517*A,0]),stem];
 blade(b,piece,.63*A,gold,GOLD,24,7,.181*A);
 if(d>0){
  const spear=add(stem,[.037*L,.829*A,0]);
  for(const f of sides){
   const line=[deck(.448,.986*f),add(deck(.498,.411*f),[0,1.619*A,.613*A*f]),add(spear,[-.033*L,.614*A,.479*A*f]),spear];
   const waist=[line[0],deck(.489,.117*f),add(stem,[0,-.799*A,.181*f*A]),spear];
   const emblem=(u,t)=>add(mix(bezier(waist,u),bezier(line,u),t),[0,0,.391*A*f*wave(u)*wave(t)]);
   surface(b,21,10,emblem,(u,t)=>blend(trim,dark,.058+.391*wave(u)),LACQUER,{stamp:FOLIO.ginkgo});
   for(const a of [line,waist])blade(b,a,.169*A,gold,GOLD,17,7,.091*A);
  }
  b.oval(...add(stem,[0,.587*A,0]),.39*A,.492*A,.391*A,light,BIOLUM,13,9);
 }else{
  const out=add(fin,[-.047*L,2.114*A,0]);
  b.tube(deck(-.453,0,0),out,.262*A,paint,LACQUER,9,.147*A);
  lantern(b,out,.396*A,gold,glow,near);
 }
}
