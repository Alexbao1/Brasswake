// Wind-powered outfits share the original hull, gun pivots and working deck.
// Spar profiles are in lengths above deck. Every sheet keeps its deck end fixed.
import {PI,clamp,smooth} from '../math.js';
import {add,sub,mix,blend,shade,WOOD,GOLD,CORD} from './forge.js';
import {seasail,stay,stepMast} from './sailmaker.js';
import {welt} from './scrollwork.js';
import {FOLIO} from './inlay.js';

function timber(k,p,q,r=.24){
 const {b,A,mid,gold}=k;
 b.tube(p,q,A*r,0x6e3a1f,WOOD,mid?9:6,A*r*.64);
 for(const u of mid?[.048,.15,.84,.957]:[.14,.94]){
  const size=r*A*(1.16-.36*u);
  b.tube(mix(p,q,u),mix(p,q,u+.025),size,gold,GOLD,7);
 }
}

// A rope rack and two coils occupy the footprint of the removed machinery.
export function belayingPins(k,x){
 const {deck,b,B,A,gold,near,mid}=k;
 const p=deck(x,0,A*1.81);
 for(const f of [-1,1]){
  const end=add(p,[0,0,f*B*.271]);
  b.tube(deck(x,.55*f),end,.184*A,0x5a311b,WOOD,6);
  b.tube(p,end,.206*A,0x86532b,WOOD,7);
  if(!mid)continue;
  for(let j=1;j<=4;j++){
   const pin=mix(p,end,j/5);
   b.tube(add(pin,[0,-.341*A,0]),add(pin,[0,.451*A,0]),.064*A,gold,GOLD,6,.092*A);
  }
  for(let j=0;j<(near?4:2);j++){
   const q=add(mix(p,end,.644),[-A*(.18+.079*j),-.442*A,0]);
   b.arc(q,[0,.724*A,0],[0,0,A*(.416+j*.028)],0,2*PI,.043*A,0xc98d47,CORD,13,4);
  }
 }
}

function headstick(k,thick,arch){
 return (b,p)=>{
  const n=k.near?18:k.mid?12:6;
  welt(b,n,p,thick*k.A,0x72411e,WOOD,k.mid?7:5);
  for(const t of [.064,.357,.66,.911])
   b.tube(p(t),p(t+.021),thick*k.A*1.24,k.gold,GOLD,6);
  b.tube([0,0,0],p(arch),.223*k.A,k.gold,GOLD,7,.102*k.A);
 };
}

// A small packet carries a forked blue gaff and a flying jib. The whaler's
// orange sunburst and shortened fore triangle leave her winch and gun free.
export function foreAndAft(k,whaler=false){
 const {L,B,A,b,deck,gold,canvas,trim,vane,outfit}=k;
 const x=whaler?-.144:-.057,height=(whaler?.439:.49)*(outfit.drive===3?1.142:1);
 const foot=deck(x),at=(u,h,z=0)=>[u*L,foot[1]+h*height*L,z*B];
 const top=at(x-.021,1),mast=stepMast(k,foot,top,.416,{stay:x,flag:.194,wide:.024});
 const pin=mast(.878),cleat=deck(-.445,.721);
 const aft=whaler?-.47:-.51,corner=at(aft,.798,.031);
 const hue=whaler?blend(0xe44716,k.pennant,.21):blend(vane,0x153caf,.3);
 const main=seasail(k,{
  pin,slide:sub(mast(.523),pin),style:'gaff',sweep:.507,furlTilt:.005,
  crest:[corner,at(aft+.055,.873),at(x-.144,.942),pin],
  after:[at(aft+.014,.355,.079),at(aft+.113,whaler?.321:.565,.131),
   at(aft+.094,.311,.112),at((x+aft)*.5,.293,.096)],
  forward:[at((x+aft)*.5,.293,.096),at(x-.102,.311,.076),mast(.317)],
  side:1,ribs:9,weight:.136,bulge:B*.262,splay:.036,
  spar:headstick(k,.148,.858),stamp:k.C.motif||(whaler?FOLIO.storm:FOLIO.wings),
  color:(u,t)=>{
   const band=whaler?.81-.323*u+.18*Math.sin(PI*u):.162+.412*u;
   const seam=smooth((Math.abs(t-band)-.026)*48);
   return blend(gold,blend(hue,canvas,smooth((t-band)*28)),seam);
  }
 });
 main.brace(top,corner,.058,.143);
 main.sheet(cleat,.006,.064,.349);
 main.sheet(deck(x-.077,-.774),.89,.038,.226);
 stay(k,top,deck(-.446,-.67),.051,.199);
 const nose=whaler?at(.154,.485):at(.482,.247);
 // Haul the jib along a fixed forestay. Only the clew and the belly
 // of the cloth cross the deck when the crew changes sheets.
 const peak=mast(.908),heel=at(x+.056,whaler?.416:.327);
 const fore=seasail(k,{
  pin:peak,slide:[0,0,0],style:'jib',sweep:0,furlTilt:0,ripple:0,
  sheetTravel:B*(whaler?.309:.386),
  crest:[peak,mix(peak,nose,.54),nose],after:[peak,mix(peak,heel,.415),heel],
  forward:[heel,mix(heel,nose,.517),nose],knee:.29,side:1,phase:1.57,bulge:B*.188,
  ribs:7,weight:.105,splay:0,stamp:whaler?FOLIO.branch:FOLIO.veil,
  color:(u,t)=>blend(blend(canvas,k.pale,.56),whaler?trim:hue,
   clamp(.08+smooth((.117-t)*17)+.76*smooth((u-.863)*8)))
 });
 stay(k,top,nose,.058,.11);
 for(const f of [-1,1]){
  const q=deck(whaler?.09:.438,f*(whaler?.84:.635));
  stay(k,q,nose,.048,.143);
  fore.sheet(deck(x+.032,f*.834),.29,.042,.28);
  stay(k,mast(.634),deck(x+.066,.843*f),.042,.206);
 }
 // Wood cheek and a collar at the mast step, below the high boom.
 b.tube(mast(.192),mast(.218),.532*A,gold,GOLD,10);
 belayingPins(k,whaler?-.232:-.172);
}

// A merchantman uses its two timber cargo masts as square-rigged sail
// stations. The moving cargo falls below the lower yard remain usable.
export function cargoMast(k,x,i,tip){
 const {L,B,A,b,gold,deck,trim,canvas,pale,outfit}=k;
 const foot=deck(x),h=L*(i?.491:.557)*(outfit.drive===3?1.128:1);
 const top=add(foot,[-.013*L,h,0]);
 const mast=stepMast(k,foot,top,.467,{stay:x,flag:.137,wide:.0181});
 const yoke=mast(.128);
 timber(k,yoke,tip,.306);
 stay(k,mast(.412),tip,.081,.154);
 stay(k,mast(.458),tip,.057,.132);
 for(const f of [-1,1])stay(k,mast(.388),deck(x-.04,.82*f),.054,.135);
 const peak=i?deck(.429):deck(-.407);
 stay(k,top,peak,.068,.624);
 const color=blend(canvas,0xf0b750,.239);
 for(let j=0;j<2;j++){
  const v=j?.953:.719,low=j?.741:.481;
  const pin=mast(v),span=B*(j?.822:1.098)*(i?.94:1);
  const P=(y,z,u=0)=>add(mast(y),[u*B,0,z*span]);
  const sail=seasail(k,{
   pin,slide:sub(mast(v-(j?.067:.016)),pin),style:'square',patched:!j,crossyard:true,sweep:.679,furlTilt:0,
   crest:[P(v-.026,-1),P(v+.024,0),P(v-.026,1)],
   after:[P(low,-.869,.077),P(low-.038,-.552,.069),P(low+.004,0,.112)],
   forward:[P(low+.004,0,.112),P(low-.038,.552,.069),P(low,.869,.077)],
   knee:.5,weight:.113,bulge:B*(j?.176:.257),splay:.021,phase:(i+j)*1.24,
   spar:headstick(k,.148,.5),ribs:9,stamp:k.C.motif||(j?FOLIO.veil:FOLIO.ginkgo),
   color:(u,t)=>{
    const hem=Math.min(u,1-u,t*.61,.619*(1-t));
    const a=blend(color,pale,j?.62:.041);
    return blend(a,trim,.91*smooth((.071-hem)*52)+.317*smooth((.183-hem)*12));
   }
  });
  for(const f of [-1,1]){
   const t=f===1?1:0;
   sail.brace(top,sail.loft(t),.055,.247);
   sail.sheet(deck(x-.061,.802*f),t,.051,.431);
  }
 }
 if(!i)belayingPins(k,-.18);
}
