import {OPTIC} from './shipSurface.js';
import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {SILVER,PEARL,CRYSTAL} from './forge.js';
import {SUN,sunMount} from '../game/sun.js';
import {blossom} from './blossom.js';

// Mirror petals are segments of one paraboloid, supported by a second
// continuous reflective bowl. Their common focus feeds the relay lens.
export function heliotrope(v,mat,lod){
 const k=prepare(v,mat,lod,[0x361231,0xbb1b35,0xffdeb6,0xffb830,0xffbb36,0xf53d1c,0xffb442,0xffa829]);
 const {s,A,B,L,H,near,mid,b,gold,pale,trim,paint,dark,deck,glow,light}=k;
 const mount=sunMount(s);
 const {origin,r}=mount;
 const X=origin[0];
 for(const f of sides){
  plating(k,f,{walk:false,wood:0x893d30,mantlet:trim,boat:-.291,shaft:-.436});
  sweep(k,f);
  if(mid){
   deckRail(b,t=>deck(lerp(-.471,.432,t),.958*f),.87*L,gold,paint,near,.678*A,26,[.53,.72]);
   for(const x of [-.454,-.212,.293,.396])lantern(b,deck(x,.923*f,.921*A),.248*A,gold,glow,near);
   capstan(b,deck(.357,.514*f),.622*A,near,gold);
  }
 }
 ends(k);
 // Low bow deck, high after gallery. No mast in front of the mirrors.
 const house=[L*-.313,H+.059*L,0];
 const crown=deckhouse(k,house,.119*L,.429*B,.058*L,{windows:20,cap:.163,roof:trim,skirt:1.141});
 const peak=deckhouse(k,add(crown,[L*.027,0,0]),.079*L,.288*B,.063*L,{windows:16,cap:.391,roof:paint});
 const cap=add(peak,[-L*.024,L*.077,0]);
 pennantStaff(k,peak,cap,.191,.196);
 pennon(k,add(cap,[.369,-1.681*A,0]),.171*L,.016*L,k.pennant);
 for(const f of sides){
  const heel=deck(-.417,.394*f,.014*L);
  stack(k,heel,.126*L,.017*L,.171,{color:paint});
  const at=u=>add(house,[L*.118*Math.cos(u*PI),-.13*A,B*.471*f*Math.sin(u*PI)]);
  if(mid)deckRail(b,at,L*.291,gold,paint,near,.641*A,17);
  const rim=(u,t)=>add(at(u),[-.109*A*t,-2.413*A*t,.183*A*f*wave(t)]);
  surface(b,24,8,rim,(u,t)=>blend(paint,trim,t),LACQUER,{stamp:FOLIO.lashed});
  for(const t of [0,1])welt(b,24,u=>rim(u,t),.116*A,gold,GOLD,6);
  lantern(b,add(crown,[.022*L,0,.282*f*B]),.326*A,gold,glow,near);
 }
 const pivot=(y,height,r,c,m)=>b.cyl(X,H+A*y,0,r,A*height,c,m,mid?37:19);
 pivot(.631,1.644,.474*B,dark,IRON);
 pivot(.813,.173,.503*B,gold,GOLD);
 pivot(1.663,1.167,.427*B,paint,LACQUER);
 pivot(1.72,.231,.443*B,gold,GOLD);
 pivot(2.32,.261,.392*B,gold,GOLD);
 for(const f of sides){
  const root=deck(-.219,.71*f);
  const col=[root,[-.093*L,H+4.198*A,.473*B*f],[.047*L,H+1.394*A,.318*B*f],[X,H+1.487*A,.419*B*f]];
  const floor=t=>deck(-.217+.322*t,f*(.879-.166*t));
  const pan=(u,t)=>add(mix(floor(u),bezier(col,u),t),[0,.378*A*wave(t),.693*A*wave(t)*f]);
  surface(b,34,10,pan,(u,t)=>blend(paint,trim,.91*wave(u)),LACQUER,{stamp:FOLIO.lashed});
  for(const v of [0,1])welt(b,31,t=>pan(t,v),.211*A,gold,GOLD,6);
  for(let i=1;i<8;i++){
   const a=pan(i/9,.483);
   porthole(b,a,f,.26*A,gold,glow,near);
  }
  const horn=[deck(.284,.853*f),[L*.203,H+3.517*A,.381*B*f],[X,H+1.251*A,.417*f*B]];
  blade(b,horn,.748*A,trim,LACQUER,23,7,.413*A);
  blade(b,horn.map(p=>add(p,[0,.441*A,0])),.211*A,gold,GOLD,21,7,.156*A);
  const toe=deck(-.154,.206*f);
  const collimator=p=>add(toe,[L*.149*p,1.118*A,.083*B*f*wave(p)]);
  welt(b,22,collimator,.949*A,paint,LACQUER,9);
  if(mid)for(const i of [0,.221,.332,.664,.855,.904])b.tube(collimator(i),collimator(i+.041),1.076*A,gold,GOLD,12);
 }
 for(const f of sides){
  const base=[deck(-.151,.413*f),deck(-.042,1.073*f,2.677*A),[X,H+4.121*A,.459*f*B],deck(.234,.753*f)];
  const lip=[base[0],deck(-.046,1.022*f),add(deck(.138,.947*f),[.01,.49*A,0]),base[3]];
  const shroud=(u,t)=>add(mix(bezier(lip,u),bezier(base,u),t),[0,0,f*.557*A*wave(t)*wave(u)]);
  surface(b,37,10,shroud,(u,t)=>blend(paint,trim,.623*wave(u)),LACQUER,{stamp:FOLIO.lashed});
  for(const line of [base,lip])blade(b,line,.211*A,gold,GOLD,27,6,.137*A);
 }
 k.joint(k,origin,{type:'heliostat',mount},a=>{
  yoke(a,mount);
  const bowl=k.joint(a,[0,0,0],{type:'sunPitch',mount},q=>mirror(q,mount));
  bowl.rotation.z=SUN.rest;
 });
 return k.finish();
}
function sweep(k,f){
 const {b,L,B,A,H,near,mid,paint,trim,pale,light,gold,dark,deck,skin,rim,section}=k;
 scallop(k,f,{start:.5,end:.174,sink:.048,ht:.916,stamp:FOLIO.branch,flare:.944,accent:trim,rake:2.121});
 scallop(k,f,{start:-.494,end:-.191,sink:.133,ht:.927,accent:trim,stamp:FOLIO.lashed,flare:.793,rake:2.293});
 const tip=add(deck(.471),[L*.157,A*1.067,.097*f]);
 const high=[deck(.123,.891*f),add(deck(.321,1.161*f),[0,A*.473,0]),add(deck(.375,1.11*f),[0,A*7.791,0]),add(tip,[-.084*L,1.234*A,.066*B*f]),tip];
 const trough=[high[0],rim(.314,f),section(.495,f,.961),tip];
 const nose=(u,t,q=0)=>add(mix(bezier(trough,u),bezier(high,u),t),[0,.037*A,A*f*(q+.813*wave(t)*wave(u)+.463*wave(u))]);
 const n=mid?34:19;
 surface(b,n,14,nose,(u,t)=>blend(paint,trim,.287+.687*wave(t)),LACQUER,{stamp:k.motif||FOLIO.branch});
 for(const t of [0,1])welt(b,n,u=>nose(u,t),u=>A*(.066+.14*wave(u)),gold,GOLD,6);
 const fore=deck(.39,.541*f,1.633*A);
 b.tube(deck(.39,.541*f),fore,.112*A,gold,GOLD,6);
 lantern(b,fore,.301*A,gold,k.glow,near);
 const nacre=[deck(-.209,.918*f),add(deck(-.238,.873*f),[0,.136*L,.12*B*f]),add(deck(-.451,.924*f),[0,.081*L,.131*B*f]),add(deck(-.5,.834*f),[-.048*L,1.669*A,0])];
 const floor=[nacre[0],rim(-.339,f),rim(-.438,f),deck(-.499,.897*f)];
 const curled=(u,t,q=0)=>add(mix(bezier(floor,u),bezier(nacre,u),t),[0,0,A*f*(q+wave(t)*.937+wave(u)*.347)]);
 surface(b,mid?37:16,14,curled,(u,t)=>shade(blend(trim,paint,t),.941+.244*wave(u)),LACQUER,
  {stamp:FOLIO.branch});
 for(const t of [0,1])welt(b,n,u=>curled(u,t),.204*A,gold,GOLD,6);
 if(mid){
  const hook=curled(.824,.919),root=curled(.416,.721);
  const tail=[root,add(hook,[L*.031,2.61*A,0]),add(hook,[-.116*L,1.737*A,-1.123*f]),add(hook,[-.119*L,-.634*A,-1.321*f]),add(hook,[-.114*L,-.613*A,-1.272*f])];
  const arch=(u,t)=>add(mix(curled(.411+.579*u,.907),bezier(tail,u),t),[0,A*.257*wave(t),f*A*.967*wave(u)*wave(t)]);
  surface(b,27,9,arch,(u,t)=>blend(trim,paint,.237+.714*t),LACQUER,{stamp:FOLIO.wings});
  blade(b,tail,.346*A,gold,GOLD,26,8,.119);
  b.oval(...tail[4],.32*A,.29*A,.297*A,gold,GOLD,9,5);
 }
}
function yoke(k,{origin,r}){
 const {L,A,H,b,gold,pale,mid,near,trim,paint,dark,light}=k;
 const h=origin[1]-H-2.27*A;
 const n=near?48:mid?32:17;
 const local=(x,y,z)=>[r*x,r*y,r*z];
 for(const f of sides){
  // The cheeks of the U cradle are open on both sides. Their inner edge
  // always lies beyond the swept volume of the rim, including during stow.
  const arc=(u,t,q=0)=>{
   const a=PI*.5*u;
   const w=1.073+.179*t+.037*wave(u)+q;
   return [0,-h*(.953+.109*t)*Math.cos(a),r*f*Math.sin(a)*w];
  };
  const face=(u,t,z=1)=>add(arc(u,t),[r*(.106+.136*wave(u)+.084*u)*z,0,0]);
  for(const z of sides){
   surface(b,mid?31:14,12,(u,t)=>face(u,t,z),(u,t)=>blend(paint,trim,.83*wave(t)),LACQUER,
    {stamp:FOLIO.branch});
   for(const i of [0,1])welt(b,26,t=>face(t,i,z),.189*A,gold,GOLD,6);
   if(mid)welt(b,26,t=>face(t,.861,z),.066*A,gold,GOLD,5);
  }
  for(const y of [0,1])surface(b,28,7,(u,t)=>face(u,y,2*t-1),y?trim:dark,IRON);
  const p=z=>local(0,0,z*f);
  const lug=(u,t)=>add(face(.091+.832*u,t),[0,r*wave(u)*.009,r*f*.121*wave(u)*wave(t)]);
  for(const z of sides){
   const curve=(u,t)=>add(lug(u,t),[r*(.053+.067*wave(u))*z,0,r*.113*f*wave(u)]);
   surface(b,27,11,curve,(u,t)=>blend(0x6d3424,trim,.401+.533*wave(t)),LACQUER,
    {stamp:k.motif||FOLIO.feather});
   for(const t of [0,1])welt(b,27,u=>curve(u,t),t=>A*(.046+.191*wave(t)),gold,GOLD,6);
  }
  const outer=(u,t)=>face(u,1,-1+2*t);
  const track=(u,t)=>add(outer(.133+.659*u,.081+.838*t),[0,-A*(1-u)*wave(t),A*f*u*wave(t)]);
  surface(b,25,13,track,(u,t)=>blend(paint,trim,.714*u),LACQUER,{stamp:FOLIO.lashed});
  for(const t of [0,1])welt(b,27,u=>track(u,t),t=>A*(.056+.13*wave(t)),gold,GOLD,6);
  if(mid)for(let i=0;i<7;i++){
   const p=track(.093+.131*i,.5);
   b.oval(...p,.138*A,.213*A,.23*A,gold,GOLD,7,4);
  }
  b.tube(p(.585),p(1.16),r*.08,dark,IRON,n,r*.126);
  for(const z of [.751,.891,.973])b.tube(p(z),p(z+.038),r*.156,gold,GOLD,n);
  b.tube(p(.802),p(1.16),r*.153,paint,LACQUER,n);
  b.tube(p(1.017),p(1.19),r*.224,paint,LACQUER,n,r*.252);
  b.tube(p(1.128),p(1.227),r*.249,gold,GOLD,n,r*.238);
  b.tube(p(1.209),p(1.248),r*.206,trim,LACQUER,n);
  b.tube(p(1.184),p(1.287),r*.237,gold,GOLD,n,r*.216);
  b.tube(p(1.287),p(1.296),r*.207,dark,IRON,n);
  const gear=new Forge(458,k.lod);
  wheel(gear,[0,0,0],r*.187,k,near,mid,{sectors:9,geared:true,flower:true});
  k.moving(gear,p(1.311),{type:'solarGear',f});
 }
 b.cyl(0,-h+.726*A,0,.413*r,.941*A,paint,LACQUER,n);
 b.cyl(0,-h+.297*A,0,.436*r,.421*A,gold,GOLD,n);
}
function mirror(k,{r,focal,throat,petals}){
 const {A,b,gold,light,near,mid,paint,pale,trim,dark}=k;
 const n=mid?petals*4:petals*2;
 const pt=(x,u,a)=>[x,r*u*Math.cos(a),r*u*Math.sin(a)];
 const bowl=(u,a,q=0)=>{
  const height=(u*r)**2/(4*focal);
  return pt(height+q,u,a);
 };
 const back=(u,t)=>bowl(.817*u,t*TAU,A*(-1.629+.987*u**.585));
 surface(b,mid?21:11,n,back,(u,t)=>blend(paint,trim,.331*wave(u)+.194+.181*Math.cos(8*t*TAU)),LACQUER,{wrapV:true,fixed:true});
 const inside=(u,t)=>bowl(.817*u,t*TAU,-.376*A);
 surface(b,mid?16:8,n,inside,(u,t)=>blend(0x883f39,dark,.586+.257*u),IRON,{wrapV:true,fixed:true});
 const lip=(u,t)=>bowl(.817+.014*wave(t),TAU*u,(-.63+1.871*t)*A);
 surface(b,n,5,lip,(u,t)=>blend(paint,gold,t),IRON,{wrapU:true,fixed:true});
 for(const t of [0,1])welt(b,n,u=>lip(u,t),.196*A,gold,GOLD,8);
 for(const v of [.24,.554,.886])welt(b,n,t=>back(v,t),.164*A,gold,GOLD,7);
 const petalCount=petals;
 for(let j=0;j<petalCount;j++){
  const a=j*TAU/petals,m=TAU/petals;
  const petal=(u,t,q=0)=>{
   const h=.163+(.839+.041*Math.cos(j*Math.PI*.5))*u;
   const angle=a+(t-.5)*m*wave(u)**.414*.968;
   return bowl(h,angle,A*(q+.556*wave(u)*wave(t)));
  };
  const link=u=>back(u,(j+.5)/petals);
  const petalBack=(u,t)=>add(petal(u,t),[-.207*A,0,0]);
  surface(b,mid?19:9,mid?8:5,petalBack,(u,t)=>blend(paint,trim,.714*wave(u)),LACQUER,{stamp:j%2===0?FOLIO.branch:0});
  const rib=t=>add(petal(t,.5),[-.226*A,0,0]);
  welt(b,18,rib,t=>A*(.087+.128*wave(t)),gold,GOLD,6);
  const col=j===11?0xa37163:j%4===0?0xffc580:j%2===1?0x79bcf4:0xf3bbf7;
  surface(b,near?27:mid?15:9,mid?9:5,petal,(u,t)=>shade(col, .273+.741*wave(u)+.059*wave(t)),SILVER);
  for(const p of [0,1])welt(b,mid?24:11,u=>petal(u,p,.027),u=>A*(.067+.071*wave(u)),gold,GOLD,6);
  if(mid){
   welt(b,24,link,t=>A*(.186+.114*wave(t)),gold,GOLD,6);
   const gusset=(u,t)=>back(.039+.913*u,(j+t-.5)/petals);
   surface(b,14,10,(u,t)=>add(gusset(u,t),[-.08-.18*wave(u)*wave(t),0,0]),(u,t)=>blend(paint,trim,.873*wave(t)),LACQUER,{stamp:j%2===0?FOLIO.veil:0});
   const tip=petal(.999,.5,.143);
   b.oval(...tip,.216*A,.209*A,.226*A,gold,GOLD,7,5);
  }
  if((j+2)%4===0){
   const p=bowl(.789,a,.273*A),q=pt(focal,.153,a);
   const strut=[p,bowl(.63,a,4.117*A),q];
   blade(b,strut,.244*A,gold,GOLD,19,6,.124*A);
   if(mid)stay(k,petal(.956,0),pt(focal*.793,.093,a),.052,.091);
  }
 }
 for(const f of sides){
  const seat=[0,0,.863*r*f];
  const top=add(seat,[0,.159*r,0]),low=add(seat,[0,-.177*r,0]);
  const spine=(u,t)=>{
   const stem=bezier([seat,add(seat,[-.063*r,0,-.436*f*r]),[-.143*r,0,.14*r*f]],u);
   const beam=back(.88-.69*u,f>0?.25:.75);
   return add(mix(stem,beam,t),[0,0,0]);
  };
  for(const z of sides){
   const plate=(u,t)=>add(spine(u,t),[0,z*r*(.067+.103*wave(u)),0]);
   surface(b,18,9,plate,(u,t)=>blend(paint,trim,.26+.619*wave(u)),LACQUER,{stamp:FOLIO.branch});
   for(const t of [0,1])welt(b,24,u=>plate(u,t),.149*A,gold,GOLD,6);
  }
  for(const z of [0,1]){
   const forge=(u,t)=>add(spine(u,z),[0,(t-.5)*r*(.134+.206*wave(u)),0]);
   surface(b,23,5,forge,(u,t)=>blend(dark,paint,.476+wave(t)*.31),IRON);
  }
  b.tube([0,0,.771*r*f],[0,0,.943*r*f],.127*r,gold,GOLD,mid?20:12);
 }
 const p=x=>[x,0,0];
 const x=focal;
 b.tube(p(-1.867*A),p(.177*x),r*.217,dark,IRON,n,r*.169);
 b.tube(p(-2.113*A),p(-1.397*A),r*.183,gold,GOLD,n,r*.242);
 b.tube(p(.106*x),p(.949*x),r*.108,0xbb451e,IRON,n,r*.066);
 for(const f of [.081,.184,.599,.746,.814])b.tube(p(x*f),p(x*(f+.036)),r*(f<.2?.219:.118),gold,GOLD,n);
 b.tube(p(x*.836),p(x*1.017),r*.123,trim,LACQUER,n,r*.211);
 b.tube(p(x*1.01),p(throat),r*.189,gold,GOLD,n,r*.107);
 b.oval(...p(x),.139*r,.194*r,.194*r,0xffaf3d,LAMP,n,mid?17:8);
 b.oval(...p(throat-.092*A),.033*r,.102*r,.102*r,0xff7736,OPTIC,n,mid?16:8);
 for(const [h,s] of [[x,.237],[x*.791,.201],[x*1.16,.17],[throat,.113]]){
  const ring=t=>pt(h,s,TAU*t);
  welt(b,n,ring,.194*A,gold,GOLD,7);
 }
 if(mid)for(let j=0;j<8;j++){
  const a=TAU*j/8;
  blade(b,[pt(x*.747,.177,a),pt(x,.327,a+.116),pt(throat,.092,a)],.17*A,gold,GOLD,15,6,.078*A);
 }
}
