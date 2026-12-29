import {shade,WOOD,STONE,IRON,ROOF,CLOTH,GOLD} from './forge.js';
import {groveTree} from './headlands.js';
import {townLots,trades} from './townLots.js';

const stone=0xdac6a4,cream=0xf6e4be,oak=0x845038,iron=0x314048;

// The portico sits on the existing circular podium, pulled back from
// the clerk's route. Its two end columns carry the projecting pediment.
export function portico(b,land,y,h,low){
 const {port:id,r}=land,style=trades[id],tile=style.tile[0];
 const z=r-113,front=z+20.66,back=z+9.67,industrial=id===1||id===4;
 const H=y+(industrial?8.52:10.84),span=8.32;
 const mat=industrial?IRON:STONE,tone=industrial?iron:stone;
 b.box(0,H-.38,(front+back)*.5,span*2,.84,front-back,tone,mat);
 for(const s of [-1,1]){
  const X=s*span;
  b.quad([X,H,front],[0,H+3.31,front],[0,H+3.31,back],[X,H,back],
   shade(tile,.76),ROOF,tile,tile,shade(tile,.68));
 }
 b.tri([-span,H,front],[span,H,front],[0,H+3.31,front],tile,ROOF);
 for(const s of [-1,1]){
  const X=s*6.22,Y=y+(H-y)*.5,Z=front-1.67;
  b.cyl(X,Y,Z,1.05,H-y,tone,mat,low?4:8,.82,false);
  if(low)continue;
  for(const v of [y+.43,H-1.26])b.box(X,v,Z,2.62,.89,2.59,cream,STONE);
  b.line([X,H-1.72,Z],[X,H-2.35,Z-5.16],.31,industrial?iron:oak,industrial?IRON:WOOD);
  b.line([0,H+3.31,front],[s*span,H,front],.32,cream,STONE);
  b.line([s*span,H,front],[s*span,H,back],.25,cream,STONE);
 }
 if(low)return;
 b.line([-span,H,front],[span,H,front],.23,cream,STONE);
 b.tube([0,H+1.38,front-.07],[0,H+1.38,front+.21],.91,0xd99741,GOLD,8);
 // A corbelled walkway sets the crown apart from the pale round drum.
 const N=16;
 const point=(i,Y,radius)=>{
  const theta=(i+.5)*Math.PI*2/N;
  return [radius*Math.sin(theta),y+Y,z+radius*Math.cos(theta)];
 };
 for(let i=0;i<N;i++){
  b.quad(point(i,h-2.51,11.98),point(i+1,h-2.51,11.98),point(i+1,h-1.44,15.83),point(i,h-1.44,15.83),tile,ROOF);
  b.quad(point(i,h-1.44,15.83),point(i+1,h-1.44,15.83),point(i+1,h-.95,16.07),point(i,h-.95,16.07),cream,STONE);
 }
}

// Two small sheltered court gardens connect the stone to the slope.
// A low rim frames the stair without crossing the other walking lanes.
export function courtGardens(b,land){
 const {r,port:id}=land;
 const [pier,upper]=townLots(land),tone=trades[id].tile[0];
 for(const s of [-1,1]){
  const X=s*13.42,Y=upper.y,Z=r-80.16;
  b.cyl(X,Y+.71,Z,3.29,1.46,0x997456,STONE,8,3.66);
  b.cyl(X,Y+1.48,Z,3.73,.34,cream,STONE,8);
  b.cyl(X,Y+1.67,Z,3.32,.12,0x526641,STONE,8);
  groveTree(b,X,Y+1.48,Z,s>0?13.31:11.16,id,s>0?2:1);
  const x=s*8.06;
  b.box(x,pier.y+.39,r-58.5,.93,.78,30.78,0xb39d7d,STONE);
  b.box(x,pier.y+.81,r-58.5,1.16,.25,30.94,cream,STONE);
  for(const at of [43.79,58.46,73.2]){
   b.box(x,pier.y+.65,r-at,1.55,1.31,1.54,stone,STONE);
   b.box(x,pier.y+1.38,r-at,1.74,.31,1.78,cream,STONE);
  }
  // A short banner at the head of the stair carries the hall colour.
  const z=r-73.2;
  b.line([x,pier.y+1.51,z],[x,pier.y+8.02,z],.177,iron,IRON);
  b.line([x-.89,pier.y+7.68,z],[x+.89,pier.y+7.68,z],.154,oak,WOOD);
  b.quad([x-.77,pier.y+7.65,z],[x-.75,pier.y+4.31,z+.38],[x+.74,pier.y+4.31,z+.38],[x+.77,pier.y+7.65,z],tone,CLOTH);
  b.tri([x-.75,pier.y+4.31,z+.38],[x,pier.y+3.73,z+.29],[x+.74,pier.y+4.31,z+.38],tone,CLOTH);
 }
}
