import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {PEARL} from './forge.js';
import {faceOf} from '../game/pendulum.js';

// A two-sided marine chronometer. The barrel vault is the clock case.
// Its two counterweights can swing over the gun gallery on either side.
export function horloge(v,mat,lod){
 const k=prepare(v,mat,lod,[0x101e42,0x134583,0xffedd3,0x8bc8ff,0xfff1c9,0xffefd2,0xf5ad46]);
 const {b,s,L,B,A,H,deck,paint,pale,trim,dark,gold,glow,mid,near}=k;
 for(const f of sides){
  plating(k,f,{walk:false,wood:0x6e4735,edge:trim,mantlet:paint,boat:.139,shaft:-.411});
  scallop(k,f,{start:.498,end:.191,rake:2.254,ht:.922,stamp:FOLIO.branch,flare:1.113,accent:pale,material:IVORY});
  scallop(k,f,{start:-.497,end:-.203,rake:2.579,ht:.954,sink:.081,stamp:FOLIO.lashed,accent:trim});
  arcade(k,f);
  enamel(k,f);
  clockFace(k,f);
  if(mid){
   for(const [a,z] of [[-.487,-.146],[.174,.479]])deckRail(b,t=>deck(lerp(a,z,t),.919*f),L*.291,gold,pale,near,.973*A,19);
   lantern(b,deck(.36,.878*f,1.797*A),.382*A,gold,glow,near);
   capstan(b,deck(.344,.611*f),.591*A,near,gold);
  }
 }
 ends(k);
 const q=faceOf(s,1),R=q.radius,p=[q.origin[0],q.origin[1],0];
 const towerX=p[0];
 b.tube(add(p,[0,0,-.41*B]),add(p,[0,0,.41*B]),R*1.093,paint,LACQUER,mid?48:24);
 const chamber=[towerX,H+.177*L,0];
 // The clock is seated in the roof, with inspection ribs over the barrel.
 const point=(t,f,r=1.094)=>[towerX+R*r*Math.cos(t*PI),p[1]+R*r*Math.sin(t*PI),B*f];
 for(const x of [-.32,-.25,0,.25,.32])welt(b,36,t=>point(t,x),.121*A,gold,GOLD,6);
 for(let j=0;j<13;j++){
  const x=j/12;
  const u=point(x,-.4),w=point(x,.4);
  b.tube(u,w,.079*A,gold,GOLD,5);
  if(near)for(const z of [-.32,-.25,0,.25,.32])b.oval(...point(x,z),.139*A,.148*A,.14*A,gold,GOLD,7,4);
 }
 const fore=deckhouse(k,[.202*L,H+.109*L,0],L*.104,B*.368,.071*L,{roof:trim,windows:19,skirt:1.751});
 const aft=deckhouse(k,[-.317*L,H+.067*L,0],L*.138,B*.382,.078*L,{roof:paint,cap:.204,windows:23,skirt:1.376});
 const balcony=deckhouse(k,add(aft,[.033*L,0,0]),L*.108,B*.323,.081*L,{roof:trim,cap:.311,windows:17});
 const stem=add(balcony,[.014*L,.253*L,0]);
 stepMast(k,balcony,stem,.266);
 pennon(k,stem,.294*L,.032*L,pale);
 pennon(k,add(stem,[0,-.033*L,0]),.171*L,.019*L,pale);
 const seat=add(p,[0,.976*R,0]);
 const bell=deckhouse(k,seat,L*.057,B*.246,.053*L,{windows:15,cap:.499,roof:trim});
 const ridge=add(bell,[0,.043*L,0]);
 b.tube(bell,ridge,.267*A,gold,GOLD,8,.171*A);
 lantern(b,ridge,.714*A,gold,k.light,near);
 const cap=add(fore,[.057*L,.039*L,0]);
 b.tube(fore,cap,.237*A,gold,GOLD,9,.127*A);
 lantern(b,cap,.57*A,gold,glow,near);
 const cap2=add(bell,[0,.027*L,0]);
 if(mid){
  const line=t=>[cap2[0]+Math.cos(TAU*t)*4.41*A,cap2[1]-.019*L,cap2[2]+Math.sin(TAU*t)*3.439*A];
  welt(b,37,line,.144*A,gold,GOLD,6);
  for(let j=0;j<12;j++){
   const q=line(j/12);
   b.tube(add(q,[0,-2.627*A,0]),q,.085*A,gold,GOLD,6);
   if(j%3===0)lantern(b,q,.233*A,gold,glow,near);
  }
 }
 for(const f of sides){
  const stem=deck(-.423,.438*f,.048*L);
  stack(k,stem,.132*L,.014*L,.107,{color:trim});
  for(const d of sides){
   const hip=[towerX+d*.19*L,H+.251,A*f*4.023];
   const roof=add(p,[d*R*.642,R*.63,A*4.316*f]);
   const bent=[hip,add(hip,[d*.112*L,L*.283,.104*f*B]),add(roof,[d*.118*L,L*.047,.061*B*f]),roof];
   blade(b,bent,.597*A,paint,LACQUER,23,7,.311*A);
   for(const s of sides)blade(b,bent.map(v=>add(v,[s*.354*A,0,.261*A*f])),.129*A,gold,GOLD,26,7,.206*A);
  }
  const grille=[seat,add(seat,[-.026*L,-.005*L,3.977*A*f]),add(chamber,[-.129*L,6.937*A,3.774*A*f]),add(balcony,[0,0,3.947*A*f])];
  blade(b,grille,.463*A,gold,GOLD,22,7,.279);
  stay(k,add(bell,[0,0,2.157*A*f]),add(balcony,[.039*L,0,B*.19*f]),.054,.866);
  stay(k,ridge,add(fore,[0,0,B*.236*f]),.045,.671);
  stay(k,deck(-.437,.816*f),add(balcony,[0,0,.11*B*f]),.052,.539);
 }
 for(const d of sides){
  const tip=add(deck(d*.484,0),[L*d*(d>0?.111:.045),L*(d>0?.047:.043),0]);
  const foot=deck(d*.462,0,.459*A);
  const limb=(u,t)=>{
   const edge=d*.484;
   const width=deck(edge,.383)[2]+B*.036;
   return add(mix(foot,tip,u),[0,.68*A*wave(u),(2*t-1)*lerp(1.237*A,width,u)]);
  };
  surface(b,17,6,limb,trim,LACQUER,{stamp:FOLIO.ginkgo});
  welt(b,7,t=>limb(1,t),.181*A,gold,GOLD,6);
  for(const side of [0,1])blade(b,[limb(0,.5),limb(.5,side),limb(1,side)],.259*A,gold,GOLD,15,7,.168*A);
  if(mid){
   const pole=add(tip,[0,1.916*A,0]);
   b.tube(tip,pole,.104*A,gold,GOLD,7);
   lantern(b,pole,.316*A,gold,glow,near);
  }
 }
 const pedestal=[towerX,H-.03,0];
 b.tube(pedestal,chamber,.067*L,paint,LACQUER,23,.079*L);
 for(let i=0;i<9;i++){
  const a=add(pedestal,[0,(i+1)*A*1.213,0]);
  b.tube(a,add(a,[0,.157*A,0]),.073*L,gold,GOLD,19);
 }
 return k.finish();
}
function clockFace(k,f){
 const {b,L,B,A,H,s,near,mid,paint,trim,pale,dark,light,gold,glow}=k;
 const {origin:p,radius:r}=faceOf(s,f);
 const n=near?72:mid?46:28;
 const point=(x,y,z)=>add(p,[f*x*r,y*r,f*z*r]);
 const dial=(a,w,z)=>point(w*Math.sin(a),w*Math.cos(a),z);
 const ring=(z,t,Rc,c,m,h=Rc)=>b.tube(point(0,0,z),point(0,0,z+t),r*Rc,c,m,n,r*h);
 const edge=(z,h,R,c=gold)=>welt(b,n,t=>dial(TAU*t,R,z),r*h,c,GOLD,6);
 ring(-.157,.243,1.127,trim,LACQUER,1.084);
 ring(-.091,.041,1.123,gold,GOLD);
 ring(.051,.069,1.119,gold,GOLD,1.108);
 ring(.117,.049,1.091,paint,LACQUER,1.073);
 ring(.141,.049,.999,gold,GOLD,.986);
 // Ivory aperture and one window for the lunar phase.
 const face=(u,t)=>dial(u*TAU,t*.961,.191+.019*(1-t*t));
 surface(b,n,mid?14:7,face,(u,t)=>shade(blend(0xfff6df,pale,.229),1.223+.014*wave(.676*t)-.397*t**8),CLOTH,{wrapU:true,fixed:true});
 if(mid){edge(.221,.005,.682,0xd6a571);edge(.219,.003,.417,0xdaa85c)}
 edge(.208,.024,.969);edge(.165,.014,1.069);
 if(near)edge(.222,.003,.741,0xbd7139);
 for(let i=0;i<(mid?60:12);i++){
  const thick=!mid||i%5===0,a=i*TAU/(mid?60:12);
  b.tube(dial(a,thick?.788:.874,.224),dial(a,.942,.224),r*(thick?.018:.008),dark,IRON,6);
  if(thick){
   const tail=dial(a,.73,.226);
   b.oval(...tail,.018*r,.021*r,.011*r,0x8a482c,IRON,6,4);
  }
  if(mid){
   const q=dial(a,1.038,.164);
   b.tube(q,add(q,[0,0,f*.077*A]),.102*A,gold,GOLD,6);
  }
 }
 if(near)for(let i=0;i<4;i++){
  const a=i*PI*.5;
  if(i===2)continue;
  for(const z of [-1,1]){
   b.tube(dial(a+z*.043,.815,.226),dial(a+z*.043,.93,.226),r*.009,0x915029,IRON,7);
  }
 }
 const panel=(u,t)=>{
  const x=(2*u-1)*.596;
  return point(x,lerp(-Math.sqrt(.846-x*x),.553*wave(u)**.713-.723,t),.228);
 };
 surface(b,mid?31:16,mid?17:9,panel,(u,t)=>blend(paint,0x08143e,.31+.373*wave(u)),LACQUER);
 for(const v of [0,1])welt(b,29,u=>panel(u,v),.117*A,gold,GOLD,6);
 const crescent=(u,t)=>{
  const a=PI*(.613+1.341*u),d=.176;
  return point(d*Math.cos(a)+d*t*.701*wave(u)*.811,-.517+d*Math.sin(a)+.043*t*wave(u),.247);
 };
 surface(b,27,8,crescent,0xffb535,LAMP);
 if(mid)for(let i=0;i<24;i++){
  const t=.086+.818*((i*31+15)%24)/23,y=((i*37+21)%24)/23;
  if(t>.311&&t<.68)continue;
  const p=panel(t,y);
  b.oval(...p,.083*A,.076*A,.091*A,glow,LAMP,6,4);
 }
 const pivot=point(0,0,.231);
 for(const [name,length,w] of [['hour',.583,.038],['minute',.816,.026],['second',.819,.007]]){
  if(name==='second'&&!mid)continue;
  const hand=new Forge(name,k.lod),c=name==='second'?0xc52e25:0x101426;
  const depth=f*(name==='second'?.447:name==='hour'?.101:.287)*A;
  const stem=(y,x=0)=>[x*w*r,r*y*length,depth];
  hand.tube(stem(-.189),stem(.82),w*r,c,LACQUER,8,.717*w*r);
  const leaff=(u,t)=>{
   const angle=PI*2*t;
   return [Math.cos(angle)*r*w*1.909*wave(u)**1.187,(.501+.57*u)*length*r,depth+w*r*Math.sin(angle)*wave(u)*.671];
  };
  surface(hand,mid?13:7,8,leaff,(u,t)=>blend(c,gold,.076+.063*wave(t)),LACQUER);
  if(mid&&name!=='second'){
   const ray=t=>add(stem(.32+.571*t),[0,0,f*w*r]);
   welt(hand,9,ray,w*r*.313,gold,GOLD,5);
  }
  k.moving(hand,pivot,{type:'hourHand',f,name});
 }
 ring(.239,.117,.071,paint,IRON);
 ring(.353,.026,.056,gold,GOLD);
 b.oval(...point(0,0,.383),.037*r,.037*r,.026*r,glow,LAMP,8,6);
 const rod=new Forge(761,k.lod);
 const hinge=point(0,-.927,.051),y=(hinge[1]-H-A*3.17);
 const P=d=>[0,-d*y,0];
 for(const z of [-1,0,1]){
  const off=[z*.206*A,0,0];
  rod.tube(off,add(P(.934),off),z?.073*A:.147*A,gold,GOLD,7);
 }
 rod.oval(...P(1),A*1.729,A*1.816,A*.681,gold,GOLD,mid?19:11,mid?13:7);
 const bob=t=>add(P(1),[A*1.976*Math.cos(t*TAU),A*1.976*Math.sin(t*TAU),0]);
 welt(rod,28,bob,.138*A,gold,GOLD,6);
 rod.tube(add(P(1),[0,0,f*.379*A]),add(P(1),[0,0,f*.687*A]),.91*A,trim,LACQUER,14);
 rod.oval(...add(P(1),[0,0,f*.701*A]),.463*A,.509*A,.171*A,glow,LAMP,9,7);
 k.moving(rod,hinge,{type:'swingBob',f});
}

function arcade(k,f){
 const {s,b,L,A,B,H,deck,gold,pale,near,mid,trim,paint,glow}=k;
 const {origin:p,radius:r}=faceOf(s,f);
 const X=p[0],Y=H+.148*L;
 const n=mid?29:16;
 // The moving weight passes under a fixed arch. Twenty-four hours are
 // struck by the pin wheel on the same axle as the time signal.
 for(const d of sides){
  const foot=z=>[X+d*r*z,H+.449*A,.432*f*B];
  const span=(u,t,q=0)=>{
   const a=u*PI*.5;
   const x=X+r*(.69+.336*t)*d*Math.sin(a);
   const h=(Y-H)*(.904+.416*t);
   return [x,H+h*Math.cos(a)**.877,f*(B*(.48+.021*t)+.021*r*wave(u)+q)];
  };
  surface(b,n,12,span,(u,t)=>blend(trim,paint,.451+.217*wave(u)),LACQUER,{stamp:FOLIO.lashed});
  for(const t of [0,1])welt(b,n,u=>span(u,t),.174*A,gold,GOLD,6);
  for(const w of [.72,.891]){
   const a=foot(w),q=add(a,[0,7.811*A,0]);
   b.tube(a,q,.417*A,paint,LACQUER,11,.327*A);
   for(const t of [.01,.13,.707,.93])b.tube(mix(a,q,t),mix(a,q,t+.049),A*.549,gold,GOLD,10);
  }
  const gear=[X+1.583*r*d,Y+.931*r,B*.343*f];
  b.tube([gear[0],gear[1],0],gear,.912*A,gold,GOLD,12);
  const train=new Forge(452,k.lod);
  wheel(train,[0,0,0],r*.431,k,near,mid,{geared:true,sectors:12,tyre:.074,spoke:.04,lantern:false,rake:.006});
  k.moving(train,gear,{type:'train',f,d});
  const axis=[foot(.8),add(gear,[0,-r*.923,0]),gear];
  const behind=(u,t)=>[lerp(X+r*.784*d,X+2.031*r*d,u),H+r*(.05+t*(d>0?.829:.673)),B*f*(.361+.039*wave(u))];
  const windows=mid?8:4;
  for(let j=0;j<windows;j++){
   const a=(u,t)=>behind((j+.07+.86*u)/windows,.136+(.64+.144*wave(u))*t);
   surface(b,7,3,a,(u,t)=>blend(0x692414,0xffbc4f,.423+.572*wave(t)),CABIN);
   welt(b,8,t=>a(t,1),.129*A,gold,GOLD,5);
   b.tube(behind(j/windows,0),behind(j/windows,1),.217*A,gold,GOLD,6,.14*A);
   if(near)b.line(a(.5,0),a(.5,.99),.047*A,paint,IRON);
   if(mid&&j%2===1)lantern(b,add(a(.5,.57),[0,0,.369*A*f]),.214*A,gold,glow,near);
  }
  for(const t of [0,.093,1])welt(b,21,u=>behind(u,t),.161*A,gold,GOLD,6);
  blade(b,axis,.717*A,paint,LACQUER,18,8,.563*A);
  if(mid)for(let i=0;i<5;i++)lantern(b,span(.2+.153*i,.747,.116),.193*A,gold,glow,near);
 }
 const platform=u=>[X+L*(u-.5)*.369,H+.226*A,f*(B*.496+1.211*A*wave(u))];
 const floor=(u,t)=>add(platform(u),[0,0,-t*f*B*.213]);
 surface(b,24,6,floor,0x733a33,PLANK);
 if(mid)deckRail(b,platform,L*.363,gold,paint,near,.699*A,19);
 welt(b,24,platform,.241*A,gold,GOLD,7);
}
function enamel(k,f){
 const {s,b,A,L,B,H,deck,section,rim,mid,near,gold,trim,pale,dark,paint}=k;
 for(const d of sides){
  const fore=d>0;
  const heel=deck(d*.077,.944*f);
  const tip=add(deck(d*.484,f*.383),[L*d*(fore?.111:.045),L*(fore?.047:.043),B*.036*f]);
  const rise=[heel,add(deck(d*.201,.961*f),[0,5.681*A,.414*A*f]),add(deck(d*.377,.924*f),[0,3.891*A,.936*A*f]),add(tip,[-L*d*.083,L*.008,.037*B*f]),tip];
  const floor=[heel,rim(.231*d,f),rim(.377*d,f),rim(.495*d,f),tip];
  const curl=(u,t,q=0)=>add(mix(bezier(floor,u),bezier(rise,u),t),[0,0,f*(q+A*(1.113*wave(t)*wave(u)+.311*wave(u)))]);
  surface(b,mid?44:22,mid?16:8,curl,(u,t)=>blend(paint,trim,.279+.673*wave(t)),LACQUER,{stamp:k.motif||FOLIO.branch});
  for(const t of [0,1])welt(b,38,u=>curl(u,t),u=>A*(.066+.126*wave(u)),gold,GOLD,6);
  const white=(u,t)=>{
   const v=fore?.266+.647*u:.171+.62*u;
   const c=fore?.196+.651*u:.333+.413*u;
   return curl(v,c+.68*(t-.5)*wave(u),.073+.219*wave(t)*wave(u));
  };
  surface(b,36,12,white,(u,t)=>shade(pale,.956+.113*wave(t)),IVORY,{stamp:FOLIO.lashed});
  for(const v of [0,1])welt(b,24,t=>white(t,v),t=>A*(.057+.086*wave(t)),gold,GOLD,6);
  const tower=[d*L*.104,H+L*.117,B*.476*f];
  const hook=add(curl(fore?.445:.561,.77),[L*d*.017,L*(fore?.018:.031),-.044*f*B]);
  const high=fore?.061:.197;
  const top=[heel,add(tower,[0,high*.647*L,0]),add(tower,[.077*L*d,high*.571*L,0]),add(hook,[-.049*L*d,high*L,0]),hook];
  const arch=[heel,add(tower,[0,high*.28*L,0]),add(hook,[-.053*L*d,high*.687*L,0]),hook];
  const collar=(u,t)=>add(mix(bezier(arch,u),bezier(top,u),t),[0,A*wave(t)*wave(u),f*B*.033*wave(u)*wave(t)]);
  surface(b,34,12,collar,fore?trim:pale,fore?LACQUER:IVORY,{stamp:FOLIO.branch});
  for(const line of [top,arch])blade(b,line,.211*A,gold,GOLD,26,7,.109*A);
  for(const t of [.151,.838])welt(b,31,u=>collar(u,t),.042*A,gold,GOLD,5);
  for(let i=1;i<7;i++){
   const x=i/8,base=collar(x,0);
   const keel=deck(d*lerp(.069,fore?.257:.309,x),.794*f);
   b.tube(keel,base,.191*A,paint,LACQUER,7,.128*A);
   if(mid){
    b.tube(mix(base,keel,.04),mix(base,keel,.097),.226*A,gold,GOLD,9);
    b.line(add(keel,[0,0,.173*f*A]),add(base,[0,0,f*.122*A]),.059*A,gold,GOLD);
   }
  }
 }
}
