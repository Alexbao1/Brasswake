// Transit shed in local quay coordinates. Each bay is a real recess.
// Thin painted faces, muntins and lettering share the district's mesh.
import {shade,STONE,ROOF,WOOD,PLANK,GLASS,LAMP,IRON,GOLD} from './forge.js';
const soot=0x283539,beam=0x76442d,oak=0xbb8951,cream=0xf3dbaf,brass=0xdd9c48,slate=0x40545c;
const span=47/3,half=span/2;

// Both distances use the same pitched sorting sheds and the glazed
// sawtooth roof of the opposite workshop. i increases along the quay.
export function shedRoofHeights(side,id,i){
 const eave=13.8,broad=side<0,low=id===4||id===1;
 const pitch=broad?(i===0?(low?5.67:6.45):i<0?2.63:3.14):(low?3.95:4.79);
 return {eave,ridge:eave+pitch,apex:broad?0:(id%3===2?5.28:-5.28)};
}

export function face(b,x,y,z,w,h,col,mat=WOOD,top=col){
 const l=x-w*.5,r=x+w*.5,a=y-h*.5,d=y+h*.5;
 b.quad([l,a,z],[r,a,z],[r,d,z],[l,d,z],col,mat,col,top,top);
}
function sash(b,x,y,z,lit){
 // The light is behind the cast-iron frame. Keep a strip of dark glass
 // above the lintel's reflection and a recessed lower pane.
 face(b,x,y,z,1.55,2.95,soot,IRON);
 face(b,x,y,z+.035,1.31,2.68,lit?0xe29c50:0x344353,lit?LAMP:GLASS,lit?0xffde8c:0x8faeaf);
 face(b,x,y,z+.06,.11,2.77,slate,IRON);
 face(b,x,y+.25,z+.064,1.42,.115,slate,IRON);
 face(b,x,y-1.52,z+.095,1.73,.143,cream,STONE);
}
function leaf(b,x,y,z,s,col){
 b.box(x,y+4.79,z,4.96,7.04,.32,col,WOOD);
 const f=z+.182;
 for(let k=-2;k<=2;k++)face(b,x+k*.93,y+4.79,f,.883,6.77,shade(col,.65+.06*k),WOOD,shade(col,1.27));
 for(const sign of [-1,1]){
  face(b,x+sign*2.366,y+4.79,f+.04,.214,7.04,oak);
  face(b,x,y+4.79+3.27*sign,f+.05,4.86,.25,oak);
  const u=x+sign*1.76;
  b.box(u,y+8.37,f+.048,.23,.68,.142,soot,IRON);
  b.tube([u,y+8.66,f],[u,y+8.66,f+.179],.177,slate,IRON,6);
  b.line([x-2.25*sign,y+1.58,f+.044],[x+2.25*sign,y+7.97,f+.044],.118,beam,WOOD);
 }
 face(b,x,y+4.77,f+.168,4.91,.19,oak);
 const lever=x-1.91*s;
 face(b,lever,y+3.57,f+.064,.345,1.09,soot,IRON);
 b.box(lever,y+3.57,f+.184,.105,.758,.197,brass,GOLD);
}
function roof(b,x,y,z,shape,paint,brick){
 const {apex:A,eave,ridge}=shape,pitch=ridge-eave;
 const front=z+10.5,r=y+eave,H=y+ridge,peak=x+A;
 const saw=A!==0,high=!saw&&pitch>5;
 b.tri([x-half,r,front],[x+half,r,front],[peak,H,front],brick,STONE);
 b.tri([x+half,r,z-10.5],[x-half,r,z-10.5],[peak,H,z-10.5],shade(brick,.82),STONE);
 for(const s of [-1,1]){
  const top=(u,v,h=0)=>[peak+(s-A/half)*u,H-pitch*u/half+h,z+v];
  const corners=(a,c,l,t,h)=>[top(a,l,h),top(a,t,h),top(c,t,h),top(c,l,h)];
  const patch=(a,c,l,t,h,col,k)=>{
   const points=corners(a,c,l,t,h);
   b.quad(...(s>0?points:points.reverse()),col,k);
  };
  const steep=A*s>0;
  patch(0,half,-11.48,11.48,0,shade(paint,s<0?.77:1.07),ROOF);
  for(const v of [-11.48,11.48]){
   b.line(top(half,v),top(0,v),.179,cream,WOOD);
   if(v>0&&high)b.line(top(half,v),top(0,v,-pitch*.48),.136,beam,WOOD);
  }
  if(steep){
   // The short side of each tooth is glazed. The other slope drains
   // away from these lights and is built of seamed metal sheets.
   patch(.44,7.45,-10.86,10.86,.069,soot,IRON);
   for(let k=0;k<8;k++){
    const v=-10.56+2.662*k;
    patch(.63,7.23,v,v+2.48,.193,k%2?0x87b1b2:0x81aaab,GLASS);
   }
   patch(3.89,4.06,-10.75,10.75,.249,slate,IRON);
  }else if(saw){
   for(let k=-4;k<=4;k++){
    const v=k*2.464;
    patch(.086,7.76,v-.046,v+.046,.054,shade(paint,1.38),IRON);
   }
  }else{
   for(let i=-1;i<=1;i++){
    const v=6.69*i;
    if(high||!i){
     patch(1.2,6.69,v-1.86,v+1.86,.099,soot,IRON);
     for(const f of [-1,1])patch(1.38,6.49,v+.87*f-.796,v+.87*f+.796,.166,0x729698,GLASS);
     b.line(top(3.52,v-1.83,.18),top(3.52,v+1.83,.18),.065,slate,IRON);
    }
    b.line(top(.08,v-2.79,.092),top(half,v-2.79,.092),.071,slate,IRON);
   }
  }
 }
 b.box(peak,H+.09,z,.456,.34,23.12,shade(paint,1.58),ROOF);
 b.box(x,r+.245,front+.365,span-.17,.49,.76,beam,WOOD);
 const Z=front+.474;
 if(high){
  // Only the tall central bay has a round brass ventilator. It sits
  // clear beneath the truss, directly over the open loading doors.
  b.tube([x,r+1.81,front-.17],[x,r+1.81,Z],1.096,brass,GOLD,12);
  b.tube([x,r+1.81,Z],[x,r+1.81,Z+.078],.914,soot,IRON,12);
  for(let i=-1;i<=1;i++)face(b,x,r+1.81+i*.394,Z+.104,i?1.364:1.72,.143,oak);
 }else if(saw){
  const X=x+A*.56;
  face(b,X,r+1.55,front+.051,5.03,1.64,soot,IRON);
  for(let k=-2;k<=2;k++)face(b,X+k*.952,r+1.55,front+.122,.811,1.348,0x436474,GLASS,0xaabfb8);
  face(b,X,r+.693,front+.147,5.22,.142,cream,STONE);
 }else{
  face(b,x,r+1.126,front+.052,3.06,.933,soot,IRON);
  for(let i=-1;i<=1;i++)face(b,x,r+1.126+i*.233,front+.103,2.76,.119,oak);
 }
}

export function transitShed(b,x,y,z,id,brick,col,pack){
 const front=z+10.5,side=x>0?1:-1;
 // Recess the back wall by three metres. The two outer bays are shut.
 b.box(x,y+6.9,z-1.55,47,13.8,17.9,brick,STONE);
 b.box(x,y+11.34,front-1.55,47,4.92,3.1,brick,STONE);
 b.box(x,y+.454,z,48.66,1.487,22.61,0x8b7965,STONE);
 b.box(x,y+9.192,z,47.69,.42,21.74,cream,STONE);
 for(let i=-1;i<=1;i++){
  const X=x+span*i;
  const paint=side<0?(i?shade(col,.75):col):[0x496668,0x52585e,0x586773,0x526765][id%4];
  roof(b,X,y,z,shedRoofHeights(side,id,i),paint,brick);
  // A dark interior and a sunlit sill. A handcart can stand inside
  // the doors instead of balancing on the lip of the foundation.
  if(!i){
   face(b,X,y+5.04,front-3.08,10.39,7.67,0x211b19,PLANK,0x090f16);
   for(const s of [-1,1])pack(b,X+1.02*s,y+1.2,front-1.32,1.84,oak,true);
   pack(b,X,y+3.04,front-1.36,1.65,beam,true);
   for(let j=0;j<7;j++){
    const riser=1.2075-j*.18;
    b.box(X,y+(riser-.06)/2,front+1.013+j*.381,5.28,riser+.06,.395,j%2?0xbd9f7d:0xd9bd94,STONE);
   }
  }
  for(const s of [-1,1]){
   const jamb=half-5.14,J=X+s*(half-jamb*.5);
   b.box(J,y+5.014,front-1.55,jamb,7.732,3.1,brick,STONE);
   b.box(X+5.21*s,y+4.99,front+.079,.34,7.63,.224,beam,WOOD);
   for(let k=0;k<4;k++)sash(b,X+s*(.944+1.759*k),y+11.676,front+.064,(i+k+id)%4===0);
   leaf(b,X+s*(i?2.501:4.617),y,front+.438,s,shade(col,i===0?1.13:.92));
  }
  b.box(X,y+8.67,front+.415,14.96,.215,.29,soot,IRON);
  // Metal awning slopes out to a rolled drip edge. Legs are beyond
  // the travel of a sliding door, including the open middle leaves.
  const lip=front+3.638;
  b.quad([X-7.58,y+8.95,front],[X-7.58,y+8.426,lip],[X+7.58,y+8.426,lip],[X+7.58,y+8.95,front],shade(col,.83),ROOF);
  b.box(X,y+8.35,lip,15.23,.21,.21,shade(col,1.42),IRON);
  for(const s of [-1,1]){
   const A=X+s*7.31;
   b.line([A,y+6.34,front+.016],[A,y+8.37,lip],.137,soot,IRON);
   b.line([A,y+8.95,front],[A,y+8.411,lip],.102,cream,IRON);
  }
  face(b,X,y+7.934,lip+.114,2.19,1.029,soot,IRON);
  for(let k=0;k<i+2;k++)face(b,X+(k-(i+1)/2)*.334,y+7.94,lip+.165,.134,.631,cream);
 }
 // Shared piers and rainwater heads at actual roof valleys.
 for(let k=0;k<4;k++){
  const X=x+(k-1.5)*span;
  b.box(X,y+7.63,front+.175,.511,13.46,.595,slate,IRON);
  b.box(X,y+13.854,z,.471,.269,23.12,slate,IRON);
  b.cyl(X,y+7.6,front+.594,.132,12.52,soot,IRON,6,.132,false);
  b.box(X,y+13.59,front+.57,.702,.514,.69,brass,GOLD);
  for(const height of [1.45,9.06])b.box(X,y+height,front+.59,.49,.168,.357,brass,GOLD);
 }
 for(const s of [-1,1]){
  for(let j=-2;j<=2;j++)b.box(x+s*23.5,y+7.327,z+4.79*j,.379,12.67,.48,slate,IRON);
  for(let j=0;j<4;j++){
   const Z=z+(j-1.5)*4.79;
   b.box(x+s*23.49,y+11.25,Z,.15,3.08,3.4,0x456273,GLASS);
   b.box(x+s*23.583,y+11.25,Z,.097,3.13,.159,slate,IRON);
   b.box(x+s*23.586,y+11.63,Z,.109,.148,3.44,slate,IRON);
  }
 }
}
