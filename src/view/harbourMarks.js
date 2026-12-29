// Bearings visible over the market roofs. Each town keeps its silhouette
// when the whole shoreline changes detail at sea. Local Y is the parapet.
import {PI,TAU} from '../math.js';
import {shade,ROOF,GLASS,LAMP,CLOTH,GOLD,IRON,STONE,LEAF,WOOD} from './forge.js';
const ivory=0xffeac0,pearl=0xefeadb,sun=0xebac4f,navy=0x183e58;
const dark=0x243440,red=0xc74925,oxide=0x833630,brick=0x9b4430,aqua=0x30b4bf;

function cupola(b,x,y,z,col,low,material=ROOF){
 for(let i=0;i<4;i++){
  const rad=k=>13.24*Math.cos(k*PI/8);
  b.cyl(x,y+1.52+i*3,z,rad(i),3.026,shade(col,1+i*.139),material,low?7:16,rad(i+1));
 }
 const n=low?4:10;
 for(let i=0;i<n;i++){
  const a=i*TAU/n;
  for(let j=0;j<4;j++){
   const at=k=>[x+Math.cos(a)*13.53*Math.cos(k*PI/8),y+k*3,z+Math.sin(a)*13.53*Math.cos(k*PI/8)];
   b.line(at(j),at(j+1),.24,sun,GOLD);
  }
 }
 b.cyl(x,y+12,z,2.16,3.19,sun,GOLD,9,1.13);
}

function whale(b,x,y,z,low){
 cupola(b,x,y,z,0x145370,low);
 const at=(i,j,k)=>[x+i,y+j,z+k];
 // The dark tinted spine, pale belly, paddle flippers and forked tail read
 // from the waterline even before the windows of the trust hall appear.
 const stations=[[-16,18,.65],[-13,14.36,1.76],[-9,15,2.66],[-4,17.1,4.56],
  [2,20.28,5.83],[9,22.2,6.12],[14,23.2,5.31],[17.8,23.6,3.74],[19.28,23.4,.46]];
 const ribs=low?7:12;
 for(let i=0;i<stations.length-1;i++){
  const edge=(k,j)=>{
   const [X,Y,r]=stations[k],a=TAU*j/ribs;
   return at(X,Y+r*Math.cos(a)*.951,r*Math.sin(a)*.91);
  };
  for(let j=0;j<ribs;j++){
   const m=Math.cos(TAU*(j+.5)/ribs);
   const tint=m<-.14?0xb5dfde:m<.35?0xfff1d4:0xebecdb;
   b.quad(edge(i,j),edge(i+1,j),edge(i+1,j+1),edge(i,j+1),tint,STONE);
  }
 }
 for(const s of [-1,1]){
  const end=[at(-14.7,16,0),at(-20,19,6.9*s),at(-23.7,22,9.1*s),at(-22,23,2.9*s),at(-18.83,21,0)];
  const ridge=at(-18,20.6,2*s);
  for(let j=0;j<end.length;j++)b.tri(ridge,end[j],end[(j+1)%end.length],j<2?0xd7e1c8:pearl,STONE);
  b.tri(at(3,19,4.42*s),at(-1,14,10*s),at(-7,12,11.6*s),0xc2dfdb,STONE);
  b.tri(at(3,19,4.42*s),at(-7,12,11.6*s),at(-4,16,4*s),pearl,STONE);
  b.oval(x+9.12,y+21.3,z+s*5.51,.76,.72,.396,sun,GOLD,7,4);
  b.oval(x+9.3,y+21.4,z+s*5.83,.496,.474,.318,navy,GLASS,6,3);
  if(!low){
   b.pipe([at(10.4,20.4,s*5.27),at(14,21.05,s*4.41),at(17.5,22.14,3.44*s),at(19.17,23.08,.31*s)],.178,sun,GOLD,5);
   for(let j=0;j<3;j++)b.sag(at(-12-j*2.3,12,1.1*s),at(-12,1,3.8*s),-3.52-j,.389,0x51aba6,GLASS,6);
  }
  b.line(at(-8,15,0),at(-9.6,7,s*1.48),.641,sun,GOLD);
  b.line(at(8,17.05,2.9*s),at(9,7,1.6*s),.651,sun,GOLD);
 }
 b.tri(at(-2,21.7,0),at(-5.36,25.1,0),at(-6.91,19.5,0),0xe6e1c7,STONE);
}

function furnace(b,x,y,z,low){
 for(const s of [-1,1]){
  const X=x+s*7,Y=y+29+s*5;
  b.cyl(X,(y+Y)/2,z-1,4.4,Y-y,brick,STONE,11,2.78);
  for(let i=0;i<5;i++)b.cyl(X,Y-2-i*5,z-1,3.42+i*.284,1,ironTone(i),IRON,10);
  b.cyl(X,Y,z-1,3.23,1.69,dark,IRON,10,3.62);
  b.cyl(X,Y+.83,z-1,2.615,.241,0xff9134,LAMP,10);
  b.box(x+s*13,y-4,z+3,6.3,8,10.21,brick,STONE);
  b.cyl(x+s*13,y+.55,z+3,4.5,2,dark,IRON,7,2.3);
  b.pipe([[X,y+7,z+1],[x+13*s,y+7,z+7],[x+13*s,y+5,z+14],[x+13*s,y-21,z+14]],1.25,sun,GOLD,7);
 }
 const Z=z+11.34,Y=y+11.07;
 b.arc([x,Y,Z],[11.67,0,0],[0,11.67,0],0,TAU,1.841,sun,GOLD,32,6);
 b.tube([x,Y,Z-6],[x,Y,Z+2],3.82,dark,IRON,11);
 b.tube([x,Y,Z+2.1],[x,Y,Z+2.71],2.71,0xff882f,LAMP,9);
 for(let j=0;j<14;j++){
  const a=j*TAU/14,c=Math.cos(a),s=Math.sin(a);
  if(!(j%2))b.line([x,Y,Z],[x+c*11,Y+s*11,Z],1.011,0x995129,GOLD);
  b.tube([x+c*11.28,Y+s*11.28,Z],[x+c*14.51,Y+s*14.51,Z],1.94,sun,GOLD,4);
 }
 if(!low)for(const sign of [-1,1])for(let j=0;j<3;j++){
  const X=x+sign*(3.4*j+2.4);
  b.box(X,y-10,z+14,2.16,11,2.6,dark,IRON);
  b.box(X,y-9,z+15.44,1.48,9,.49,0xff9639,LAMP);
 }
}
const ironTone=i=>i%2?dark:sun;

function lanterns(b,x,y,z,low){
 for(const s of [-1,0,1]){
  const X=x+s*11,Z=z+7*Math.abs(s)-3.71,h=s?18-3*s:34,R=s?4.1:5.2;
  b.cyl(X,y+h*.5,Z,1.19*R,h,pearl,STONE,10,.669*R);
  for(let i=0;i<4;i++)b.cyl(X,y+h*(.115+i*.222),Z,R*(1.179-i*.103),h*.112,navy,ROOF,10);
  b.cyl(X,y+h,Z,R*.892,2.33,navy,ROOF,12,R*1.591);
  b.cyl(X,y+h+1.16,Z,R*1.572,.56,sun,GOLD,12);
  b.cyl(X,y+h+4.52,Z,R*.947,6.1,s?0x54e4df:0xffefa4,LAMP,10);
  b.cyl(X,y+h+7.46,Z,R*1.17,1.16,dark,IRON,10);
  b.cyl(X,y+h+9.42,Z,R*1.35,3.67,navy,ROOF,12,.461);
  b.cyl(X,y+h+12.15,Z,.301,3.38,sun,GOLD,5,.191);
  if(!low)for(let j=0;j<6;j++){
   const a=TAU*j/6;
   b.cyl(X+R*Math.cos(a),y+h+4.02,Z+R*Math.sin(a),.28,6.8,navy,IRON,6);
  }
 }
}
function gardens(b,x,y,z,low){
 cupola(b,x,y,z,0x348f69,low,GLASS);
 b.tube([x,y+11,z],[x-2,y+22,z],2.83,0x3f823e,LEAF,8,1.39);
 for(let i=0;i<9;i++){
  const a=TAU*i/9+.59;
  const pt=(l,h,s=0)=>[x-2+l*Math.cos(a)+s*Math.sin(a),y+h,z+l*Math.sin(a)-s*Math.cos(a)];
  const hue=i%2?0xec6e32:0xcb3036;
  for(const sign of [-1,1]){
   const high=i%2?32.72:30.71;
   b.tri(pt(0,19),pt(14,22,6*sign),pt(19,high,-2),hue,CLOTH,0xf58644,0xffbd50);
   b.tri(pt(0,19),pt(19,high,-2),pt(10,27),0xb71f24,CLOTH,hue,0xffac57);
   if(!low)b.tri(pt(0,20),pt(9,21,sign*3),pt(10,34),hue,CLOTH,0xff9635,0xffcc52);
   b.quad(pt(0,12),pt(12,13,4*sign),pt(23,18+i%3),pt(11,17),0x266239,LEAF,0x62923a,0x99ce4f,0x396a34);
  }
  b.tube(pt(0,19),pt(5,34+2*(i%2)),.451,sun,GOLD,6);
  b.oval(...pt(5,34+2*(i%2)),.848,1.41,.848,0xffbd38,LAMP,6,3);
 }
}

function bastion(b,x,y,z,low){
 const stone=0x474958;
 b.box(x,y+4,z,24,12,23,stone,STONE);
 b.box(x,y+10,z,26,1.8,24,red,STONE);
 b.box(x,y+16,z-1,13,16.5,11,dark,STONE);
 b.box(x,y+24,z-1,15,1.72,13,sun,GOLD);
 for(let j=-2;j<=2;j++)b.box(x+j*2.93,y+25.9,z+4.49,1.86,3.33,2.31,stone,STONE);
 for(const s of [-1,1]){
  for(const f of [-1,1]){
   const X=x+12*s,Z=z+11*f,h=(f<0?21:13);
   b.cyl(X,y+h*.5-7,Z,5.8,h+14,stone,STONE,8,4.89);
   for(const j of [-3.5,0])b.cyl(X,y+h+j,Z,5.38,j?1.49:2.29,j?oxide:dark,IRON,8);
   b.cyl(X,y+h+1.42,Z,5.16,.89,sun,GOLD,8);
   b.cyl(X,y+h+6.11,Z,4.86,9,stone,IRON,8,.14);
   if(!low)for(let j=0;j<4;j++){
    const a=TAU*j/4;
    b.cyl(X+5.89*Math.cos(a),y+h+1,Z+5.89*Math.sin(a),1.182,5.44,dark,IRON,5,.085);
   }
   if(f>0){
    const target=[X+s*3.5,y+1.27,Z+12.17];
    b.box(X,y-1.1,Z+4.43,5.4,4.11,2.56,dark,IRON);
    b.tube([X,y-1.25,Z+4],target,1.61,0x232936,IRON,8,1.28);
    b.tube([X+s*3.17,y+1.1,Z+11.24],target,1.578,sun,GOLD,8);
    b.tube(target,[X+s*3.61,y+1.34,Z+12.34],1.18,0x101c1c,IRON,8);
   }
  }
  b.box(x+s*4.58,y+3.55,z+11.85,3.733,15.3,.37,red,CLOTH);
  b.tri([x+s*2.76,y-4,z+11.85],[x+s*6.43,y-4,z+11.85],[x+s*4.58,y-8,z+12.11],red,CLOTH);
  b.box(x+s*4.58,y+2.31,z+12.11,2.75,1.19,.25,sun,CLOTH);
 }
 b.cyl(x,y+30,z,.436,14,sun,GOLD,7);
 b.tri([x,y+37,z],[x,y+30.2,z],[x-14,y+32.5,z-1.44],red,CLOTH);
}

function observatory(b,x,y,z,low){
 cupola(b,x,y,z,0x2f5a89,low);
 const ctr=[x,y+19,z],r=17.11;
 b.oval(...ctr,6.47,6.47,6.47,0x235497,GLASS,10,7);
 for(let i=0;i<3;i++){
  const a=i*PI/3+.19,u=[r*Math.cos(a),0,r*Math.sin(a)],v=[0,r,0];
  b.arc(ctr,u,v,0,TAU,.803,i===1?ivory:sun,i===1?STONE:GOLD,42,6);
 }
 b.arc(ctr,[21,0,0],[0,4,21],0,TAU,.532,ivory,STONE,42,6);
 const pt=(t)=>[x+.817*t,y+19+t*.536,z+.19*t];
 b.tube(pt(-19.13),pt(23.77),1.68,navy,ROOF,10,3.77);
 for(const i of [-19,-9,9,22])b.tube(pt(i),pt(i+1.78),3.42+i*.064,sun,GOLD,10);
 b.tube(pt(23.83),pt(23.97),3.82,0x61edfa,LAMP,10);
 if(!low)for(let i=0;i<18;i++){
  const a=i*PI/9;
  b.oval(x+r*Math.cos(a),y+19+r*Math.sin(a),z+3.22*Math.cos(a),.581,.581,.581,ivory,STONE,6,3);
 }
 b.oval(x+1,y+37,z,2.71,2.71,2.71,0xffdc68,LAMP,8,5);
}
function kite(b,x,y,z,low){
 // Concentric striped awnings and a tethered ray kite over the cloth fairs.
 for(const row of [0,1]){
  const span=18.1-row*6;
  for(let i=0;i<18;i++){
   const at=(n,j)=>{
    const a=TAU*n/18,R=j===2?span:j?span*.46:1.21;
    return [x+R*Math.cos(a),y+row*9+[12,4,0][j],z+R*Math.sin(a)];
   };
   const c=i%2?ivory:(row?0xd08b24:0xc3312b);
   for(let j=0;j<2;j++)b.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),c,CLOTH);
   if(!low||!row){
    const a=at(i+.5,2);a[1]-=3.89;
    b.tri(at(i,2),at(i+1,2),a,c,CLOTH);
    b.line(at(i,0),at(i,1),.183,sun,GOLD);
   }
  }
 }
 b.cyl(x,y+23,z,.539,18,sun,GOLD,7);
 const point=(X,Y,Z)=>[x+X,y+33+Y,z+Z];
 for(const s of [-1,1]){
  const root=point(0,2,0),head=point(0,2,9),tail=point(0,-2,-7);
  const shoulder=point(6*s,1.1,6),wing=point(21*s,8+2*s,-4.6*s),tip=point(11*s,.69,-5);
  b.tri(root,head,shoulder,ivory,CLOTH);b.tri(root,shoulder,wing,0xed6227,CLOTH);
  b.tri(root,wing,tip,aqua,CLOTH);b.tri(root,tip,tail,0x1b6b75,CLOTH);
  b.tri(head,shoulder,point(2*s,3.57,14.2),sun,CLOTH);
  b.sag(point(0,-13,0),wing,3.69,.127,ivory,CLOTH,8);
  if(!low)for(let j=0;j<3;j++){
   const p=point((16+j*2)*s,3+2*j,-2*s),end=point((20+j*2)*s,-5-3*j,-8*s);
   b.tri(p,end,[end[0]+s*1.41,end[1]+1,end[2]],j%2?ivory:red,CLOTH);
  }
 }
 b.sag(point(0,-2,-7),point(-9,-5,-23),8,.233,red,CLOTH,8);
}
function prisms(b,x,y,z,low){
 const pt=(X,Y,Z)=>[x+X,y+Y,z+Z];
 b.cyl(x,y+1.2,z,13.4,2.7,navy,IRON,10,9.76);
 b.cyl(x,y+3.7,z,8.42,3.53,sun,GOLD,10,6.31);
 for(const s of [-1,1])for(let i=-2;i<=2;i++){
  const h=37-5*Math.abs(i),Z=i*5.53;
  const ribs=[pt(11*s,-6,Z*.68),pt(18*s,6,Z*.78),pt((21-i*i*.94)*s,h*.51,Z),pt(14*s,h*.821,Z),pt(4.65*s,h,Z)];
  for(let j=0;j<4;j++)b.tube(ribs[j],ribs[j+1],[2.81,2.44,1.79,1.24][j],ivory,STONE,low?4:7,[2.44,1.79,1.24,.16][j]);
  b.oval(...ribs[1],2.84,2.83,2.79,sun,GOLD,6,4);
 }
 const ctr=pt(0,18,0);
 for(let j=0;j<8;j++){
  const p=k=>pt(7.87*Math.cos(k*PI/4),18,7.87*Math.sin(k*PI/4));
  const tint=j%2?0x1b9bb3:0x145076;
  b.tri(p(j),p(j+1),pt(0,37,0),tint,GLASS,aqua,0xfff6bc);
  b.tri(p(j),p(j+1),pt(0,4.5,0),aqua,GLASS,tint,navy);
  if(!low)b.line(p(j),pt(0,37,0),.101,0xffef94,LAMP);
 }
 b.arc(ctr,[13,0,0],[0,6,12],0,TAU,.512,0xffe88b,LAMP,36);
 b.arc(ctr,[12,0,0],[0,-4,13],0,TAU,.504,sun,GOLD,36);
}

const crowns=[whale,furnace,lanterns,gardens,bastion,observatory,kite,prisms];
export function harbourCrown(b,x,y,z,id,low=false){
 crowns[id](b,x,y,z,low);
}

// A close pilot's view sees the whole drum at either end of the seawall.
// End the tower on a wider marine plinth instead of passing a tapered
// cylinder through the edge of a rectangular pier.
export function harbourTower(b,x,z,tile,low=false){
 const light=x>0,n=low?9:20;
 const ring=(lo,hi,r,s,col,k=STONE,top=false)=>{
  const p=(i,Y,a)=>[x+Math.cos(TAU*i/n)*a,Y,z+Math.sin(TAU*i/n)*a];
  const start=b.k.length,lower=shade(col,.8);
  for(let i=0;i<n;i++)b.quad(p(i,lo,r),p(i,hi,s),p(i+1,hi,s),p(i+1,lo,r),lower,k,col,col,lower);
  if(!low)b.patch(start,1,n,{wrapV:true});
  if(top)for(let i=1;i<n-1;i++)b.tri(p(0,hi,s),p(i,hi,s),p(i+1,hi,s),col,k);
 };
 const at=(i,y,r,N)=>[x+Math.sin(TAU*i/N)*r,y,z+Math.cos(TAU*i/N)*r];
 const portholes=(y,r,N,w,h)=>{
  for(let i=0;i<N;i++){
   const point=(offset,v,R)=>at(i+offset*w*N/(TAU*r),y+v*h,R,N);
   for(const [f,d,c,m] of [[1,.06,ivory,STONE],[.68,.135,i%4?dark:0xffc465,i%4?GLASS:LAMP]]){
    b.quad(point(-f,-f,r+d),point(f,-f,r+d),point(f,f,r+d),point(-f,f,r+d),c,m);
   }
  }
 };
 ring(-5,9.65,11.78,9.86,0x867a69,STONE,true);
 if(!low){
  ring(.64,2.03,10.98,11.71,0x5c5a50,STONE,true);
  ring(7.49,8.42,10.03,11.11,0xb2a385,STONE,true);
  ring(9.17,9.71,9.89,9.92,ivory,STONE,true);
 }
 if(!light){
  const tone=0x995234;
  ring(9.62,25.21,7.93,7.34,tone,STONE,true);
  ring(25.13,30.75,6.58,6.58,dark,WOOD,true);
  ring(30.6,36.72,9.3,.66,tile,ROOF,true);
  if(low)return;
  for(const Y of [10.04,17.98,24.81,30.47])ring(Y-.43,Y+.41,Y>30?6.5:7.31,8.51,ivory,STONE,true);
  portholes(14.03,7.86,10,.84,1.83);
  portholes(21.18,7.56,10,.68,1.63);
  for(let i=0;i<10;i++){
   b.line(at(i,24.71,7.1,10),at(i,30.48,7.1,10),.31,0x68422b,WOOD);
   b.line(at(i,30.24,7.11,10),at(i+1,30.24,7.11,10),.24,ivory,STONE);
  }
  for(const s of [-1,1]){
   const z0=z+s*6.88;
   b.tube([x,27.85,z0],[x,27.85,z0+s*.43],2.47,sun,GOLD,10);
   b.tube([x,27.85,z0+s*.4],[x,27.85,z0+s*.52],1.99,ivory,STONE,10);
   const p=[x,27.85,z0+s*.61];
   b.line(p,[x+.54,29.28,p[2]],.178,dark,IRON);
   b.line(p,[x-1,27.33,p[2]],.155,dark,IRON);
  }
  b.line([x,36,z],[x,45,z],.187,0x7b4b32,WOOD);
  b.quad([x,44.68,z],[x-5,43.77,z+.56],[x-4.61,40.73,z+.61],[x,40.96,z],red,CLOTH);
  b.tri([x-5,43.77,z+.56],[x-8.1,44.46,z-.29],[x-4.8,42.13,z+.58],red,CLOTH);
  b.tri([x-4.8,42.13,z+.58],[x-8.35,40.32,z-.35],[x-4.61,40.73,z+.61],red,CLOTH);
  return;
 }
 ring(9.62,17.9,9.81,7.66,0x777672,STONE,true);
 for(let j=0;j<6;j++){
  const y=17.86+j*6.041;
  ring(y,y+6.041,6.55-.47*j,6.55-.47*(j+1),j===1||j===4?0xa64832:ivory);
  if(!low&&!(j%2))portholes(y+3.04,6.41-.47*j,8,.49,.86);
 }
 ring(54.1,55.43,4.11,6.84,dark,IRON,true);
 ring(55.23,63.173,3.88,3.88,0xffdb89,LAMP);
 if(!low)ring(55.28,55.58,6.49,6.96,0xba8d4e,IRON,true);
 ring(63,65.93,6.16,.4,navy,ROOF,true);
 if(low)return;
 ring(17.09,17.97,7.79,8.4,ivory,STONE,true);
 for(let i=0;i<12;i++){
  b.line(at(i,55.19,3.91,12),at(i,63.12,3.91,12),.128,dark,IRON);
  b.line(at(i,55.42,6.35,12),at(i,56.77,6.35,12),.099,dark,IRON);
  b.line(at(i,56.77,6.35,12),at(i+1,56.77,6.35,12),.117,sun,GOLD);
 }
 ring(62.64,63.07,3.81,6.1,dark,IRON);
 b.cyl(x,68.17,z,.172,4.76,sun,GOLD,5);
}
