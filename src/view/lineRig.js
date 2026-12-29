import {tailLoft} from './shipOrigins.js';
import {heronRig,vigilRig} from './scouts.js';
import {belayingPins,cargoMast,foreAndAft} from './windRig.js';
import {crownRig,regentRig} from './royal.js';
import { TAU,PI,clamp,lerp,smooth } from '../math.js';
import { Forge,add,sub,mix,unit,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM } from './forge.js';
import { bezier,path,surface,vec,bone,sun,night } from './sculpt.js';
import { samples,band,welt,thread,blade } from './scrollwork.js';
import { FOLIO } from './inlay.js';
import { capstan,lantern,deckRail,deckhouse,crownGallery,stack,porthole,grate } from './deckwork.js';
import { pennon,stepMast,seasail,stay,pennantStaff } from './sailmaker.js';
import { doghouse,spareStores } from './workingFinish.js';
import {recoveryWinch} from './workboatGear.js';
const wave=t=>Math.max(0,Math.sin(PI*t));

export function lineRig(k){
 const {type}=k;
 if(type==='vigil')vigilRig(k);
 if(type==='heron')heronRig(k);
 if(type==='crown')crownRig(k);
 if(type==='regent')regentRig(k);
 if(type==='kite')iris(k);
 if(type==='swift')swallow(k);
 if(type==='freight')barge(k);
 if(type==='clipper')courier(k);
}
function iris(k){
 const {b,L,B,H,A,C,near,mid,deck,gold,paint,dark,trim,light,pale,canvas,vane,outfit,flags}=k;
 const rise=(outfit.drive===3?1.214:1)*(.972+outfit.livery.fin*.028);
 // The wheelhouse is half recessed beneath the aft ventilation duct.
 const cabin=C.working?doghouse(k,-.374,.087,.315,.048):deckhouse(k,deck(-.382,0,.281*A),L*.086,B*.391,L*.066,{cap:.421,windows:16,skirt:1.137});
 pennantStaff(k,cabin,add(cabin,[-.014*L,.042*L,0]),.115);
 if(C.working){
  doghouse(k,-.149,.058,.259,.037,true);
  spareStores(k,.04,.375,.961);
  spareStores(k,-.328,-.733,.741);
 }else{
 const bridge=deckhouse(k,deck(-.131,0,.119),L*.066,B*.349,L*.066,{cap:.289,windows:14,skirt:.703});
 deckhouse(k,add(bridge,[0,-.071,0]),L*.047,B*.239,L*.034,{cap:.224,windows:11,lanterns:false});
 }
 const flank=deck(-.249,0,.361);
 if(k.sailOnly)belayingPins(k,-.249);
 else{
  deckhouse(k,flank,L*.083,B*.354,L*.038,{cap:.297,windows:11,skirt:.729});
  const stacks=[];
  for(let i=0;i<2;i++){
   const u=-.211-i*.064,p=deck(u,0,1.33*A);
   stacks.push(stack(k,p,L*(.122-.006*i),A*1.119,.313,{color:dark}));
  }
 }
 for(const f of [-1,1]){
  if(!k.sailOnly){
   const q=add(flank,[0,A*.431,B*.281*f]);
   const rise=add(q,[-.031*L,L*.102,.051*B*f]);
   const pipe=[q,add(q,[-.033*L,.072,.157*B*f]),add(rise,[-.027*L,.384,0]),rise];
   blade(b,pipe,.41*A,gold,GOLD,15,7,.187*A);
   b.line(rise,add(rise,[0,0,-f*B*.263]),.188*A,gold,GOLD);
  }
  if(mid){
   const vent=deck(-.028,f*.241);
   if(!C.working)deckhouse(k,vent,L*.051,B*.116,L*.027,{cap:.291,windows:9,lanterns:false,roof:paint});
   const a=deck(-.021,.619*f),d=deck(.039,.618*f);
   b.tube(a,add(a,[0,1.214*A,.1*f]),.078*A,gold,GOLD,7);
   lantern(b,add(a,[0,1.309*A,.091*f]),.231*A,gold,f>0?0x17e9af:0xff452a,near);
  }
 }
 const pitch=outfit.drive===3?.122:.106;
 // A pair of pressure spars, like two wind-bent gingko leaves.
 const wing=(x,y,z=0)=>[L*x,H+y*rise*L,z*B];
 const postA=deck(-.071,0),postB=deck(.195,0);
 const a=wing(-.095,.441),d=wing(.169,.332);
 const aStep=stepMast(k,postA,a,.434,{stay:-.067,flag:.203});
 const dStep=stepMast(k,postB,d,.355,{stay:.193,flag:.137});
 if(k.sailOnly)sideCanvas(k,aStep(.904));
 const mk=(x0,y0,x1,y1,w,h,f,j)=>{
  const tip=wing(x0,y0,-.18*f),clew=wing(x0+w*.523,y0-h,.18*f),nose=wing(x1,y1,.019*f);
  const crest=[tip,wing(x0+w*.124,y0+.079,-.083*f),wing(x0+w*.604,y0+.165,.027*f),wing(x1-w*.182,y1+.167,.06*f),nose];
  const after=[tip,wing(x0+w*.123,y0-.011,-.023*f),wing(x0+w*.463,y0-.046,.127*f),clew];
  const lower=[clew,wing(x0+w*.619,y0-.091,.111*f),wing(x1-w*.226,y1+.052,.043*f),nose];
  const mast=j?dStep:aStep,pin=mast(.757);
  const s=seasail(k,{crest,after,forward:lower,knee:.506,bulge:B*(j?.281:.362),side:f,phase:j*.716,
    pin,style:'iris',patched:!j,slide:sub(mast(.634),pin),sweep:k.sailOnly&&j?.202:undefined,
    spar:(cloth,upper)=>blade(cloth,[[0,0,0],upper(.441),upper(.13),upper(0)],j?.216*A:.276*A,gold,GOLD,mid?16:8,6,.052*A),
    splay:j?-.197:.243,weight:j?.129:.173,stamp:C.motif||FOLIO.bouquet,
    color:(u,t)=>{
     let hue=blend(canvas,0xffd59c,.151+.176*t);
     const pigment=clamp(smooth((.467-u+.035*wave(t))*5.771)+.351*smooth((t-.838)*6));
     return blend(hue,blend(0x0fbeda,vane,.78-.739*t),pigment);
    },
    darts:[.307,.742]
  });
  s.brace(mast(.988),s.loft(.271),.043,.513,true);
  s.brace(mast(.977),nose,.041,.347);
  s.brace(j?deck(.058,.615*f):deck(-.214,.734*f),clew,.047,.487);
  const brace=deck(x1-.063,.323*f);
  s.tie(brace,nose,lines=>lines.tube(brace,nose,.166*A,trim,LACQUER,8,.097*A));
  if(mid)for(const f of [-1,1]){
   s.brace(deck(x1+.004,f*.671),nose,.044,.226);
   s.brace(deck((x0+x1)*.5-.038,f*.761),clew,.041,.297);
  }
  return s;
 };
 const big=mk(-.528,.314,.143,.085,.671,.163,-1,0);
 const small=mk(-.158,.228,.414,.061,.572,.191,1,1);
 stay(k,a,d,.054,.537,true);
 for(const f of [-1,1]){
  const end=deck(.496,.671*f);
  stay(k,dStep(.924),end,.063,.333);
  if(near)stay(k,aStep(.864),deck(-.485,f*.771),.061,.434);
 }
}


// A sliding studding-sail yard. The whole outfit is mirrored across the
// mast when the wind changes tack. Keep the foot above the cabin roof.
function sideCanvas(k,pin){
 const {L,A,canvas,vane,gold,mid}=k;
 const b=new Forge('studding sail',k.lod),cols=mid?8:4,rows=mid?5:3;
 const point=(u,v)=>[
  L*(-.068*u+.055*v+.048*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),
  L*(-.031*u-(.226-.068*u)*v),
  L*(.34*u+(.064-.086*u)*v)
 ];
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const u=i/cols,w=(i+1)/cols,v=j/rows,h=(j+1)/rows;
  b.quad(point(u,v),point(w,v),point(w,h),point(u,h),
   i===cols-1||j===rows-1?vane:canvas,CLOTH);
 }
 b.tube(point(0,0),point(1,0),.17*A,0x764227,WOOD,6,.091*A);
 b.tube(point(0,1),point(1,1),.072*A,gold,GOLD,5);
 b.tube(point(0,0),point(0,1),.052*A,0x553924,CORD,4);
 k.moving(b,pin,{type:'sideCanvas'}).visible=false;
}

function swallow(k){
 const {A,L,B,H,gold,light,pale,dark,trim,paint,b,near,mid,deck,rim,skin,section,outfit,n,moving}=k;
 const blue=k.plain?0x14358e:trim;
 if(k.sailOnly){
  if(k.C.working){
   const roof=doghouse(k,-.299,.102,.339,.063);
   pennantStaff(k,roof,add(roof,[-L*.017,.048*L,0]),.101);
   spareStores(k,.104,0,1.18);
   if(k.s.mount===1)recoveryWinch(k);
   foreAndAft(k);
   return;
  }
  deckhouse(k,deck(.126,0,.029*L),L*.096,B*.357,.083*L,{windows:13,cap:.414,roof:blue});
  const cabin=deckhouse(k,deck(-.276),L*.116,B*.369,L*.059,{windows:12,glassRoof:true,cap:1.21,roof:0x237688});
  pennantStaff(k,cabin,add(cabin,[-L*.026,.048*L,0]),.147);
  foreAndAft(k);
  return;
 }
 const wheelBase=L*.012,r=L*.103,z=B*.654,y=H*.771,hub=[wheelBase,y,0];
 const side=f=>add(hub,[0,0,z*f]);
 // A single pressure spine links the twin wheels. The wheelhouse grows directly
 // out of the gearbox and its fender is the root of the paired aft foils.
 const axle=add(hub,[0,0,0]);
 b.tube(add(axle,[0,0,-B*.73]),add(axle,[0,0,B*.73]),r*.113,dark,IRON,11);
 const peak=deckhouse(k,deck(.126,0,.029*L),L*.096,B*.357,.083*L,{windows:13,cap:.414,roof:blue});
 deckhouse(k,deck(-.049,0,.11),L*.129,B*.453,.087*L,{windows:14,cap:.437,roof:blue});
 stack(k,deck(-.076,0,2.641*A),L*.127,.961*A,.362,{color:trim});
 // The aft chart room fits below the split tail.
 const cabin=deckhouse(k,deck(-.276),L*.116,B*.369,L*.059,{windows:12,glassRoof:true,cap:1.21,roof:0x237688});
 const p=deck(.249);
 const staff=stepMast(k,p,add(p,[-.013*L,L*.198,0]),.309,{stay:.24,flag:.219,low:true});
 stay(k,staff(.921),deck(.476),.043,.216);
 stay(k,staff(.671),peak,.041,.023);
 pennantStaff(k,cabin,add(cabin,[-L*.026,.048*L,0]),.147);
 for(const f of [-1,1]){
  const wheel=new Forge('lark',k.lod),w=B*.101;
  const polar=(a,d,o=0)=>[Math.cos(a)*r*d,Math.sin(a)*r*d,o*f];
  const inner=add(side(f),[0,0,-w*f]);
  const capStart=add(side(f),[0,0,w*f]);
  b.tube(inner,add(inner,[0,0,-B*.178*f]),r*.421,paint,LACQUER,n,r*.719);
  for(const [z0,r0,hue,pipe] of [[-w,.954,dark,.044],[w,.961,blue,.051],[w+.056,.948,gold,.028],[w*.871,.838,gold,.022],[w*1.17,.296,gold,.029]]){
   welt(wheel,near?42:mid?27:16,t=>polar(TAU*t,r0,z0),r*pipe,hue,hue===gold?GOLD:LACQUER,6);
  }
  const vanes=mid?18:12;
  for(let j=0;j<vanes;j++){
   const a=TAU*j/vanes,h=TAU/vanes;
   // Paddles fold into the rim. The outboard spoke is the actual control rod.
   const bladeAt=(t,u)=>polar(a+.13*(1-u),.831+.236*u,w*(2*t-1));
   surface(wheel,mid?5:2,mid?4:2,bladeAt,(t,u)=>blend(blue,0x688593,.829*u),IRON);
   wheel.tube(polar(a,.993,w),polar(a,.998,-w),.067*A,gold,GOLD,5);
   wheel.tube(polar(a-.093,.188,w),polar(a,.961,w),r*.039,gold,GOLD,6,r*.017);
   if(near){
    wheel.tube(polar(a+.272,.192,-w),polar(a,.95,-w),r*.032,dark,IRON,5,r*.018);
    const tooth=polar(a,.843,w);
    wheel.oval(...tooth,.094,.094,.081,pale,GOLD,7,5);
    thread(wheel,[polar(a,.714,w),polar(a+h*.38,1,w),polar(a+h*.77,.677,w)],.078*A,gold,GOLD,true);
   }
  }
  const mid0=[0,0,w*1.017*f],mid1=[0,0,w*1.551*f];
  wheel.tube([0,0,-w*f],mid0,r*.248,blue,LACQUER,n);
  wheel.tube(mid0,mid1,r*.249,gold,GOLD,n,r*.148);
  wheel.oval(...mid1,.077*r,.077*r,r*.057,light,BIOLUM,11,6);
  moving(wheel,side(f),{type:'differential',r,side:f});
  // The wheel shroud becomes a swallow tail. A gently raked brow hides the exposed spokes.
  const arch=(t,u,o=0)=>{
   const a=PI*(.064+.881*t);
   const rr=r*(1.082+.233*u);
   const z0=z+w*(1.31-.17*u)+.117*A*wave(t);
   return [wheelBase+Math.cos(a)*rr,y+Math.sin(a)*rr,f*(z0+o)];
  };
  const shoulder=(t,v)=>{
   const p=arch(t,1),a=PI*(.064+.881*t);
   const root=deck(.013+.165*Math.cos(a),f*.832);
   const pt=mix(p,root,v);
   return add(pt,[0,r*.166*wave(v),f*.211*A*wave(v)]);
  };
  const nn=near?39:mid?29:17;
  surface(b,nn,6,arch,(s,t)=>blend(blue,trim,.48*t),LACQUER,{stamp:FOLIO.wings});
  surface(b,nn,9,shoulder,(s,t)=>blend(blue,paint,t**2),IVORY,{stamp:FOLIO.veil});
  for(const u of [0,.772,1])welt(b,nn,t=>arch(t,u),u===0?.146*A:.082*A,gold,GOLD,6);
  if(near)for(let i=1;i<16;i++){
   const p=arch(i/16,.391,.069);
   b.oval(...p,.077*A,.094*A,.118*A,gold,GOLD,6,4);
  }
  for(const j of [0,1]){
   const start=arch(j,.5);
   const end=rim(j?-.412:.351,f,.083*A);
   const crest=[arch(j?.841:.183,1),add(start,[(j?-1:1)*.027*L,1.53,-.45*f]),add(end,[j?L*.129:-L*.091,.251,.71*f]),end];
   const lower=[arch(j?.841:.183,0),add(start,[(j?-1:1)*.031*L,.12,0]),add(end,[j?L*.125:-L*.087,-.572,.616*f]),end];
   const fold=(u,t)=>add(mix(bezier(crest,u),bezier(lower,u),t),[0,0,.211*f*wave(u)*wave(t)]);
   surface(b,22,6,fold,blue,LACQUER,{stamp:FOLIO.branch});
   for(const v of [0,1])welt(b,22,t=>fold(t,v),t=>A*(.073+.141*wave(t)),gold,GOLD,6);
  }
  const [rise,archLift,notch,shorten]=tailLoft(k.v)??[1,0,.055,.037];
  const high=(outfit.drive===3?1.18:1)*(.81+.19*outfit.livery.fin);
  // The fork shares one shoulder seat. The split is cut out of the sheet itself.
  const foot=deck(-.177,.219*f);
  const root=arch(.696,.821),foil=new Forge('swallow',k.lod);
  const spine=(u,t)=>{
   const gap=smooth((u-.449)*1.81);
   const y0=lerp(root[1],H+L*.204*high*rise,smooth(u*1.11))+L*archLift*wave(u);
   const h=L*(.057*wave(u)**.741+.005*(1-u)+notch*gap);
   const z=lerp(root[2],B*f*.831,u**.74);
   return [lerp(root[0],-.562*L,u),y0+t*h,z+f*wave(u)*(.23+B*.117*wave(Math.abs(t)))];
  };
  for(const q of [-1,1]){
   const point=(u,t)=>{
    const split=smooth((u-.515)*1.963);
    const d=lerp(t,1,split);
    const p=spine(u,q*d);
    p[0]+=(q<0?shorten:0)*L*split;
    return sub(p,root);
   };
   surface(foil,mid?26:16,mid?9:5,point,(u,t)=>shade(blue,.619+.383*t+.161*wave(u)),LACQUER,
     {stamp:q>0?FOLIO.branch:0,remap:(u,v)=>[1-u,1-v]});
   for(const t of [0,1])welt(foil,mid?26:12,u=>point(u,t),u=>A*(.052+.149*wave(u)),gold,GOLD,5);
   if(near)welt(foil,23,u=>point(u,.813),u=>A*.052*wave(u),pale,GOLD,4);
  }
  moving(foil,root,{type:'canvas',style:'swallow',splay:.161,tack:f,phase:.211,ripple:.014});
  blade(b,[foot,add(foot,[-.027*L,.067*L,.16*B*f]),root],.51*A,gold,GOLD,13,7,.209*A);
  if(mid)lantern(b,add(foot,[0,A*1.81,.26*f]),.226*A,gold,light,near);
 }
}


function barge(k){
 const {A,L,B,H,deck,rim,near,mid,b,trim,paint,pale,gold,dark,light,n,outfit,moving}=k;
 const gallery=deck(-.369,0,.476*A);
 const roof=k.freightRoof??(k.C.working?doghouse(k,-.359,.103,.381,.054):deckhouse(k,gallery,L*.111,B*.451,L*.072,{glassRoof:true,cap:1.217,roof:0x246669,windows:22,skirt:1.369}));
 const peak=k.C.working?roof:deckhouse(k,add(roof,[0,-.953*A,0]),L*.049,B*.212,L*.038,{cap:.47,windows:12});
 // A walking freight helm sits on this roof. Leave headroom even for
 // the long forked pennant hanging slack, and let the tip clear the mast.
 const raised=!!k.freightRoof;
 pennantStaff(k,peak,add(peak,[-.019*L,L*(raised ? .15 : .069),0]),raised ? .18 : .21,.22);
 if(k.C.working){
  if(!k.freightRoof){
   spareStores(k,-.211,-.34,1.25);
   spareStores(k,-.211,.411,1.19);
  }
 }else deckhouse(k,deck(-.216),L*.076,B*.39,L*.083,{windows:16,cap:.532,roof:0x173a36});
 const chimney=k.sailOnly?null:stack(k,deck(-.236,0,L*.062),L*.148,A*1.417,.212,{color:0x274240});
 for(const f of [-1,1]){
  if(chimney){
   const vent=deck(-.178,f*.262,.032*L);
   const end=add(vent,[-.038*L,L*.106,.09*B*f]);
   blade(b,[vent,add(vent,[.018*L,L*.074,.073*B*f]),end],.332*A,gold,GOLD,15,6,.131*A);
   b.line(end,chimney,.119*A,gold,GOLD);
  }
  const p=deck(-.448,.797*f);
  const q=add(p,[1.7,L*.043,0]);
  b.tube(p,q,.171*A,gold,GOLD,7);
  lantern(b,q,.358*A,gold,0xffca63,near);
 }
 // The after drum has one sacrificial float on the ramp, a pressure line,
 // and another already being charged beside it.
 for(const f of [-1,1]){
  const tub=new Forge('cask',k.lod);
  const at=t=>[0,A*t,0];
  tub.tube(at(-1.17),at(1.17),.879*A,0x6f3824,WOOD,10,.928*A);
  for(const t of [-1.02,.0,.842])tub.tube(at(t),at(t+.213),.977*A,gold,GOLD,11);
  tub.tube(at(1.172),at(2.13),.099*A,0x231b27,IRON,7);
  tub.tri(at(2.61),at(1.51),[-1.56*A,2.24*A,0],0xd13a24,VELLUM);
  moving(tub,add(deck(-.481,.422*f),[0,1.317*A,0]),{type:'release',side:f,length:L});
 }
 const total=outfit.armor===2?.234:.195;
 for(let j=0;j<2;j++){
  const x=-.098+j*.231,dx=x+.117;
  const freight=(u,t)=>{
   const p=deck(dx+(u-.5)*total,(t*2-1)*.727);
   const lift=L*(.037+.012*wave(u)+.014*Math.pow(wave(t),.533))*(1-.134*(1-wave(u*3)**.76));
   return add(p,[0,lift+L*.005*Math.sin(9*PI*t)*wave(t),0]);
  };
  const vertical=(u,v,f)=>{
   const p=freight(u,f>0?1:0),q=deck(p[0]/L,f*.71);
   return add(mix(p,q,v),[0,0,A*f*wave(v)*wave(u)*.392]);
  };
  surface(b,mid?26:11,12,freight,(u,t)=>blend(paint,trim,.391+.299*wave(u*3)),VELLUM,{stamp:FOLIO.banner});
  for(const f of [-1,1]){
   surface(b,mid?26:11,7,(u,v)=>vertical(u,v,f),(s,t)=>shade(trim,.67+.226*wave(9*s+.1*t)),VELLUM);
   const bow=(u,v)=>{
    const p=freight(f>0?1:0,u);return mix(p,deck(p[0]/L,(2*u-1)*.732),v);
   };
   surface(b,9,4,bow,trim,VELLUM,{stamp:FOLIO.wings});
   for(let i=0;i<5;i++){
    const u=i/4;
    const foot=deck(dx+(u-.5)*total,.826*f);
    const point=vertical(u,.016,f);
    b.line(foot,point,.087*A,0xe2bd7f,CORD);
    if(near)b.line(foot,vertical(clamp(u+.232),0,f),.048*A,0xc79255,CORD);
   }
   band(b,21,t=>vertical(t,.019,f),.079*A,pale);
   band(b,21,t=>vertical(t,.916,f),.138*A,gold,GOLD,6);
  }
  for(let i=0;i<5;i++)band(b,11,t=>freight(i/4,t),A*(i===0||i===4?.101:.067),gold,GOLD,5);
  jib(k,x,j);
 }
}
function jib(k,x,index){
 const {b,L,B,A,mid,near,n,deck,paint,pale,gold,dark,trim,moving}=k;
 const heel=deck(x,0),q=t=>add(heel,[0,A*t,0]);
 const tip=add(heel,[.139*L,.198*L,index?B*.159:-B*.159]);
 if(k.sailOnly)cargoMast(k,x,index,tip);
 else{
  const arc=[q(3.241),add(q(7.598),[0,0,0]),add(tip,[-L*.09,L*.012,0]),tip];
  const inner=[q(4.184),add(q(6.123),[.51,0,0]),add(tip,[-L*.137,-.013*L,0]),tip];
  b.tube(q(-.379),q(1.79),A*1.399,paint,LACQUER,n,A*1.16);
  b.tube(q(1.49),q(1.829),A*1.227,gold,GOLD,n);
  b.tube(q(1.83),q(4.331),A*.839,dark,IRON,n);
  for(const f of [-1,1]){
   const a=t=>add(bezier(arc,t),[0,0,f*A*(.651-.347*t)]);
   const d=t=>add(bezier(inner,t),[0,0,f*A*(.651-.347*t)]);
   for(const fn of [a,d])welt(b,18,fn,t=>A*lerp(.291,.116,t),gold,GOLD,7);
   for(let i=0;i<8;i++){
    const p=i/8,t=(i+1)/8;
    b.line(a(p),d(t),A*.086,gold,GOLD);
    b.line(a(p),d(p),A*.061,paint,IRON);
   }
   const leg=add(q(1.873),[0,0,f*A*.79]),wheel=add(a(.289),[0,0,f*.369]);
   stay(k,leg,a(.947),.057,.243);
   b.tube(leg,wheel,A*.182,dark,IRON,7);
   const w0=add(wheel,[0,0,.284*f*A]);
   b.tube(wheel,w0,A*.917,trim,LACQUER,n);
   b.arc(w0,[.993*A,0,0],[0,.993*A,0],0,TAU,.137*A,gold,GOLD,18);
   if(mid)for(let i=0;i<6;i++)b.line(w0,add(w0,[.962*A*Math.cos(TAU*i/6),.962*A*Math.sin(TAU*i/6),0]),.092*A,gold,GOLD);
   b.oval(...w0,.418*A,.418*A,.466*A,gold,GOLD,9,6);
  }
 }
 b.oval(...tip,.461*A,.613*A,.491*A,gold,GOLD,9,6);
 const length=L*.061;
 const rope=new Forge('line',k.lod);
 for(const f of [-1,1])rope.line([0,0,f*.281],[0,-length,f*.098],.061*A,0x302235,CORD);
 moving(rope,tip,{type:'hoist',fixed:true,length,index});
 const box=new Forge('basket',k.lod),w=L*.023;
 box.box(0,-2.11*w,0,w*2.31,w*1.414,w*1.933,0xab6332,WOOD);
 for(const f of [-1,1]){
  for(const g of [-1,1]){
   const end=[1.17*f*w,-1.396*w,.979*g*w];
   box.line([0,0,0],end,A*.071,dark,CORD);
   box.line(end,add(end,[0,-1.413*w,0]),A*.124,gold,GOLD);
  }
  box.box(0,-w*(2.11+f*.584),0,w*2.369,.134*A,w*2.014,paint,IRON);
 }
 box.oval(0,0,0,A*.269,A*.359,A*.271,gold,GOLD,7,5);
 moving(box,add(tip,[0,-length,0]),{type:'hoist',length,index});
}
function courier(k){
 const {L,B,A,H,deck,rim,b,near,mid,gold,trim,paint,dark,light,pale,canvas,vane,outfit}=k;
 const aft=deckhouse(k,deck(-.432),L*.057,B*.336,L*.053,{cap:.451,roof:trim});
 pennantStaff(k,aft,add(aft,[-.01*L,L*.061,0]),.157,.181);
 for(let i=0;i<2;i++){
  const p=deck(-.301-i*.057);
  stack(k,p,L*(.127+.011*i),.862*A,.287,{color:0x3a3941});
 }
 deckhouse(k,deck(-.148),L*.049,B*.349,.044*L,{cap:.332,windows:11});
 if(mid)grate(b,deck(.114),L*.093,B*.411,gold,near);
 const height=(outfit.drive===3?1.191:1)*(.89+.11*outfit.livery.fin);
 const anchor=rim(.497,1),bowsprit=add(anchor,[.096*L,L*.047,0]);
 const base=deck(.327);
 b.tube(base,bowsprit,.331*A,gold,GOLD,10,.116*A);
 b.oval(...bowsprit,.234*A,.388*A,.242*A,gold,GOLD,9,6);
 for(const f of [-1,1]){
  stay(k,bowsprit,k.skin(.433,f,1.027),.062,.261);
  stay(k,bowsprit,deck(.328,.846*f),.043,.283);
 }
 let last;
 for(let j=0;j<3;j++){
  const x=-.264+j*.219,ht=(.311+.069*j)*height,u=1-.061*(2-j);
  const foot=deck(x),top=[(x-.023)*L,foot[1]+ht*L,0],side=j%2?-1:1;
  const pole=stepMast(k,foot,top,.398,{flag:.169,wide:.019,stay:x});
  const at=(q,t,v)=>[(x+q*u)*L,foot[1]+ht*L*t,side*v*B];
  const root=at(-.006,.066,.017),tip=at(-.096,.912,.17),nose=at(.229,.173,.079);
  const crest=[tip,at(-.026,1.043,.081),at(.142,.851,.156),at(.227,.391,.059),nose];
  const after=[tip,at(.06,.753,.243),at(-.014,.299,.116),root];
  const fore=[root,at(.081,.354,.156),at(.163,.343,.13),nose];
  const pin=pole(.643);
  const sail=seasail(k,{crest,after,forward:fore,knee:.432,bulge:B*.289,phase:j*1.166,side,splay:.183,
   pin,style:'courier',slide:sub(pole(.524),pin),
   ribs:9,stamp:k.C.motif||FOLIO.veil,weight:.153,darts:[.21,.48,.786],
   color:(u,v)=>blend(vane,canvas,.02+.831*v**4.213+.147*u**5)});
  sail.tie(pole(.882),tip,lines=>lines.tube(pole(.882),tip,.182*A,gold,GOLD,7,.064*A));
  sail.tie(pole(.132),nose,lines=>lines.line(pole(.132),nose,.129*A,gold,GOLD));
  sail.brace(top,tip,.036,.324);sail.brace(top,nose,.044,.579);
  const target=j<2?deck(x+.181):bowsprit;
  sail.brace(target,nose,.057,.184);
  if(last)stay(k,last,top,.078,.71);
  if(j===0)stay(k,top,aft,.063,.311);
  if(j===2)stay(k,top,bowsprit,.066,.312);
  last=top;
 }
}
