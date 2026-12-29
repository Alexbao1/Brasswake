import {Forge,WOOD,PLANK,IRON,CLOTH,CORD,GOLD,shade} from './forge.js';
import {deckLevel,seaWall} from './wharfTimber.js';
import {smooth,lerp} from '../math.js';

const oak=0x854d32,tar=0x382f2c,hemp=0xd1ac70,iron=0x3d4650,ivory=0xe7d5a7,gilt=0xc58942;
const paints=[0x348d88,0xa7432b,0xe3dbbd,0x728e3c,0x344355,0x37639d,0xb13f28,0xe6cda1];
const deck=1.58,center=-104.2;

// A tied craft must fit *inside* the existing 13 m finger-tip clearance.
// X is along the hull, Z is towards the timber pier. Narrow the ends before
// adding the heel and tiller. The working face of the hull stays off the piles.
function hull(b,id,half,beam,z,paint){
 const rises=[.61,.29,.12,.014,0,0,.07,.23,.58];
 const widths=[.18,.63,.89,.987,1,1,.92,.66,.18];
 const along=[-1,-.916,-.71,-.4,0,.42,.73,.919,1];
 if(id===0){widths[0]=.49;rises[0]=.19}
 if(id===4){rises[7]=.81;rises[8]=2.21}
 const row=(i,k,side)=>{
  const f=[-.84,-.15,.48,1.19,1.34,1.53,1.58][k];
  const flare=[.24,.79,.94,1,1.014,1.036,.932][k];
  return [half*along[i]*(1-.074*Math.max(0,1-f)),f+rises[i],z+side*beam*widths[i]*flare];
 };
 for(const side of [-1,1]){
  const start=b.k.length;
  for(let i=0;i<along.length-1;i++)for(let k=0;k<6;k++){
   const tint=shade([tar,oak,paint,tar,ivory,oak][k],b.R(.92,1.054));
   b.quad(row(i,k,side),row(i+1,k,side),row(i+1,k+1,side),row(i,k+1,side),tint,k===4?PLANK:WOOD);
  }
  b.patch(start,along.length-1,6,{reversed:true});
 }
 for(let i=0;i<along.length-1;i++){
  b.quad(row(i,6,-1),row(i,6,1),row(i+1,6,1),row(i+1,6,-1),shade(oak,b.R(.91,1.08)),PLANK);
  b.quad(row(i,0,-1),row(i,0,1),row(i+1,0,1),row(i+1,0,-1),tar,WOOD);
 }
 for(const i of [0,along.length-1])for(let k=0;k<6;k++)
  b.quad(row(i,k,-1),row(i,k,1),row(i,k+1,1),row(i,k+1,-1),k>3?ivory:tar,WOOD);
}
function pennant(b,x,y,z,w,col){
 b.cyl(x,(deck+y)/2,z,.091,y-deck+.05,oak,WOOD,7,.051);
 b.oval(x,y+.061,z,.126,.129,.126,gilt,GOLD,6,4);
 const corner=(u,d)=>[x-w*u,y-.18-.16*u+.19*Math.sin(u*5)-w*.48*d,z+.31*Math.sin(8*u)+.047*d];
 for(let j=0;j<6;j++){
  const t=j/6,v=(j+1)/6;
  b.quad(corner(t,0),corner(v,0),corner(v,1),corner(t,1),j?col:ivory,CLOTH);
 }
 b.tri(corner(1,0),corner(1.28,.21),corner(1,.58),col,CLOTH);
 b.tri(corner(1,.42),corner(1.17,.87),corner(1,1),col,CLOTH);
}

function sack(b,x,y,z){
 // A loose sleeve underneath the sack is the same detail as in the cargo
 // story. Both ends are pulled up round the grain before it is lifted.
 b.oval(x,y+.37,z,.734,.424,.441,ivory,CLOTH,9,5);
 b.tube([x-.74,y+.42,z],[x-.59,y+.4,z],.189,hemp,CLOTH,6,.105);
 for(const side of [-1,1])b.line([x+side*.34,y+.046,z-.29],[x+side*.34,y+.42,z-.392],.044,oak,CORD);
}
function loom(b){
 for(const side of [-1,1]){
  const a=side*7.99;
  // The tillers point inwards so either end can back out of the cut.
  b.cyl(a,1.24,0,.124,3.48,iron,IRON,8);
  b.box(a,.55,0,.73,1.86,.27,tar,WOOD);
  for(const y of [.12,.91,2.18,2.78])b.cyl(a,y,0,.169,.17,gilt,GOLD,7);
  b.line([a,2.84,0],[side*5.37,2.32,-.17],.103,oak,WOOD);
  b.line([a,1.23,0],[side*7.17,1.27,0],.129,iron,IRON);
  pennant(b,side*6.71,8.9,.56,2.48,0xffc31a);
  for(const x of [.2,1.71,3.22])sack(b,x,deck+.055,side*.49);
  for(const x of [-4.43,-1.95]){
   b.line([x,deck,side*1.67],[x,6.93,side*1.67],.15,iron,IRON);
   // Two cheeks attach to the rail from its sides. Leave the middle
   // clear for the vertical fall through the entire traverse.
   const cheek=-3.19+Math.sign(x+3.19)*.48;
   b.line([x,6.87,side*1.67],[cheek,8.52,side*1.67],.17,iron,IRON);
   b.box(cheek,8.56,side*1.67,.43,.49,.74,gilt,GOLD);
   b.line([x,deck,side*1.67],[x,3.05,side*1.67],.19,oak,WOOD);
  }
 }
 for(const x of [.92,2.43])sack(b,x,deck+.664,.014);
 b.box(-3.19,8.51,1.91,.42,.32,7.86,iron,IRON);
 b.box(-3.19,8.736,1.91,.59,.14,7.95,gilt,GOLD);
 b.cyl(-3.19,9.26,-1.66,.126,1.91,oak,WOOD,8);
 b.line([-3.19,10.16,-1.66],[-3.19,8.77,5.77],.054,tar,CORD);
 b.line([-3.19,10.16,-1.66],[.36,deck,-1.76],.052,tar,CORD);
}
function netRack(b){
 const wet=0x38776e;
 for(const x of [-4.16,4.16]){
  b.line([x,deck,-1.04],[x,6.25,-1.04],.117,oak,WOOD);
  b.line([x,deck,1.13],[x,5.84,-1.04],.093,oak,WOOD);
 }
 b.line([-4.49,5.91,-1.04],[4.49,5.91,-1.04],.114,oak,WOOD);
 const knot=(i,j)=>[(i+(j%2)*.5)*.567,5.78-j*.48-.39*(1-i*i/49),-1.06-.12*Math.cos(i*1.87+j*.28)];
 for(let j=0;j<6;j++)for(let i=-7;i<7;i++){
  b.line(knot(i,j),knot(i,j+1),.032,wet,CORD);
  b.line(knot(i,j),knot(i+(j%2?1:-1),j+1),.03,hemp,CORD);
  if(j===0&&!(i%2)){
   b.line(knot(i,0),[i*.567,5.95,-1.04],.036,hemp,CORD);
   b.oval(...knot(i,0),.17,.12,.14,0xc7743a,WOOD,7,4);
  }
 }
 b.sag([-4.16,5.81,-1.04],[4.16,5.81,-1.04],.45,.047,hemp);
 for(let j=-1;j<=1;j++){
  b.box(j*1.62,deck+.415,.45,1.47,.83,1.51,oak,WOOD);
  b.box(j*1.62,deck+.76,.45,1.53,.16,1.57,ivory,PLANK);
 }
}
function otherTrade(b,id,col){
 if(id===2){
  for(let j=-2;j<=2;j++){
   b.cyl(j*1.76,2.02,0,.65,.89,oak,WOOD,10,.86);
   b.cyl(j*1.76,2.45,0,.86,.11,iron,IRON,10);
   b.oval(j*1.76,2.48,0,.77,.36,.77,ivory,CLOTH,10,5);
  }
 }else if(id===4){
  for(const z of [-.76,0,.76]){
   b.tube([-3.3,2,z],[3.4,2,z],.344,0xb56634,IRON,10);
   for(const x of [-3.2,3.3])b.tube([x-.11,2,z],[x+.11,2,z],.394,gilt,GOLD,10);
  }
 }else{
  for(const x of [-3.86,3.86])for(const side of [-1,1])
   b.cyl(x,3.22,side*1.14,.109,3.48,oak,WOOD,6);
  const edge=(x,z)=>[x,4.79+.71*(1-z*z/2.25),z];
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
   const x=i-4,z=j*.75-1.5;
   b.quad(edge(x,z),edge(x+1,z),edge(x+1,z+.75),edge(x,z+.75),i%3?col:ivory,CLOTH);
  }
  for(const x of [-2,0,2]){
   b.box(x,2.36,0,1.69,1.43,1.89,oak,PLANK);
   if(id===7){
    b.line([x,4.43,-1.45],[x,4.92,-1.45],.036,tar,CORD);
    b.cyl(x,4.15,-1.45,.28,.64,gilt,GOLD,8,.1);
   }
  }
 }
 pennant(b,4.89,id===4?4.5:6.9,0,2.04,col);
}

// The carrier runs from the open hold to an empty strip beyond the
// outboard piles. A single fall shortens with the load, never detaches.
function sling(boat,material){
 const load=new Forge('sleeves',1),line=new Forge('fall',1);
 for(const side of [-1,1]){
  sack(load,0,.06,side*.423);
  for(const x of [-.34,.34]){
   load.line([x,.04,side*.57],[x,.62,side*.75],.047,hemp,CORD);
   load.line([x,.62,side*.75],[0,2.05,0],.045,hemp,CORD);
  }
 }
 load.tube([-.75,.18,0],[.75,.18,0],.062,hemp,CORD,6);
 load.cyl(0,2.03,0,.127,.231,gilt,GOLD,8);
 line.line([0,0,0],[0,-1,0],.049,tar,CORD);
 line.cyl(0,0,0,.197,.043,gilt,GOLD,8);
 const cargo=load.mesh(material,false),fall=line.mesh(material,false);
 cargo.name='Grain sling';fall.name='Hoist fall';boat.add(cargo,fall);
 boat.userData.watch=t=>{
  const f=.5-.5*Math.cos(t*.45);
  const z=5.57*smooth((f-.3)/.4),y=lerp(deck+.06,5.29,smooth(f/.29))-
   (5.29-deckLevel-.062)*smooth((f-.71)/.29);
  cargo.position.set(-3.19,y,z);fall.position.set(-3.19,8.385,z);
  fall.scale.y=8.385-(y+2.05);
 };
 boat.userData.watch(0);
}

export function regionalCraft(material,land){
 const id=land.port,col=paints[id],b=new Forge('shore boat '+id,1);
 const twin=id===3||id===6;
 if(twin){
  for(const z of [-1.16,1.16])hull(b,id,6.89,.863,z,col);
  for(let j=-4;j<=4;j++)b.box(j*1.14,1.632,0,1.047,.206,3.83,oak,PLANK);
 }else hull(b,id,[7.11,7.81,6.22,0,7.54,7.1,0,7.07][id],1.995,0,col);
 if(id===0)netRack(b);
 else if(id===1)loom(b);
 else otherTrade(b,id,col);
 // Use the outer timber posts, including the fore and aft lines. These
 // are the only points of deliberate contact with the pier.
 for(const sign of [-1,1]){
  const x=sign*4.36,post=9-(seaWall+1.47+5.1*(sign===1?3:5));
  b.cyl(x,1.88,1.48,.145,.74,tar,IRON,7);
  b.cyl(x,2.21,1.48,.196,.14,gilt,GOLD,8);
  b.sag([x,2.16,1.48],[post,deckLevel+.553,3.54],.087,.054,hemp,CORD,6);
 }
 const boat=b.mesh(material,false);
 boat.name='Regional lighter '+id;
 boat.position.set(center,0,land.r+9);boat.rotation.y=Math.PI*.5;
 if(id===1)sling(boat,material);
 return boat;
}
