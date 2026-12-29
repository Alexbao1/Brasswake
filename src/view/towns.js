import {TAU,PI} from '../math.js';
import {groundSample} from '../game/archipelago.js';
import {shade,WOOD,STONE,GOLD,CORD,PLANK,IRON,LAMP,GLASS,ROOF,CLOTH} from './forge.js';
import {smokestack} from './coast.js';
import {shedRoofHeights} from './quayJoinery.js';
import {apron,loadingArea,gantry,liftX,warehouse,portColors,pierDeck} from './harbourWorks.js';
import {lane,laneTop,ridgeMill,ridgeFloor} from './ridge.js';
import {groveTree} from './headlands.js';
import {harbourCrown} from './harbourMarks.js';
import {townLots,trades} from './townLots.js';
import {dwelling} from './townHouses.js';
import {streetBase,seawall,market,mainStair} from './townPaving.js';
import {portico,courtGardens} from './townCourt.js';

const stone=0xafa182,cream=0xf1d59e,iron=0x263b42,bronze=0xda9642,brick=0xb25937,oak=0x7e5037,night=0x24394a;

function guildhall(b,land,low){
 const {r,port:id}=land,z=r-113,y=groundSample(land,0,z).height+3;
 const tile=trades[id].tile[0],industry=id===1||id===4,h=industry?23:33;
 const n=low?9:16,wall=industry?0x584746:0xe7cfaa;
 const P=(i,Y,R)=>[R*Math.sin(i*TAU/n),y+Y,z+R*Math.cos(i*TAU/n)];
 const band=(Y,T,a,c,col,mat,cap=false)=>{
  for(let i=0;i<n;i++){
   const p=i-.5,q=i+.5;
   b.quad(P(p,Y,a),P(q,Y,a),P(q,T,c),P(p,T,c),shade(col,.73),mat,shade(col,.73),col,col);
   if(cap)b.tri(P(p,T,c),P(q,T,c),[0,y+T,z],col,mat);
  }
 };
 band(-6,0,24.68,24.31,stone,STONE,true);
 band(0,h,14,12,wall,STONE);
 band(h-1.28,h+1.233,16,14.1,tile,ROOF,true);
 harbourCrown(b,0,y+h+1.233,z,id,low);
 portico(b,land,y,h,low);
 if(low)return;
 mainStair(b,land,y);
 b.box(0,y-.614,z+22,15.04,1.22,6,cream,STONE);
 const col=industry?0x996642:0xe0bb80;
 for(let j=0;j<3;j++){
  const H=h/3,Y=j*H,R=14-2*Y/h;
  band(Y,Y+(j?.86:.22),R+.5,R+.51,col,STONE,true);
  for(let i=0;i<n;i++){
   const door=!j&&!i;
   const start=door?.05:Y+H*.29,end=Y+H*.76;
   // Distance to a flat wall, accounting for both its taper and facet.
   const at=(w,v,k)=>{
    const a=TAU*i/n,rr=(14-2*v/h)*Math.cos(PI/n)+k;
    return [Math.sin(a)*rr+Math.cos(a)*w,y+v,z+Math.cos(a)*rr-Math.sin(a)*w];
   };
   const portal=(a,bottom,top,k,C,m)=>{
    b.quad(at(-a,bottom,k),at(a,bottom,k),at(a,top,k),at(-a,top,k),C,m);
    const arch=at(0,top+a,k);
    for(const s of [-1,1]){
     const shoulder=at(s*a*.717,top+a*.716,k);
     b.tri(at(0,top,k),shoulder,arch,C,m);
     b.tri(at(0,top,k),at(s*a,top,k),shoulder,C,m);
    }
   };
   const width=door?2.02:1.24,lit=(i+j)%4===0,height=door?end-.64:end;
   portal(width,start,height,.069,industry?0xbc8a56:0x906644,STONE);
   portal(width-.23,start+.12,height,.137,door?oak:lit?0xffc479:night,door?WOOD:lit?LAMP:GLASS);
   if(i<5||i>n-5)b.line(at(0,start,.17),at(0,height+width-.23,.17),.107,door?iron:cream,WOOD);
  }
 }
 for(const s of [-1,1]){
  b.box(s*2.49,y+3.43,z+13.73,.56,6.85,.86,cream,STONE);
  b.line([s*4.75,y+9.37,z+11.3],[s*4.75,y+9.37,z+13.48],.164,iron,IRON);
  b.line([s*3.31,y+9.37,z+13.49],[s*6.19,y+9.37,z+13.49],.151,bronze,GOLD);
  b.box(s*4.75,y+5.74,z+13.47,2.26,7.26,.127,tile,CLOTH);
  b.tri([s*3.62,y+2.12,z+13.47],[s*5.88,y+2.12,z+13.47],[s*4.75,y+.43,z+13.73],tile,CLOTH);
 }
}

// The top lane climbs to a live mill. Each riser has one exposed tread,
// continuous skirts on the sides and a footing below the cut in the hill.
function millWalk(b,land){
 const w=2.8;
 for(let i=0;i<20;i++){
  const x=137.5+i*1.54,X=x+1.54,z=lane(land,x),Z=lane(land,X);
  const y=i?laneTop(land,x):laneTop(land,136),Y=laneTop(land,X);
  const p=(s,h)=>[x,h,z+s*w],q=(s,h)=>[X,h,Z+s*w];
  b.quad(p(-1,Y),p(1,Y),q(1,Y),q(-1,Y),i%2?cream:stone,STONE);
  b.quad(p(-1,y),p(-1,Y),p(1,Y),p(1,y),stone,STONE);
  for(const s of [-1,1])b.quad(p(s,3),p(s,Y),q(s,Y),q(s,3),0x928270,STONE);
 }
}
function mill(b,land,low){
 const {port:id}=land,{x,y,z}=ridgeMill(land),tile=trades[id].tile;
 b.cyl(x,(y-3)*.5,z,14,y+3,0x827463,STONE,12,12);
 b.cyl(x,y+11,z,8.15,22,id===1||id===4?brick:cream,STONE,16,5.1);
 b.cyl(x,y+25.3,z,6.9,7.1,tile[0],ROOF,16,.53);
 if(low){
  for(const side of [-1,1])b.line([x-11,y+20-11*side,z+9],[x+11,y+20+11*side,z+9],.911,oak,WOOD);
  return;
 }
 millWalk(b,land);
 b.cyl(x,y-.31,z,12.67,.63,cream,STONE,12);
 for(const j of [0,1,2]){
  const radius=8.18-j*1.41,Y=y+2+j*9.45;
  b.cyl(x,Y,z,radius,.71,oak,WOOD,12);
  if(j<2)for(let k=0;k<8;k++){
   const a=k*PI/4+.13;
   b.box(x+(radius-.81)*Math.cos(a),Y+3.3,z+(radius-.81)*Math.sin(a),.61,3,1.38,k%3?night:0xeeb46a,k%3?GLASS:LAMP,a);
  }
 }
 b.line([x,y+28,z],[x,y+36,z],.21,bronze,GOLD);
 b.tri([x,y+35.6,z],[x-9,y+33,z+.65],[x,y+32,z],tile[1],CLOTH);
}
function highStreet(b,land,low){
 const {r,port:id}=land;
 for(const s of [-1,1]){
  if(id===1||id===4){
   const X=102*s,Z=r-149.5;
   if(low)b.cyl(X,ridgeFloor+22+s*2.5,Z,3,44+s*5,brick,STONE,6,2.12);
   else smokestack(b,X,ridgeFloor,Z,44+s*5,[]);
  }
  if(!low)for(const x of [36,68,102]){
   if(x===102&&(id===1||id===4))continue;
   const X=x*s,Z=r-149;
   b.box(X,ridgeFloor+.45,Z,5.8,.9,5.28,stone,STONE);
   groveTree(b,X,ridgeFloor+.69,Z,x===68?11.3:9.6,id,2);
  }
 }
 mill(b,land,low);
}
export function buildTown(b,land){
 for(const phase of townStages(b,land)){/* synchronous previews */}
 for(const phase of dockStages(b,land)){/* synchronous previews */}
}
export function* townStages(b,land){
 const streets=townLots(land),quay=streets[0];
 for(const s of [-1,1]){
  warehouse(b,s*58,quay.y-.11,quay.z,land.port);
  yield;
 }
 for(const street of streets){
  streetBase(b,land,street);
  for(const q of street.homes)dwelling(b,q);
  yield;
 }
 guildhall(b,land,false);
 yield;
 seawall(b,land);
 yield;
 market(b,land);
 courtGardens(b,land);
 yield;
 highStreet(b,land,false);
}
export function* dockStages(b,land){
 const {r,port:id}=land;
 apron(b,r,id);
 yield;
 loadingArea(b,r,id);
 for(const s of [-1,1])gantry(b,s*liftX,r,id);
}

// At sea a facet or two is enough for the four piers and gantries. Their
// outer edge and height match the detailed apron and the pilot's chart.
export function dockOutline(b,land){
 const {r,port:id}=land,col=portColors[id];
 for(const x of [-96,-48,0,48,96]){
  const outer=Math.abs(x)>72,n=outer?32:48;
  b.box(x,pierDeck*.44,r-16+n/2,outer?10:12,pierDeck*1.12,n,oak,PLANK);
  b.box(x,5.2,r-10,11,5,9,cream,STONE);
 }
 b.box(0,pierDeck*.417,r+37,136,pierDeck*1.166,12.9,oak,PLANK);
 for(const s of [-1,1]){
  const x=liftX*s;
  b.box(x,29.83,r-10,5.71,4.22,50.9,col,IRON);
  b.box(x,28.41,r-31.86,6.43,8,7,iron,IRON);
  b.box(x,36,r-21,1.81,10,1.64,iron,IRON);
  for(const j of [-1,1]){
   b.line([x,41,r-21],[x,30,r-10+24*j],.34,bronze,GOLD);
   b.line([x+3.51*j,9,r-24],[x+2.13*j,30,r-20],1.057,col,IRON);
  }
  b.box(x,.849,r+8.4,7,2.34,22.86,col,WOOD);
  b.box(x,3.65,r+1.85,5,3.26,5.48,cream,WOOD);
 }
}

export function skyline(b,land){
 const streets=townLots(land);
 for(const street of streets){
  streetBase(b,land,street,true);
  for(const q of street.homes)dwelling(b,q,true);
 }
 const {y,z}=streets[0],col=portColors[land.port],span=47/3;
 for(const s of [-1,1]){
  b.box(s*58,y+6.79,z,47,13.8,21,shade(cream,.84),STONE);
  for(let i=-1;i<=1;i++){
   const {eave,ridge,apex}=shedRoofHeights(s,land.port,i);
   const x=s*58+i*span,H=y+eave-.11,A=x+apex,T=y+ridge-.11;
   for(const f of [-1,1]){
    b.quad([A,T,z-11.45],[A,T,z+11.45],[x+f*span*.5,H,z+11.45],[x+f*span*.5,H,z-11.45],col,ROOF);
    const Z=z+10.5*f;
    b.tri([x-span*.5,H,Z],[x+span*.5,H,Z],[A,T,Z],cream,STONE);
   }
  }
 }
 guildhall(b,land,true);
 seawall(b,land,true);
 highStreet(b,land,true);
}
