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
import {blossom} from './blossom.js';

// A stern-heavy rifled siege gun. The empty space under the chase is
// deliberate. The slide slews over this deck before recoil.
export function merlin(v,mat,lod){
 const k=prepare(v,mat,lod,[0x271d34,0xa10d28,0xfff1d7,0xff8d1d,0xffefc1,0xed2916,0xf6af4d,0xff9322]);
 const {L,A,B,H,b,near,mid,deck,gold,trim,paint,pale,dark,light}=k;
 const [X,Y]=bowSeat(k.s,0).pivot;
 for(const f of sides){
  plating(k,f,{walk:false,edge:trim,mantlet:paint,wood:0x7e3d25,boat:-.112,shaft:-.214});
  corbel(k,f);
  socket(k,f,X,Y);
  stern(k,f);
 }
 ends(k);
 const post=(y,r,h,c,m)=>b.cyl(X,y,0,r,h,c,m,mid?36:18);
 post(H+1.051*A,.409*B,2.739*A,dark,IRON);
 post(H+1.872*A,.428*B,.52*A,gold,GOLD);
 post(H+2.117*A,.371*B,.169*A,trim,LACQUER);
 chaser(k,0);
 // Retaining bridge behind the recoiling breech. Only this bay is high
 // enough to support the conning gallery, clear of the casemate.
 const box=[-.327*L,H+L*.083,0];
 const q=deckhouse(k,box,.109*L,B*.411,.057*L,{roof:trim,windows:20,cap:.189,skirt:1.52});
 const top=deckhouse(k,add(q,[.019*L,0,0]),.069*L,B*.26,.042*L,{roof:trim,cap:.431,windows:16});
 const staff=add(top,[-.012*L,.081*L,0]);
 pennantStaff(k,top,staff,.207,.174);
 pennon(k,add(staff,[.023,-1.481,0]),.154*L,.014*L,k.pennant);
 for(const f of sides){
  const eave=[-.327*L,H+L*.085,0];
  const gallery=t=>add(eave,[.107*L*Math.cos(PI*t),-.163*L*.018,.427*B*Math.sin(PI*t)*f]);
  const skirt=(u,v)=>add(gallery(u),[-.71*A*v,-v*2.59*A,.028*B*f*wave(v)]);
  surface(b,mid?32:16,7,skirt,(u,t)=>blend(paint,trim,.71*wave(u)),LACQUER,{stamp:FOLIO.lashed});
  if(mid)deckRail(b,gallery,.24*L,gold,paint,near,.711*A,21);
  const stem=deck(-.189,.696*f,.794);
  const hood=stack(k,stem,L*(f>0?.136:.152),L*.0154,.101,{color:paint});
  b.oval(...stem,L*.036,L*.036,B*.156,paint,LACQUER,12,8);
  const pipe=[add(stem,[0,1.2*A,0]),add(stem,[.043*L,.035*L,.045*B*f]),add(stem,[.064*L,.029*L,0]),deck(-.096,.686*f)];
  welt(b,20,t=>bezier(pipe,t),.372*A,gold,GOLD,7);
  if(mid){
   lantern(b,add(top,[0,-.971,2.811*f]),.321*A,gold,k.glow,near);
   stay(k,hood,add(q,[0,-.535,3.689*f]),.052,.236);
  }
  const low=deck(-.444,.456*f,1.582*A);
  const finial=add(low,[-.018*L,.061*L,0]);
  b.tube(low,finial,.128*A,dark,IRON,7);
  lantern(b,finial,.419*A,gold,k.glow,near);
 }
 return k.finish();
}
function corbel(k,f){
 const {L,A,B,H,b,near,mid,deck,section,skin,rim,trim,paint,dark,gold,light,pale}=k;
 // The shell comes to a long reverse edge. A lower copper cutwater braces
 // the broad raised foredeck, continuing the line of the inlaid rail.
 const tip=[.612*L,H+.011*L,.079*f];
 const chine=[.432*L,-.143,f*.517];
 const cheek=[section(.231,f,.974),add(rim(.339,f),[0,-.47,2.567*f]),[.497*L,H+.003*L,B*.159*f],tip];
 const keel=[cheek[0],section(.318,f,.45),skin(.381,f,.159),chine];
 const point=(u,t,q=0)=>{
  const low=bezier(keel,u),high=bezier(cheek,u);
  return add(mix(low,high,t),[L*(-.039*u**4+.006*wave(u))*wave(t),.097*A*wave(t),
   f*(B*(.104*wave(u)*wave(t)+.071*wave(u))+.079+q)]);
 };
 surface(b,mid?39:21,mid?16:10,point,(u,t)=>blend(paint,trim,.337+.589*t**3),LACQUER,{stamp:k.motif||FOLIO.lashed});
 for(const t of [0,.832,1])welt(b,34,u=>point(u,t),u=>A*(.043+.149*wave(u)+.101*u**6),gold,GOLD,7);
 welt(b,18,t=>point(1,t),t=>A*(.069+.127*wave(t)),gold,GOLD,6);
 const apron=(u,t)=>mix(point(u,1),[point(u,1)[0],H+.546*A,0],t);
 const prow=(u,t)=>{
  const p=point(1,u);
  return [p[0]-.082*t,p[1],p[2]*(1-t)];
 };
 surface(b,mid?26:14,4,prow,gold,GOLD);
 const leading=[point(.613,.104),point(.756,.616),point(.809,.968),tip];
 blade(b,leading,.217*A,gold,GOLD,31,6,.139);
 for(const z of [.693,.838,.923]){
  const key=point(z,1);
  b.tube(add(key,[0,.19*A,0]),[key[0],H+.243*A,.113*f],.119*A,gold,GOLD,6);
 }
 for(let i=0;i<11;i++){
  const a=lerp(.178,.434,i/11);
  const side=deck(a,.779*f);
  const p=deck(a,.161*f);
  const w=.163+.091*wave(i/11);
  if(mid)b.tube(p,side,w,dark,IRON,8);
  for(const q of [p,side])b.oval(...q,.261,.295,.236,gold,GOLD,6,4);
 }
 const skid=u=>add(deck(.149+.306*u,.444*f),[0,.166*A,0]);
 welt(b,22,skid,.31*A,paint,IRON,8);
 welt(b,22,t=>add(skid(t),[0,.213*A,0]),.131*A,gold,GOLD,5);
 surface(b,26,7,apron,(u,t)=>blend(dark,paint,u),IRON);
 const cuff=(u,t,q=0)=>{
  const a=point( .082+u*.883,1),low=point(.082+u*.883,.628-.117*wave(u));
  return add(mix(low,a,t),[0,A*wave(u)*(.503*t+.169),f*(q+.618*A*wave(u)*wave(t))]);
 };
 surface(b,mid?39:16,mid?12:6,cuff,(u,t)=>shade(pale,.719+.299*wave(t)),IVORY);
 for(const t of [0,1])welt(b,31,u=>cuff(u,t),t=>A*(.063+.116*wave(t)),gold,GOLD,7);
 blossom(k,cuff,{size:.199,scale:.107,petal:k.pennant,stem:paint});
 if(mid){
  deckRail(b,u=>add(cuff(u,1),[0,.079,0]),.367*L,gold,paint,near,.526*A,17);
  for(let i=0;i<6;i++){
   const spot=cuff(.122+.146*i,.907);
   b.oval(...spot,.074*A,.069*A,.097*A,gold,GOLD,6,4);
  }
 }
}
function socket(k,f,X,Y){
 const {L,A,B,H,b,near,mid,deck,section,skin,rim,trim,paint,dark,gold,light,pale}=k;
 // The yoke starts as a block bolted to both rails, opening into a cut
 // bearing. Circular cheeks frame the gun without covering the bore.
 const r=L*.044;
 const P=(x=0,y=0,z=0)=>[X+r*x,Y+r*y,f*B*(.37+.107*z)];
 const edge=[deck(-.06,f*.741),P(-1.319,-1.223),P(-.886,.622),P(.277,.413),P(1.487,-.881),deck(.222,.544*f)];
 const foot=[deck(-.114,.831*f),deck(.036,1.006*f),deck(.14,.985*f),deck(.263,.873*f)];
 const shield=(u,t)=>add(mix(bezier(foot,u),bezier(edge,u),t),[0,0,f*A*(.347*wave(t)+.329*wave(u))]);
 surface(b,29,14,shield,(u,t)=>blend(paint,trim,.078+.397*u),LACQUER,{stamp:FOLIO.lashed});
 for(const v of [0,1])welt(b,26,t=>shield(t,v),t=>A*(.164+.09*wave(t)),gold,GOLD,6);
 const V=(z,r1,r2,c,m)=>{
  const p=P(0,0,z),q=P(0,0,z+.173);
  b.tube(p,q,r*r1,c,m,mid?31:16,r*r2);
 };
 V(-.36,1.121,1.134,trim,LACQUER);V(-.194,1.155,1.201,gold,GOLD);V(-.023,1.174,1.036,paint,IRON);
 V(.149,1.011,.867,trim,LACQUER);V(.32,.843,.743,gold,GOLD);V(.491,.619,.496,dark,IRON);
 V(.661,.394,.327,gold,GOLD);
 for(let i=0;i<(mid?20:10);i++){
  const a=TAU*i/(mid?20:10);
  const p=P(.886*Math.cos(a),.886*Math.sin(a),.244);
  b.tube(p,add(p,[0,0,.173*A*f]),.123*A,gold,GOLD,6);
 }
 // The long twin buffers reach the bulkhead directly below the wheelhouse.
 const bearingGear=new Forge(644,k.lod);
 wheel(bearingGear,[0,0,0],r*.779,k,near,mid,{geared:true,lantern:false,spoke:.046,sectors:12});
 k.moving(bearingGear,P(0,0,.926),{type:'pinion',index:0,seat:bowSeat(k.s,0),side:f});
 if(mid){
  const lever=new Forge(218,k.lod);
  wheel(lever,[0,0,0],r*.292,k,near,mid,{geared:true,lantern:false,spoke:.076,sectors:6,tyre:.111});
  k.moving(lever,P(-1.094,-.421,.811),{type:'pinion',index:0,seat:bowSeat(k.s,0),step:-2.66,side:f});
  b.tube(P(-1.094,-.421,-.611),P(-1.094,-.421,.841),r*.227,trim,LACQUER,11);
 }
 const handle=u=>[L*lerp(-.209,.126,u),H+A*(1.976+.312*wave(u)),B*f*(.426+.027*wave(u))];
 const rail=(u,z=0)=>add(handle(u),[0,z*A,0]);
 if(mid){
  const strut1=P(-.69,-.841,.61),strut2=P(-.402,-.642,.601);
  blade(b,[strut1,rail(.522),rail(.386)],.617*A,trim,LACQUER,16,7,.236*A);
  blade(b,[strut2,rail(.587),rail(.312)],.254*A,gold,GOLD,19,7,.19*A);
 }
 for(const m of [-1,1])welt(b,22,u=>rail(u,m*.866),.169*A,gold,GOLD,7);
 welt(b,22,u=>rail(u),.829*A,dark,IRON,12);
 for(const [a,z,c,m] of [[.007,.209,trim,LACQUER],[.246,.704,0x992f27,IRON],[.717,.949,paint,LACQUER]]){
  b.tube(rail(a),rail(z),.96*A,c,m,14);
  for(const u of [a,z])b.tube(rail(u-.013),rail(u+.013),1.083*A,gold,GOLD,14);
 }
 if(mid)for(let j=0;j<7;j++)b.tube(rail(.269+.061*j),rail(.278+.061*j),1.019*A,gold,GOLD,11);
 for(const z of [.06,.23,.56,.86]){
  const u=lerp(-.209,.126,z);
  b.tube(rail(z),deck(u,.883*f),.621*A,paint,LACQUER,9,.762*A);
 }
 const bearing=(u,t)=>P(1.121*Math.cos(PI*u),1.125*Math.sin(PI*u)-.184,-.219+.449*t);
 surface(b,28,6,bearing,(u,t)=>blend(gold,trim,.863*wave(t)),LACQUER);
 for(const v of [0,1])welt(b,27,u=>bearing(u,v),.161*A,gold,GOLD,6);
}
function stern(k,f){
 const {L,A,B,H,b,near,mid,deck,section,skin,rim,trim,paint,dark,gold,light,pale}=k;
 scallop(k,f,{start:-.497,end:-.189,sink:.131,ht:.938,flare:.959,rake:2.627,stamp:FOLIO.branch});
 const curl=[deck(-.068,.941*f),add(deck(-.301,f),[0,.091*L,.047*f*B]),add(deck(-.33,.826*f),[0,.064*L,.044*f*B]),add(deck(-.497,.821*f),[-.037*L,.036*L,0])];
 const floor=[curl[0],deck(-.27,.899*f),deck(-.427,.978*f),deck(-.51,.813*f)];
 const sweep=(u,t,q=0)=>add(mix(bezier(floor,u),bezier(curl,u),t),[-L*.011*wave(t)*u,L*.009*wave(u),
   f*(q+B*(.061*wave(u)+.082*wave(u)*wave(t)))]);
 surface(b,mid?36:17,mid?16:9,sweep,(u,t)=>shade(pale,.664+.349*t+.242*wave(t)),IVORY);
 for(const v of [0,1])welt(b,33,t=>sweep(t,v),t=>A*(.132+.119*wave(t)),gold,GOLD,6);
 blossom(k,(u,t,q)=>sweep(.971-.793*u,t,q),{scale:.204,size:.158,stem:paint,petal:k.pennant});
 const outer=(u,t)=>add(sweep(u,.137*t),[0,0,.061*f]);
 surface(b,29,5,outer,trim,LACQUER);
 const cabin=(u,t)=>{
  const p=mix(sweep(1,t),[sweep(1,t)[0],sweep(1,t)[1],0],u);
  return add(p,[-L*.017*u*(1-.491*u),0,0]);
 };
 surface(b,mid?17:11,10,cabin,(u,t)=>blend(0x421421,0xe66b16,.569+.199*wave(t)-.218*Math.cos(u*TAU*3)),CABIN);
 for(const t of [0,.149,.759,1])welt(b,16,u=>cabin(u,t),.118*A,gold,GOLD,6);
 for(let i=0;i<5;i++)welt(b,13,t=>cabin(i/5,t),.141*A,gold,GOLD,6);
 const deckEnd=(u,t)=>mix(cabin(u,1),[-.383*L,H+.046*L,(1-u)*B*.363*f],t);
 surface(b,17,7,deckEnd,(u,t)=>shade(0x995337,.867+.413*wave(t)),PLANK);
 const shingle=(u,t)=>add(sweep(.591+.409*u,1),[0,-.094*A,0]).map((v,i)=>lerp(v,deckEnd(t,1-u)[i],t));
 surface(b,17,8,shingle,trim,LACQUER);
 if(mid){
  lantern(b,cabin(.121,.833),.411*A,gold,k.glow,near);
  deckRail(b,u=>cabin(u,1),.071*L,gold,paint,near,.667*A,6);
 }
 const lip=[sweep(.927,.019),add(sweep(.73,.36),[0,0,.91*A*f]),deck(-.196,.961*f)];
 blade(b,lip,.189*A,gold,GOLD,19,7,.116*A);
}
