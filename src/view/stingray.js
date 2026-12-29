import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {chaser} from './chaser.js';
import {bowSeat} from '../game/bow.js';

// A plated shallow-draught monitor. The bridge is set into the top of the
// common barrel vault. Sweep the vault outwards to form a spray deflector.
export function stingray(v,mat,lod){
 const k=prepare(v,mat,lod,[0x181d49,0x1264a7,0x8ddfff,0x76fcff,0xd9d5e9,0xff3930,0xffb24d,0xffa121]);
 const {L,A,H,B,b,dark,gold,deck,mid,near,paint,light,trim,pale,glow}=k;
 for(const f of sides){
  plating(k,f,{walk:false,wood:0x603639,edge:paint,mantlet:trim,boat:-.163,shaft:-.41});
  scallop(k,f,{start:-.495,end:-.234,sink:.056,ht:.947,rake:2.371,stamp:FOLIO.feather});
  if(mid)deckRail(b,t=>deck(-.49+.201*t,.954*f),L*.21,gold,paint,near,.769,11);
 }
 ends(k,{fair:true,builtInRam:true});
 const p=bowSeat(k.s,1).pivot;
 // Moving cylinders share this transverse frame. The extension of each
 // guide is visible in the shadow under the shell.
 for(const f of sides){
  const datum=add(p,[0,0,(f-1)*p[2]]);
  const axial=x=>add(datum,[L*x,0,0]);
  b.tube(axial(-.236),axial(-.049),2.417,paint,IRON,24,2.651);
  for(const x of [-.224,-.186,-.116,-.086])b.tube(axial(x),axial(x+.012),2.698,gold,GOLD,18);
  for(const sign of sides){
   const low=x=>add(axial(x),[0,-2.075,sign*1.676]);
   b.tube(low(-.151),low(.124),.227*A,gold,GOLD,8);
   for(const z of [-.132,-.109,-.079]){
    const point=add(low(z),[0,.203,0]);
    b.tube(point,add(point,[0,3.119,0]),.348*A,trim,LACQUER,10);
    if(z<-.01)lantern(b,add(point,[0,3.326,0]),.329*A,gold,glow,near);
   }
  }
  chaser(k,f<0?0:1);
  cover(k,f);
 }
 for(let i=0;i<2;i++){
  const start=-.291+.088*i;
  const base=[L*start,H+L*(.036+.026*i),0];
  const cap=stack(k,base,L*(.142+.025*i),L*(.028+.003*i),.419,{color:paint});
  b.oval(...base,.072*L,.047*L, .071*L,paint,IRON,16,7);
  if(mid)for(const f of sides){
   const root=deck(start-.051,.78*f);
   stay(k,root,add(cap,[A*1.347,-3.144*A,0]),.049,.161,true);
  }
 }
 // Aft helm behind the recoil stops. A low hood takes the same curve as
 // the vault so the silhouette remains legible from above.
 const datum=[L*-.039,H+.133*L,0];
 const peak=deckhouse(k,datum,L*.089,B*.207,.059*L,{roof:paint,cap:.347,windows:18});
 const staff=add(peak,[-.021*L,.081*L,0]);
 pennantStaff(k,peak,staff,.216,.162);
 pennon(k,add(staff,[.191,-1.465,0]),.168*L,.014*L,k.pennant);
 for(const f of sides){
  lantern(b,add(peak,[-1.479,-.427,2.311*f]),.397*A,gold,glow,near);
  if(near)capstan(b,deck(-.419,.539*f),.547*A,true,gold);
 }
 return k.finish();
}
function cover(k,f){
 const {L,A,B,H,b,near,mid,deck,section,sheer,trim,paint,dark,gold,light,pale}=k;
 const n=near?55:mid?36:21;
 // The gun ports determine the outer perimeter. The nose below the peak
 // is the continuation of the centre girder, not a figurehead.
 const vault=(u,t,q=0)=>{
  const a=wave(t)**.309;
  const i=-.399+.879*u;
  const nose=u**6;
  const d=wave(u)**.728;
  const top=H+L*(.114*d+.066*u**2+.001);
  const rim=sheer(i)+L*(.016+.028*d);
  const z=B*(.126+.449*d+.703*u**3-.19*u**4);
  const v=lerp(top,rim,t**1.847)+L*.017*d*wave(t);
  const arch=H+L*(-.061+.163*a+.005*t+.066*(1-t)**27);
  return [i*L+L*(nose*(.079-.175*a-.079*(1-t)**6)+.006*wave(t)*d),lerp(v,arch,nose)+A*q,f*t*(z+.023+A*q)];
 };
 surface(b,n,near?32:mid?21:13,vault,(u,t)=>shade(blend(paint,trim,.11+.655*t**4),.793+.236*wave(t)-.069*Math.cos(3*TAU*u)),LACQUER,
  {stamp:0});
 if(f>0)welt(b,n,u=>vault(u,0,.061),u=>A*(.092+.163*wave(u)+.111*u**6),gold,GOLD,7);
 const arch=t=>vault(1,t);
 // Turn the thin sheet under the arch. A hot black return edge provides
 // protection from salt, and the guide lamps light the shelf within.
 const cove=(u,t)=>{
  const p=arch(t);
  return add(p,[-L*u*(.036+.028*wave(t)),A*u*(.046-.517*wave(t)),-A*f*u*(.228*t+.529*wave(t))]);
 };
 surface(b,8,mid?32:15,cove,(u,t)=>blend(trim,dark,.487+u*.491),IRON);
 if(mid){
  welt(b,n,t=>cove(.137,t),.057*A,gold,GOLD,5);
  for(let i=2;i<=9;i++)lantern(b,cove(.476,i/11),.169*A,gold,0xff8f27,false);
 }
 // Extend the keel into a low wave-piercing scoop. Its outer edge is
 // common with the canopy and the inner edge braces the central seam.
 const prow=k.outfit.rig===3;
 const corner=arch(1),foot=deck(.498,f),elbow=foot[2]/corner[2];
 const upper=t=>{
  const g=clamp((t-elbow)/(1-elbow));
  const p=deck(.498,f*clamp(t/elbow));
  const hinge=mix(p,corner,g**1.592);
  return [hinge[0]+.272*(1-g),hinge[1]+.063*(1-g),corner[2]*t];
 };
 const scoop=(u,t)=>{
  const low=[L*(.519+.04*t**2-.029*wave(t)),.116-.451*wave(t),corner[2]*t];
  return add(mix(low,upper(t),u),[A*.307*wave(u),0,A*f*.131*wave(u)*wave(t)]);
 };
 const shelf=(u,t)=>mix(upper(t),deck(.453,f*t),u);
 surface(b,9,mid?36:20,scoop,(u,t)=>blend(dark,paint,.179+.749*u),LACQUER);
 surface(b,5,mid?36:18,shelf,(u,t)=>blend(paint,dark,u),LACQUER);
 for(const i of [0,1])welt(b,35,t=>scoop(i,t),t=>A*(.119+.071*wave(t)),gold,GOLD,6);
 if(mid)for(let i=0;i<4;i++){
  const line=u=>scoop(.162+.167*i+.036*wave(u),.057+u*(.461+.067*i));
  welt(b,27,line,u=>A*(.054+.071*wave(u)),i===2?gold:trim,i===2?GOLD:LACQUER,5);
 }
 const beak=[L*(prow?.603:.558),.649,0];
 const girder=[scoop(.906,.827),scoop(.967,.624),scoop(.926,.419),add(scoop(.986,0),[.347,0,0]),beak];
 const bottomLip=[girder[0],scoop(.691,.591),scoop(.62,.266),beak];
 const lipPiece=(t,v)=>add(mix(bezier(girder,t),bezier(bottomLip,t),v),[.66*wave(t)*wave(v),.118*wave(t)*wave(v),A*f*.185*wave(v)*wave(t)]);
 surface(b,mid?27:14,9,lipPiece,(u,t)=>blend(paint,dark,.439*t),LACQUER);
 for(const arc of [girder,bottomLip])blade(b,arc,.186*A,gold,GOLD,23,6,.127);
 if(f>0){
  const peak=scoop(1,0);
  blade(b,[peak,add(peak,[.83,-.42,0]),add(beak,[0,1.061,0]),beak],prow?.541:.32,gold,GOLD,19,8,.147);
 }
 if(mid)for(let i=1;i<=7;i++){
  const p=lipPiece(.269+.077*i,.427);
  b.oval(...p,.111*A,.096*A,.097*A,gold,GOLD,7,4);
 }
 const sill=(u,t)=>add(upper(t),[-.082*u,-1.451*u*wave(t)-.162*u,0]);
 surface(b,4,mid?29:17,sill,(u,t)=>blend(dark,paint,.4+.591*u),LACQUER);
 welt(b,29,t=>sill(.837,t),.063*A,gold,GOLD,5);
 const brow=(u,t)=>vault(.69+.273*u,.557+.343*t-.289*u**2,.077+.213*wave(u)*wave(t));
 surface(b,mid?26:13,13,brow,(u,t)=>blend(trim,paint,.053+wave(t)*.711),LACQUER,{stamp:k.motif||FOLIO.branch});
 for(const t of [0,1])welt(b,21,u=>brow(u,t),u=>A*(.047+.084*wave(u)),gold,GOLD,5);
 welt(b,n,arch,u=>A*(.137+.169*(1-wave(u))),gold,GOLD,7);
 if(mid)welt(b,27,t=>vault(.988,t,.022),.048*A,gold,GOLD,5);
 const bottom=(u,t)=>add(mix(vault(u,1),deck(-.399+.88*u,.876*f),t),[0,-A*.431*wave(t),0]);
 surface(b,mid?46:21,4,bottom,(u,t)=>blend(dark,paint,.25+.349*u),IRON);
 welt(b,n,u=>vault(u,1),.183*A,gold,GOLD,7);
 // Overlapping nacre scales follow the main spar, resolving in a single tip.
 for(let i=0;i<4;i++){
  const peak=.294+i*.189;
  const line=(u,t,q=0)=>{
   const a=lerp(peak,peak-.247,u);
   const d=.121+.806*u+.053*u*u;
   const v=a+.097*wave(u)-.186*t*wave(u)**.77;
   return vault(v,d,.086+.679*wave(t)*wave(u)+.267*u+q);
  };
  const scale=i===3?trim:blend(paint,trim,i===1?.512:.304);
  surface(b,mid?23:13,mid?11:6,line,(u,t)=>shade(blend(paint,scale,.971*u**.636),.743+.311*wave(t)),LACQUER,
   {stamp:i===1?FOLIO.branch:0,remap:(u,t)=>[u,t]});
  for(const t of [0,1])welt(b,23,u=>line(u,t,.01),u=>A*(.039+.107*wave(u)**.649),gold,GOLD,6);
 }
 
 const tip=[-.026*L,H+.159*L,f*B*.913];
 const inner=[vault(.212,.893),add(vault(.332,.971),[0,L*.061,.023*f]),[.085*L,H+.082*L,B*.821*f],tip];
 const outer=[vault(.821,.913),[.299*L,H+.047*L,B*.619*f],[.077*L,H+.021*L,B*1.129*f],tip];
 const wing=(u,t,q=0)=>add(mix(bezier(inner,u),bezier(outer,u),t),[.014*L*wave(t)*wave(u),L*wave(t)*(.069*(1-u)**1.731+q),.067*B*f*wave(t)*wave(u)]);
 surface(b,near?32:18,mid?20:10,wing,(u,t)=>blend(paint,trim,.186+.531*t+.257*u),LACQUER,
  {stamp:FOLIO.veil});
 const below=(u,t)=>add(mix(bezier(inner,u),bezier(outer,u),t),[0,-L*.014*wave(t)*(1-u),0]);
 surface(b,22,11,below,(u,t)=>blend(dark,trim,.471*u),LACQUER);
 for(const arc of [inner,outer])blade(b,arc,.271*A,gold,GOLD,27,7,.053*A);
 if(mid)welt(b,29,u=>wing(u,.617,.003),t=>A*(.171*(1-t)+.038),gold,GOLD,6);
 const gutter=(u,t)=>vault(.267+(.47-.16*t)*u,.27+.057*t+.148*u,.209);
 surface(b,27,5,gutter,dark,IRON);
 for(const side of [0,1])welt(b,25,t=>gutter(t,side),.088*A,gold,GOLD,5);
 for(let i=1;i<13;i++)welt(b,6,t=>gutter(i/13,t),.063*A,light,BIOLUM,4);
 // The aft edge is carried by the same hinge that braces the chimney casings.
 
 const leaf=add(deck(-.49,.986*f),[-L*.083,.148*L,2.154*A*f]);
 const main=[vault(.293,.667),[L*-.281,H+.001*L,.721*f*B],[L*-.496,H-.035*L,.647*f*B],leaf];
 const lip =[vault(.261,.623),[L*-.303,H+.096*L,.362*f*B],add(leaf,[L*.057,-.08*L,0]),leaf];
 const swept=(u,t)=>add(mix(bezier(main,u),bezier(lip,u),t),[0,.035*L*wave(t)*(1-u),A*1.612*f*wave(u)*wave(t)]);
 surface(b,25,10,swept,(u,t)=>blend(paint,trim,.886*wave(u)),LACQUER,{stamp:FOLIO.branch});
 for(const edge of [main,lip])blade(b,edge,.313*A,gold,GOLD,25,7,.061*A);
 const root = (u,t)=>add(mix(deck(-.197-.294*u,.883*f),swept(.157+.557*u,.117),t),[0,-.216*wave(t),.987*f*wave(t)]);
 surface(b,mid?23:13,8,root,(u,t)=>blend(dark,trim,.546*wave(u)),LACQUER);
 welt(b,23,t=>root(t,.083),.127*A,gold,GOLD,6);
 if(mid)for(let i=0;i<3;i++){
  const u=.259+i*.137;
  blade(b,[deck(-.198-.091*i,.939*f),add(swept(u,.31),[.036*L,0,-.031*f*B]),swept(u,.516)],.251*A,gold,GOLD,11,7,.079*A);
 }
}
