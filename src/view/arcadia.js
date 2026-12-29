import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';

import {berth} from '../game/wellDeck.js';
import {gallery} from './exposition.js';
import {pinnace} from './pinnace.js';

export function arcadia(v,mat,lod){
 const k=prepare(v,mat,lod,[0x163664,0x76acda,0xfff6e8,0x39caee,0xfdf6ed,0x03728b,0xffb04a,0xffae58]);
 const {s,b,L,A,B,H,near,mid,paint,trim,pale,light,gold,glow,dark,outfit,deck}=k;
 for(const f of sides){
  plating(k,f,{edge:pale,white:true,under:paint,mantlet:pale,boat:-.279,shaft:-.376,wood:0xa3572a,rail:1.026*A,dim:1.164});
  scallop(k,f,{start:.496,end:.205,ht:.93,sink:.036,accent:trim,stamp:FOLIO.wings,base:pale});
  scallop(k,f,{start:-.498,end:-.298,ht:.937,sink:.046,accent:pale,stamp:FOLIO.lily,base:trim});
  yardArm(k,f);
  xbeam(k,f);
 }
 ends(k);
 const vault=gallery(k,{x:-.322*L,end:.338*L,w:B*.413,h:L*.084,depth:L*.101,y:H+.131,cells:13,crown:.183,pointed:.214,roof:light,border:pale,front:paint});
 for(const j of [-1,0,1]){
  const base=vault.top((j+1)*4/13+3/13,.5),tip=add(base,[0,A*(j?6.966:10.259)+(outfit.drive===3?3.71:0),0]);
  b.cyl(...base,.569*A,2.384*A,paint,LACQUER,12);
  pennantStaff(k,base,tip,j?.117:.169,.158,k.pennant);
  if(j===0){
   lantern(b,add(tip,[0,-4.681*A,0]),.548*A,gold,glow,near);
   for(const f of sides)stay(k,vault.top(.538,.5+.416*f),add(tip,[0,-6.061*A,0]),.056,.271);
  }
 }
 interior(k,vault);
 const stern=deck(-.384,0,.871*A);
 const high=crownGallery(k,stern,L*.119,B*.366,4.653*A,2);
 const bridge=deckhouse(k,add(high,[L*.019,-1.213*A,0]),L*.072,B*.224,L*.058,{roof:pale,glass:glow,windows:13,cap:.398,color:paint});
 lantern(b,bridge,.693*A,gold,glow,near);
 const nose=deck(.369);
 const cap=deckhouse(k,nose,L*.081,B*.348,L*.073,{roof:pale,glass:glow,windows:16,cap:.319});
 const top=deckhouse(k,add(cap,[-L*.017,-.974*A,0]),L*.061,B*.271,L*.051,{roof:trim,glass:glow,windows:10,cap:.51,color:paint});
 lantern(b,top,.457*A,gold,glow,near);
 for(const f of sides){
  const base=deck(-.332,.541*f);
  stack(k,base,9.371*A,.924*A,.362,{color:trim});
 }
 return k.finish();
}

// White buttresses sweep up from the stem to cradle the glass nave.
function xbeam(k,f){
 const {b,L,A,H,B,deck,near,mid,skin,gold,trim,pale,paint,glow}=k;
 for(const side of sides){
  const edge=side<0?-.494:.497;
  const tip=deck(edge,f*.413);
  const neck=deck(side*.233,f);
  const beak=add(tip,[side*3.1,A*3.111,f*.033]);
  const c=[beak,add(tip,[-side*7.274,A*8.745,f*3.383]),
   add(neck,[side*6.317,A*5.481,-f*1.32]),neck];
  const a=[beak,add(tip,[-side*1.247,-A*.871,f*1.143]),
   add(neck,[side*8.807,A*.533,-f*1.84]),neck];
  const face=(u,v)=>add(mix(bezier(a,u),bezier(c,u),v),[0,0,.519*A*f*wave(v)]);
  surface(b,mid?29:16,8,face,(u,t)=>blend(trim,pale,.591+.404*wave(t)),IVORY,{stamp:FOLIO.wings});
  for(const t of [0,1])welt(b,mid?29:14,u=>face(u,t),.177*A,gold,GOLD);
  welt(b,23,t=>face(t,.136),.098*A,gold,GOLD);
  const strake=[skin(edge,f,.061),add(tip,[side*1.063,A*1.113,f*.72]),beak];
  blade(b,strake,.387*A,pale,IVORY,18,7,.041*A);
  thread(b,strake.map(t=>add(t,[0,0,.36*f])),.147*A,gold,GOLD);
  const brow=face(.346,.39);
  lantern(b,brow,.483*A,gold,glow,near);
  for(const j of [.029,.162,.32,.531,.733]){
   const p=deck(lerp(edge,side*.233,j),f*.686);
   b.tube(p,face(j,.089),.187*A,gold,GOLD,7);
  }
 }
}

function yardArm(k,f){
 const {s,b,L,B,H,A,near,mid,paint,pale,gold,dark,glow,deck}=k;
 const i=f>0?1:0,slot=berth(s,i);
 const red=blend(0x8b173d,k.pennant,.081);
 const boat=new Forge('surgeon',k.lod);
 pinnace(boat,slot.l,true,mid,near,k.C);
 k.moving(boat,slot.p,{type:'cutter',i,s});
 // Two independent load paths attach near the ends of a single boat. A pair
 // of travelling blocks carry the falls outboard before paying out the rope.
 for(const end of sides){
  const x=slot.p[0]+end*.348*slot.l;
  const from=deck(x/L,f*.862);
  const heel=add(from,[0,5.843*A,f*A*.583]);
  const head=[x,H+.211*L,slot.p[2]];
  const point=(u,v,h=0)=>{
   const top=[add(from,[end*A*2.912,0,0]),add(heel,[end*A*1.984,7.64*A,f*.331]),
    add(head,[end*A*1.47,A*2.589,-f*3.64*A]),add(head,[end*.617*A,.564*A,0])];
   const bot=[add(from,[-end*2.711*A,0,f*.218]),add(heel,[-end*1.846*A,3.141*A,f*A]),
    add(head,[-end*.892*A,-A*1.955,-f*3.24*A]),add(head,[-end*.661*A,-.523*A,0])];
   const p=mix(bezier(top,u),bezier(bot,u),v);
   if(!h)return p;
   const r=(.559+.414*wave(v)+.332*(1-u))*A*h;
   const q=t=>mix(bezier(top,t),bezier(bot,t),v);
   const d=unit(sub(q(u+.001),q(u-.001)));
   return add(p,[0,d[2]*r,-d[1]*r]);
  };
  for(const h of sides){
   const blade=(u,v)=>point(u,v,h);
   surface(b,mid?33:17,9,blade,(u,t)=>blend(red,paint,.219*(1-t)),LACQUER,{stamp:FOLIO.branch});
   for(const d of [0,1])welt(b,25,t=>blade(t,d),.131*A,gold,GOLD);
  }
  for(const v of [0,1]){
   const wall=(u,t)=>point(u,v,2*t-1);
   surface(b,mid?29:14,6,wall,red,LACQUER,{stamp:FOLIO.lily});
   for(const t of [.112,.888])welt(b,22,u=>wall(u,t),.073*A,gold,GOLD,5);
  }
  const axle=add(heel,[0,0,f*A*1.951]);
  b.tube(heel,axle,1.019*A,paint,IRON,12);
  wheel(b,axle,A*1.576,k,near,mid,{lantern:false,sectors:7});
  const eye=add(head,[0,0,-f*A*.181]);
  const slider=new Forge('runway',k.lod);
  slider.tube([0,0,-f*B*.336],[0,0,.142*f],.261*A,gold,GOLD,11);
  b.tube(add(eye,[0,0,-f*.321*B]),eye,.452*A,red,LACQUER,12);
  for(const t of [-.301,-.183,-.034]){
   b.tube(add(eye,[0,0,f*t*B]),add(eye,[0,0,f*(t+.013)*B]),.491*A,gold,GOLD,12);
  }
  const gut=[add(heel,[0,1.62*A,-f*.53]),add(eye,[0,-2.558*A,-f*.291*B]),add(eye,[0,0,-f*.321*B])];
  blade(b,gut,.681*A,red,LACQUER,10,8,.375*A);
  thread(b,gut.map(p=>add(p,[end*.511*A,0,0])),.163*A,gold,GOLD);
  slider.oval(0,0,0,.899*A,.898*A,.722*A,red,LACQUER,14);
  slider.arc([0,0,.382*A*f],[.714*A,0,0],[0,.714*A,0],0,TAU,.091*A,gold,GOLD,17,6);
  slider.oval(0,0,.699*A*f,.371*A,.371*A,.138*A,gold,GOLD,9);
  k.moving(slider,eye,{type:'craneRod',s,i});
  const tip=[x,slot.p[1]+.133*slot.l,eye[2]],length=eye[1]-tip[1];
  const cable=new Forge('purchase',k.lod);
  for(const d of sides){
   const pull=t=>[d*A*(.123+.143*t),-length*(1-t),0];
   cable.tube(pull(0),pull(1),.059*A,dark,CORD,5);
  }
  k.moving(cable,eye,{type:'craneCable',length,s,i});
  const block=new Forge('claw',k.lod);
  block.oval(0,.351*A,0,.347*A,.483*A,.294*A,gold,GOLD,11);
  block.arc([0,-.287*A,0],[0,.572*A,0],[0,0,.447*A],-.19*PI,1.381*PI,.108*A,dark,IRON,17,6);
  lantern(block,[0,.876*A,0],.183*A,gold,glow,near);
  k.moving(block,tip,{type:'hoistShoe',s,i});
 }
}

function interior(k,vault){
 const {b,L,A,B,H,near,mid,gold,paint,trim,pale,glow,dark}=k;
 if(!mid)return;
 // Above the main shop the travelling bridge carries an unplated hull frame.
 for(const f of sides){
  const sill=u=>add(vault.eave(u,f),[0,A*1.271,-f*A*1.113]);
  welt(b,27,sill,.34*A,paint,LACQUER);
  for(let i=0;i<=6;i++){
   const p=sill(i/6);
   b.tube(vault.eave(i/6,f),p,.297*A,gold,GOLD,6);
   lantern(b,p,.278*A,gold,glow,false);
  }
  for(const t of [.27,.74]){
   const heel=sill(t);
   const tip=add(vault.top(t,.5),[0,-2.368*A,0]);
   const rail=[heel,add(heel,[0,A*2.789,-f*1.549*A]),tip];
   blade(b,rail,.541*A,paint,LACQUER,14,6,.366*A);
   b.tube(tip,[tip[0],H,tip[2]],.091*A,gold,GOLD,7);
  }
 }
 const midY=H+.101*L;
 const keel=(t,u)=>[L*(t-.5)*.331,midY+A*(u*u*2.237+5.032*(t-.5)**2),u*A*2.186*wave(t)**.487];
 welt(b,24,t=>keel(t,0),.272*A,dark,IRON);
 for(const f of sides)welt(b,23,t=>keel(t,f),.126*A,gold,GOLD);
 for(let i=1;i<16;i++){
  welt(b,10,t=>keel(i/16,2*t-1),.116*A,pale,IVORY);
 }
}
