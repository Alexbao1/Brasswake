import { PI,TAU,lerp,smooth } from '../math.js';
import {Forge,add,sub,mix,unit,shade,blend,GOLD,IRON,WOOD,LAMP,GLASS,IVORY,LACQUER,CORD,CABIN,BIOLUM,PLANK} from './forge.js';
import {path,bezier,surface,vec,bone,night,sun} from './sculpt.js';
import {band,thread,welt,blade} from './scrollwork.js';
import {sides,wave,plating,ends,scallop} from './yard.js';
import {wheel,drum,goose} from './hoists.js';
import {deckRail,lantern,capstan,grate,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,pennantStaff} from './sailmaker.js';
import {FOLIO} from './inlay.js';

// A continuous bucket ladder passes into the notch at the bow. Shading and
// collision belong to the forked pontoon cheeks, never an invisible deck over it.
export function dredge(k){
 const {b,A,L,B,near,mid,trim,paint,pale,gold,dark,glow,light,skin,rim,deck,section,outfit,joint}=k;
 const notch=.079;
 const well=x=>.686*smooth((x-notch)/.053);
 ends(k,{well,notch});
 const hub=deck(.198,0,L*.081),height=L*.052,r=L*.0631,reach=L*.401,half=B*.184;
 for(const f of sides){
  plating(k,f,{well,main:paint,edge:trim,under:0x212238,gunmetal:gold,hatches:false,rail:.719,boat:-.356});
  const plate=scallop(k,f,{start:.491,end:.173,sink:.076,ht:.839,base:trim,accent:paint,stamp:FOLIO.storm});
  const fin=scallop(k,f,{start:-.491,end:-.331,sink:.043,ht:.872,base:paint,accent:trim,stamp:FOLIO.ginkgo});
  for(let j=0;j<3;j++){
   const q=lerp(-.216,.071,j/2);
   const leaf=(u,t)=>{
    const v=q+.069*(2*u-1)*(.761+.277*t);
    return section(v,f,.109+.527*t*wave(u)**.58,.117*A+.403*A*wave(t)*wave(u));
   };
   surface(b,mid?26:12,mid?13:7,leaf,(u,t)=>blend(0x96391a,trim,.749*wave(t)),LACQUER,{stamp:FOLIO.ginkgo,remap:(u,t)=>[u,1-t]});
   for(const t of [0,1])welt(b,mid?25:13,u=>leaf(u,t),u=>A*(.08+.082*wave(u)),gold,GOLD,5);
   if(mid)for(const s of [0,.33,.67,1])welt(b,10,t=>leaf(s,t),.079*A,gold,GOLD,5);
  }
  const shoulder=add(hub,[0,0,f*half*1.414]);
  const top=[deck(-.052,.923*f),add(shoulder,[-.132*L,L*.12,0]),add(shoulder,[.039*L,L*.121,0]),add(shoulder,[.064*L,.082*L,0])];
  const heel=[deck(-.051,.874*f),deck(.099,.87*f),add(shoulder,[-.079*L,L*.103,0]),add(shoulder,[.064*L,.082*L,0])];
  const cloth=(u,t)=>add(mix(bezier(top,u),bezier(heel,u),t),[0,.23*A*wave(u),f*.771*A*wave(u)*wave(t)]);
  surface(b,mid?38:18,mid?13:7,cloth,(u,t)=>blend(trim,paint,.211+.436*wave(t)),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,mid?36:17,u=>cloth(u,t),t=>A*(.127+.139*wave(t)),gold,GOLD,7);
  // The axle saddle fits onto the solid side of the notch.
  const foot=deck(.171,.821*f);
  const saddle=(u,t)=>{
   const a=lerp(.106,.261,u);
   const p=deck(a,.864*f);
   const q=add(shoulder,[(u-.5)*.66*r,-.346*r+.301*r*wave(u),.559*A*f]);
   return add(mix(p,q,t),[0,0,.813*A*f*wave(t)*wave(u)]);
  };
  surface(b,23,10,saddle,(u,t)=>blend(trim,dark,.64*wave(u)),LACQUER,{stamp:FOLIO.wings,remap:(u,t)=>[u,1-t]});
  for(const t of [0,1])welt(b,16,u=>saddle(t,u),.227*A,gold,GOLD,6);
  b.tube(add(hub,[0,0,f*half*.891]),shoulder,1.311*A,dark,IRON,12);
  const cog=new Forge(374,k.lod);
  wheel(cog,[0,0,0],.646*r,k,near,mid,{geared:true,sectors:11});
  k.moving(cog,add(shoulder,[0,0,1.031*A*f]),{type:'belt',radius:r});
  const guardrail=[deck(.333,.869*f),add(shoulder,[.116*L,.027*L,1.411*f]),cloth(.963,.51)];
  blade(b,guardrail,.319*A,gold,GOLD,21,7,.169*A);
  // Two extra tines are fitted in the ram socket instead of capping the bucket slot.
  if(outfit.rig===3)for(const d of [-1,1]){
   const root=skin(.371,f,1.611);
   const tip=add(root,[.218*L,.359,d*.941]);
   const spur=[root,add(root,[.121*L,2.01,0]),tip];
   blade(b,spur,.976*A,trim,LACQUER,17,8,.137*A);
   blade(b,spur.map(p=>add(p,[0,.29,0])),.531*A,gold,GOLD,17,7,.074*A);
  }
 }
 const roof=(u,t)=>{
  const x=lerp(.054,.269,u);
  const a=PI*t;
  return [L*x,hub[1]+r*(1.581*Math.sin(u*PI*.684)+.516*Math.sin(a))-.008*L,B*.278*Math.cos(a)];
 };
 surface(b,mid?24:14,mid?23:11,roof,(u,t)=>blend(trim,paint,.067+.361*wave(u)),LACQUER,{stamp:FOLIO.wings});
 for(const u of [0,.247,.513,.731,1])welt(b,mid?23:11,t=>roof(u,t),A*.151,gold,GOLD,6);
 for(const t of [0,1])welt(b,22,u=>roof(u,t),A*.166,gold,GOLD,6);
 // Hood hinges on the same bearings as the ladder and returns into the ore hopper.
 const hopper=deckhouse(k,deck(.014),L*.086,B*.414,L*.068,{cap:.368,windows:14,roof:trim});
 for(const f of sides){
  const a=deck(-.016,f*.466,.052*L);
  stack(k,a,L*.143,L*.017,.176,{color:paint});
  if(mid)capstan(b,deck(-.34,.686*f),.583*A,near,gold);
 }
 joint(k,hub,{type:'dipper'},g=>ladder(g,reach,r,half));
 const control=crownGallery(k,deck(-.177,0,.619*A),L*.126,B*.419,.067*L,2);
 const head=deckhouse(k,add(control,[L*.014,-.586*A,0]),.051*L,B*.263,.049*L,{cap:.528,windows:12});
 const top=add(head,[-.019*L,.068*L,0]);
 pennantStaff(k,head,top,.172);
 for(const f of sides)stay(k,top,deck(-.283,.741*f),.051,.641);
 crane(k);
}


function ladder(k,length,r,w){
 const {b,near,mid,moving,gold,paint,trim,dark,light,pale,A}=k;
 for(const f of sides){
  const edge=w*f*.921;
  const panel=(u,v)=>[length*u,(v-.5)*r*1.61,edge];
  if(!mid)surface(b,6,2,panel,dark,IRON);
  for(const y of [-1,1]){
   const a=t=>[t*length,y*r,edge];
   b.tube(a(0),a(1),A*.213,dark,IRON,7);
   if(mid)for(let j=0;j<10;j++){
    b.tube(a(j*.1),[(j+1)*.1*length,0,edge],A*.177,gold,GOLD,6);
   }
  }
  const track=(u,t)=>[length*u,r*(2*t-1)*.136,edge*1.07];
  surface(b,19,4,track,trim,LACQUER);
  for(const t of [0,1])welt(b,15,u=>track(u,t),A*.144,gold,GOLD,6);
 }
 for(const x of [0,length]){
  const sprocket=new Forge('sprocket',k.lod);
  sprocket.tube([0,0,-w*.956],[0,0,w*.956],r*.914,dark,IRON,mid?22:12);
  for(const f of sides)wheel(sprocket,[0,0,w*.956*f],r,k,near,mid,{broad:.061,geared:mid,tyre:.121,sectors:9,lantern:false});
  moving(sprocket,[x,0,0],{type:'belt',radius:r});
 }
 const shovel=new Forge(221,k.lod),h=r*.471;
 const pan=(u,t)=>{
  const a=PI*(t-.5)*.881;
  return [r*(u-.5)*.761,-h*(.061+(.353+.581*u)*Math.cos(a)),w*.833*Math.sin(a)*(.763+.237*u)];
 };
 surface(shovel,near?12:6,near?18:mid?11:6,pan,(u,t)=>blend(0x744228,gold,.116+.668*u),GOLD);
 const closed=(u,t)=>mix(pan(0,t),[-r*.431,0,0],u);
 surface(shovel,4,mid?14:6,closed,trim,LACQUER);
 welt(shovel,mid?19:9,t=>pan(1,t),.186*A,gold,GOLD,6);
 for(const t of [0,1])welt(shovel,7,u=>pan(u,t),A*.151,paint,IRON,6);
 const axle=d=>[0,0,w*d];
 shovel.tube(axle(-1.139),axle(1.139),A*.226,dark,IRON,7);
 for(const f of sides)shovel.oval(...axle(f*1.112),.316*A,.331*A,.263*A,gold,GOLD,7,5);
 if(near)for(let j=0;j<4;j++){
  const q=pan(1,.121+j*.261);
  shovel.tube(q,add(q,[.544*A,.089*A,0]),.183*A,pale,GOLD,6,.112*A);
 }
 const n=mid?19:13;
 let first=null;
 for(let i=0;i<n;i++){
  const p=[0,0,0],action={type:'tipper',radius:r,length,offset:i/n};
  if(!first){first=moving(shovel,p,action);continue}
  const mesh=first.clone();
  k.group.add(mesh);k.mechanics.push({mesh,p,action});
 }
}

function crane(k){
 const {b,L,B,A,gold,trim,dark,deck,mid,near,joint,light}=k;
 const root=deck(-.407,0,.049*L);
 const saddle=(t,u)=>{
  const a=t*TAU,r=1-.594*u;
  return add(root,[r*L*.069*Math.cos(a),L*(u-1.16)*.043,r*B*.267*Math.sin(a)]);
 };
 surface(b,mid?26:14,7,saddle,(u,v)=>blend(0x2f2034,trim,.691*v),LACQUER,{stamp:FOLIO.wings,wrapU:true});
 for(const t of [.08,.841,1])welt(b,mid?24:11,u=>saddle(u,t),A*.193,gold,GOLD,6);
 const crown=add(root,[0,-.462*A,0]);
 drum(k,add(root,[.038*L,-1,0]),.893*A,B*.229,{speed:.716});
 if(mid)for(let i=0;i<8;i++)welt(b,9,t=>saddle(i/8,t),.164*A,gold,GOLD,5);
 b.tube(crown,root,1.791*A,trim,LACQUER,10,1.314*A);
 joint(k,root,{type:'slew',range:.433,phase:.32},g=>{
  const {b}=g;
  const h=L*.164;
  const tip=[-.149*L,h,0];
  const tail=[.056*L,h*.516,0];
  const winch=[0,h*.861,0];
  b.tube([0,0,0],winch,.626*A,trim,LACQUER,10,.451*A);
  for(const f of sides){
   const off=p=>add(p,[0,0,A*.672*f]);
   const heel=[0,-.632*A,.961*A*f];
   b.tube(heel,off(tip),.296*A,gold,GOLD,7);
   b.tube(off(tail),off(heel),.269*A,g.paint,IRON,7);
   stay(g,off(tail),off(tip),.057,.084,true);
   stay(g,off(winch),off(tip),.067,.114);
   const line=t=>mix(heel,off(tip),t);
   const top=t=>add(line(t),[0,L*.021*wave(t)**.37,0]);
   welt(b,19,top,.192*A,gold,GOLD,5);
   for(let i=0;i<8;i++){
    const s=top((i+.5)/8);
    b.line(line(i/8),s,.118*A,dark,IRON);b.line(s,line((i+1)/8),.118*A,dark,IRON);
    b.line(line(i/8),add(line(i/8),[0,0,-1.362*f*A]),.113*A,gold,GOLD);
   }
   if(mid)wheel(b,off(tip),.514*A,g,near,mid,{sectors:6});
  }
  const y=h*-.707;
  const line=new Forge(63,g.lod);
  line.tube([0,0,0],[0,y,0],.092*A,dark,CORD,6);
  g.moving(line,tip,{type:'hoist',length:-y,index:0,fixed:true});
  const grip=new Forge(665,g.lod);
  const n=mid?7:5;
  for(let j=0;j<n;j++){
   const cell=(u,t)=>{
    const a=TAU*(j+.93*u)/n;
    const r=h*(.047+.136*wave(t))*(1-.351*t*t);
    return [Math.cos(a)*r,-h*t*.409,Math.sin(a)*r];
   };
   surface(grip,6,mid?12:7,cell,(u,t)=>blend(trim,gold,.81*wave(t)),GOLD);
   welt(grip,12,t=>cell(.5,t),.078*A,dark,IRON,5);
  }
  grip.oval(0,0,0,.463*A,.472*A,.458*A,light,BIOLUM,8,4);
  g.moving(grip,add(tip,[0,y,0]),{type:'hoist',length:-y,index:0});
 });
}
