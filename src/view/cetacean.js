import {CERAMIC} from './shipSurface.js';
import {fitHarness} from './helmGear.js';
import {dawnSeat} from './dawnSeat.js';
import {casemate} from './casemate.js';
import {sideKit} from '../game/structure.js';
import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, FLESH, FIN, IVORY, IRIS, LACQUER, BIOLUM, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';

const wave=t=>Math.max(0,Math.sin(t*PI));
const shadeSea=0x101735;
function lips(x){
 const t=clamp((x-.166)/.334);
 return lerp(1.975,1.546,smooth(t))+.069*Math.sin(t*TAU*1.271)*wave(t);
}
// A swimming hull has a ventral surface, cheeks and a separate mobile peduncle.
// Only the ceramic saddle is rigid. Its recoil hoops never cut through the flippers.
export function cetacean(v,mat,lod){
 const k=kit(v,mat,lod),{b,L,B,s,C,near,mid,type,moving}=k;
 const hunter=type==='leviathan',A=L/90,frame=marineFrame(s),outfit=sockets(v,s);
 const {ht,wide,skin,center,factor,radius,back}=frame;
 const native=v.paint===s.trait.paint,patron=liveryOf(v);
 const deep=blend(hunter?0x0d182a:0x13214b,C.hull,native?.055:.143);
 const dorsal=blend(hunter?0x23394a:0x344682,C.trim,native?.046:.343);
 const belly=hunter?0xdab99f:0xf1d9b5,light=outfit.livery.hue||(hunter?0xff7026:0x18dfdd);
 const fin=blend(hunter?0xa43526:0xb41138,patron?.vane||C.flag,patron?.771:native?0:.633);
 const tip=blend(hunter?0xd2833a:0xf34c31,patron?.edge||C.flag,patron?.437:native?0:.409);
 const gold=blend(C.accent,0xf7b55f,.35),ivory=blend(hunter?0xa68663:0xfff0d1,C.canvas,native?.04:.44);
 const harness=blend(deep,C.trim,.196);
 const K={...k,...frame,outfit,hunter,A,deep,dorsal,light,fin,tip,gold,ivory,harness};
 fitHarness(K);
 function skinPoint(u,t){
  const x=.5-Math.pow(1-u,1.68),theta=t*TAU;
  const w=Math.abs(t-.5)*TAU;
  const fold=.047*Math.cos(w*33)*smooth((x-.024)*7)*smooth((.497-x)*9)*smooth((1.32-w)*7);
  return skin(x,theta,A*fold);
 }
 surface(b,near?112:mid?59:32,near?92:mid?44:22,skinPoint,(u,t)=>{
  const x=.5-Math.pow(1-u,1.68),theta=(.5-Math.abs(t-.5))*TAU;
  const under=smooth((theta-lips(x)-.024)*8);
  const caustic=.52+.19*Math.sin(x*27-5*theta)+.12*Math.cos(x*54+theta*12)+.11*Math.cos(x*48-theta*8);
  const hue=blend(deep,dorsal,.15+.423*caustic);
  const grey=blend(0x3a6c86,belly,.126+.39*smooth((x-.157)*4.2)+.069*Math.sin(theta*33+.48*x));
  return blend(shade(hue,.74+.52*caustic),grey,under);
 },FLESH,{wrapV:true,fixed:true});
 for(const f of [-1,1]){
  const cheek=(x,t,r=0)=>skin(x,t*f,A*r);
  const jaw=t=>.154+.346*(1-(1-t)**1.68);
  welt(b,near?43:22,t=>cheek(jaw(t),lips(jaw(t)),.12),t=>A*(.023+.26*wave(t)**.72),0x121334,IRON,7);
  welt(b,near?40:22,t=>cheek(jaw(t),lips(jaw(t))+.039,.126),t=>A*(.032+.136*wave(t)**.74),blend(belly,dorsal,.46),FLESH,6);
  // Throat folds rise to meet a flattened upper lip at the tip of the rostrum.
  if(mid)for(let i=0;i<(near?11:8);i++){
   const t=near?(i+.94)/11:(i+.94)/8;
   const seam=(u,dy)=>{
    const end=.309+.191*(1-(1-t)**1.847);
    const x=lerp(.058+.057*t,end,u);
    const phi=lerp(lerp(lips(x)+.115,PI,t**.796),lips(x)+.082+.951*t**5,smooth(u))+.072*wave(u);
    return cheek(x,phi+dy,.059);
   };
   welt(b,near?26:13,u=>seam(u,0),u=>A*.098*wave(u)**.478,0x617085,FLESH,5);
   if(near)welt(b,26,u=>seam(u,.016),u=>A*.049*wave(u)**.451,0xcfbfaf,FLESH,4);
  }
  // Veins flow around the eye socket, then separate where the lower jaw flexes.
  if(mid)for(const [j,len,weight,shift] of [[0,.293,.196,.03],[1,.341,.11,.086],[2,.219,.07,.142],[3,.257,.108,-.073]]){
   const p=(u,t)=>{
    const x=.486-len*(1-u)-j*.017,curve=wave(u);
    const a=lips(x)-.145-shift+.084*Math.sin(11*u+j*.362)*curve+.037*Math.sin(19*u)*curve;
    return cheek(x,a+(.5-t)*weight*.24*curve,.113+.028*j);
   };
   surface(b,near?48:mid?27:13,2,p,(u,t)=>blend(dorsal,light,clamp((.84+.25*Math.sin(19*u+j)+.14*Math.cos(39*u+j))*wave(u)**.54)),BIOLUM);
  }
  // Shoals of tiny spores trace the Y-shaped bend in the jaw.
  const dots=near?97:mid?21:0;
  for(let i=0;i<dots;i++){
   const x=b.R(-.369,.421);
   const a=x>.254?lips(x)+b.R(-.172,.087):b.R(1.711,2.114);
   const p=cheek(x,a,.079),r=A*b.R(.018,.146);
   b.oval(...p,r*b.R(1,2.36),r,r*.861,i%4===0?belly:light,BIOLUM,5,3);
  }
  eye(K,f);
  saddle(K,f);
  wing(K,f);
  if(hunter)carapace(K,f);
 }
 flukes(K);
 const seat=!hunter&&bridge(K,mat);
 const model=k.finish();
 if(seat)model.userData.helmSeat=seat;
 return model;
}

function eye(k,f){
 const {b,A,L,skin,near,mid,deep,dorsal,moving,hunter,gold,light}=k;
 const u0=hunter?.343:.348,a0=hunter?1.395:1.404;
 const p=(x,t,r=0)=>skin(u0+x/90,f*(a0-t*.09),r*A);
 const q=p(0,0);
 if(!mid){
  b.oval(...q,2.031*A,1.287*A,.951*A,shadeSea,IRON,7,4);
  b.oval(...p(.21,.016,.771),1.065*A,1.016*A,.514*A,hunter?0x50f4ea:0xff9f2f,IRIS,7,4);
  return;
 }
 const local=(x,y,z)=>sub(p(x,y,z),q);
 const eye=new Forge(1,k.lod);
 // Shadow, orbit and upper and lower lids are different lofts on the cheek.
 // The mobile iris is kept smaller than the orbit so it disappears on a blink.
 const orbit=(s,t,off=0)=>{
  const x=(s-.5)*5.074;
  const y=.026+.159*Math.sin(PI*(s-.35))+(1.022-t*1.866)*wave(s)**.824;
  return local(x,y,.114+wave(s)**.69*(.11+.793*wave(t)**.453)+off);
 };
 surface(eye,near?28:12,near?15:7,orbit,(s,t)=>blend(0x100c1c,0x744c4a,.217*t),0);
 if(mid)for(const sign of [-1,1]){
  const rim=(s,t)=>{
   const x=(s-.5)*(5.059+t*6.318);
   const y=.092*Math.sin(PI*(s-.41))+(sign===1?.83+t*2.01:-.86-1.414*t)*wave(s)**.88;
   const r=.024+(.694+.181*wave(t))*wave(s)**.55*(1-t)**.535;
   return p(x,y,r);
  };
  surface(b,near?26:14,8,rim,(s,t)=>blend(shade(deep,.371),dorsal,.218+.59*wave(t)),FLESH);
  welt(b,near?27:13,s=>rim(s,.052),s=>A*(.023+.276*wave(s)),sign>0?0x19132b:deep,FLESH,6);
  welt(b,near?29:14,s=>rim(s,.54),s=>A*.091*wave(s),dorsal,FLESH,6);
 }
 const lens=(r,a,z)=>local(.37+r*Math.cos(a),.104+r*.867*Math.sin(a),z+.059*Math.cos(a)*r);
 const off=r=>1.247-.278*r*r;
 const radial=(r0,r1,c0,c1,mat,spokes=0)=>{
  const n=near?52:mid?21:12;
  surface(eye,n,4,(u,t)=>{
   const r=lerp(r0,r1,t);return lens(r,TAU*u,off(r));
  },(u,t)=>{
   const v=blend(c0,c1,t);
   return shade(v,1+spokes*(.241*Math.sin(125*u)+.207*Math.cos(62*u))-.27*Math.sin(u*TAU));
  },mat,{wrapU:true});
 };
 const amber=hunter?0x57f4ed:0xffb22f;
 radial(.001,.531,0x11091a,0x200d1e,CLOTH);
 radial(.53,.796,0xb34622,amber,IRIS,1);
 radial(.794,1.014,amber,hunter?0x058e96:0xcc5215,IRIS,1);
 radial(1.013,1.119,0x511c23,0x180c1a,IRON);
 welt(eye,near?35:16,t=>lens(.952,TAU*t,off(.952)+.03),.028*A,amber,IRIS,5);
 eye.oval(...local(.611,.467,1.28),.156*A,.144*A,.092*A,0xfff4ce,LAMP,9,6);
 if(near)eye.oval(...local(-.121,.421,1.236),.078*A,.093*A,.089*A,0xe7f9ff,LAMP,6,4);
 moving(eye,q,{type:'blink'});
 if(near){
  const scar=t=>p(-1.514+3.283*t,2.362+.42*t+.063*Math.sin(t*17),.196);
  welt(b,21,scar,t=>A*.107*wave(t),0x8c6480,FLESH,6);
  for(const u of [.371,.449])thread(b,[add(scar(u),[-.13,-.18,-f*.091]),scar(u),add(scar(u),[.09,.256,-f*.177])],.062,0xbb8e9f,FLESH);
 }
 if(f<0||hunter){
  // The spring at the left ear is the origin of Dawn's signal.
  const concha=p(-6.057,-.19,.371);
  welt(b,28,t=>p(-6.15+1.024*Math.cos(TAU*t),-.22+.561*Math.sin(TAU*t),.713),.151*A,gold,GOLD,6);
  b.oval(...concha,1.01*A,.512*A,.665*A,gold,GOLD,12,6);
  const beacon=new Forge(1,k.lod);
  beacon.oval(0,0,0,.69*A,.239*A,.216*A,light,BIOLUM,11,6);
  moving(beacon,p(-6.07,-.15,.997),{type:'signal'});
 }
}


function saddle(k,f){
 k=sideKit(k,f);
 const {b,L,B,s,near,mid,A,moving,gold,harness,skin,light,deep,dorsal,ivory,hunter,outfit,guns,C}=k;
 const pale=blend(ivory,gold,.115),trim=blend(harness,0x181339,.54);
 const vamp=(x,a,r)=>skin(x,a*f,A*r);
 const pitch=.43/6;
 const bed=(u,t)=>{
  const x=lerp(-.339,.287,u),margin=wave(u)**.39;
  const a=.733+(t*1.487-.444)*margin;
  return vamp(x,a,.081+.947*margin+.161*wave(t));
 };
 surface(b,near?67:35,near?21:11,bed,(u,v)=>blend(harness,deep,.19+.56*v),CERAMIC);
 for(const t of [.962,1])band(b,44,i=>bed(i,t),A*.093,t===1?gold:light,t===1?GOLD:BIOLUM,5);
 const superstructure=(x,a,e=0)=>vamp(x,a,1.22+e);
 // Each skin plate fans out from a spine pin to two recoil posts.
 const N=near?18:mid?10:6;
 for(let i=0;i<7;i++){
  const base=-.193+pitch*i;
  const cap=(u,t,r=0)=>{
   const cadence=wave(u)**.534;
   const x=base+(u-.5)*pitch+.055*(1-t)**2-.0038*t+.002*wave(u)*t;
   const a=.024+(1.339-.387*cadence)*t+.016*wave(t);
   return superstructure(x,a,.428+.315*wave(t)+.318*wave(u)+r);
  };
  surface(b,N,N,cap,(u,t)=>shade(blend(pale,ivory,.31+.47*wave(u)),.57+.43*wave(u)**.61+.08*Math.sin(t*12)),IVORY,{stamp:FOLIO.ginkgo,remap:(u,t)=>[u,t*1.067]});
  for(const t of [0,1]){
   welt(b,N,u=>cap(u,t,.02),u=>A*(t?.181:.125),gold,GOLD,6);
   if(t&&near)welt(b,N,u=>cap(u,t-.042,.077),A*.046,0xffdb92,GOLD,4);
  }
  welt(b,N,t=>cap(.0,t,.041),t=>A*lerp(.083,.232,t),gold,GOLD,6);
  if(near){
   for(const u of [.18,.82]){
    const p=cap(u,.765,.068);b.oval(...p,.113*A,.104*A,.138*A,gold,GOLD,7,4);
   }
   const ledge=(u,t)=>mix(cap(u,1,.03),cap(u,1,-.97),t);
   surface(b,N,3,ledge,(u,t)=>blend(gold,trim,t),GOLD);
  }
  // Separate braced, arched gun windows. The lower arc ties into the belly band.
  for(let row=0;row<s.rows;row++){
   if(!mid){
    if(!row){
     const edge=t=>vamp(base-.5*pitch,1.+t*.77,1.324);
     band(b,4,edge,A*.189,gold);
    }
    continue;
   }
   const g=guns[row*7+i],theta=1.192+row*.318;
   const brace=(u,v,r=0)=>{
    const scallop=wave(u)**.481;
    const x=base+(u-.5)*pitch-.00411*wave(v);
    const o=theta+(v-.5)*(.526-.193*scallop);
    return vamp(x,o,1.267+.198*wave(v)*wave(u)+r);
   };
   surface(b,N,near?10:5,brace,(u,v)=>shade(blend(harness,0x130f26,.57*wave(u)),.59+.273*wave(v)),CERAMIC);
   if(row===1){
    const lip=(u,t)=>brace(u,.047+t*.113,.134+.126*wave(t));
    surface(b,N,4,lip,(u,t)=>blend(ivory,0x8e503a,.27*t),IVORY);
    for(const v of [0,.97])welt(b,N,t=>lip(t,v),v?A*.106:A*.081,gold,GOLD,6);
    welt(b,N,t=>brace(t,1,.062),A*.104,gold,GOLD,5);
   }
   const r=A*(.781+(outfit.battery===2?.039:0));
   // Positive direction runs to starboard. Barrel length and firing origin are shared with the simulation.
   const dir=[0,0,f],reach=ferrule(s);
   const start=[g.x,g.y,(g.lateral-reach)*f];
   const collar=t=>add(start,dir,A*t);
   const count=near?21:mid?12:7;
   b.tube(collar(-2.22),collar(.289),r*1.954,trim,LACQUER,count,r*1.741);
   b.tube(collar(.233),collar(.404),r*1.701,gold,GOLD,count,r*1.768);
   b.tube(collar(.381),collar(.514),r*1.651,0x202039,IRON,count,r*1.471);
   if(near){
    b.tube(collar(.501),collar(.577),r*1.331,gold,GOLD,count);
    b.tube(collar(.569),collar(.601),r*1.237,shadeSea,IRON,count);
    for(let h=0;h<8;h++){
     const angle=TAU*h/8,q=add(collar(.404),[Math.cos(angle),Math.sin(angle),0],r*1.617);
     b.oval(...q,.103*A,.106*A,.109*A,0xffcc78,GOLD,5,3);
    }
   }
   if(near){
    const ends=t=>brace(t,.939,.092);
    for(const sig of [-1,1]){
     const p0=ends(sig>0?.978:.022),p1=ends(.5+.213*sig);
     const hook=add(p1,[0,.574*A,.153*f*A]);
     thread(b,[p0,add(p1,[sig*.39*A,.016,f*.283*A]),hook,add(hook,[sig*.426*A,-.263*A,.08*f])],.117*A,gold,GOLD,near);
    }
   }
   if(outfit.battery===3)b.oval(...add(collar(.673),[1.282*A,0,0]),.26*A,.608*A,.319*A,light,BIOLUM,7,5);
  }
  for(const u of i===6?[0,1]:[0]){
   if(!mid)continue;
   const corner=t=>vamp(base+(u-.5)*pitch-.0041*wave(t),.815+1.024*t,1.68-.32*t+.148*wave(t));
   welt(b,mid?19:8,corner,t=>A*(.206*wave(t)**.53+.024),gold,GOLD,6);
   const finial=(x,t)=>vamp(base+(u-.5)*pitch+(x-.5)*pitch*.163*wave(t),1.481+.392*t,1.814-.222*t);
   surface(b,5,6,finial,gold,GOLD);
  }
 }
 if(outfit.armor){
  for(let i=0;i<7;i++){
   const x0=-.193+i*pitch;
   const p=(s,t)=>vamp(x0+(s-.5)*pitch-.021*t,1.692+t*(outfit.armor===2?.369:.238)+.071*(1-wave(s)**.51),1.403+.53*wave(s));
   const c=outfit.armor===1?ivory:outfit.armor===2?C.trim:harness;
   surface(b,9,6,p,c,outfit.armor===1?IVORY:LACQUER,{stamp:outfit.armor===2?FOLIO.lashed:FOLIO.wings});
   for(const side of [0,1])band(b,11,t=>p(t,side),.139*A,gold);
   band(b,7,t=>p(0,t),.109*A,gold);
  }
 }
 // A narrow mask ties both sides of the saddle over the snout, leaving the eye open.
 function mask(t,v,h=0){
  const x0=.237+pitch*.5+.055*(1-v)**2-.0038*v;
  const x1=.491-.041*v**1.794;
  const x=lerp(x0,x1,t);
  const curve=lerp(1.339,1.18,t)-.462*wave(t)**.67+.021*Math.sin(13*t);
  const a=(1-t)*.024+curve*v+.016*wave(v)*(1-t);
  return vamp(x,a,lerp(1.648+.315*wave(v),.236,t)+.16*wave(t)+h);
 }
 surface(b,near?46:21,mid?19:9,mask,(u,t)=>shade(blend(ivory,pale,.161+.218*Math.sin(11*u+t)),.713+.29*wave(u)),IVORY,{stamp:FOLIO.branch});
 for(const t of [0,1])welt(b,near?48:23,u=>mask(u,t,.045),u=>A*(.127+.084*wave(u)),gold,GOLD,6);
 welt(b,N,t=>mask(1,t,.053),A*.131,gold,GOLD,6);
 const shadeEdge=(u,t)=>mask(u,1,-(1-u)*t*1.624);
 surface(b,near?41:19,5,shadeEdge,(u,t)=>blend(gold,harness,t),GOLD);
 for(let i=0;i<3;i++){
  const u=[.031,.507,.747][i];
  welt(b,N,t=>mask(u+.217*(1-t)**1.63,t,.048),t=>A*(.074+.112*t),gold,GOLD,6);
 }
 if(outfit.rig===3||hunter){
  const point=[L*(hunter?.561:.554),k.center(.5)+1.981*A,f*.037];
  const spike=[mask(.316,.968),add(mask(.694,.927),[1.29,A*.478,A*f]),add(point,[-L*.054,2.136*A,f*B*.181]),point];
  const leading=[mask(.289,.069),mask(.978,.171),add(point,[-.042*L,.018,f*.093]),point];
  const edge=(u,t)=>add(mix(bezier(spike,u),bezier(leading,u),t),[0,.69*A*wave(t)*wave(u),0]);
  surface(b,23,9,edge,(s,t)=>blend(harness,ivory,.17+.8*t),LACQUER,{stamp:FOLIO.feather});
  for(const u of [0,1])welt(b,27,t=>edge(t,u),t=>A*(.039+.527*wave(t)),gold,GOLD,7);
  const band=t=>edge(t,.122);
  welt(b,22,band,t=>A*.113*wave(t),gold,GOLD,6);
 }
 const aft=(u,t)=>{
  const x=lerp(-.436,-.227,u);
  return vamp(x,.334+t*(1.282+.103*wave(u*3)),.211+1.461*u);
 };
 surface(b,22,10,aft,(u,t)=>blend(harness,deep,1-u),LACQUER,{stamp:FOLIO.branch});
 for(const v of [0,.854,1])band(b,27,u=>aft(u,v),.141*A,v===.854?light:gold,v===.854?BIOLUM:GOLD);
 // Brass sleeves fire independently. A volley travels along the line instead of
 // flashing every barrel at the same position.
 casemate(k,f,{living:true,radius:A*(.729+.004*(s.bore-18))});
}


function wing(k,f){
 const {b,L,B,A,C,skin,back,center,near,mid,hunter,light,fin,tip,deep,dorsal,ivory,gold,harness,outfit,moving}=k;
 const n=near?44:mid?26:14,m=near?16:mid?10:6;
 const factor=1+.44*(outfit.livery.fin-1);
 const shadeFin=blend(fin,deep,.37),blush=blend(tip,ivory,.221);
 const pivot=skin(.219,1.999*f,-1.596*A);
 // The leading edge has a subcutaneous spar. Its joint is completely below the gun gallery.

 const flipper=new Forge(1,k.lod);
 const tip0=[-L*.281,A*(hunter?7:3.11),f*L*(hunter?.227:.281)*factor];
 const a=[[L*.051,.351,-f*2.91],[L*.046,4.93,f*9.1],[L*.022,1.98,f*15.31],[-L*.146,-3.16,f*20.81],tip0];
 const d=[[-L*.108,-2.22,-f*3.32],[-L*.163,-1.76,f*10.61],[-L*.171,-4.25,f*14.05],[-L*.19,-1.16,f*22.61],tip0];
 const flight=(t,u)=>{
  const p=mix(bezier(a,t),bezier(d,t),u);
  return add(p,[.77*wave(u),A*((.96+1.23*Math.sin(PI*1.52*t))*wave(u)+u*.59*Math.cos(t*PI*9)*wave(t)),f*1.114*wave(t)*wave(u)]);
 };
 surface(flipper,n,m,flight,(u,t)=>{
  const c=blend(shadeFin,tip,clamp(.31+.58*t+.157*Math.sin(22*u+3*t)));
  return blend(c,dorsal,(1-smooth(u*3.735))*.88);
 },FIN,{stamp:FOLIO.branch,remap:(u,t)=>[u,1-t]});
 welt(flipper,n,t=>flight(t,0),t=>A*(.261*(1-t)**.86+.043),t=>blend(dorsal,gold,smooth(t*4)),FIN,7);
 band(flipper,n,t=>flight(t,1),.086*A,blush,FIN,5);
 for(let j=0;j<(mid?9:4);j++){
  const q=j/(mid?9:4);
  const rib=t=>flight(lerp(q,q+.186*(1-q),t),t);
  welt(flipper,12,rib,t=>A*lerp(.096,.017,t),j===0?light:blush,j===0?BIOLUM:FIN,4);
 }
 moving(flipper,pivot,{type:'flap',amount:.137,bias:.018,side:f,phase:.574,
  waterEdge:[flight(.76,.73)]});
 if(hunter)return;
 const c=outfit.drive===3?1.29:1;
 const pin=skin(-.129,.371*f,.072*A);
 // Dorsal membrane is fed into a pair of saddle slots, emptying into the tail.
 // Sparse gold ribs follow the cast leaf pattern on the armour.
 const count=2;
 for(let j=0;j<count;j++){
  const j0=j*.061,offset=1-j*.425;
  const beta=.064+j*.036;
  const start=skin(-.057-j0,f*(.22+j*beta),.27),base=skin(-.321-j0,f*(.438+j*beta),-.481);
  const edge=add(pin,[L*(-.324-j*.014),L*((hunter?.238:.217)*offset*c),f*L*(.136+j*(hunter?.028:.102))*factor]);
  const midLine=add(start,[-L*(hunter?.094:.132),L*(hunter?.205:.178)*c*offset,f*B*.268]);
  const top=[start,add(start,[-L*.071,L*.014,f*.373]),midLine,add(edge,[L*.075,L*.026,f*(-1.16)]),edge];
  const lower=[base,add(base,[-L*.071,.86,B*.157*f]),add(edge,[.144*L,-L*.111,0]),edge];
  const point=(u,t)=>{
   const p=mix(bezier(top,u),bezier(lower,u),t);
   return sub(add(p,[-L*.052*wave(u)*wave(t),A*(.571*Math.cos(28*u+t*1.67)*t+1.78*wave(t))*wave(u),f*A*(1.153+.214*Math.sin(36*u))*wave(t)*wave(u)]),pin);
  };
  const sail=new Forge(1,k.lod);
  surface(sail,n,m,point,(u,t)=>{
   let color=blend(shadeFin,fin,.296+.69*wave(u));
   color=blend(color,j===0?tip:blush,.083+.67*t*t+.078*Math.sin(29*u+t*4));
   return blend(color,harness,.49*(1-smooth(u*6)));
  },FIN,{stamp:j===0?C.motif||FOLIO.branch:FOLIO.veil,remap:(x,y)=>[x,1-y]});
  const root=t=>point(0,t);
  welt(sail,12,root,t=>A*(.973+.73*wave(t)),harness,LACQUER,8,.74);
  const r0=hunter?2.05:1;
  welt(sail,n,t=>point(t,0),t=>A*r0*(1.08*(1-t)**1.699+.041),t=>blend(gold,hunter?ivory:blush,smooth(t*1.51)),hunter?IVORY:GOLD,9,.51);
  band(sail,n,t=>point(t,1),A*.096,gold,GOLD,5);
  if(near)band(sail,n,t=>point(t,.914),A*.047,ivory,FIN,4);
  for(let i=1;i<9;i++){
   const t=i/9;
   const arch=u=>point(t+u*.121*(1-t),u);
   welt(sail,mid?14:7,arch,t=>A*lerp(.107,.031,t),i===1?gold:blush,i===1?GOLD:VELLUM,4);
  }
  moving(sail,pin,{type:'reef',side:f,amount:.046+j*.018,phase:j*.442,bias:-.03});
  const shoe=t=>mix(start,base,t);
  const y=t=>skin(shoe(t)[0]/L,f*(.269+t*.355+j*beta),1.698*A);
  welt(b,19,y,t=>A*(.15+.68*wave(t)),gold,GOLD,7);
 }
 if(outfit.drive===1||outfit.rig===2){
  for(let i=0;i<(outfit.drive===1?2:1);i++){
   const p=skin(-.267-i*.069,f*.948,1.184*A);
   const e=add(p,[-L*.071,L*.057,f*B*.123]);
   const arc=[p,add(p,[-L*.051,.32,f*1.54]),e];
   blade(b,arc,1.351*A,harness,LACQUER,14,9,.816*A);
   b.tube(bezier(arc,.74),e,1.03*A,gold,GOLD,11,1.213*A);
   b.tube(e,add(e,[-.10,.12,.03*f]),.816*A,shadeSea,IRON,11);
   k.smokestacks.push(e);
  }
 }
}

function flukes(k){
 const {A,L,B,skin,back,center,gold,light,tip,ivory,dorsal,fin,hunter,moving,near,mid,outfit}=k;
 const tail=new Forge(1,k.lod),p0=[-L*.398,center(-.398),0],waterEdge=[];
 const tipColor=blend(tip,ivory,.063);
 const n=near?35:mid?23:12;
 for(const f of [-1,1]){
  const span=L*.243*(.97+.18*(outfit.livery.fin-1));
  const lead=[skin(-.372,.866*f,-2.163*A),[-L*.478,center(-.45)+A*.16,B*.254*f],[-L*.502,L*.146,f*span*.791],[-L*(hunter?.694:.631),L*.152,f*span]];
  const edge=[[-L*.533,center(-.494)-A*1.33,0],[-L*.621,L*.072,f*span*.162],[-L*.511,L*.121,f*span*.83],lead[3]];
  const waterfoil=(t,w)=>{
   const p=mix(bezier(lead,t),bezier(edge,t),w);
   return sub(add(p,[.714*wave(t)*Math.sin(t*PI*7)*w,A*(1.451*wave(w)+2.083*wave(t)+.881*Math.cos(t*9)*w*wave(t)),0]),p0);
  };
  waterEdge.push(waterfoil(.22,1));
  surface(tail,n,mid?12:6,waterfoil,(t,w)=>blend(blend(fin,tip,.24+w*.328+.121*Math.sin(t*22)),dorsal,.773*(1-smooth(t*3.85))),FIN,{stamp:FOLIO.branch});
  welt(tail,n,t=>waterfoil(t,0),t=>A*(1.91*(1-t)**3+.041),t=>blend(dorsal,gold,smooth(t*2)),GOLD,7,.741);
  band(tail,n,t=>waterfoil(t,1),.057*A,tipColor,FIN,4);
  for(let j=1;j<10;j++){
   const p=t=>waterfoil(j/10+.061*wave(t),t);
   welt(tail,10,p,t=>A*(.147-.099*t),j===3?light:tipColor,j===3?BIOLUM:FIN,4);
  }
  if(outfit.drive===2){
   const a=waterfoil(.44,.67),d=waterfoil(.091,.781),t=add(d,[-L*.131,L*.043,f*L*.053]);
   const point=(u,w)=>mix(bezier([a,add(a,[0,4,1]),t],u),mix(d,t,u),w);
   surface(tail,16,8,point,ivory,IVORY,{stamp:FOLIO.wings});
   welt(tail,16,t=>point(t,0),A*.31,gold,GOLD,7);
  }
 }
 const station=(t,v)=>{
  const p=skin(-.433-.067*t,v*TAU,-A*.14);
  return sub(add(p,[-.037*L*t*t,-.42*A*t,0]),p0);
 };
 surface(tail,10,18,station,(u,t)=>blend(dorsal,fin,u*u),FLESH,{wrapV:true});
 moving(tail,p0,{type:'tail',phase:.17,waterEdge});
}


function bridge(k,material){
 const {b,L,B,back,skin,near,mid,gold,harness,ivory,A,light,dorsal,fin,hunter,outfit,moving,flags}=k;
 // The navigator sits between two fore-running irons lined up with the bearing of the head.
 // Glass follows the same horizon as the gun deck; an enclosed rail continues into the sail.
 const deck=(t,u,e=0)=>{
  const x=lerp(-.237,.379,t),v=wave(t)**.73;
  const theta=u*1.683,w=B*.389*v,h=L*(hunter?.061:.048)*v;
  return [L*x,back(x)+.966*A+(h+e)*Math.cos(theta)-A*.614*u*u,(w+e)*Math.sin(theta)];
 };
 const nearN=near?48:mid?29:15;
 surface(b,nearN,mid?21:10,(s,t)=>deck(s,t*2-1),harness,LACQUER);
 for(const f of [-1,1]){
  const p=(t,u,o=0)=>deck(t,u*f,o*A);
  const support=(s,t)=>mix(p(s,.676,.178),skin(lerp(-.237,.379,s),f*(.252+.457*wave(s)),A*1.822),t);
  surface(b,nearN,9,support,(s,t)=>blend(harness,ivory,.287+.498*t),IVORY,{stamp:FOLIO.veil});
  for(const v of [0,.861,1])band(b,nearN,s=>support(s,v),.178*A,gold);
  const canopy=(t,v)=>{
   const g=lerp(.217,.836,t),angle=.476+(.627*v-.343)*(wave(t)**.541);
   return p(g,angle,.387);
  };
  surface(b,nearN,14,canopy,(u,t)=>blend(0x132655,0x33c7be,.226+.477*wave(t)+.18*Math.sin(36*u)),GLASS);
  for(const v of [0,1])welt(b,nearN,t=>canopy(t,v),.219*A,gold,GOLD,7);
  for(let j=1;j<10;j++){
   const rib=t=>canopy(j/10+.026*wave(t),t);
   welt(b,12,rib,(j%3?.097:.191)*A,gold,GOLD,6);
   if(near)band(b,12,t=>canopy(j/10+.026*wave(t)-.011,t),.052*A,gold);
  }
  const crest=(u,t)=>p(u,t*(.144+.079*wave(u)),.467+.272*wave(t));
  surface(b,nearN,7,crest,ivory,IVORY);
  for(const v of [0,1])band(b,nearN,t=>crest(t,v),.138*A,gold);
  for(const v of [.26,.77]){
   const a=support(v,.639),q=add(a,[0,1.211*A,.273*f]);
   b.tube(a,q,.176*A,gold,GOLD,8,.086*A);
   b.oval(...q,.238*A,.316*A,.239*A,v<.37?0xffcf5c:f>0?0x21efa5:0xea351e,LAMP,9,6);
  }
  if(outfit.rig===1){
   const rib=[support(.37,.763),support(.565,1),support(.659,.896)];
   blade(b,rib,A*1.18,ivory,IVORY,19,10,.874*A);
   thread(b,rib,A*.337,gold);
  }
 }
 // Folding broadcast fork. A slim stem enters the plate joint; no tower sits on the whale.
 const base=deck(.456,0,.911);
 const mast=add(base,[-.018*L,hunter?5.4*A:6.701*A,0]);
 b.tube(add(base,[0,-.642*A,0]),mast,.238*A,gold,GOLD,11,.091*A);
 for(const f of [-1,1]){
  const q=skin(.036,.146*f,1.522*A);
  const end=add(mast,[-.018*L,-A*.733,1.781*f*A]);
  blade(b,[q,add(base,[L*.058,0,1.377*f]),add(mast,[2.147,-2.032,1.314*f]),end],.511*A,gold,GOLD,16,6,.054);
  const signal=new Forge(1,k.lod);
  signal.oval(0,0,0,.306*A,.616*A,.291*A,light,LAMP,9,7);
  moving(signal,end,{type:'signal'});
  const stay=add(base,[.128*L,-.081*L,0]);
  b.sag(mast,stay,.69*A,.053*A,gold,GOLD);
 }
 flags.push({p:mast,len:.178*L,wide:L*.023,c:fin});
 if(k.type==='dawn')return dawnSeat(k,deck,material);
}


// The shed rib fans protect an old scar. Each rib has a socket behind an individual
// shoulder plate; the forward edge curls over a recessed observation slit.
function carapace(k,f){
 const {b,L,B,skin,center,back,gold,ivory,harness,light,deep,fin,dorsal,outfit,near,mid,A,moving}=k;
 const mast=outfit.drive===3?1.23:1;
 const boneEdge=blend(0xffdeb1,ivory,.468),iron=blend(0x151d27,harness,.47);
 const count=7,crowns=[];
 const n=near?39:mid?22:12;
 for(let i=0;i<count;i++){
  const t=i/(count-1),x=-.229+t*.43,weight=wave((i+.42)/(count-.16))**.76;
  const heel=skin(x-.003,1.278*f,1.614*A);
  const h=L*(.114+.176*weight)*mast*lerp(1.091,.713,t);
  const tip=[L*(x+.176+.049*weight),back(x)+h,f*B*(.185+.117*(1-t))*outfit.livery.fin];
  const shoulder=add(heel,[-L*.049,h*.641,B*.122*f]);
  const crest=add(tip,[-L*.166,L*.056,B*.148*f]);
  const leading=[heel,add(heel,[-.41,L*.054,B*.016*f]),shoulder,crest,add(tip,[-.038*L,1.022,-.77*f]),tip];
  const trailing=[skin(x-.038,.277*f,.839*A),add(heel,[-.11*L,h*.674,-f*B*.213]),add(tip,[-.165*L,-L*.038,-B*.224*f]),tip];
  const face=t=>bezier(leading,t);
  const w=u=>A*(.057+2.304*wave(u)**.667*(1-.598*u));
  const at=(u,v,h=0)=>{
   const q=mix(face(u),bezier(trailing,u),v);
   return add(q,[0,.957*A*wave(v)*wave(u),A*f*(1.352*wave(v)*wave(u)+h)]);
  };
  surface(b,n,mid?12:6,at,(u,v)=>blend(iron,fin,.11*wave(v)+.12*v),LACQUER,{stamp:FOLIO.scales});
  const bladeColor=(u,t)=>blend(boneEdge,0xffdfaa,clamp(.76*u+.168*Math.cos(4*PI*u)));
  welt(b,n,face,w,bladeColor,IVORY,near?14:mid?9:6,1.035,[0,0,1]);
  welt(b,n,t=>at(t,.912,.064),t=>A*(.059+.998*wave(t)**.733),iron,LACQUER,7);
  // Brass leading cap, a carmine channel and a thin light-bearing seam.
  const fillet=(t,theta)=>{
   const tan=unit(sub(face(Math.min(t+.01,1)),face(Math.max(0,t-.01))));
   const side=unit(cross(tan,[0,0,1])),out=cross(tan,side);
   return add(add(face(t),side,w(t)*1.041*Math.sin(theta)),out,-f*w(t)*Math.cos(theta));
  };
  for(const r of mid?[-.662,0,.643]:[0]){
   const q=t=>fillet(t,r);
   welt(b,n,q,t=>A*.163*(.151+wave(t)),r===0?0x874527:gold,GOLD,5);
   if(r===0)welt(b,n,t=>add(q(t),[0,0,.086*A*f]),t=>A*.077*wave(t),light,BIOLUM,5);
  }
  for(const u of [.154,.694,.874]){
   const band=t=>fillet(u+.029*Math.cos(4*t),t*2.56-1.28);
   welt(b,12,band,A*(.171-.061*u),gold,GOLD,6);
   if(u===.154){
    const medal=band(.5);
    b.oval(...medal,.571*A,.837*A,.498*A,gold,GOLD,11,6);
    b.oval(...add(medal,[0,0,f*.218*A]),.438*A,.662*A,.421*A,light,BIOLUM,9,5);
   }
  }
  if(i){
   const last=crowns.at(-1);
   // Vanes are sewn between the two leading edges. Scallops leave the tips uncovered.
   const web=(u,v)=>{
    const g=.136+.841*u-.071*u*u*wave(v);
    const p=bezier(last,g),q=face(g);
    return add(mix(p,q,v),[-.011*L*wave(u)*wave(v),-.004*L*wave(v),-f*B*(.016+.131*wave(v))*wave(u)]);
   };
   surface(b,n,mid?10:6,web,(u,t)=>blend(0x8c1e21,0xfb7035,.71*u+.14*Math.cos(t*16)),FIN,{stamp:FOLIO.ginkgo});
   for(const t of [0,1])band(b,10,u=>web(t,u),.137*A,gold);
  }
  crowns.push(leading);
 }
 // A slit cut into the prow instead of a deckhouse between the ribs.
 const eye=(t,u,e=0)=>{
  const x=.221+.211*t,q=wave(t)**.68;
  return skin(x,f*(.316+u*.369*q),A*(1.831+2.215*q+e));
 };
 surface(b,mid?21:11,8,eye,(t,u)=>blend(0x782926,0xffb353,.733*wave(u)),GLASS);
 for(const u of [0,1])welt(b,27,t=>eye(t,u),.272*A,gold,GOLD,7);
 for(let j=1;j<8;j++)band(b,9,u=>eye(j/8,u,.071),.114*A,gold);
 const brow=(t,u)=>mix(eye(t,0),skin(.226+.209*t,0,1.78*A),u);
 surface(b,23,8,brow,iron,LACQUER,{stamp:FOLIO.wings});
 // Both cable jaws run outside of the cheek, hinged behind the ear.
 const jaw=new Forge(1,k.lod),mount=skin(.292,1.644*f,1.291*A);
 const rear=skin(.265,1.674*f,1.406*A);
 const spar=add(mount,[L*.107,-L*.024,f*B*.179]);
 const guide=[L*.536,L*.036,f*B*.746];
 const pucker=[L*.631,L*.107,f*B*.243];
 const rail=[mount,spar,guide,pucker].map(p=>sub(p,mount));
 const inside=[rear,add(spar,[.023*L,-1,-f*3.74]),add(guide,[.018*L,-.041*L,-f*2.48]),pucker].map(p=>sub(p,mount));
 const tusk=t=>bezier(rail,t);
 const span=(u,t)=>add(mix(tusk(u),bezier(inside,u),t),[0,3.636*A*wave(t)*wave(u),.264*f*A]);
 surface(jaw,mid?29:13,9,span,(u,t)=>blend(iron,0xce7135,.384*wave(t)),LACQUER,{stamp:FOLIO.wings});
 welt(jaw,near?34:18,tusk,t=>A*(2.05*(1-t)**.731+.077),t=>blend(iron,boneEdge,t**1.49),IVORY,10,.821);
 welt(jaw,28,t=>bezier(inside,t),t=>A*(1.74*(1-t)**.918+.041),gold,GOLD,7);
 welt(jaw,33,t=>add(tusk(t),[0,1.46*A*(1-t),f*1.475*A*(1-t)]),t=>A*(.179*wave(t)+.058),light,BIOLUM,6);
 for(let j=0;j<5;j++){
  const t=.433+j*.116,p=tusk(t),q=add(p,[-L*.032,L*.011,f*-B*.22]);
  blade(jaw,[p,add(p,[.58,1.23,-f*1.47]),q],A*.837,boneEdge,IVORY,9,7,.056);
  jaw.tube(tusk(t-.043),tusk(t-.021),A*2.126*(1-t)**.632,gold,GOLD,11);
 }
 b.tube(add(mount,[0,0,-2.36*f]),add(mount,[0,0,1.68*f]),A*2.13,iron,LACQUER,14);
 b.tube(add(mount,[0,0,1.591*f]),add(mount,[0,0,1.919*f]),A*1.971,gold,GOLD,16);
 b.oval(...add(mount,[0,0,2.021*f]),A*1.447,A*1.453,A*.62,fin,GLASS,13,7);
 const tip=rail.at(-1);
 moving(jaw,mount,{type:'mandible',side:f,fairlead:tip});
}
