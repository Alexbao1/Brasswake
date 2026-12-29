import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {MERCURY,SILVER,PEARL} from './forge.js';
import {GHOST,silverSpar,cradle,delay,launch,fork} from '../game/silver.js';

const pearl=0xffdfcb,blue=0x41d4f4,plum=0x381858,violet=0xab68fc;
export function quicksilver(v,mat,lod){
 const k=prepare(v,mat,lod,[0x261343,0x503498,0xf9f0ff,0x79ecff,0xdecfff,0xeb2145,0xffc38c,0xffbf7b]);
 const {s,L,B,H,near,mid,b,deck,rim,trim,dark,paint,pale,gold,glow,light,A,outfit}=k;
 for(const f of sides){
  plating(k,f,{walk:true,white:false,under:trim,wood:0x6a5267,edge:pale,mantlet:trim,shaft:-.407,boat:-.236,dim:1.21});
  scallop(k,f,{start:-.499,end:-.268,ht:.94,accent:pale,base:trim,sink:.021,stamp:FOLIO.storm});
  scallop(k,f,{start:.498,end:.253,ht:.873,accent:trim,base:paint,sink:.026,stamp:FOLIO.wings});
  outerMoon(k,f);
  const rail=(u,d)=>{
   const x=lerp(-.331,.338,u),p=rim(x,f);
   return add(p,[0,A*(.059+d*(1.527+.83*wave(u))),-f*A*(1.286+.887*d)]);
  };
  surface(b,mid?39:19,6,rail,(u,t)=>blend(dark,pale,t**2),LACQUER,{stamp:FOLIO.lashed});
  for(const t of [0,1])welt(b,mid?39:21,u=>rail(u,t),.116*A,gold,GOLD);
  for(let i=0;i<3;i++){
   const p=cradle(s,i,f);
   const pad=(u,t)=>add(p,[L*.131*(u-.5),-.491*A+(t-.5)**2*.914*wave(u),A*f*(t-.5)*2.11*wave(u)**.316]);
   surface(b,19,5,pad,pale,PEARL);
   for(const g of [0,1])welt(b,17,u=>pad(u,g),.104*A,gold,GOLD,5);
   for(const d of sides){
    const root=deck(p[0]/L+.033*d,.798*f,.074);
    b.tube(root,add(p,[.033*L*d,-.47*A,0]),.217*A,trim,LACQUER,7,.153*A);
   }
   const sled=new Forge(670,lod);kiteBoat(sled,GHOST.length,mid,false);
   k.moving(sled,p,{type:'foilTender',i,f,s});
  }
 }
 ends(k);
 for(let i=0;i<7;i++)foil(k,i);
 const heel=deck(-.386);
 const top=deckhouse(k,heel,L*.096,B*.336,L*.061,{roof:trim,cap:.433,windows:16});
 const lanternRoom=deckhouse(k,add(top,[-.911*A,-.473*A,0]),L*.054,B*.202,L*.038,{roof:pale,cap:.584,windows:11});
 const staff=add(lanternRoom,[0,.136*L,0]);
 pennantStaff(k,lanternRoom,staff,.231,.172);
 pennon(k,add(staff,[0,-1.721*A,0]),.201*L,1.352*A,trim);
 for(const f of sides){
  stack(k,deck(-.43,f*.607),.109*L,.667*A,.231,{color:trim});
  stay(k,deck(-.436,.874*f),staff,.046,.226);
 }
 return k.finish();
}
function outerMoon(k,f){
 const {b,L,A,B,near,mid,paint,trim,pale,gold,deck,rim,skin,sheer,light}=k;
 const base=deck(.417,.71*f);
 const tip=[L*.46,sheer(.49)+L*.111,.217*f];
 const curve=[deck(.235,.923*f),add(base,[L*.196,-L*.048,0]),[L*.671,tip[1]-L*.054,f*.864],tip];
 const limb=(u,t,off=0)=>{
  const p=bezier(curve,u),w=wave(u)**.816;
  return add(p,[L*.023*w*t,-L*.076*w*(1-t),f*(off+.025*L*wave(t)*w)]);
 };
 surface(b,mid?41:16,mid?12:7,limb,(u,t)=>blend(trim,pale,t),PEARL,{stamp:FOLIO.wings});
 for(const t of [0,1])welt(b,31,u=>limb(u,t,.052),u=>A*(.019+.17*wave(u)),gold,GOLD,7);
 blade(b,[skin(.417,f,sheer(.417)*.618),deck(.471,.938*f),limb(.55,.489),tip],1.442*A,pale,PEARL,17,9);
 const h=.34,p=skin(h,f,sheer(h)*.613,.776*A);
 const r=2.379*A;
 b.oval(...p,r*1.047,r*1.041,r*.465,trim,LACQUER,17);
 b.oval(...add(p,[0,0,f*r*.201]),r*.806,r*.792,r*.417,blue,MERCURY,mid?23:11,mid?16:7);
 for(const d of [1,.82]){
  const path=t=>add(p,[r*d*Math.cos(t*TAU),r*d*Math.sin(t*TAU),r*f*(d===1?.074:.37)]);
  welt(b,mid?29:13,path,.127*A,gold,GOLD);
 }
 if(mid){
  const c=add(p,[0,0,.62*r*f]);b.oval(...c,.136*A,.134*A,.136*A,light,LAMP,7);
  for(let i=0;i<8;i++){
   const t=i*TAU/8;
   const q=add(p,[1.063*r*Math.cos(t),1.063*r*Math.sin(t),f*.336*r]);
   b.oval(...q,.106*A,.129*A,.093*A,gold,GOLD,6,4);
  }
 }
}
function foil(k,i){
 const {s,L,B,A,near,mid,lod,b,deck,gold,pale,light,paint,trim,dark,outfit}=k;
 const x=[-.269,-.177,-.087,.003,.111,.204,.294][i];
 const p=deck(x,0,.231*A);
 const h=L*[.174,.262,.352,.447,.364,.275,.163][i]*(outfit.drive===3?1.132:1);
 const dx=clamp(1-Math.abs(i-3)*.137,.43,1),width=L*.096*dx;
 const rake=[-.144,-.151,-.151,-.163,-.062,-.059,-.063][i];
 // An internally stiffened leaf rotates about a vertical shoe on the keel.
 // The fabric is inset in a double-edged frame. Its polished face bends
 // continuously from the blue waterline to the violet sky.
 const root=t=>[width*(.13*t+.41*Math.sin(PI*t))+(rake-.123)*h*t*t,h*t,0];
 const shape=(u,v,off=0)=>{
  const x=root(u),curve=wave(u)**.736;
  x[0]+=width*(v-.5)*.884*curve;
  x[1]-=h*(1-v)*.118*curve;
  x[2]+=width*(.131*wave(v)*curve+.057*Math.sin(PI*u*1.79)*(2*v-1))+off*curve;
  return x;
 };
 const shell=new Forge('reflector'+i,lod);
 const n=near?39:mid?25:13,m=near?19:mid?12:7;
 surface(shell,n,m,shape,(u,t)=>blend(blue,blend(violet,trim,.236),u**.793),MERCURY,{stamp:i===3?FOLIO.solar:i%2?FOLIO.lily:FOLIO.storm,remap:(u,v)=>[v,1-u]});
 for(const d of [0,1]){
  welt(shell,n,t=>shape(t,d),t=>A*(.063+.142*(1-t)),pale,SILVER,near?9:6);
  if(mid)welt(shell,n,t=>shape(t,d?.94:.071),t=>A*(.027+.082*wave(t)),gold,GOLD,6);
 }
 if(mid){
  for(const c of [.192,.277,.811]){
   const u=t=>shape(c+.102*t,t,.057);
   welt(shell,mid?19:10,u,t=>A*(.018+.061*wave(t)),gold,GOLD,5);
  }
  for(let j=0;j<9;j++){
   const p=shape(.074+j*.096,.827,.066);
   shell.oval(...p,.106*A,.181*A,.137*A,j%3?pale:light,j%3?PEARL:LAMP,7,4);
  }
 }
 const axis=[0,1.324*A,0];
 blade(shell,[[0,0,0],axis,shape(.22,.871),shape(.216,.471)],A*1.337,trim,LACQUER,13,8);
 for(const d of [0,1])blade(shell,[[0,0,0],add(axis,[0,0,1.169*A*(d||-1)]),shape(.191,d),shape(.271,.5)],A*.224,gold,GOLD,13);
 b.cyl(...p,1.636*A,.831*A,paint,LACQUER,16,1.551*A);
 b.cyl(...add(p,[0,.44*A,0]),1.592*A,.163*A,gold,GOLD,16);
 for(const f of sides)b.tube(add(p,[0,.29*A,0]),deck(x,f*.847),A*.351,dark,IRON,8,.481*A);
 k.moving(shell,add(p,[0,.456*A,0]),{type:'foil',i});
}

export function kiteBoat(b,l,mid,open){
 const hull=(u,v)=>{
  const a=v*TAU,w=wave(u)**.673;
  return [(u-.5)*l,l*(.083*Math.sin(a)*w+.083*u**4),l*.171*w*Math.cos(a)];
 };
 surface(b,14,8,hull,plum,LACQUER,{wrapV:true});
 for(const f of sides){
  const fin=(u,t)=>{
   const w=wave(u)**.613;
   return [l*((u-.5)*.867-.137*t),l*(.147+.067*t)*w,l*f*t*w*.227];
  };
  surface(b,mid?11:7,6,fin,pearl,MERCURY);
  welt(b,9,u=>fin(u,1),l*.014,pearl,GOLD,5);
 }
 if(!open)return;
 const sheet=(u,t)=>{
  const w=wave(u)**.731;
  return [(w*(t-.5)*.557-.736*u**2+.372*w)*l,u*l*1.86,l*.179*w*wave(t)];
 };
 surface(b,18,9,sheet,(u,v)=>blend(blue,violet,u),MERCURY,{stamp:FOLIO.wings});
 for(const t of [0,1])welt(b,18,u=>sheet(u,t),.084,pearl,PEARL,6);
}
export function turnMirror(item,part,t,preview,active){
 const {v:u}=item,{action:p,mesh,p:origin}=part;
 if(preview&&active)part.start??=t;else part.start=null;
 const age=preview?(active?(t-part.start)%8.37:0):u.castAge??0;
 const f=preview?1:u.silverSide??1;
 if(p.type==='foil'){
  mesh.rotation.y=-silverSpar(p.i,age,f);
  mesh.rotation.z=.013*Math.sin(t*.63+p.i*.669);
  return;
 }
 if(!preview){
  mesh.visible=!u.mirrors?.[p.i]||p.f!==f;return;
 }
 mesh.visible=true;
 if(!age||p.f!==f){
  mesh.position.set(...origin);mesh.rotation.set(0,0,0);return;
 }
 const {p:point,yaw,tilt}=launch(p.s,age,p.i,p.f);
 const now=Math.max(0,age-delay(p.i)-GHOST.ramp);
 const dir=fork(now,p.i,p.f);
 const progress=Math.min(now,1.116)*18.323;
 mesh.visible=now<1.116;
 mesh.position.set(point[0]+Math.cos(dir.yaw)*progress,point[1],point[2]+Math.sin(dir.yaw)*progress);
 mesh.rotation.set(0,-(now?dir.yaw:yaw),tilt,'YXZ');
}
