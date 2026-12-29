import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {apron,helix} from '../game/breacher.js';

export function borealis(v,mat,lod){
 const k=prepare(v,mat,lod,[0x0f425b,0x108ca1,0xdcf6eb,0x74ecff,0xadedfb,0xf93122,0xd88e44,0xff973a]);
 const {b,s,A,L,B,H,near,mid,deck,trim,paint,dark,pale,gold,light,glow}=k;
 const axis=apron(s);
 for(const f of sides){
  plating(k,f,{walk:false,mantlet:trim,edge:paint,wood:0x74584c,shaft:-.422,boat:-.243});
  scallop(k,f,{start:-.49,end:-.229,sink:.074,ht:.944,accent:trim,flare:.866,stamp:FOLIO.wave});
  casing(k,f,axis);
  hopper(k,f);
  if(mid){
   deckRail(b,t=>deck(-.465+.716*t,.941*f),L*.706,gold,pale,near,.769*A,28);
   for(const x of [-.394,-.203,.138])lantern(b,deck(x,.933*f,1.031*A),.32*A,gold,glow,near);
   capstan(b,deck(-.361,.741*f),.763*A,near,gold);
  }
 }
 ends(k,{fair:true,builtInRam:true});
 spindle(k,axis);
 // The working bridge is on the after bulkhead. Its outer galleries
 // overlook both side chutes and the small service derrick.
 const top=deckhouse(k,[-.089*L,H+L*.051,0],.137*L,B*.431,L*.061,{windows:24,cap:.291,roof:trim,skirt:.997});
 const upper=deckhouse(k,add(top,[.037*L,0,0]),.091*L,B*.29,L*.069,{windows:18,roof:pale,cap:.266});
 const lookout=deckhouse(k,add(upper,[.024*L,0,0]),.062*L,B*.216,L*.037,{windows:14,roof:trim,cap:.277});
 const head=add(lookout,[-.026*L,.083*L,0]);
 pennantStaff(k,lookout,head,.197,.177);
 pennon(k,add(head,[.451,-1.369*A,0]),.137*L,.016*L,k.pennant);
 for(const f of sides){
  const p=deck(-.279+.052*f,.169*f,.036*L),t=stack(k,p,L*.153,L*.027,.113,{color:0x79321f});
  const kiln=deck(-.271+.056*f,.178*f,.026*L);
  b.oval(...kiln,L*.081,L*.043,B*.209,paint,IRON,19,9);
  const heel=x=>add(kiln,[0,x*A,0]);
  b.tube(heel(-2.93),heel(1.096),L*.048,trim,LACQUER,18,.036*L);
  for(const i of [-1.102,.439,.978])b.tube(heel(i),heel(i+.131),L*.045,gold,GOLD,19);
  const knee=add(kiln,[-.047*L,0,.093*f*B]);
  blade(b,[knee,add(knee,[0,3.228*A,1.86*f]),deck(-.271,.891*f)],.318*A,gold,GOLD,18,7,.409*A);
  const bracket=(u,t)=>mix(add(top,[.006*L+(.071-u*.139)*L,0,B*.328*f]),add(upper,[.003*L+(.048-u*.082)*L,0,B*.206*f]),t);
  for(const x of [.17,.44,.704])welt(b,14,t=>bracket(x,t),t=>A*(.111+.211*(1-t)),gold,GOLD,6);
  const screen=(u,t)=>add(mix(deck(-.292+.122*u,.799*f),bracket(.914-u*.395,.742),t),[L*wave(u)*.019,0,1.341*f*wave(u)*wave(t)]);
  surface(b,21,11,screen,(u,t)=>blend(paint,trim,1-t),LACQUER,{stamp:FOLIO.branch});
  welt(b,21,u=>screen(u,1),.188*A,pale,IVORY,6);
  const railing=u=>add(top,[.091*L*Math.cos(u*PI),.26*A,.337*f*B*Math.sin(u*PI)]);
  if(mid){
   deckRail(b,railing,.242*L,gold,pale,near,.77*A,16);
   lantern(b,add(upper,[0,.794*A,3.69*f]),.426*A,gold,glow,near);
   stay(k,t,head,.05,.493);
   stay(k,deck(-.421,.667*f),t,.065,.391,true);
  }
  trunk(k,f);
 }
 grate(b,deck(-.417),L*.113,B*.481,gold,near);
 crane(k);
 return k.finish();
}
function spindle(k,{hub,r,travel}){
 const {b,s,A,L,H,near,mid,gold,trim,paint,light,dark,pale}=k;
 const n=near?53:mid?32:18;
 const mouth=x=>add(hub,[x*L,0,0]);
 b.tube(mouth(-.09),mouth(.001),r*1.217,paint,LACQUER,n,r*1.203);
 for(const x of [-.071,-.036,-.016,-.003])b.tube(mouth(x),mouth(x+.008),1.219*r,gold,GOLD,n);
 b.tube(mouth(0),mouth(.008),r*1.063,dark,IRON,n);
 const port=(x,t,d)=>add(mouth(x),[0,r*d*Math.cos(t*TAU),r*d*Math.sin(t*TAU)]);
 for(let i=0;i<23;i++){
  const p=port(.004,i/23,1.149);
  b.tube(p,add(p,[.192*A,0,0]),.138*A,0x773e27,IRON,6);
  if(mid&&i%3===1)b.tube(port(.007,i/23,1.094),port(.01,i/23,1.094),.164*A,light,BIOLUM,8);
 }
 const bit=new Forge(173,k.lod),turns=near?107:mid?71:36;
 const center=(u,t,m=1)=>{
  const [x,y,z]=helix(s,u,t);
  return [x,y*m,z*m];
 };
 // The negative spaces between the two spiral ridges must stay readable
 // even in rapid rotation, from the port view to the tactical camera.
 surface(bit,near?72:mid?51:26,n,(u,t)=>center(u,t,.737),(u,t)=>shade(blend(0x252439,0x976743,u),.891+.207*wave(t)),IRON,{fixed:true,wrapV:true});
 for(const v of [0,.5]){
  const flute=(u,t,q=0)=>{
   const a=u*.979;
   const p=center(a,v-.069*(1-t),1.209-.512*(1-t)**1.31+q);
   p[0]+=A*(1.156-a)**.71*(.893+.371*(1-t));
   return p;
  };
  surface(bit,turns,mid?11:6,flute,(u,t)=>blend(0x46272b,gold,.269+.663*t),GOLD,{fixed:true});
  const under=(u,t)=>{
   const p=center(.979*u,v+.099*t,1.209-.484*t);
   p[0]-=A*(1.161-u)**.71*(.095+.473*t);
   return p;
  };
  surface(bit,turns,6,under,(u,t)=>blend(0x341e29,0x9e6146,.993-.817*t),GOLD,{fixed:true});
  // Curved steel cutting teeth are part of the continuous flight.
  const face=(u,t)=>mix(flute(u,1),under(u,0),t);
  surface(bit,turns,5,face,(u,t)=>blend(gold,pale,.003+.687*wave(t)),GOLD,{fixed:true});
  if(mid){
   for(const z of [0,1]){
    const beads=Array.from({length:turns+1},(_,i)=>face(i/turns,z));
    bit.pipe(beads,.103*A,gold,GOLD,6);
   }
   const toothCount=near?41:27;
   for(let i=0;i<toothCount;i++){
    const u=(i+.073)/toothCount,x=.901/toothCount;
    const p=flute(u,.764),q=flute(u+x,.914),h=flute(u+x*.853,1,.115);
    const c=under(u+.743*x,.146);
    bit.tri(p,q,h,pale,GOLD);bit.tri(c,h,q,0x895634,IRON);
    bit.tri(c,p,h,gold,GOLD);
    const a=under(u,.08);
    bit.tri(a,p,h,0xdda873,GOLD);bit.tri(a,h,c,pale,GOLD);
    if(near){
     const block=(q,t)=>face(u+q*x,t);
     surface(bit,4,4,(u,t)=>{
      const p=block(u,t);
      return [p[0],p[1]*1.014,p[2]*1.014];
     },i%3?pale:0x956946,GOLD);
    }
    if(near&&i%2===0){
     const boss=flute(u,.704,.027);
     const r=A*(.039+.131*(1-u));
     bit.oval(...boss,r,r,r,0xe2c68f,GOLD,6,4);
    }
   }
  }
 }
 bit.tube([travel*.876,0,0],[travel,0,0],.199*r,gold,GOLD,mid?17:10,.067*A);
 k.moving(bit,hub,{type:'screw',axis:1});
}
function casing(k,f,{hub,r}){
 const {b,L,B,A,H,near,mid,gold,trim,paint,dark,pale,skin,rim,deck}=k;
 const radial=(x,u,q=0)=>{
  const a=PI*(u*.631-.011);
  return add(hub,[x*L,Math.cos(a)*r*(1.247+q),f*Math.sin(a)*r*(1.247+q)]);
 };
 const shell=(u,t,q=0)=>{
  const edge=radial(-.011,t,.011),heel=skin(.23,f,.27+.661*wave(t),.096);
  const back=add(deck(.184,t*f),[L*.128*t,1.317*A*wave(t),0]);
  const skirt=mix(back,heel,t**1.471);
  const p=add(mix(skirt,edge,u),[0,A*wave(u)*(1.257+.681*wave(t)),A*f*wave(u)*t*.913]);
  return add(p,[0,q*Math.cos(PI*t*.5),q*f*t]);
 };
 surface(b,mid?28:17,mid?25:15,shell,(u,t)=>blend(paint,trim,.44+.526*wave(t)-.309*u),LACQUER,{stamp:k.motif||FOLIO.lashed});
 for(const t of [0,.373,.764,1])welt(b,25,u=>shell(u,t,.094),u=>A*(.121+.193*wave(u)),gold,GOLD,6);
 const crown=(u,t)=>shell(.061+.712*u,.061+.781*t,.206+.541*wave(t)*wave(u));
 surface(b,mid?27:15,mid?16:8,crown,(u,t)=>blend(trim,paint,.73*wave(u)),LACQUER,{stamp:FOLIO.branch});
 for(const v of [0,1])welt(b,27,u=>crown(u,v),.173*A,pale,IVORY,6);
 for(let i=0;i<7;i++){
  const p=radial(-.117,i/12,.096);
  const q=radial(-.022,i/12,.061);
  const leg=radial(-.116,i/12,-.286);
  b.tube(leg,p,.39*A,trim,IRON,10);
  b.tube(p,q,.327*A,dark,IRON,9);
  for(const v of [.07,.841])b.tube(mix(p,q,v),mix(p,q,v+.076),.417*A,gold,GOLD,9);
 }
}

function hopper(k,f){
 const {b,A,L,B,H,near,mid,gold,trim,paint,dark,light,pale,deck}=k;
 const arc=[[L*.397,H+1.069*A,.147*f*B],[L*.411,H+.053*L,.433*f*B],[L*.289,H+2.318*A,.622*f*B],[L*.284,H-1.413*A,.897*f*B]];
 const chute=(u,t,q=0)=>{
  const p=bezier(arc,u);
  return add(p,[L*(t-.5)*(.173-.048*u),A*(q+1.569*(1-2*t)**2),0]);
 };
 surface(b,mid?26:13,mid?12:6,chute,(u,t)=>blend(dark,0x734538,.294+.469*wave(t)),IRON);
 for(const t of [0,1])welt(b,21,u=>chute(u,t),t=>A*(.261+.097*wave(t)),gold,GOLD,7);
 for(const t of [.232,.413,.61,.777])welt(b,19,u=>chute(u,t,.091),.127*A,0x9c753f,IRON,5);
 const lip=(u,t)=>add(arc[2],[L*.073*Math.cos(PI*t)+L*.113*wave(u)*.069,
    A*(.539+2.979*Math.sin(PI*t)-1.124*u),B*f*(u-.623)*.339]);
 surface(b,mid?15:8,mid?25:14,lip,(u,t)=>blend(trim,paint,.218+.486*wave(t)),LACQUER,{stamp:FOLIO.wings});
 for(const i of [0,1])welt(b,mid?26:13,t=>lip(i,t),.226*A,gold,GOLD,6);
 for(const j of [0,1]){
  const collar=(u,t)=>add(mix(chute(.441+.477*u,j),lip(u,1-j),t),[0,0,.153*f*A*wave(t)]);
  surface(b,18,8,collar,(u,t)=>blend(paint,trim,t),LACQUER,{stamp:FOLIO.veil});
  for(const i of [0,1])welt(b,12,t=>collar(i,t),.136*A,gold,GOLD,6);
 }
 for(let i=0;i<5;i++){
  const x=i/5+.11;
  const rod=[chute(.834,1-x),add(lip(.934,x),[-.481*A,-1.619*A,0]),lip(.934,x)];
  blade(b,rod,.144*A,dark,IRON,12,6,.178*A);
 }
 if(mid){
  const stream=new Forge(692,k.lod);
  for(let j=0;j<13;j++){
   const a=(j+.51)/13,edge=chute(1,a,.129);
   const spill=(u,t)=>[L*(.009+.005*Math.cos(j*1.74))*(t-.5)*(.969-.296*u)+.247*wave(2.3*u+j*.41),-u*u*(edge[1]+1.194),f*((.049+.017*Math.sin(j*1.371))*L*u+.157*wave(t))];
   surface(stream,15,4,(u,t)=>add(edge,spill(u,t)),(u,t)=>blend(0x409dbe,0xdeffff,.227+.272*wave(u)+.257*wave(j*.36)+.191*wave(4.2*u+t*.7)),GLASS);
   if(j%3===0)welt(stream,14,u=>add(edge,spill(u,.366)),t=>A*(.061+.173*wave(4.138*t+j*.844)),pale,IVORY,5);
  }
  const flow=k.moving(stream,[0,0,0],{type:'slag',f,film:true});
  flow.visible=false;
  for(let i=0;i<4;i++){
   const icicle=new Forge(223+i,k.lod);
   const root=chute(1,(i+.517)/4,.119);
   for(let j=0;j<7;j++){
    const r=A*(.123+.253*wave((j+i*3)%7/7));
    icicle.oval(.729*Math.sin(.751*j+i*2.361),.637*Math.cos(2.91*j),.831*Math.sin(1.374*j),r*1.416,r*.874,r*.931,pale,IVORY,5,3);
   }
   const shards=k.moving(icicle,root,{type:'scree',f,i,length:L*.063});
   shards.visible=false;
  }
 }
}
function trunk(k,f){
 const {L,A,B,H,b,near,mid,gold,dark,light,paint,trim,deck}=k;
 const corner=t=>[L*lerp(-.276,.224,t),H+L*(.023+.054*wave(t)),B*f*(.401+.057*wave(t))];
 const heel=t=>deck(lerp(-.297,.231,t),f*.96);
 const hull=(u,t)=>add(mix(corner(u),heel(u),t),[0,.451*A*wave(t),f*A*wave(u)*wave(t)]);
 surface(b,31,11,hull,(u,t)=>blend(paint,trim,.133+.456*wave(u)),LACQUER,{stamp:FOLIO.veil});
 for(const v of [0,1])welt(b,32,t=>hull(t,v),.166*A,gold,GOLD,6);
 for(let i=1;i<11;i++){
  const z=i/11;
  welt(b,9,t=>hull(z,t),.142*A,gold,GOLD,6);
  if(mid&&i%3===1){
   const p=hull(z+.043,.483);
   porthole(b,p,f,.457*A,gold,k.glow,near);
  }
 }
}
function crane(k){
 const {b,L,A,H,B,near,mid,deck,dark,trim,paint,gold,pale}=k;
 const foot=deck(.177,.024,.021*L);
 const cap=add(foot,[0,.046*L,0]);
 b.tube(add(foot,[0,-.027*L,0]),cap,L*.044,dark,IRON,mid?18:9,L*.034);
 b.tube(cap,add(cap,[0,.011*L,0]),L*.042,gold,GOLD,mid?23:11,L*.04);
 k.joint(k,cap,{type:'slew',phase:.352,range:.211},q=>{
  const {b}=q;
  const knee=[.041*L,.135*L,0],tip=[.225*L,.133*L,0];
  const heel=[0,.013*L,0];
  goose(q,heel,[heel,[-.021*L,.083*L,0],[.019*L,.162*L,0],knee],
    [add(heel,[.031*L,0,0]),[.027*L,.074*L,0],[.061*L,.087*L,0],add(knee,[.024*L,-.019*L,0])],
    {depth:.86*A,painted:trim});
  goose(q,knee,[add(knee,[-.011*L,.009*L,0]),[.078*L,.186*L,0],[.153*L,.151*L,0],tip],
    [add(knee,[.006*L,-.029*L,0]),[.132*L,.134*L,0],add(tip,[0,-.008*L,0])],{depth:.55*A});
  const hook=add(tip,[0,-.076*L,0]);
  for(const f of sides){
   b.line(add(tip,[0,0,.353*A*f]),add(hook,[0,0,.131*A*f]),.076*A,dark,CORD);
   stay(q,add(heel,[0,0,f*.788*A]),add(tip,[0,0,.316*A*f]),.044,.123,true);
  }
  wheel(b,tip,.779*A,q,near,mid,{lantern:false,sectors:6});
  b.tube(hook,add(hook,[0,-.773*A,0]),.474*A,trim,LACQUER,8,.321*A);
  const curl=t=>add(hook,[.583*A*(.797-Math.cos(t*TAU*.75)),A*(-1.177+.622*Math.sin(t*TAU*.75)),0]);
  welt(b,18,curl,t=>A*(.187-.117*t*t),gold,GOLD,6);
 });
}
