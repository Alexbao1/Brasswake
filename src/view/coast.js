import {groveTree} from './shoreCanopy.js';
import {scrub} from './leaves.js';
import * as T from 'three';
import {galleryWharf} from './harbourGallery.js';
import { TAU, PI, lerp, clamp, rng, hash } from '../math.js';
import { Forge, add, shade, blend, GOLD, WOOD, LAMP, GLASS, IRON, ROCK, LEAF, STONE, CORD, ROOF, PLANK } from './forge.js';
const granite=0x737071,cliff=0x58605d,iron=0x36373a,brass=0xc78c4b,brick=0x96553e,wood=0x784d34,tar=0x302a26,cream=0xe4c99f,light=0xffb552;
const palettes=[
 [0x56716d,0x83523c,0xb5825d,0xccaf87,0x9b4935,0x345158],
 [0x8a7865,0x794139,0xb66f46,0xe6ab68,0x733e37,0x314952],
 [0x52645f,0x645444,0xddcbb1,0xc39872,0x2c5159,0x4d6264],
 [0x4f6d6a,0x526658,0xb6683c,0xd9b07c,0x437069,0x2d474b],
 [0x534b4b,0x6f4940,0xa78e75,0xbe9370,0x8b5144,0x445565]
];
export {tree,boulder,beacon,mill,pier,crane,smokestack,palettes};
function tree(b,x,y,z,h,c=0x344b37,near=false){
 // Keep the legacy colour draw: this RNG also places rocks and houses.
 const a=shade(c,b.R(.73,1.24));
 if(y<1.8)return;
 const plant=rng(Math.imul(Math.round(x*11),7919)^Math.imul(Math.round(z*13),6151));
 // No second terrain tier in this path. Thin the old uniform grid in
 // patches, keeping tall trees on ridges and clear water below the bank.
 const keep=.64+.15*Math.sin(x*.077+z*.032)+.13*Math.cos(z*.091);
 if(plant()>keep)return;
 if(near&&plant()<.054)groveTree(b,x,y,z,h,2,1);
 else scrub(b,x,y,z,h,a,plant);
}
function boulder(b,x,y,z,r,h,deep=0){
 const R=b.R,n=7,col=shade(cliff,R(.71,1.34)),tip=[x+r*R(-.27,.27),y+h,z+r*R(-.24,.26)];
 const p=[],base=[];
 for(let i=0;i<n;i++){
  const a=TAU*i/n,d=R(.48,.9)*r;
  p.push([x+d*Math.cos(a),y+R(.52,.96)*h,z+d*Math.sin(a)]);
  base.push([x+r*Math.cos(a),y-Math.max(h,.28*r)-deep,z+r*Math.sin(a)]);
 }
 for(let i=0;i<n;i++){
  let j=(i+1)%n;
  b.quad(base[i],base[j],p[j],p[i],shade(col,.46),ROCK,shade(col,.46),col,col);
  b.tri(p[i],p[j],tip,shade(col,1.18),ROCK);
 }
}
function peak(b,x,z,r,h,k,seed,tint=0x545953,close=false){
 const n=k===0?38:24,layers=k===0?12:7,R=rng(seed),offset=R(0,TAU);
 const mesh=[],rot=R(-.35,.35),lean=R(-.37,.37);
 for(let j=0;j<=layers;j++){
  const ring=[],t=j/layers;
  for(let i=0;i<n;i++){
   const a=TAU*i/n,shape=1+.137*Math.sin(4*a+offset)+.12*Math.sin(5*a-.3)+.067*Math.sin(9*a+.7);
   const dist=r*Math.pow(1-t,.79)*(shape+R(-.077,.077))*1.07;
   let y=-h*.072+Math.pow(t,1.21)*h*(1+.119*Math.sin(4*a)*Math.sin(t*PI)+R(-.097,.092)*Math.sin(t*PI));
   const p=[x+Math.cos(a)*dist+lean*t*r,y,z+Math.sin(a)*dist+rot*r*t];
   ring.push(p);
  }
  mesh.push(ring);
 }
 for(let j=0;j<layers;j++)for(let i=0;i<n;i++){
  const u=(i+1)%n, a=mesh[j][i],bc=mesh[j][u],c=mesh[j+1][u],d=mesh[j+1][i];
  const slope=Math.abs(a[1]-d[1])/Math.max(.1,Math.hypot(a[0]-d[0],a[2]-d[2]));
  let base=slope>.72?shade(tint,R(.84,1.26)):blend(0x344a3c,tint,R(.05,.6));
  if(h>258&&j/layers>.71+R(-.08,.09))base=blend(base,0xcdd3cd,clamp((j/layers-.72)*4));
  b.quad(a,bc,c,d,base,ROCK,shade(base,.82),shade(base,1.13),base);
  if(!k&&R()>.57&&a[1]>0&&slope<1.07&&j/layers<.78)tree(b,a[0],a[1]-2,a[2],R(7.5,18),0x344b37,close);
 }
}
function beacon(b,x,z,h,base=0){
 const R=b.R,r=h*.12;
 b.cyl(x,base+h*.07,z,r*1.67,h*.231,granite,STONE,16,r*1.22);
 for(let i=0;i<6;i++){
  const y=base+h*(.233+.114*i);
  b.cyl(x,y,z,(1.03-.074*i)*r,h*.114,i===1||i===4?brick:cream,STONE,16,(.956-.074*i)*r);
  if(i%2===0)for(let j=0;j<7;j++){
   const a=TAU*j/7,rr=(1.01-.074*i)*r;
   b.box(x+rr*Math.cos(a),y,z+rr*Math.sin(a),.38,1.15,.68,j%3?iron:light,j%3?IRON:LAMP,a);
  }
 }
 b.cyl(x,base+h*.886,z,r*.92,.85,iron,IRON,16,r*1.1);
 b.cyl(x,base+h*.966,z,r*.61,h*.15,0xffdb89,LAMP,18);
 for(let i=0;i<10;i++){
  const a=TAU*i/10;
  for(const s of [.616,1.046])b.cyl(x+r*s*Math.cos(a),base+h*(s>1?.91:.96),z+r*s*Math.sin(a),.097,s>1?1.21:h*.151,iron,IRON,5);
 }
 b.arc([x,base+h*.893+1.16,z],[r*1.049,0,0],[0,0,r*1.049],0,TAU,.075,brass,GOLD,20);
 b.cyl(x,base+h*1.073,z,r*.91,h*.091,0x39504f,ROOF,18,.29);
 b.cyl(x,base+h*1.166,z,.12,h*.165,brass,GOLD,6,.068);
}
export function buildReef(b,r,i){
 const {x,z,r:d}=r,R=b.R,height=r.height||d*R(.4,.77);
 peak(b,x,z,d*.951,height,0,120+i,undefined,true);
 for(let j=0;j<29;j++){
  const a=j*TAU/29;
  boulder(b,x+Math.cos(a)*d*.87,-.85,z+Math.sin(a)*d*.87,d*R(.075,.205),d*R(.04,.15));
 }
 if(r.beacon||i===0)beacon(b,x+d*.57,z,d*.291,d*.116);
}
export function archipelago(mat,seed,port=false,reefs=[]){
 const b=new Forge(seed+'terrain'),R=b.R,start=R(.06,.3);
 const n=port?12:18;
 for(let i=0;i<n;i++){
  const a=TAU*i/n+start,dist=port?R(890,1470):R(2550,3090);
  const size=R(.86,1.29)*(port?1:2.42);
  for(let j=0;j<3;j++){
   const t=a+j*.084;
   const gap=port&&a>2.85&&a<4.3;
   peak(b,dist*Math.cos(t)+j*85,dist*Math.sin(t),R(158,391)*size,
    R(39,169)*size*(gap?.24:1),1,Math.floor(R(0,100000)),i%3?0x414e52:0x535759);
  }
 }
 for(let i=0;i<(port?5:9);i++){
  const a=i*TAU/(port?5:9)+.19,d=port?R(508,783):R(2040,2240),x=Math.cos(a)*d,z=Math.sin(a)*d;
  const h=R(35,133)*(port?.67:1.19),r=R(106,224)*(port?1:1.6);
  peak(b,x,z,r,h,0,Math.floor(R(0,19000)));
 }
 reefs.forEach((r,i)=>buildReef(b,r,i));
 const mesh=b.mesh(mat,false);mesh.receiveShadow=false;
 if(port)galleryWharf(mesh,mat,Math.abs(Number(seed)||0)%8);
 return mesh;
}
function mill(b,x,y,z,w,h,d,pal,near=true){
 const R=b.R,face=pal[Math.floor(R(1,4))],roof=pal[Math.floor(R(4,6))];
 b.box(x,y+h*.5,z,w,h,d,face,STONE);
 b.box(x,y+h*.09,z,w+.2,h*.175,d+.23,cliff,STONE);
 const top=y+h,pitch=R(.24,.55)*Math.min(w,d);
 for(const f of [-1,1]){
  const A=[x-w*.56,top-.12,z+f*d*.55],B=[x+w*.56,top-.12,z+f*d*.55],C=[x+w*.56,top+pitch,z],D=[x-w*.56,top+pitch,z];
  b.quad(A,B,C,D,roof,ROOF);
  b.tri([x+f*w*.5,top,z-d*.5],[x+f*w*.5,top,z+d*.5],[x+f*w*.5,top+pitch,z],face,STONE);
 }
 if(R()>.42)b.box(x+w*.31,top+pitch*.64,z-d*.23,.83,pitch*.78+2,1.05,brick,STONE);
 if(near)for(const f of [-1,1]){
  for(let i=0;i<5;i++){
   const sideZ=z+d*(i-2)*.18,xx=x+(w*.5+.048)*f;
   const cy=y+h*.49,ch=h*.44;
   b.box(xx,cy,sideZ,.15,ch,d*.132,iron,IRON);
   b.box(xx+f*.047,cy,sideZ,.137,ch*.9,d*.109,i%2?light:0x2b3437,i%2?GLASS:IRON);
   b.box(xx+f*.126,cy,sideZ,.16,.18,d*.14,tar,WOOD);
  }
  b.box(x+f*w*.503,y+h*.79,z,.37,.41,d+.6,shade(cream,.83),STONE);
 }
 const cols=Math.ceil(w/(near?2.85:3.46)),rows=Math.max(1,Math.floor(h/4.0));
 for(let i=0;i<cols;i++){
  const wx=x+w*((i+.5)/cols-.5);
  if(near)b.box(wx-w*.35/cols,y+h*.52,z+d*.5,.31,h*.97,.48,shade(face,1.36),STONE);
  for(let j=0;j<rows;j++){
   const wy=y+(j+.61)*h/rows,glowing=R()>.53,c=glowing?(R()>.55?light:0xd78e3c):0x24363c;
   const dh=Math.min(2.44,.51*h/rows),dd=w/cols*.51;
   const z1=z+d*.505;
   b.quad([wx-dd/2,wy-dh/2,z1],[wx+dd/2,wy-dh/2,z1],[wx+dd/2,wy+dh/2,z1],[wx-dd/2,wy+dh/2,z1],c,glowing?LAMP:GLASS);
   if(near){
    b.box(wx,wy,z1+.03,dd,.136,.13,tar,WOOD);b.box(wx,wy,z1+.03,.09,dh,.11,tar,WOOD);
    b.box(wx,wy-dh/2-.12,z1+.04,dd+.25,.26,.26,cream,STONE);
   }
  }
 }
}
function smokestack(b,x,y,z,h,smoke){
 const r=h*.051;
 b.cyl(x,y+h*.5,z,r*1.42,h,brick,STONE,12,r*.77);
 for(let j=0;j<7;j++){
  const r0=r*(1.47-.108*j);
  b.cyl(x,y+h*(.38+.1*j),z,r0*.91,.49,j===5?tar:brass,IRON,12);
 }
 b.cyl(x,y+h,z,r,.91,iron,IRON,13);
 b.cyl(x,y+h+.51,z,r*.79,.13,0x131919,IRON,12);
 smoke.push({p:[x,y+h+.52,z],size:r*.71+1});
}
function crane(b,x,y,z,d,a){
 const f=(v,h,r)=>[x+v*d*Math.cos(a)-r*Math.sin(a),y+h*d,z+v*d*Math.sin(a)+r*Math.cos(a)];
 for(const s of [-1,1]){
  for(const e of [-1,1])b.tube(f(.17*e,0,s*3.7),f(e*.06,.47,s*2.21),.59,iron,IRON,6);
  const p=f(0,.41,s*1.39),q=f(.69,1.11,s*.8);
  b.tube(p,q,.41,brass,GOLD,6);b.tube(f(0,.55,s*1.39),q,.32,brass,GOLD,6);
  for(let i=0;i<14;i++){
   const step=k=>f(.69*k/14,lerp(k%2?.55:.41,1.11,k/14),s*lerp(1.39,.8,k/14));
   b.line(step(i),step(i+1),.133,iron,IRON);
  }
  b.line(f(-.29,.54,s*1.65),f(-.09,.96,s*1.25),.19,iron,IRON);
  b.line(f(-.09,.96,s*1.25),q,.094,tar);
  b.line(p,f(-.09,.96,s*1.25),.22,brass,GOLD);
  b.line(q,add(q,[0,-d*.722,-s*.62]),.064,iron,IRON);
 }
 b.box(x,y+d*.43,z,9,1.37,7,iron,IRON,a);
 b.cyl(x,y+d*.474,z,3.53,.85,brass,GOLD);
 const c=f(-.146,.525,0);b.box(...c,8.15,4.8,5.3,brick,0,a);
 b.box(c[0],c[1]+1,c[2],8.29,.9,5.41,light,LAMP,a);
 const hook=f(.69,.384,0);b.cyl(...hook,.69,1.75,iron,IRON);
}
function pier(b,x,z,len,w=11){
 b.box(x,1.85,z,w,1.61,len,wood,PLANK);
 for(const f of [-1,1])for(let i=-len*.5;i<=len*.5;i+=5.25){
  const a=[x+(w/2-.11)*f,1,z+i];
  b.cyl(...a,.379,5.9,tar,WOOD,8);b.cyl(a[0],3.66,a[2],.429,.29,brass,GOLD);
 }
 const R=b.R;
 for(let i=0;i<len/3;i++){
  const xx=x+R(-.32,.32)*w,zz=z+R(-.47,.47)*len;
  if(i%2===0)b.cyl(xx,3.26,zz,.54,1.46,wood,WOOD,8);
  else b.box(xx,3.34,zz,1.48,1.61,1.41,shade(wood,R(.8,1.55)),WOOD,R(-.13,.13));
 }
}


export function dockyard(mat,id=0){
 const b=new Forge('docks'+id),R=b.R,smoke=[],pal=palettes[id%palettes.length],a=R(-.204,.127);
 // Keep a clear basin for the orbit camera. All shore buildings share local quay coordinates.
 for(let row=0;row<5;row++){
  const z=-202-38*row,y=4+row*(4.4+row*1.73);
  b.box(-94,y*.5-1,z,454,y+2,40,row===0?0x777270:pal[0],STONE);
  if(!row){
   b.box(-94,y-.27,z+19.92,454,.79,.89,cream,STONE);
   for(let j=-305;j<132;j+=8.34){
    b.box(j,1,z+20.49,.84,6,1.04,iron,IRON);
    b.cyl(j,6.30,z+20.46,.087,4.86,brass,GOLD,6);
    b.cyl(j,8.96,z+20.46,.34,.95,light,LAMP,7);
   }
  }
  for(let x=-296;x<127;){
   const w=R(9.5,21),h=R(8,18+row*2.17),d=R(13.7,23.2);
   mill(b,x,y,z+R(-4,1),w,h,d,pal,row<2);
   if(row===1&&R()>.43)smokestack(b,x+w*.21,y,z+1.25,h+R(12,41),smoke);
   if(row>=3)for(let i=0;i<4;i++)tree(b,x+R(-w,w)*.51,y,z+R(-15,18),R(8,24),0x2c4843);
   x+=w+R(1.2,6.4);
  }
 }
 // A long elevated steam railway, a clock tower above the terraced warehouses.
 for(let i=-13;i<9;i++){
  const x=i*23,z=-248;
  b.box(x,21,z,5,44,6,cliff,STONE);
  b.box(x+11.5,41,z,23.3,4.8,6.54,cliff,STONE);
  b.arc([x+11.5,30,z+2],[10,0,0],[0,10,0],0,PI,1.65,pal[0],STONE,12,6);
  b.box(x+11.5,44,z+1.61,23.3,.59,.7,tar,IRON);
 }
 const tx=-128+R(-23,38),tz=-301;
 b.box(tx,63,tz,18,72,18,pal[2],STONE);
 for(let i=0;i<=3;i++)b.box(tx,53+i*12,tz,20,.94,20,cream,STONE);
 b.tube([tx,95,tz+9],[tx,95,tz+9.5],6.7,iron,IRON,24);
 b.tube([tx,95,tz+9.52],[tx,95,tz+9.8],5.92,light,LAMP,24);
 b.line([tx,95,tz+10],[tx-3.8,96,tz+10],.29,iron,IRON);
 b.line([tx,95,tz+10],[tx+1.3,99,tz+10],.29,iron,IRON);
 b.box(tx,103,tz,21,3.2,21,pal[0],ROOF);
 b.cyl(tx,113,tz,11.3,19,pal[0],ROOF,8,4.9);
 b.cyl(tx,125,tz,4.86,7,cream,STONE,9);
 b.cyl(tx,135,tz,6.1,15,pal[0],ROOF,10,.3);
 b.cyl(tx,144,tz,.22,12,brass,GOLD,5);
 for(const x of [-240,-161,-58,50,118]){
  pier(b,x,-159,62,12);
  crane(b,x,2.71,-144,R(28,47),R(.8,2.46));
 }
 const far=-184;
 b.box(far,.1,-78,27,8,212,cliff,STONE);
 b.box(far,4,-78,27.85,.72,212,pal[3],STONE);
 for(let j=0;j<6;j++)mill(b,far,4.3,-155+j*27.5,18,R(9,18),23,pal,true);
 for(let j=0;j<3;j++)crane(b,far+10,4.3,-133+j*57,37,R(-.6,.51));
 for(let i=0;i<42;i++){
  const x=R(-225,178),z=-179+R(1,14);
  if(x>120)continue;
  b.box(x,3.74,z,R(2,5),R(1.25,4.2),R(1.43,3.24),R()>.4?wood:pal[2],WOOD,R(-.14,.14));
 }
 // Mole with a lantern on the starboard side.
 const bx=81+R(-8,18),bz=-94+R(-8,6);
 b.box(bx,1.1,bz-48,19,5.26,105,cliff,STONE);
 b.box(bx,3.68,bz-48,19.6,.68,105,pal[3],STONE);
 for(let j=0;j<54;j++){
  const a=R(0,TAU),r=R(5.9,16.2);
  boulder(b,bx+Math.cos(a)*r,-.3,bz+Math.sin(a)*r,R(2.8,8.1),R(1.5,7.4));
 }
 beacon(b,bx,bz,37+R(-1,8),3);
 mill(b,bx,3.95,bz-21,12,7.45,15.4,pal);
 pier(b,bx-20,bz-23,63,7.61);
 for(const f of [-1,1]){
  const x=f*R(323,379),z=R(-174,-125);
  peak(b,x,z,92,R(92,170),0,id*3+f,undefined,true);
  for(let j=0;j<33;j++)boulder(b,x+R(-92,92),-1,z+R(68,99),R(6,19),R(5,14));
 }
 const mesh=b.mesh(mat,false);mesh.receiveShadow=false;mesh.rotation.y=a;
 for(const s of smoke){
  const [x,y,z]=s.p;s.p=[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
 }
 return {mesh,smoke};
}
