import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {beak} from '../game/breacher.js';
import {blossom} from './blossom.js';

// The ram, apron and overlapping shoulder plates converge at the same keel.
// The upper row slides over the bevel of the lower without blocking a gun.
export function heather(v,mat,lod){
 const k=prepare(v,mat,lod,[0x4e1028,0xce123d,0xffba87,0xff912b,0xffcad3,0xff3819,0xffad47,0xff9c21]);
 const {s,A,L,B,H,b,near,mid,deck,gold,glow,dark,pale,trim,paint}=k;
 const frame=beak(s);
 for(const f of sides){
  plating(k,f,{walk:false,wood:0x683630,edge:trim,mantlet:paint,boat:-.251,shaft:-.402,dim:.969});
  scallop(k,f,{start:-.499,end:-.216,sink:.086,ht:.961,accent:trim,stamp:FOLIO.lashed});
  bladeRam(k,f,frame);
  shoulders(k,f);
  engine(k,f);
  if(mid){
   deckRail(b,t=>deck(-.491+.289*t,.958*f),L*.291,gold,paint,near,.816*A,13);
   capstan(b,deck(-.434,.644*f),.526*A,near,gold);
   lantern(b,deck(-.477,.877*f,.667*A),.329*A,gold,glow,near);
  }
 }
 ends(k,{builtInRam:true});
 // A low protected conning cupola is seated in the final bearing.
 const hinge=[.059*L,H+.119*L,0];
 const rim=u=>add(hinge,[.089*L*Math.cos(TAU*u),0,.309*B*Math.sin(TAU*u)]);
 const drum=(u,t)=>add(rim(u),[L*.016*t*Math.cos(TAU*u),-2.477*A*t,.044*B*t*Math.sin(TAU*u)]);
 surface(b,mid?39:19,6,drum,(u,t)=>blend(0x512633,dark,.417*wave(t)),IRON,{wrapU:true});
 for(const t of [.271,.619])welt(b,mid?39:21,u=>drum(u,t),.139*A,gold,GOLD,6);
 if(mid)deckRail(b,rim,.239*L,gold,trim,near,.57*A,24);
 const tail=deck(-.438);
 grate(b,tail,L*.056,B*.192,gold,near);
 const spur=add(tail,[-.064*L,.094*L,0]);
 pennantStaff(k,tail,spur,.151,.173);
 for(const f of sides)stay(k,deck(-.471,f*.866),spur,.043,.16);
 const crown=deckhouse(k,hinge,.091*L,.303*B,L*.053,{roof:trim,skirt:.82,cap:.261,windows:18});
 const cap=deckhouse(k,add(crown,[-.012*L,0,0]),.052*L,B*.193,L*.048,{roof:paint,cap:.24,windows:14});
 const h=add(cap,[-.012*L,.067*L,0]);
 pennantStaff(k,cap,h,.243,.149);
 pennon(k,add(h,[.147,-1.279*A,0]),L*.17,L*.013,k.pennant);
 for(const f of sides){
  const l=add(crown,[0,.152*A,B*.24*f]);
  lantern(b,l,.407*A,gold,glow,near);
  const stand=deck(-.178+.054*f,.115*f,2.039*A);
  const pipe=stack(k,stand,L*.21,.031*L,.223,{color:0xa64622});
  const heel=add(stand,[0,-.027*L,0]);
  b.oval(...heel,.077*L,.071*L,B*.231,dark,IRON,19,8);
  if(mid){
   stay(k,deck(-.379,.473*f),add(pipe,[.831*A,-3.286*A,0]),.076,.411,true);
   stay(k,l,add(pipe,[.536*A,-2.436*A,0]),.047,.336);
  }
 }
 return k.finish();
}
function bladeRam(k,f,{tip,throat,depth}){
 const {b,L,B,H,A,s,near,mid,section,skin,deck,paint,trim,gold,pale,dark,light}=k;
 const point=[tip,.514,.061*f];
 const cusp=[L*.381,H+L*.116,.066*f];
 const valley=[L*.348,H+L*.054,B*.141*f];
 // The cutting steel curves up to a recurved horn. Its shoulder is
 // swallowed by the first lamella. All edges describe one forging.
 const cutting=[cusp,[.54*L,H+.094*L,B*.046*f],[.461*L,H*.306,.327*f],[tip-.056*L,1.782,.198*A*f],point];
 const fluke=[cusp,add(cusp,[.045*L,-.029*L,.051*B*f]),add(valley,[L*.061,0,.011*B*f]),valley,skin(.267,f,1.771,.014),skin(.247,f,.791,.09)];
 const sole=[point,add(point,[-.114*L,-.557,.063*B*f]),skin(.361,f,-.184,.38),skin(.247,f,.791,.09)];
 const bladeFace=(u,t,q=0)=>{
  const top=bezier(fluke,u),low=bezier(sole,u),P=mix(top,low,t);
  const bend=sub(bezier(cutting,t),mix(cusp,point,t));
  const x=add(P,bend,(1-u)**1.393);
  return add(x,[-L*.073*wave(t)*wave(u),-.016*L*wave(u)*wave(t),f*(q+B*wave(u)**.717*(.289+.08*wave(t)))]);
 };
 const n=near?39:mid?28:13;
 surface(b,n,mid?29:13,bladeFace,(u,t)=>shade(blend(trim,paint,.883*u),.751+.337*wave(t)+.368*wave(u)),LACQUER,
  {stamp:0});
 const rim=s.reinforced?.206:.096;
 const ax=(u,t)=>add(bladeFace(rim*u,t),[0,0,f*A*.217*wave(u)]);
 surface(b,mid?12:6,n,ax,(u,t)=>shade(gold,.571+.291*wave(u)+.367*t),GOLD);
 welt(b,n,t=>ax(1,t),t=>A*(.102+.126*wave(t)),gold,GOLD,7);
 welt(b,n,t=>ax(0,t),t=>A*(.065+.177*wave(t)),pale,GOLD,7);
 for(const v of [0,1])welt(b,n,u=>bladeFace(u,v),t=>A*(.077+.231*wave(t)),gold,GOLD,7);
 // A second, concave gusset over the heel channels the shock through
 // the transverse frame. Its spurs run to the waterline belt.
 const lower=(u,t)=>bladeFace(.197+.664*u,.21+.659*t+.133*u*(1-t),.252+.731*wave(u)*wave(t));
 surface(b,26,mid?14:7,lower,(u,t)=>blend(trim,paint,.743*t),LACQUER,{stamp:0});
 for(const t of [0,1])welt(b,21,u=>lower(u,t),t=>A*(.051+.136*wave(t)),gold,GOLD,6);
 if(mid){
  for(let i=0;i<13;i++){
   const p=ax(.752,.134+.722*i/12);
   b.oval(...p,.095*A,.081*A,.147*A,0x803717,IRON,6,4);
  }
  const flower=(u,t,q=0)=>lower(.313-.356*u,.366+.596*t).map((x,i)=>i===2?x+f*(.096+q):x);
  // Five concentric petals lie in the reinforcing gusset, hammered
  // forward into the steel rather than fastened onto the blade.
  for(let j=0;j<3;j++){
   const radius=.337-j*.091;
   const petal=(u,t)=>{
    const a=TAU*u;
    const r=radius*t*(1+.369*Math.cos(5*a+.94*j));
    return flower(r*Math.cos(a),r*Math.sin(a),.038*j+.043*t);
   };
   surface(b,near?45:25,5,petal,(u,t)=>blend(paint,j===2?pale:0xff4a34,.11+.859*t),LACQUER,{wrapU:true});
   welt(b,near?45:25,t=>petal(t,1),A*.039,gold,GOLD,4);
  }
  b.oval(...flower(0,0,.199),.192*A,.196*A,.18*A,gold,GOLD,7,5);
  const vein=(u,t)=>bladeFace(.153+.649*u-.096*t*wave(u),.671-.477*wave(u)*(.39+.283*t),.411+.183*t);
  for(const i of [0,1]){
   const scol=t=>vein(t,i);
   welt(b,27,scol,t=>A*(.039+.084*wave(t)),gold,GOLD,6);
  }
  for(let i=1;i<=3;i++){
   const branch=[flower(-.133,.041,.096),lower(.337,.09),lower(.562+i*.092,.293+i*.157),lower(.55+.131*i,.967)];
   blade(b,branch,.166*A,gold,GOLD,19,5,.061*A);
  }
  const line=[skin(.197,f,.912,.379),skin(.324,f,1.061,.492),lower(.317,.581),point];
  blade(b,line,.332*A,gold,GOLD,26,7,.075);
 }
}
function shoulders(k,f){
 const {b,L,B,H,A,s,near,mid,section,skin,deck,paint,trim,gold,pale,dark,light}=k;
 // Project a transverse arch over the full breadth of the forecastle,
 // with its crown directly under the conning cupola.
 const form=(u,t,q=0)=>{
  const x=lerp(-.123,.438,u);
  const a=wave(.087+.913*u)**.917;
  const mantle=deck(x,.976*f,.011);
  const p=[x*L,H+L*(.071+.049*a-.065*u**3),0];
  const v=Math.sin(PI*.5*t);
  const shell=add(mix(p,mantle,v**2.11),[0,1.011*A*wave(t),f*(B*.089*wave(t)*a)]);
  return add(shell,[.053*L*wave(t)*wave(u),A*q*Math.cos(t*PI*.5),A*q*f*Math.sin(t*PI*.5)]);
 };
 surface(b,mid?37:19,mid?20:12,form,(u,t)=>shade(paint,.789+.285*wave(t)),IRON);
 // Each plate is a patch on that shell. Curving the hem rather than
 // staggering independent spikes gives the silhouette a single rake.
 const n=6;
 for(let i=0;i<n;i++){
  const v=(i+1)/n;
  const leaf=(u,t,q=0)=>{
   const h=wave(t);
   const x=clamp(v-(1-u)*.185-.117*t*t-.061*h*wave(u),-.029,1);
   const relief=(.071+u*.317+.239*wave(u)*h+.63*u**5)*(.583+.399*h);
   return form(x,t,relief+q);
  };
  const col=i%3===1?blend(paint,trim,.691):trim;
  surface(b,mid?13:8,near?27:mid?17:10,leaf,(u,t)=>shade(blend(paint,col,.169+.779*u),.819+.329*wave(t)-.089*Math.cos(5*Math.PI*t)),LACQUER,
   {stamp:i===1||i===4?FOLIO.lashed:0,remap:(u,t)=>[t,u]});
  welt(b,mid?24:11,t=>leaf(1,t,.027),t=>A*(.091+.119*wave(t)),gold,GOLD,6);
  const hem=(u,t)=>add(leaf(1,u),[0,-.681*A*t,.063*A*f*t]);
  surface(b,mid?24:12,3,hem,(u,t)=>blend(trim,dark,.496+.478*t),IRON);
  if(mid)welt(b,19,t=>leaf(.923,t,.021),t=>A*(.021+.046*wave(t)),gold,GOLD,5);
  if(near)for(let j=0;j<5;j++){
   const p=leaf(.841,.22+.149*j,.029);
   b.oval(...p,.104*A,.139*A,.093*A,gold,GOLD,6,4);
  }
 }
 // Low overlapping wings slide into the rails across the gun deck.
 for(let i=0;i<6;i++){
  const u=i/6;
  const panel=(v,t,q=0)=>{
   const x=lerp(-.116,.291,u)+.086*v-.058*t*t;
   
   const crown=form((x+.123)/.561,.641-.246*v,.176+.681*v);
   const edge=add(deck(x+.041,.949*f),[0,L*(.011+.009*wave(v)+.027*u**3-.009*v**3),B*.082*f]);
   return add(mix(crown,edge,t),[-L*.03*t*t,A*(.487+.607*wave(v))*wave(t),f*A*(.149+q+.84*wave(v)*wave(t)+.346*v)]);
  };
  surface(b,mid?12:7,12,panel,(v,t)=>blend(paint,trim,.149+.771*v),LACQUER,{stamp:i===1||i===5?FOLIO.lily:0});
  for(const z of [0,1]){
   const arc=t=>z?panel(1,t,.032):panel(t,1,.017);
   welt(b,15,arc,u=>A*(.071+.073*wave(u)),gold,GOLD,6);
  }
 }
}
function engine(k,f){
 const {b,L,B,H,A,near,mid,deck,rim,gold,paint,dark,trim,pale,light}=k;
 const axis=u=>[L*lerp(-.417,-.016,u),H+L*(.047+.03*u),B*f*(.309+.024*u)];
 const r=.037*L,n=mid?24:13;
 const banding=(t,w,r1,r2=r1,color=gold,m=GOLD)=>b.tube(axis(t),axis(t+w),r*r1,color,m,n,r*r2);
 banding(.012,.66,.953,1,dark,IRON);
 const reservoir=(u,t)=>{
  const p=axis(.054+u*.57);
  return add(p,[0,r*1.039*Math.cos(t*TAU),r*1.039*Math.sin(t*TAU)]);
 };
 surface(b,mid?27:13,n,reservoir,(u,t)=>shade(paint,.877+.367*wave(u)),LACQUER,
  {stamp:k.motif||FOLIO.wings,wrapV:true,remap:(u,t)=>[u,t]});
 for(const j of [.011,.071,.156,.528,.597])banding(j,.027,1.103);
 if(mid)for(let i=0;i<9;i++){
  const a=TAU*i/9;
  const arc=t=>add(axis(.191+.312*t),[0,r*1.045*Math.cos(a),r*1.045*Math.sin(a)]);
  welt(b,12,arc,.059*A,gold,GOLD,4);
 }
 banding(.589,.116,.93,.721,trim,LACQUER);
 banding(.678,.031,.854);
 banding(.701,.281,.629,.588,0x743730,IRON);
 banding(.948,.036,.934);
 const piston=new Forge(717,k.lod);
 const rail=u=>sub(axis(u),axis(.726));
 piston.tube(rail(.694),rail(.818),.776*r,trim,LACQUER,n);
 piston.tube(rail(.809),rail(.833),.837*r,gold,GOLD,n);
 for(let i=0;i<9;i++){
  const p=[0,.737*r*Math.cos(TAU*i/9),.737*r*Math.sin(TAU*i/9)];
  piston.tube(add(rail(.69),p),add(rail(.806),p),.104*A,gold,GOLD,6);
 }
 k.moving(piston,axis(.726),{type:'piston',side:f,stroke:.042*L,climb:.214*A});
 for(const i of [.069,.553]){
  const p=axis(i),base=deck(p[0]/L,.641*f);
  const clasp=(u,t)=>add(mix(base,p,t),[L*(u-.5)*(.093-.031*t),-.147*A,.149*f*B*wave(u)]);
  surface(b,13,7,clasp,(u,t)=>blend(0x8c4a2d,trim,.534*t),IRON);
  welt(b,16,u=>clasp(u,0),.134*A,gold,GOLD,6);
 }
 const q=[axis(.118),add(axis(.139),[0,2.271*r,0]),add(axis(.351),[0,2.217*r,0]),axis(.513)];
 welt(b,23,t=>bezier(q,t),.273*A,gold,GOLD,8);
 if(near)for(const i of [.247,.327,.631,.748]){
  b.tube(bezier(q,i-.018),bezier(q,i+.018),.341*A,dark,IRON,8);
 }
 const bed=(u,t)=>[L*(-.477+.462*u),H+A*(.396+.273*wave(u)+.584*t),f*(B*(.181+.292*t)-.956*A*(1-u)**2)];
 surface(b,23,9,bed,(u,t)=>blend(trim,paint,t),LACQUER);
 for(const v of [0,1])welt(b,22,u=>bed(u,v),.154*A,gold,GOLD,6);
 const lamp=add(axis(.124),[0,.991*r,.621*r*f]);
 if(mid)lantern(b,lamp,.318*A,gold,k.glow,near);
 const boss=axis(.045);
 b.tube(boss,axis(-.023),.904*r,paint,IRON,n,.683*r);
 banding(-.034,.016,.703);
 banding(-.039,.006,.526,.51,dark,IRON);
 if(mid)for(let j=0;j<10;j++){
  const p=add(axis(-.042),[0,.583*r*Math.cos(j*TAU/10),.583*r*Math.sin(j*TAU/10)]);
  b.oval(...p,.133*A,.087*A,.087*A,gold,GOLD,6,4);
 }
}
