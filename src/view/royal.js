import { TAU, PI, lerp, smooth, clamp } from '../math.js';
import { Forge,add,sub,mix,unit,blend,shade,GOLD,WOOD,LAMP,GLASS,IRON,PLANK,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,CABIN } from './forge.js';
import { kit,path,bezier,surface,vec,bone,sun } from './sculpt.js';
import { band,welt,thread,blade } from './scrollwork.js';
import { FOLIO } from './inlay.js';
import { deckhouse,deckRail,crownGallery,capstan,grate,lantern,stack } from './deckwork.js';
import { pennon,stepMast,pennantStaff,seasail,stay } from './sailmaker.js';

const wave=t=>Math.max(0,Math.sin(PI*t));

// A stepped stern. Every cornice has an inner floor and an outer walkway with stanchions.
// Outboard heels of the stair brackets flow down into the topside galleries.
function sterncastle(k,royal){
 const {b,A,L,B,H,near,mid,gold,pale,dark,trim,paint,light,deck,skin,rim,glow}=k;
 const start=royal?-.354:-.367,cx=start*L;
 const radius=L*(royal?.134:.137),depth=B*(royal?.484:.479),height=L*(royal?.042:.047);
 const base=deck(start,0,height*.214);
 let crown=base;
 const floors=royal?3:2;
 for(let j=0;j<floors;j++){
  const side=1-j*.171,half=radius*side,z=depth*side;
  const foot=add(base,[j*.019*L,j*.846*height,0]);
  const l=(t,h,e=0)=>{
   const a=t*TAU;
   const r=1+.083*Math.cos(a*2)+e;
   return add(foot,[half*Math.cos(a)*r,.11*height*Math.cos(a+PI)+height*h,z*Math.sin(a)*r]);
  };
  const ledge=(t,u)=>l(t,lerp(-.351,.047,u),-.209+.347*u**1.712);
  surface(b,near?54:mid?36:18,5,ledge,(t,u)=>blend(dark,paint,u),LACQUER,{wrapU:true});
  for(const h of [0,1])welt(b,mid?41:25,t=>ledge(t,h),.142*A,gold,GOLD,6);
  if(mid)deckRail(b,t=>ledge(t,1),half+z,gold,dark,near,.663*A,near?29:18);
  crown=deckhouse(k,foot,half*.856,z*.843,height,{cap:j===floors-1?.493:.268,windows:22-j*4,roof:trim,skirt:.651});
  if(mid)for(const f of [-1,1])for(const x of [.032,.153,.283,.395]){
   const a=x*f;
   const tip=ledge(a,1);
   const heel=add(ledge(a,0),[0,-height*.312,-.46*A*f]);
   blade(b,[heel,add(tip,[0,-.27,-.441*f]),tip],.227*A,gold,GOLD,9,6,.051*A);
   if(x===.395||x===.032)lantern(b,add(tip,[0,.647*A,0]),.242*A,gold,glow,near);
  }
 }
 for(const f of [-1,1]){
  // A single descending rail is also the covered transfer ramp.
  const from=add(base,[.119*L,1.473*height,.331*f*B]);
  const to=deck(-.076,f*.632);
  const upper=[from,add(from,[.041*L,0,f*.069*B]),add(to,[-.096*L,.214,.077*B*f]),to];
  const lower=[add(base,[.029*L,0,.41*B*f]),deck(-.181,f*.837),to];
  const ramp=(u,t)=>add(mix(bezier(upper,u),bezier(lower,u),t),[0,A*.463*wave(t),.239*A*f*wave(u)]);
  surface(b,mid?29:13,8,ramp,(u,t)=>blend(trim,dark,.324*t),LACQUER,{stamp:FOLIO.branch});
  for(const v of [0,1])welt(b,mid?24:13,t=>ramp(t,v),A*.169,gold,GOLD,6);
  if(mid)for(let j=1;j<9;j++){
   const pt=ramp(j/10,.481);b.oval(...pt,.319*A,.267*A,.253*A,glow,CABIN,7,4);
  }
  const spire=add(base,[-L*.115,L*.019,B*.278*f]);
  const beacon=add(spire,[0,.057*L,0]);
  b.tube(spire,beacon,.157*A,gold,GOLD,7);
  lantern(b,beacon,.471*A,gold,sun,near);
  const p0=add(base,[.066*L,.213,.279*B*f]);
  const q0=deckhouse(k,p0,L*.051,B*.147,height*1.112,{cap:.729,windows:10,glassRoof:true,roof:0xffad4a});
  if(near)lantern(b,q0,.216*A,gold);
 }
 const roof=deckhouse(k,add(crown,[.014*L,-.741*A,0]),.051*L,.211*B,L*.047,{cap:.584,windows:12});
 const p=add(roof,[0,L*(royal?.063:.049),0]);
 pennantStaff(k,roof,p,.17,.229);
 return p;
}

export function crownRig(k){
 const {b,L,B,A,H,near,mid,gold,pale,dark,light,trim,paint,canvas,vane,pennant,outfit,deck,rim,skin,glow,moving}=k;
 const after=sterncastle(k,false);
 const tower=deck(-.231,0,.227*A);
 const peak=crownGallery(k,tower,L*.064,B*.331,L*.057,3);
 const flag=add(peak,[-.018*L,L*.067,0]);
 pennantStaff(k,peak,flag,.241,.204);
 stay(k,after,flag,.041,.327);
 if(mid)for(const f of [-1,1]){
  const vent=deck(-.242,.519*f);
  stack(k,vent,L*.139,.881*A,.166,{color:dark});
  stay(k,deck(-.147,.817*f),flag,.058,.52);
 }
 const fore=deck(.314);
 const mast=stepMast(k,fore,add(fore,[-.021*L,L*.103,0]),.271,{low:true,stay:.344,flag:.107});
 stay(k,mast(.952),rim(.486,1),.066,.363);
 for(const x of [-.093,.216]){
  const p=deck(x);
  const dome=deckhouse(k,p,L*.052,B*.248,L*.028,{cap:.662,windows:11,roof:trim});
  if(mid)capstan(b,dome,.46*A,near,gold);
 }
 const pivot=add(deck(.071),[0,.056*L,0]);
 deckhouse(k,deck(.071),.105*L,B*.358,L*.046,{cap:.44,windows:18,roof:trim});
 // Three petals share the same main axle. The silhouette itself is the range signal.
 const root=t=>add(pivot,[0,0,B*t]);
 b.tube(root(-.413),root(.413),1.671*A,paint,LACQUER,15);
 for(const f of [-1,1]){
  b.tube(root(.219*f),root(.418*f),1.841*A,gold,GOLD,16,1.43*A);
  b.oval(...root(.43*f),.971*A,1.041*A,.413*A,light,BIOLUM,12,7);
  const slat=[root(.29*f),deck(.142,.764*f),deck(.274,.718*f)];
  blade(b,slat,.189*A,gold,GOLD,15,7);
 }
 for(const j of [-1,0,1]){
  const vaneForge=new Forge(712+j,k.lod);
  const rake=j*.881-.041,height=L*(j?.306:.327)*(outfit.drive===3?1.257:1);
  const d=[Math.sin(rake),Math.cos(rake),0],v=[Math.cos(rake),-Math.sin(rake),0];
  const half=L*(j?.071:.084)*(.903+.097*outfit.livery.fin);
  const spine=t=>add(vec(d,height*t),v,j*.023*L*wave(t));
  const loft=(u,t,off=0)=>{
   const z=2*t-1,h=wave(u)**.84,crest=Math.cos(8.11*PI*u);
   const radius=h*(.86+.201*crest*Math.abs(z)**2);
   const p=add(spine(u),v,half*radius*z);
   return add(p,[0,0,B*(.154*wave(t)*h+.171*j*wave(u)+.034*h*Math.cos(u*21)*z)+off]);
  };
  const n=near?59:mid?38:23;
  for(const f of [-1,1]){
   const curl=(u,t)=>loft(u,.5+f*t*.5);
   surface(vaneForge,n,mid?12:7,curl,(u,t)=>{
    const shape=clamp(.141+smooth((t-.47)*2.11)+.091*Math.cos(21*u));
    return shade(blend(f>0?0xfff1c9:0x9ae1cb,vane,shape),.667+.293*wave(t)+.174*Math.cos(19*u));
   },VELLUM,{stamp:k.C.motif||FOLIO.branch,remap:(u,t)=>[t,1-u]});
   welt(vaneForge,n,t=>curl(t,1),t=>A*(.069+.127*wave(t)),gold,GOLD,6);
   for(let i=1;i<5;i++){
    const r=t=>curl(.096+i*.168+t*.067+.051*wave(t),t);
    welt(vaneForge,mid?13:7,r,t=>A*(.119+.087*wave(t)),gold,GOLD,5);
    const end=r(1);
    const point=add(end,d,.052*L);
    blade(vaneForge,[curl(.03+i*.168,.713),end,point],.347*A,gold,GOLD,11,6,.036*A);
    if(near)vaneForge.oval(...end,.207*A,.276*A,.19*A,light,BIOLUM,7,5);
   }
  }
  welt(vaneForge,n,t=>loft(t,.5),t=>A*(.541*(1-t)**2+.081),gold,GOLD,7);
  for(const f of [-1,1])if(mid)band(vaneForge,n,t=>loft(t,.5+.053*f),.093*A,light,BIOLUM);
  moving(vaneForge,add(pivot,[0,0,j*.318*A]),{type:'corona',side:j});
 }
}

export function regentRig(k){
 const {b,L,B,H,A,deck,rim,near,mid,gold,glow,trim,paint,pale,dark,light,canvas,vane,outfit}=k;
 const stern=sterncastle(k,true);
 const main=deck(-.214);
 const ensign=stepMast(k,main,add(main,[-L*.014,L*.271,0]),.414,{stay:-.216,flag:.205});
 stay(k,stern,ensign(.963),.053,.741,true);
 const fore=deck(.332);
 const bow=stepMast(k,fore,add(fore,[-L*.019,L*.141,0]),.322,{low:true,stay:.314,flag:.129});
 for(const f of [-1,1]){
  stay(k,deck(.498,.67*f),bow(.981),.054,.632);
  stay(k,ensign(.619),deck(-.09,.784*f),.054,.48);
 }
 deckhouse(k,deck(.071),L*.214,B*.391,L*.041,{cap:.311,windows:29,roof:trim,lanterns:true});
 const walk=deckhouse(k,deck(-.161),L*.066,B*.391,L*.053,{cap:.51,windows:14,roof:trim});
 const front=deckhouse(k,deck(.274),L*.061,B*.306,L*.043,{cap:.451,windows:12});
 pennantStaff(k,walk,add(walk,[-.946,L*.066,0]),.136);
 if(near)lantern(b,front,.379*A,gold);
 // Three independent boilers, low to high. The venting fin pressure is carried around
 // the rim in a pair of scrolled shoes and into the long spine through a shell saddle.
 for(let j=0;j<3;j++){
  const x=-.046+.119*j;
  const floor=deck(x,0,.037*L),r=L*.0241;
  const vent=stack(k,floor,L*(.128-.009*j),r,.385,{color:0x8a5031});
  const rise=(outfit.drive===3?1.166:1)*(.97+.03*outfit.livery.fin);
  const h=L*(.144+.0241*j)*rise;
  const f=j===0?-1:1,z=B*(j-1)*.364;
  const at=(u,v,r=0)=>add(vent,[u*L,h*v,z+B*r]);
  const tip=at(-.276+j*.017,1.227,-f*.071);
  const start=at(-.012,.031,-.023*f),frontTip=at(.091,.24,-.093*f);
  const crest=[tip,at(-.139+j*.009,1.38),at(.104,1.322,f*.099),at(.049,.58),frontTip];
  const lower=[tip,at(-.122,1.201,.094*f),at(-.077,.371,.179*f),at(-.011,.343,.073*f),start];
  const forward=[start,at(-.021,.451,f*.081),at(.067,.601,-.023*f),frontTip];
  const shadeWing=(u,v)=>{
   const inset=.913*smooth((v-.556)*2.14)+.547*(1-smooth(u*5.84))+.609*smooth((u-.85)*6.7);
   const c=blend(paint,trim,.476+.214*Math.sin(u*31));
   return blend(c,vane,clamp(inset));
  };
  const sail=seasail(k,{crest,after:lower,forward,knee:.714,bulge:B*.103,phase:j,side:f,ribs:6,
   pin:start,splay:.053,weight:.182,color:shadeWing,stamp:k.C.motif||FOLIO.storm});
  // Hollow wing root with an open central exhaust and folding cheek plates.
  const flange=(v,u)=>{
   const a=v*TAU,ca=Math.cos(a),sa=Math.sin(a);
   const p=add(vent,[r*1.172*ca,r*(-1.171+.081*ca),r*1.172*sa]);
   const shoulder=add(vent,[r*(1.286*ca-.591),r*.792,r*1.207*sa+z*.406]);
   const q=add(sail.skin(.669+.112*ca,.927),[.067*r*ca,0,r*.28*sa]);
   return bezier([p,shoulder,q],u);
  };
  surface(b,mid?34:14,9,flange,(v,u)=>blend(0xb27835,0xf06124,u*u),LACQUER,{wrapU:true});
  for(const t of [.29,.787])welt(b,mid?29:15,v=>flange(v,t),A*.16,gold,GOLD,6);
  if(mid)for(let i=0;i<12;i++)welt(b,11,v=>flange(i/12,v),.116*A,gold,GOLD,5);
  const exhaust=add(vent,[-1.387*r,-r*.357,0]);
  b.tube(add(vent,[-r*.61,-.543*r,0]),exhaust,.851*r,gold,GOLD,13,.619*r);
  b.tube(exhaust,add(exhaust,[-.14,.057,0]),.52*r,dark,IRON,13);
  k.smokestacks[k.smokestacks.length-1]=add(exhaust,[-.281*r,.118*r,0]);
  for(const d of [-1,1]){
   const foot=add(vent,[0,-.017*L,d*r*1.081]);
   const arc=[foot,add(foot,[-.042*L,.041*L,B*d*.052]),add(start,[0,.009*L,B*d*.056]),start];
   blade(b,arc,A*.481,gold,GOLD,16,7,.201*A);
   const a=add(floor,[.051*L,0,B*.21*d]);
   const hook=add(vent,[.016*L,-.037*L,B*.102*d]);
   blade(b,[a,add(a,[-.041*L,.014*L,.064*B*d]),hook],.669*A,pale,IVORY,13,7,.368*A);
   if(mid)sail.brace(hook,sail.front,.064,.416,true);
  }
 }
}
