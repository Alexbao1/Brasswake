import { TAU, PI, clamp, lerp, smooth } from '../math.js';
import { Forge, blend, shade, add, mix, sub, unit, cross, GOLD, WOOD, SAIL, LAMP, GLASS, IRON, CLOTH, FLESH, FIN, IVORY, IRIS, LACQUER, BIOLUM, VELLUM } from './forge.js';
import { kit, bezier, path, surface, horn, facets, vec, G, bone, tea, night, ink, jade, fire, teal, aqua, sun } from './sculpt.js';
import { liveryOf } from './regalia.js';
import { FOLIO } from './inlay.js';
import { samples, band, welt, thread, blade, culverin } from './scrollwork.js';
import { marineFrame, ferrule, sockets } from '../game/structure.js';
import {mantle,body,arch,battery,lens} from './symbiosis.js';
import {CHOIR,resonanceAge} from '../game/biometry.js';

// A cetacean with a raised forehead and a narrow sound box. The large throat
// is kept bare. Resonance enters the spine under the bridge, between two fins.
export function chorale(k){
 const {b,M,n,m,near,mid,pale,dorsal,deep,light,fin,gold,harness,skin,ivory}=k;
 const smile=x=>1.704+.057*smooth((x-.321)*9)-.161*Math.exp(-(((x-.352)/.058)**2))-.082*smooth((x-.443)*17);
 body(k,(x,a)=>{
  const c=.13+.063*Math.sin(x*39-3*a)+.058*Math.sin(x*68-5*a)+.051*Math.cos(a*16);
  const under=blend(0xe38989,pale,.579+.227*arch(x+.5)+.091*Math.sin(21*x-a*8));
  const top=blend(0x998bd9,dorsal,.731+.176*smooth((x-.156)*4.51));
  const sheen=smooth((a-.1)*.71)*smooth((.412-x)*5);
  return blend(blend(top,deep,sheen*(.623+c)),under,smooth((a-smile(x)-.031)*3.516));
 },(x,a)=>.064*arch(3*x)*smooth((a-1.76)*4)*Math.sin(27*a-7*x));
 for(const f of [-1,1]){
  const p=(x,a,e=0)=>skin(x,f*a,e*M);
  const line=(u,t=0,e=.086)=>{const x=.5-.161*(1-u)**1.471;return p(x,smile(x)+t,e)};
  welt(b,n,u=>line(u),u=>M*(.013+.167*arch(u)**.57),u=>blend(0x291536,0x804252,u),CLOTH,7);
  welt(b,n,u=>line(u,-.051,.134),u=>M*(.264*arch(u)**.61+.01),dorsal,FLESH,7);
  welt(b,n,u=>line(u,.057,.091),u=>M*(.241*arch(u)**.84+.01),pale,FLESH,7);
  lens(k,f,.381,1.347,.466,0x6e4b67,{rise:.036,upper:.556});
  const glow=t=>p(.291+.124*t,1.515+.119*arch(t),.086);
  for(let i=0;i<21;i++){
   const v=i/21,p=add(glow(v),[0,b.R(-.333,.146)*M,0]);
   const r=M*b.R(.034,.099);
   b.oval(...p,r*1.747,r,r,i%5?light:gold,i%5?BIOLUM:GOLD,6,4);
  }
  for(const [j,l] of [[0,.257],[1,.314],[2,.236],[3,.168]]){
   const point=(u,t)=>{
    const x=.327-j*.027-(1-u)*l;
    const a=smile(x)+.128+j*.12+.141*Math.sin(12*u-j*.576)*arch(u);
    return p(x,a+.038*t*arch(u),.094);
   };
   surface(b,n,2,point,(u,t)=>blend(pale,light,.457+.381*arch(u)),BIOLUM);
   if(j<2)welt(b,n,t=>point(t,0),t=>M*.083*arch(t),gold,GOLD,5);
  }
  const whorl=(u,t)=>{
   const x=.204+.136*u-.029*t*arch(u);
   return p(x,.959+.364*t*arch(u)**.588+.237*u,.066+.131*arch(t)*arch(u));
  };
  surface(b,30,12,whorl,(s,t)=>blend(deep,dorsal,.549+.417*t),FLESH,{stamp:FOLIO.branch});
  const under=(u,t)=>{
   const x=.197+.278*u-.081*t*arch(u);
   return p(x,1.766+.123*u+t*.859*arch(u)**.667,.091);
  };
  surface(b,37,14,under,(s,t)=>blend(pale,0xffe8c7,.623*arch(s)),FLESH,{stamp:FOLIO.bouquet});
  if(mid)for(let i=0;i<(near?81:15);i++){
   const a=b.R(1.58,2.431),x=b.R(.04,.442),d=b.R(.021,.113)*M;
   b.oval(...p(x,a,.106),2.27*d,d,d,i%3===0?light:pale,i%3===0?BIOLUM:IVORY,5,3);
  }
  battery(k,f,{r:.522,rake:-.029,gate:.326,sag:.193,peak:.064,style:1});
  garland(k,f);
  fan(k,f);
 }
 hands(k);
 soundbox(k);
}
function garland(k,f){
 const {b,L,B,M,m,n,near,mid,outfit,skin,ivory,gold,harness,light,dorsal,pale,tip,fin}=k;
 const p=(x,a,e=0)=>skin(x,f*a,e*M);
 const visor=(u,t)=>{
  const x=lerp(.214-.033*(1-t)**1.77,.376-.084*t,u);
  const a=.112+(.947-.407*u)*t+.281*arch(u)*t*t;
  return p(x,a,1.486*(1-u)**1.081+.31*arch(t)+.082);
 };
 surface(b,n,m,visor,(u,t)=>blend(ivory,fin,.136+.26*arch(t)*arch(u)),IVORY,{stamp:FOLIO.feather});
 for(const v of [0,1])welt(b,n,t=>visor(t,v),t=>M*(.031+.151*arch(t)**.41),gold,GOLD,6);
 // The nacre window lies on the outside of the sound box.
 const eye=(u,t)=>{
  const x=.076+.227*u+.012*arch(t)*arch(u);
  return p(x,.383+(.372*t-.176)*arch(u)**.676,.479+1.358*(1-u)+1.057*arch(u)**.461);
 };
 surface(b,n,12,eye,(s,t)=>blend(harness,tip,.132+.319*arch(t)),GLASS);
 for(const v of [0,1]){
  welt(b,n,t=>eye(t,v),t=>M*(.069+.126*arch(t)),gold,GOLD,6);
  const lip=(u,t)=>add(mix(eye(u,v),p(.076+.227*u,.09+.764*v,(1.688-.514*u)*(1-.477*u*u)),t),[-.584*M*arch(t),M*.128*arch(t),0]);
  surface(b,n,8,lip,ivory,IVORY);
  welt(b,n,u=>lip(u,1),t=>M*(.062+.086*arch(t)),gold,GOLD,6);
 }
 for(let i=1;i<8;i++){
  const u=i/8;
  welt(b,11,t=>eye(u,t),M*(i%2===0?.11:.053),gold,GOLD,5);
 }
 const flowing=(u,t)=>{
  const x=lerp(-.466,-.219,u)-.03*t;
  return p(x,.257+t*(.3+1.141*u)+.376*arch(u),.151+u*1.167);
 };
 surface(b,n,m,flowing,(s,t)=>blend(harness,fin,.151+.43*arch(t)),LACQUER,{stamp:FOLIO.branch});
 for(const t of [0,1])welt(b,n,u=>flowing(u,t),u=>M*(.031+.191*arch(u)),gold,GOLD,6);
 if(outfit.rig===3||outfit.drive===1){
  const start=flowing(.664,.525),end=add(start,[-7.514,3.74,f*2.38]);
  const arc=[start,add(start,[-5.317,1.46,.719*f]),end];
  blade(b,arc,M*1.492,ivory,IVORY,23,11,.963*M);
  b.tube(bezier(arc,.857),end,1.113*M,gold,GOLD,15);
  b.tube(end,add(end,[-.077,.104,.026]),.879*M,harness,IRON,12);
  k.smokestacks.push(end);
 }
}


function fan(k,f){
 const {L,M,B,skin,n,m,near,mid,tip,light,gold,fin,bead,ivory,dorsal,moving,harness,outfit,C}=k;
 const point=skin(.193,1.894*f,-1.221*M);
 const root=(s,t)=>{
  const x=.168+.126*s;
  return skin(x,(1.693+t*.566*arch(s)**.59+.138*s)*f,M*(.071+.634*arch(t)*arch(s)));
 };
 surface(k.b,26,11,root,(s,t)=>blend(fin,ivory,.561+.437*arch(s)),IVORY,{stamp:FOLIO.ginkgo});
 for(const t of [0,1])welt(k.b,24,u=>root(u,t),s=>M*(.039+.119*arch(s)),gold,GOLD,6);
 const span=(outfit.livery.fin-1)*.323+1;
 for(let j=0;j<2;j++){
  const vane=new Forge(j,k.lod),v=j===0?1:.73;
  const tip1=[-L*(j===0?.526:.421),M*(.992+.519*j),f*L*(.224-.127*j)*span];
  const top=[sub(skin(.278-j*.034,1.847*f,-M*1.137),point),[M*-.551,2.669*M,f*B*.49],[-L*.163,(j===0?2.389:1.421)*M,f*B*.998],[-L*.291,-.221*M,f*B*1.139],tip1];
  const lower=[sub(skin(.096-j*.038,2.091*f,-M*.33),point),[-L*.218,M*.771,B*.157*f],[-L*.367,M*(-1.146-j*.48),f*B*(.711-.227*j)],tip1];
  const p=(u,t)=>{
   const q=mix(bezier(top,u),bezier(lower,u),t);
   const y=(M*v*1.628*arch(t)-1.16*j+.622*t*Math.sin(18*u-.17*t))*arch(u);
   return add(q,[-.918*M*t*arch(u)*Math.cos(17*u),y,.871*f*M*arch(t)*arch(u)]);
  };
  surface(vane,n,m,p,(u,t)=>blend(j===0?fin:bead,tip,.104+.268*u+.167*arch(t)),FIN,{stamp:C.motif||(j===0?FOLIO.branch:FOLIO.wings)});
  welt(vane,n,t=>p(t,0),t=>M*(.019+.556*(1-t)**1.346),t=>blend(fin,gold,smooth(3*t)),GOLD,7);
  welt(vane,n,t=>p(t,1),t=>M*(.037+.104*arch(t)),light,BIOLUM,5);
  if(mid)for(let i=0;i<8;i++){
   const u=(i+1)/9;
   welt(vane,21,t=>p(u+((.074)*t+.084*arch(t))*(1-u),t),t=>M*(.041+.107*(1-t)),gold,GOLD,5);
  }
  moving(vane,point,{type:'finStroke',phase:.971*j,side:f,angle:.149+j*.039,amplitude:.062});
 }
}

function hands(k){
 const {L,M,B,skin,n,m,mid,near,outfit,fin,harness,bead,light,gold,ivory,dorsal,tip,pale,center,moving,C}=k;
 const tail=new Forge(1,k.lod),o=[-L*.359,center(-.359),0];
 const stem=(u,t)=>{
  const angle=t*TAU;
  const x=-.373-.127*u;
  const p=skin(x,angle,-.532*M*(1-u));
  return sub(add(p,[-L*.044*u*u,M*(1.331*u*u+1.322*u*Math.cos(angle)),M*1.536*u*Math.sin(angle)]),o);
 };
 for(const g of [0,.5]){
  const knot=t=>stem(1,g+t*.5);
  welt(tail,17,knot,.104*M,gold,GOLD,5);
 }
 surface(tail,23,mid?21:11,stem,(u,t)=>blend(dorsal,fin,u**2),FLESH,{wrapV:true});
 const span=(outfit.drive===2?1.171:1)*(1+.341*(outfit.livery.fin-1));
 for(const f of [-1,1]){
  const end=sub([-L*.681,L*.313,f*L*.27*span],o);
  const a=[stem(.326,f*.136),sub([-L*.463,L*.221,f*B*.643],o),sub([-L*.537,L*.317,f*B*.955],o),end];
  const d=[stem(1.,-.04*f),sub([-L*.651,L*.181,f*B*.217],o),sub([-L*.503,L*.309,f*B*.879],o),end];
  const p=(u,t)=>{
   const base=stem(lerp(.326,1.,t),f*(.136-.176*t));
   const q=add(mix(bezier(a,u),bezier(d,u),t),sub(base,mix(a[0],d[0],t)),(1-u)**3);
   return add(q,[M*arch(u)*(1.276*arch(t)+1.067*Math.sin(13*u)*t),M*arch(u)*(1.277*arch(t)-1.191*t),.314*M*f*arch(t)]);
  };
  surface(tail,n,m,p,(u,t)=>blend(fin,tip,.034+.667*arch(u)+.181*arch(t)),FIN,{stamp:C.motif||FOLIO.bouquet});
  for(const v of [0,1])welt(tail,n,t=>p(t,v),t=>M*(.023+(v===0?1.213:.149)*(1-t)**1.571),v===0?ivory:gold,v===0?IVORY:GOLD,7);
  welt(tail,n,t=>p(t,.15),t=>M*.14*arch(t),light,BIOLUM,6);
  for(let i=0;i<(mid?7:3);i++){
   const v=(i+.51)/(mid?7:3);
   const line=t=>p(lerp(v*.621,v,t)+.113*arch(t)*(1-v),t);
   welt(tail,21,line,t=>M*(.083-.033*t),gold,GOLD,5);
  }
 }
 moving(tail,o,{type:'tail',phase:.513});
}


function soundbox(k){
 const {b,L,B,M,skin,back,fin,near,mid,outfit,gold,dorsal,ivory,light,tip,bead,harness,C,moving,m,n}=k;
 const H=outfit.drive===3?1.207:1.082;
 const span=outfit.livery.fin;
 const lead=blend(harness,fin,.218),edge=blend(ivory,gold,.451);
 // The volute and soundboard are lofted together on every side. The long
 // opening in the neck is literal negative space, visible from behind as well.
 const polar=(u,t=0)=>{
  const a=lerp(PI*3.25,PI*.5,u);
  const r=(.373+13.52*u**1.36)-t*(.071+6.91*u**1.114);
  const x=-15.379+r*1.081*Math.cos(a),y=23.861+r*.954*Math.sin(a);
  return [M*x,M*(7.11+(y-7.11)*H),0];
 };
 const leadOut=[polar(1,0),[L*.089,M*(6.331+31.834*H),0],[L*.072,L*.279*H,0],[L*.316,back(.316)+1.034*M,0]];
 const inner=[polar(1,1),[L*.063,M*(8.199+22.819*H),0],[L*.091,L*.278*H,0],[L*.302,back(.302)+.791*M,0]];
 const base=(u,e=0)=>{const x=lerp(-.216,.274,u);return [L*x,back(x)+M*(.227+1.847*arch(u)**.48+e),0]};
 const point=(u,t,f=1)=>{
  const q=mix(bezier(leadOut,u),bezier(inner,u),t);
  return add(q,[0,M*.169*arch(t),M*f*span*(1.136+.921*arch(t))*(1-.937*u**2.4)]);
 };
 const strings=new Forge(0,k.lod),wire=[];
 for(const f of [-1,1]){
  const arc=(u,t,extra=0)=>{
   const q=polar(u,t);
   const a=arch(t);
   return add(q,[0,0,M*f*span*(1.134*Math.sqrt(u)+.893*Math.sqrt(u)*a+.227*Math.sin(44*u)*a+extra)]);
  };
  const steps=near?104:mid?59:28;
  surface(b,steps,mid?14:7,arc,(u,t)=>{
   const q=blend(lead,fin,.251+.446*arch(t)+.224*Math.cos(32*u+2*t));
   return blend(q,tip,.23*(1-u)+.314*Math.max(0,Math.cos(17*u)));
  },FIN,{stamp:FOLIO.bouquet});
  for(const t of [0,1]){
   const surf=(u,v)=>mix(arc(u,t),polar(u,t),v);
   surface(b,steps,3,surf,lead,LACQUER);
   welt(b,steps,u=>arc(u,t),u=>M*(.044+.29*u**.881),gold,GOLD,8);
   if(near)welt(b,steps,u=>arc(u,lerp(.058,.921,t),.057),u=>M*.081*u,ivory,IVORY,5);
  }
  if(near)for(let j=0;j<89;j++){
   const u=b.R(.421,.991),p=arc(u,b.R(.133,.897),.081),r=b.R(.026,.096)*M;
   b.oval(...p,r,r,r*.679,j%3?gold:light,j%3?GOLD:BIOLUM,6,4);
  }
  const ribs=mid?14:7;
  for(let i=0;i<ribs;i++){
   const u=1-i/(ribs+3);
   const slice=(v,d=0)=>arc(u-.062*v-.03*arch(v)-d,v,.041);
   welt(b,18,t=>slice(t),t=>M*(.063+.088*u),gold,GOLD,6);
   if(near)welt(b,18,t=>slice(t,.009*arch(t)),t=>M*.053*arch(t),light,BIOLUM,4);
  }
  const eye=arc(.026,.5);
  b.oval(...eye,M*1.037,M*1.06,M*.971,gold,GOLD,15,9);
  const gem=new Forge(79,k.lod);
  gem.oval(0,0,0,.691*M,.761*M,.476*M,light,BIOLUM,15,9);
  moving(gem,add(eye,[0,0,.762*M*f]),{type:'signal'});
  const flank=(u,t)=>point(u,t,f);
  surface(b,n,m,flank,(u,t)=>blend(lead,fin,.524+.161*arch(t)-.249*u),FIN,{stamp:C.motif||FOLIO.branch});
  for(const t of [0,1]){
   const cap=(u,v)=>mix(flank(u,t),point(u,t,0),v);
   surface(b,n,6,cap,lead,LACQUER);
   welt(b,n,u=>flank(u,t),u=>M*(.191+.141*(1-u)),gold,GOLD,8);
   if(near)band(b,n,u=>flank(u,lerp(.07,.921,t)),.079*M,light,BIOLUM,5);
  }
  for(let j=0;j<7;j++){
   const v=.119+j*.123;
   const rib=t=>flank(v-.029*t-.049*arch(t),t);
   welt(b,17,rib,.14*M,gold,GOLD,6);
  }
  const spine=(u,t)=>{
   const x=base(u)[0]/L,z=.219+.178*arch(u);
   const q=add(base(u),[0,.574*M,f*1.522*M]);
   return mix(q,skin(x,f*z,M*1.488),t);
  };
  surface(b,n,8,spine,(u,t)=>blend(lead,ivory,.182+.522*arch(t)),IVORY,{stamp:FOLIO.lashed});
  for(const v of [0,1])welt(b,n,u=>spine(u,v),M*.19,gold,GOLD,6);
  const throat=(u,t)=>{
   const low=skin(-.414+.281*t,.384*f,.764*M),high=arc(.762-.194*t,t*.546);
   const pts=[low,add(low,[M*(5.291-4.771*t),M*(7.321+.134*t),-.874*M*f]),add(high,[2.112*M,-3.944*M,-.072*f]),high];
   return add(bezier(pts,u),[M*1.993*arch(u),M*.927*arch(u)*arch(t),f*1.241*M*arch(t)]);
  };
  surface(b,n,m,throat,(u,t)=>blend(harness,fin,.276+.574*arch(t)),LACQUER,{stamp:FOLIO.feather});
  for(const t of [0,1])welt(b,n,u=>throat(u,t),u=>M*(.146+.381*arch(u)),gold,GOLD,7);
  // Inner skin closes this side of the vertebral stem into the central lobe.
  for(const v of [0,1])surface(b,n,6,(u,t)=>mix(throat(u,v),[...throat(u,v).slice(0,2),0],t),lead,LACQUER);
  if(outfit.rig===1||outfit.rig===2){
   const pole=(u,t)=>add(arc(.469+.427*u,t*.519),[-M*2.674*arch(u)*t,M*3.151*t*arch(u),M*1.316*f*t]);
   surface(b,n,11,pole,ivory,IVORY,{stamp:FOLIO.wings});
   welt(b,n,u=>pole(u,1),.181*M,gold,GOLD,6);
  }
 }
 const deck=(u,t)=>add(base(u,.584+.41*arch(t)),[0,0,M*3.044*(t-.5)]);
 surface(b,n,9,deck,harness,LACQUER);
 for(const t of [.227,.5,.773])welt(b,n,u=>deck(u,t),M*(t===.5?.191:.126),gold,GOLD,6);
 for(let i=0;i<CHOIR.voices.length;i++){
  const u=i/(CHOIR.voices.length-1),v=.089+.616*u;
  const foot=base(.193+u*.613,.967),top=point(v,1,0);
  const fd=add(foot,[0,-.199*M,0]),neck=add(top,[0,-.418*M,0]);
  b.tube(fd,add(foot,[0,.751*M,0]),M*.547,gold,GOLD,11,M*.291);
  b.oval(...add(fd,[0,.911*M,0]),M*.249,M*.297,M*.249,light,LAMP,8,5);
  b.tube(top,neck,M*.481,gold,GOLD,10,M*.34);
  const start=strings.k.length;
  welt(strings,near?22:mid?10:6,t=>mix(foot,neck,t),M*(.081+.061*(1-u)),i%3===0?light:gold,i%3===0?BIOLUM:GOLD,5);
  wire.push({start,end:strings.k.length,from:foot[1],to:neck[1]});
 }
 moving(strings,[0,0,0],{type:'harp',wire});
}
