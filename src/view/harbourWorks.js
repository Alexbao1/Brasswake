// The quay is in the island's own frame. Positive Z faces open water.
// Distances and positions are shared with the approach and berth code.
import {Group} from 'three';
import {PI,TAU,clamp,lerp,smooth,mod} from '../math.js';
import {localPoint,QUAY_EDGE} from '../game/archipelago.js';
import {Forge,shade,WOOD,PLANK,IRON,STONE,ROOF,CLOTH,CORD,LAMP,GOLD} from './forge.js';
import {face,transitShed} from './quayJoinery.js';
import {deckLevel,seaWall,berthStart,landingSteps,plankedDeck,pierPost,rubbingStrake} from './wharfTimber.js';

const tar=0x312c29,iron=0x29414c,steel=0x40565e,copper=0xa15a2d,brass=0xe3aa54;
const pale=0xffe3ab,oak=0x8a5737,timber=0xb27b47,sisal=0xe5bf84,shadow=0x1a222a;
export const portColors=[0x16898a,0xa23725,0x285b86,0x518a37,0x3e4856,0x4b669e,0xc06a26,0x165d78];
const brick=[0xbd7348,0x8e4833,0x927565,0xd6a264,0x6d6869,0xdaaf8b,0xbf7841,0xb99575];
export const pierFront=QUAY_EDGE,pierDeck=deckLevel,cleats=[-60,-45,-30,-15,0,15,30,45,60];

// A load is sized to the metre grid so the same slings fit the pier cargo,
// the sling on a travelling hoist and the hatch of each lighter.
export function packingCase(b,x,y,z,d=1.8,col=timber,detail=false){
 const f=z+d*.5+.012,back=z-d*.5-.009,top=y+d+.01;
 const dark=shade(col,.49),frame=shade(col,1.76);
 b.box(x,y+d*.5,z,d,d,d,col,WOOD);
 // Flat steel bands travel over the lid. No complete second cube for
 // a strip that is only visible on three sides of the box.
 for(const s of [-1,1]){
  const m=x+s*d*.31,a=m-d*.032,h=m+d*.032;
  face(b,m,y+d*.5,f,d*.064,d,dark);
  b.quad([a,top,back],[a,top,f],[h,top,f],[h,top,back],dark,IRON);
  b.quad([a,y,back],[a,top,back],[h,top,back],[h,y,back],dark,IRON);
  face(b,x,y+d*(.5+s*.417),f+.016,d*.985,d*.086,frame);
  if(detail)b.line([x-s*d*.43,y+.1*d,f+.017],[x+s*d*.43,y+.9*d,f+.017],d*.036,frame,WOOD);
 }
 if(detail){
  face(b,x,y+.684*d,f+.048,d*.214,d*.206,pale,CLOTH);
  face(b,x,y+.684*d,f+.064,d*.127,d*.042,copper);
 }
}
export function cask(b,x,y,z,d=1.8){
 const r=d*.343,N=8;
 b.cyl(x,y+.25*d,z,r*.83,d*.5,oak,WOOD,N,r,false);
 b.cyl(x,y+.75*d,z,r,d*.5,timber,WOOD,N,r*.83,false);
 for(const k of [.119,.5,.881]){
  const rad=r*(1.036-.34*Math.abs(k-.5));
  b.cyl(x,y+k*d,z,rad,d*.065,iron,IRON,N,rad,false);
 }
 const lid=a=>[x+Math.cos(a)*r*.83,y+d,z-Math.sin(a)*r*.83];
 for(let i=0;i<N;i++)b.tri([x,y+d,z],lid(i*TAU/N),lid((i+1)*TAU/N),oak,PLANK);
}
function cargoBay(b,x,y,z,w,d,mode,color){
 b.box(x,y+.19,z,w,.38,d,tar,WOOD);
 for(let i=-1;i<=1;i++)b.box(x+w*.44*i,y+.29,z,.25,.36,d+.37,timber,WOOD);
 if(mode===1){
  for(let j=-1;j<=1;j++)for(const f of [-1,1])cask(b,x+j*1.43,y+.4,z+.72*f,1.83);
 }else if(mode===2){
  for(const i of [0,1,2])for(let j=-1;j<=1-i;j++){
   const q=z+j*.94+i*.47,h=y+.82+.825*i;
   b.tube([x-2.09,h,q],[x+2.07,h,q],.46,i===0?copper:brass,GOLD,7);
   b.tube([x+2.085,h,q],[x+2.104,h,q],.347,shadow,IRON,7);
  }
  for(const s of [-1,1])b.arc([x+s*1.5,y+.75,z],[0,0,1.43],[0,2.22,0],0,PI,.087,tar,CORD,8,3);
 }else{
  for(let j=-1;j<=1;j++)for(const f of [-1,1])packingCase(b,x+j*1.45,y+.4,z+.73*f,1.385,shade(timber,.87+.11*j));
  if(mode!==3)for(const f of [-1,1])packingCase(b,x+.865*f,y+1.794,z,1.65,shade(color,1.4),true);
  else{
   b.box(x,y+2.12,z,4.45,.76,3.12,color,CLOTH);
   for(const f of [-1,1])b.box(x+f*1.471,y+1.418,z,.12,2.32,3.21,sisal,CORD);
  }
 }
}

// The inspection berth and the working town share the same full-size shed.
export function warehouse(b,x,y,z,id){
 transitShed(b,x,y,z,id,brick[id],portColors[id],packingCase);
}
const bronzeColor=id=>id%2===0?brass:0xe4e8c4;

export function bollard(b,x,z,y,small=false){
 // Static quay batch. The small finger piers and the gallery use fewer rings.
 const detail=!small&&b.lod<2,r=small?.26:.42;
 const w=small?.54:.89,d=small?.39:.51;
 const bronze=0xd79849;
 // Inset the plinth corners next to the linesman's boots. The skirt goes
 // through the deck by 15 mm so that gaps between boards never show sky.
 if(detail){
  const rim=(inset,h)=>{
   const loop=[];
   for(const [sx,sz] of [[1,1],[1,-1],[-1,-1],[-1,1]]){
    const a=(loop.length/3)*PI/2;
    for(let k=0;k<3;k++){
     const t=a+k*PI/4;
     loop.push([x+sx*(w-.14)+(.14-inset)*Math.sin(t),y+h,z+sz*(d-.14)+(.14-inset)*Math.cos(t)]);
    }
   }
   return loop;
  };
  const foot=rim(0,-.015),edge=rim(0,.119),top=rim(.037,.156);
  for(let i=0;i<12;i++){
   const j=(i+1)%12;
   b.quad(foot[i],foot[j],edge[j],edge[i],iron,IRON);
   b.quad(edge[i],edge[j],top[j],top[i],steel,IRON);
   b.tri([x,y+.156,z],top[i],top[j],steel,IRON);
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const X=x+sx*.665,Z=z+sz*.33;
   b.cyl(X,y+.19,Z,.091,.086,bronze,GOLD,6,.074,false);
   b.cyl(X,y+.237,Z,.074,.008,brass,GOLD,6,0,false);
  }
 }else b.box(x,y+.071,z,w*2,.17,d*2,steel,IRON);

 const n=detail?18:small?8:10;
 // Revolve an exposed profile. Smooth across the seam but keep the cap
 // separate from its flat lid. No interior end discs between rings.
 function turn(rows,count,mat,col,twist=false){
  const start=b.k.length,m=rows.length-1;
  const column=i=>rows.map(([radius,h],j)=>{
   const a=TAU*i/count+(twist?j*.069:0);
   return [x+Math.sin(a)*radius,y+h,z+Math.cos(a)*radius];
  });
  let a=column(0);
  for(let i=0;i<count;i++){
   const c=column(i+1);
   const tint=k=>twist?shade(col,[.59,1.18][k%2]):col;
   const left=tint(i),right=tint(i+1);
   for(let j=0;j<m;j++)b.quad(a[j],c[j],c[j+1],a[j+1],left,mat,right,right,left);
   a=c;
  }
  b.patch(start,count,m,{wrapU:true});
 }
 if(detail){
  turn([[.468,.15],[.462,.205],[.42,.248],[.382,.864],[.47,.928]],16,IRON,iron);
  // The two rope skins bury their inside edges in the post. Diagonal
  // colour bands suggest laid strands without individual strand tubes.
  for(const h of [.246,.355]){
   turn([[.391,h],[.502,h+.027],[.502,h+.079],[.391,h+.108]],30,CORD,sisal,true);
  }
 }else{
  b.cyl(x,y+.536,z,r,.792,iron,IRON,n,r*.9,false);
  if(!small)b.cyl(x,y+.352,z,.49,.194,sisal,CORD,8,.49,false);
 }
 const cap=r*1.45;
 turn(detail?[[.39,.90],[.57,.90],[cap,.946],[.584,.985],[.584,1.085],[cap,1.119],[.55,1.17]]:
  [[r*.85,.9],[cap,.94],[cap,1.12],[cap*.9,1.17]],n,GOLD,bronze);
 const lid=detail?.55:cap*.9;
 for(let i=0;i<n;i++){
  const point=k=>[x+lid*Math.sin(k*TAU/n),y+1.17,z+lid*Math.cos(k*TAU/n)];
  b.tri([x,y+1.17,z],point(i),point(i+1),brass,GOLD);
 }
 // Leave daylight under the lip. The brass ends do not overlap the shaft.
 const pin=u=>[x+u*r,y+.73,z];
 if(detail){
  b.tube(pin(-1.85),pin(1.85),.146,iron,IRON,10,.146,false);
  for(const s of [-1,1]){
   b.tube(pin(s*1.85),pin(s*2),.146,bronze,GOLD,10,.146,false);
   b.tube(pin(s*2),pin(s*2.012),.146,iron,IRON,10,0,false);
  }
 }else b.tube(pin(-2),pin(2),r*.35,iron,IRON,6);
}
function mooringLamp(b,x,z,id){
 const y=pierDeck;
 b.cyl(x,y+1.76,z,.26,3.68,steel,IRON,7,.162);
 b.cyl(x,y+2.51,z,.21,.52,pale,STONE,7);
 b.cyl(x,y+3.74,z,.58,.46,brass,GOLD,8);
 b.cyl(x,y+4.44,z,.49,1.17,x<0?0xff4328:0x33ffb4,LAMP,8);
 b.cyl(x,y+5.14,z,.71,.63,portColors[id],ROOF,8,.16);
}
function raisedFinger(b,x,r,far){
 const y=pierDeck,last=r+(far?16:berthStart),start=r+seaWall,w=far?9.8:11.8;
 plankedDeck(b,x,y,(start+last)/2,w,last-start);
 landingSteps(b,x,r,w);
 for(const side of [-1,1]){
  const X=x+side*(w*.5-.24);
  b.box(X,y-.179,(start+last)*.5,.52,.453,last-start,oak,WOOD);
  for(let z=start+1.47;z<last-.34;z+=5.1){
   if(x&&side*Math.sign(x)===(far?-1:1)&&(Math.abs(z-r+1.76)<2||Math.abs(z-r-13.16)<2))continue;
   pierPost(b,X,z,y+.65);
  }
  for(let k=0;k<(far?1:2);k++)bollard(b,x+side*(w*.5-1.26),r+5.3+12*k,y,true);
 }
 // The two fixed lighter lines terminate on hardware, not in midair.
 if(x)for(const z of [-1.76,13.16]){
  const a=Math.sign(x)*(far?91.51:53.67);
  pierPost(b,a,r+z,y+.04);
  b.cyl(a,y+.29,r+z,.26,.65,iron,IRON,6,.26,false);
  b.cyl(a,y+.653,r+z,.403,.167,brass,GOLD,6);
 }
 if(far)for(let i=0;i<3;i++)packingCase(b,x+2*(i-1),y,r+8.75,1.85,oak,true);
 if(!far){
  for(const d of [6,18,27])for(const side of [-1,1]){
   if(x===0&&side===1)continue;
   const X=x+side*3.02,Z=r+d;
   if(d===18)cask(b,X,y,Z,1.91);
   else packingCase(b,X,y,Z,1.82,side<0?oak:timber,true);
  }
 }
}
// The apron is a continuous berth. Its front fenders are aligned to
// pierFront and keep the tiny inner-basin traffic away from the player.
export function apron(b,r,id){
 for(const x of [-96,-48,0,48,96])raisedFinger(b,x,r,Math.abs(x)>75);
 const y=pierDeck;
 plankedDeck(b,0,y,r+36.5,136,42-berthStart,true);
 // Keep the crosshead flush where the three timber walks meet it.
 for(const z of [31.184,41.79])b.box(0,y-.361,r+z,136,.64,.409,oak,WOOD);
 for(const x of cleats)bollard(b,x,r+41,y);
 for(const x of [-65,65])mooringLamp(b,x,r+41,id);
 for(let j=-11;j<=11;j++){
  const x=j*6;
  pierPost(b,x,r+42.255,y-.029);
  rubbingStrake(b,x,r+pierFront,j);
 }
 for(const j of [12,24,36,57]){
  for(const side of [-1,1]){
   const X=j*side;
   if(j===24||j===57)cargoBay(b,X,y,r+33.27,4.94,3.72,Math.abs((id+side+(j===24?2:1))%4),portColors[id]);
   else{
    cask(b,X-.7,y,r+33.62);
    packingCase(b,X+1.24,y,r+33.41,1.78,oak,true);
   }
  }
 }
 for(const s of [-1,1]){
  for(const x of [6,42,51]){
   b.box(x*s,y+.037,r+40.37,.51,.042,2.3,pale,CLOTH);
   b.box(x*s,y+.042,r+40.64,1.6,.046,.36,pale,CLOTH);
  }
  b.box(1.06*s,y+.047,r+40.89,1.36,.047,.32,pale,CLOTH);
 }
}

export function loadingArea(b,r,id){
 for(const sign of [-1,1]){
  for(const x of [31,57,87])cargoBay(b,x*sign,9.5,r-21.34,4.94,3.61,Math.abs((id+x+sign)%4),portColors[id]);
  for(const x of [47,57,89,97])cargoBay(b,x*sign,9.5,r-37.77,4.94,3.66,Math.abs((id+x*sign)%4),portColors[id]);
  for(let k=-1;k<=1;k++){
   const X=(22+k*2.76)*sign;
   b.box(X,11.24,r-19,2.68,3.45,2.65,shade(timber,.57+.3*k),PLANK);
   for(const f of [-1,1])b.box(X+f*.94,11.24,r-19,.14,3.58,2.77,iron,IRON);
  }
  // Pipe and lumber racks at the head of the two industrial aprons.
  const X=sign*71.5;
  for(const f of [-1,1])b.box(X+f*3.21,10.12,r-32,.38,1.42,4.6,steel,IRON);
  for(let i=0;i<4;i++)for(let j=0;j<4-i;j++){
   const y=11.24+i*.86,z=r-33.42+j+i*.5,c=j%2?brass:timber;
   b.tube([X-4.75,y,z],[X+4.75,y,z],.474,c,j%2?GOLD:WOOD,7);
  }
 }
}

// Trestles, triangulated steel girder and a counterweight above the old quay.
// The shore end is over a clear goods platform. The sea end stays over the
// open hatch of a lighter on the protected side of the breakwater.
export const liftX=72,liftCeiling=28.5;
const bayBack=-25,bayFront=9.4;
export function gantry(b,x,r,id){
 const winch=portColors[id],Y=liftCeiling;
 for(const s of [-1,1]){
  const X=x+3.48*s;
  for(const z of [-26,-16]){
   b.box(X,10,r+z,2.26,1.23,2.26,steel,IRON);
   const base=[X,10.27,r+z],top=[x+2.55*s,Y+3.63,r-21];
   b.tube(base,top,.553,winch,IRON,5,.41);
   b.line(base,[x+2.55*s,Y,r-20],.203,pale,WOOD);
  }
  for(let j=0;j<4;j++){
   const point=(j,d)=>[x+s*(3.474-.198*j),10.9+j*3.82,r-21+d*(4.72-.88*j)];
   b.line(point(j,-1),point(j+1,1),.184,steel,IRON);
   b.line(point(j,-1),point(j,1),.274,steel,IRON);
   b.line(point(j,1),point(j+1,-1),.167,steel,IRON);
  }
  const A=x+2.56*s;
  for(let k=0;k<12;k++){
   const at=(i,up)=>[A,Y+(up?3.21:-.32),r+15-i*4.21];
   for(const f of [0,1])b.line(at(k,f),at(k+1,f),.337,brass,GOLD);
   b.line(at(k,k%2),at(k+1,(k+1)%2),.24,winch,IRON);
   b.line(at(k,0),at(k,1),.127,steel,IRON);
  }
  const guy=[A,Y+12.35,r-21];
  b.line([A,Y+3.13,r-22.71],guy,.387,steel,IRON);
  b.line([A,Y+3.13,r-19.8],guy,.277,brass,GOLD);
  for(const d of [-35,-2,14])b.sag(guy,[A,Y+3.68,r+d],.28,.122,tar,CORD,6);
 }
 b.box(x,Y+.075,r-10.21,5.6,.47,50.93,steel,IRON);
 b.box(x,Y+3.31,r-10.21,5.6,.35,50.93,winch,IRON);
 b.box(x,Y+12.43,r-21,6.4,.8,.74,brass,GOLD);
 b.cyl(x,Y+13.56,r-21,.59,1.7,0xff5319,LAMP,8);
 b.box(x,Y-.81,r-31.81,6.17,7.17,7.26,steel,IRON);
 for(const side of [-1,1]){
  b.box(x+side*3.15,Y-.81,r-31.81,.32,5.87,6.21,winch,IRON);
  b.box(x+side*3.32,Y+.16,r-31.81,.17,.59,6.59,pale,WOOD);
 }
 const sign=Math.sign(x);
 b.box(x+sign*4.73,Y-1.69,r-16.41,4.28,5.26,5.18,winch,IRON);
 b.box(x+sign*4.73,Y-.42,r-16.41,4.41,1.97,5.3,0xf3aa51,LAMP);
 for(const s of [-1,1])b.box(x+sign*4.73+1.11*s,Y-.48,r-13.71,.17,2.04,.17,steel,IRON);
 b.box(x+sign*4.73,Y+1.07,r-16.41,4.93,.49,5.72,steel,IRON);
 b.box(x,Y+1.52,r+15.29,5.44,3.68,.42,winch,IRON);
 // The handrail and ladder stand outboard of the travelling trolley.
 const outside=x+sign*3.32;
 b.box(outside,Y+3.32,r-10.13,1.11,.239,48.87,steel,IRON);
 for(let j=0;j<13;j++){
  const d=r-34+j*4;
  b.line([outside+sign*.445,Y+3.39,d],[outside+sign*.445,Y+4.55,d],.081,iron,IRON);
 }
 b.line([outside+sign*.445,Y+4.55,r-34],[outside+sign*.445,Y+4.55,r+14],.082,brass,GOLD);
 for(const offset of [-.54,.54]){
  b.line([x+sign*4.241,10.46,r-26+offset],[outside+sign*.544,Y+4.58,r-26+offset],.096,steel,IRON);
 }
 for(let i=0;i<43;i++){
  const u=i/43,H=lerp(10.62,Y+4.58,u),X=x+sign*lerp(4.241,3.864,u);
  b.line([X,H,r-26.56],[X,H,r-25.44],.061,brass,GOLD);
 }
 const cabX=x+sign*4.73;
 b.box(cabX,Y-4.336,r-16.41,4.95,.44,5.51,iron,IRON);
 for(const s of [-1,1]){
  b.line([x+sign*3.21,Y-6.81,r-20.1],[cabX+1.61*s,Y-4.513,r-15.4],.187,steel,IRON);
  face(b,cabX+s*.941,Y-2.69,r-13.784,1.64,.97,tar,IRON);
  for(let k=-1;k<=1;k++)face(b,cabX+s*.941,Y-2.69+k*.221,r-13.75,1.411,.114,steel,IRON);
 }
 const front=r+15.563;
 face(b,x,Y+1.38,front,5.19,1.33,iron,IRON);
 for(let i=-2;i<=2;i++){
  const X=x+i*.919;
  b.quad([X-.413,Y+.82,front+.024],[X+.026,Y+.82,front+.024],[X+.405,Y+1.9,front+.024],[X-.039,Y+1.9,front+.024],brass,GOLD);
 }
 for(const s of [-1,1]){
  b.tube([x+s*1.933,Y+2.67,r+15.41],[x+s*1.933,Y+2.67,r+15.79],.382,steel,IRON,8);
  b.tube([x+s*1.933,Y+2.67,r+15.79],[x+s*1.933,Y+2.67,r+15.91],.273,pale,LAMP,8);
 }
 b.box(x,9.742,r+bayBack,5.76,.47,4.28,timber,PLANK);
 for(const s of [-1,1])b.box(x+s*2.31,9.97,r+bayBack,.29,.082,4.29,pale,WOOD);
}
// A round trip is loaded one way only. At either end the same crate stays
// on the hatch or on the landing until the slings come back to collect it.
export function liftAt(time,r,side,id,heave=0){
 const turn=mod(time/25+id*.107+(side<0?0:.475),2),u=turn%1;
 const ease=(a,b)=>smooth((u-a)/(b-a));
 const tr=ease(.113,.35)-ease(.618,.86);
 const raise=ease(.032,.112)-ease(.352,.481)+ease(.532,.615)-ease(.862,.977);
 const pier=9.98,hatch=2.17+heave;
 const z=r+lerp(bayBack,bayFront,tr),floor=lerp(lerp(pier,hatch,tr),18.45,raise);
 const aboard=turn<1?u>=.5:u<.5;
 const cargo=!aboard&&u>.017&&u<.986;
 return {z,floor,cargo,loadZ:cargo?z:r+(aboard?bayFront:bayBack),loadY:cargo?floor:aboard?hatch:pier};
}
function elevator(mat,x,r,id){
 const root=new Group(),a=new Forge('trolley',1),h=new Forge('hook',1),c=new Forge('case',1),w=new Forge('wire',1);
 const drum=portColors[id];
 a.box(0,0,0,3.94,1.54,3.43,drum,IRON);
 a.tube([-2.04,-.92,0],[2.04,-.92,0],.594,brass,GOLD,9);
 a.tube([-1.16,-.92,0],[1.16,-.92,0],.611,tar,CORD,9);
 for(const s of [-1,1]){
  a.tube([s*1.05,-.92,0],[s*1.24,-.92,0],.718,steel,IRON,8);
  a.box(s*1.648,-.606,0,.179,1.067,1.48,iron,IRON);
  for(const k of [-1,1])a.tube([1.7*s,-.331,k*1.22],[2.129*s,-.331,k*1.22],.363,iron,IRON,8);
 }
 for(const sign of [-1,1]){
  w.line([sign*.86,0,0],[sign*.86,1,0],.084,tar,CORD);
  h.line([sign*.86,4.86,0],[0,3.97,0],.109,iron,CORD);
  for(const f of [-1,1]){
   h.line([0,4.01,0],[sign*1.37,2.25,f*.985],.073,sisal,CORD);
   h.box(sign*1.127,1.971,f*.714,.168,.445,.254,brass,GOLD);
  }
 }
 h.box(0,4.8,0,2.26,.72,.94,brass,GOLD);
 // A claw runs down each side of the crate. Its crosshead clears
 // both the 2.04 m lid and its binding when the empty hook returns.
 h.box(0,2.187,0,3.16,.251,2.31,iron,IRON);
 face(h,0,2.204,1.172,2.78,.142,brass,GOLD);
 h.tube([-1.13,4.74,0],[1.13,4.74,0],.45,steel,IRON,8);
 packingCase(c,0,0,0,2.04,timber,true);
 const wire=w.mesh(mat,false),truck=a.mesh(mat),hook=h.mesh(mat),crate=c.mesh(mat);
 root.add(wire,truck,hook,crate);
 truck.position.y=liftCeiling-.724;
 root.name='Cargo hoist';truck.name='Hoist carriage';hook.name='Cargo spreader';
 crate.name='Sling crate';
 root.userData.pose=(time,heave)=>{
  const q=liftAt(time,r,Math.sign(x),id,heave);
  root.position.set(x,0,q.z);
  hook.position.y=q.floor;
  crate.position.set(0,q.loadY,q.loadZ-q.z);
  wire.position.y=q.floor+4.8;
  wire.scale.y=liftCeiling-1.641-wire.position.y;
 };
 return root;
}
// An underway line is drawn by DeckWork. The shore team only takes its
// progress and the hull dimensions, never the moored view's static ropes.
export function lineSignal(n,info){
 const job=n?.job,ship=n?.fleet?.[0],hull=info?.[0];
 if(!ship||!hull||job?.kind!=='lines'&&!n.lines)return null;
 const releasing=n.anchor==='weigh';
 const handling=job?.kind==='lines'?clamp(job.elapsed/Math.max(.001,job.total)):
  releasing?clamp(n.chain/4.6):1;
 return {x:ship.x,z:ship.z,h:ship.h,length:hull.length,beam:hull.beam,deck:hull.deck,handling,releasing};
}
// Cruising crews throw the same lines that persist in the berthed view.
export function mooringPlan(land,ship){
 const q=localPoint(land,ship),theta=ship.h-land.yaw;
 const cos=Math.cos(theta),sin=Math.sin(theta);
 const high=clamp(ship.deck??ship.length*.071,3.2,10.6);
 const plan=[],side=cos>0?-1:1;
 for(const f of [-1,1]){
  for(const spring of [false,true]){
   const u=(spring?.244:.393)*ship.length*f;
   const z=(spring?.49:.351)*ship.beam*side;
   const origin=[q.x+u*cos-z*sin,high+(spring?.15:.72),q.z+z*cos+u*sin];
   const ideal=origin[0]+(spring?-1:1)*Math.sign(u*cos)*12.4;
   const to=cleats.reduce((a,x)=>Math.abs(x-ideal)<Math.abs(a-ideal)?x:a);
   plan.push({origin,target:[to,3.86,land.r+41],sag:spring?.54:.34,spring,bow:f>0});
  }
 }
 return plan;
}
function shipLines(mat,land){
 const group=new Group();
 group.name='Mooring lines';
 let last,plan,drawn;
 group.userData.pose=ship=>{
  group.visible=Boolean(ship?.moored);
  if(!group.visible&&ship?.handling==null)return null;
  const {x,z,h,length,beam,deck}=ship;
  if(!last||last.x!==x||last.z!==z||last.h!==h||last.length!==length||last.beam!==beam||last.deck!==deck){
   last={x,z,h,length,beam,deck};
   plan=mooringPlan(land,ship);
  }
  if(group.visible&&drawn!==plan){
   const b=new Forge('moor',1);
   for(const {origin,target,sag} of plan)b.sag(origin,target,sag,.124,sisal,CORD,8);
   for(const child of [...group.children]){child.geometry.dispose();child.removeFromParent()}
   group.add(b.mesh(mat,false));
   drawn=plan;
  }
  return plan;
 };
 return group;
}
export function dockMachinery(root,land,material){
 const lifts=[-1,1].map(f=>elevator(material,f*liftX,land.r,land.port));
 const lines=shipLines(material,land);
 root.add(...lifts,lines);
 return (t,ship,heave)=>{
  for(const lift of lifts)lift.userData.pose(t,heave);
  return lines.userData.pose(ship);
 };
}

export function freightCase(mat){
 const b=new Forge('haul',1);
 packingCase(b,0,.021,0,2.251,0xc66826,true);
 for(const s of [-1,1]){
  b.box(0,1.149,.724*s,2.305,2.321,.149,pale,CORD);
  b.box(s*.731,1.149,0,.164,2.345,2.294,sisal,CORD);
  for(const j of [-1,1])b.line([s*.968,2.241,j*.957],[0,2.872,0],.064,sisal,CORD);
 }
 b.arc([0,3,0],[.242,0,0],[0,.243,0],0,TAU,.069,brass,GOLD,9,4);
 const o=b.mesh(mat,true);
 o.name='Sling load';return o;
}
