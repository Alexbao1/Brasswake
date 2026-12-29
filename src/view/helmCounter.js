// The counter is a single rigid body behind the fixed dial rack. Workspaces
// use local coordinates along the plank, across the slope, and up off it.
import {TAU} from '../math.js';
import {Forge,sub,shade,WOOD,PLANK,IRON,GOLD,SILVER,IVORY,CLOTH,CORD,GLASS,BIOLUM,LACQUER} from './forge.js';

const rope=0xb3915d,tar=0x292826,ink=0x514135,paper=0xdac69b,red=0x9b4025;
const point=side=>(x,y=0,h=0)=>[side*588+x,130+y*.56+h*.8285,-112-y*.8285+h*.56];
const rotate=(p,x,y,h,a)=>(u,v=0,w=0)=>p(x+u*Math.cos(a)-v*Math.sin(a),y+v*Math.cos(a)+u*Math.sin(a),h+w);
function slab(b,p,x,y,w,d,h,c,k,z=0){
 const rows=[z,z+h].map(v=>[p(x-w/2,y-d/2,v),p(x+w/2,y-d/2,v),p(x+w/2,y+d/2,v),p(x-w/2,y+d/2,v)]);
 const [a,q]=rows;
 b.quad(...q,c,k);
 for(let i=0;i<4;i++){
  const j=(i+1)%4;b.quad(a[i],a[j],q[j],q[i],shade(c,i%2?.68:.89),k);
 }
}
function ring(b,p,x,y,h,r,t,c,k,n=23){
 const o=p(x,y,h);
 b.arc(o,sub(p(x+r,y,h),o),sub(p(x,y+r,h),o),0,TAU,t,c,k,n,5);
}

// The instrument layer never enters the ocean or sun shadow passes.
// A subdued rubbed-in shadow anchors the tools to the sloping worktop.
function contact(b,p,c){
 const center=p(3,-6,.74),light=shade(c.panel,.81),dark=shade(c.panel,.23);
 const edge=i=>p(132*Math.cos(i*TAU/24),52*Math.sin(i*TAU/24),.58);
 for(let i=0;i<24;i++)b.tri(center,edge(i),edge(i+1),dark,c.surface,light,light);
}
function worktop(b,c){
 b.box(0,34,-120,8192,136,34,c.edge,c.surface);
 b.box(0,77,-85,8192,30,34,shade(c.panel,.71),c.surface);
 b.box(0,91,-81,8192,5,35,c.rim,c.metal);
 for(const side of [-1,1]){
  const p=point(side);
  for(let i=0;i<4;i++)slab(b,p,side*1630,-47+i*31,3650,30,9,shade(c.panel,.79+.083*(i%3)),c.surface,-9);
  contact(b,p,c);
  for(const u of [-161,153]){
   slab(b,p,u,0,16,124,2,c.bolt,IRON);
   for(const v of [-46,46])b.tube(p(u,v,1),p(u,v,5),4,c.rim,c.metal,8,2.4);
  }
  const rail=(depth,h,r,col,k)=>b.tube(p(-side*196,depth,h),p(side*3370,depth,h),r,col,k,8);
  rail(58,2,8.8,c.edge,c.grip);rail(57,8,1.91,c.rim,c.metal);
  rail(-60,-1,7,c.trim,c.surface);rail(-64,1,1.74,c.rim,c.metal);
  for(const u of [-185,182]){
   slab(b,p,u,0,11,127,10,c.edge,c.grip);
   b.tube(p(u,-56,10),p(u,56,10),2.4,c.rim,c.metal,7);
  }
 }
}

function spyglass(b,p,c){
 const axis=x=>p(x,-x*.261,23+.021*x);
 for(const x of [-58,55])slab(b,p,x,-x*.261,16,52,12,c.edge,WOOD);
 const tube=(x,y,r,color,k,w=r)=>b.tube(axis(x),axis(y),r,color,k,12,w);
 tube(-110,-82,9,tar,IRON);tube(-101,-55,11,c.rim,c.metal);
 tube(-65,11,14,0x563826,PLANK,16);
 tube(6,69,16,0x8f6035,PLANK,19);tube(66,107,20,c.rim,c.metal,23);
 for(const [x,r] of [[-112,13],[-93,13],[-69,17],[-57,17],[6,18],[61,21],[75,22],[99,24]])
  tube(x,x+6,r,c.rim,c.metal);
 tube(102,108,23,tar,IRON);
 tube(108,109.2,19,0x367883,GLASS);
 tube(109.2,109.6,13,0x233a44,GLASS);
 b.tube(p(110,-33,31),p(111,-33,31),3.4,0xb1e3e4,GLASS,7);
 for(let i=-41;i<-7;i+=5)tube(i,i+3,15.7,rope,CORD);
}
function seaChart(b,p,c){
 const q=rotate(p,-8,-2,0,-.102);
 slab(b,q,2,0,196,89,2,0x82633d,WOOD);
 slab(b,q,0,-1,191,85,1.7,paper,IVORY,2);
 for(const f of [-1,1]){
  const x=f*95;
  b.tube(q(x,-47,9),q(x,47,9),8.7,0xb38c59,WOOD,11);
  b.tube(q(x,-40,9),q(x,40,9),9.4,paper,IVORY,11);
  b.tube(q(x,-47.2,9),q(x,-46.8,9),4.1,ink,IRON,8);
 }
 const stroke=(a,d,color=ink,r=.78)=>b.line(q(...a,4.05),q(...d,4.05),r,color,IVORY);
 for(let j=-2;j<=2;j++)stroke([j*30,-39],[j*30,39],0xac8860,.48);
 for(const y of [-24,0,24])stroke([-85,y],[85,y],0xac8860,.43);
 const head=[[-84,7],[-66,0],[-62,11],[-43,17],[-34,28],[-26,26],[-14,39]];
 for(let j=1;j<head.length;j++)stroke(head[j-1],head[j]);
 for(const [x,y] of [[-63,-28],[6,15],[68,-23]]){
  ring(b,q,x,y,4,4,1.35,red,IVORY,9);
  if(x<68)stroke([x,y],x<0?[6,15]:[68,-23],red,1);
 }
 const pin=q(44,34,12);
 for(const x of [-2,78]){
  const mid=q(x,-26,9);
  b.tube(pin,mid,4,c.rim,c.metal,8,2.3);b.tube(mid,q(x+(x>0?8:-9),-40,5),2.1,tar,IRON,6,.31);
 }
 b.tube(pin,q(44,34,17),7,c.bolt,IRON,10,5);
 pen(b,rotate(q,-39,-1,4,.66),c);
}

function pen(b,p,c){
 const rod=(x,u,r,col,k,end=r)=>b.tube(p(x,0,5),p(u,0,5),r,col,k,8,end);
 rod(-59,-47,.32,0x352a21,IRON,4);
 rod(-47,-37,4,0xd49b44,GOLD,5);
 rod(-37,49,5,0x792c1b,PLANK);
 for(const x of [-38,28,46])rod(x,x+4,5.4,c.rim,c.metal);
 rod(50,57,5,tar,IRON,3.8);
 b.line(p(16,0,10),p(48,0,10),1.3,0xe1bb70,GOLD);
}
function journal(b,p,c){
 const q=rotate(p,0,0,0,-.064);
 slab(b,q,0,0,186,91,4,c.trim,c.grip);
 for(const f of [-1,1]){
  slab(b,q,45*f,0,86,85,5,0xb29162,IVORY,4);
  slab(b,q,45*f,0,85,84,1.3,paper,IVORY,9);
  for(let j=0;j<6;j++){
   const y=27-j*11;
   slab(b,q,45*f,y,70,1.3,.44,0xb99a71,IVORY,10.3);
   if(f<0&&j<5)slab(b,q,-76+22-j%3*4,y+3,44-j%3*8,1.9,.5,j===0?red:ink,IVORY,10.4);
  }
 }
 slab(b,q,-14,31,7,35,1,red,CLOTH,11);
 pen(b,rotate(q,30,-3,11,.54),c);
}

function dispatch(b,p,c){
 for(const f of [-1,1]){
  const q=rotate(p,0,21*f,17,-.087*f);
  const tube=(x,u,r,col,k)=>b.tube(q(x),q(u),r,col,k,13);
  tube(-99,92,15.7,f<0?0x81442c:c.trim,PLANK);
  for(const x of [-97,-80,69,85])tube(x,x+7,17.3,c.rim,c.metal);
  tube(92,101,17.4,c.edge,IRON);
  for(const x of [-27,12])tube(x,x+9,16.9,0xb6986a,CORD);
  slab(b,q,-3,0,38,23,1.4,paper,IVORY,16);
  b.tube(q(-3,0,17),q(-3,0,22),8,red,LACQUER,8,7);
 }
}
function signals(b,p,c){
 // Three rolled signal flags with a portion of the bunting left visible.
 for(let i=0;i<3;i++){
  const q=rotate(p,-69+55*i,0,2+i*6,-.31+i*.227);
  const cloth=[0x445e74,paper,0xae4931][i];
  b.tri(q(0,-8),q(80,11),q(0,45),cloth,CLOTH);
  b.quad(q(6,-5,1),q(19,-2,1),q(19,36,1),q(6,42,1),i===1?c.trim:paper,CLOTH);
  b.tube(q(0,-51,4),q(0,49,4),4.3,0x895735,WOOD,8);
  for(const y of [-15,39])b.tube(q(0,y,4),q(0,y+7,4),5.7,rope,CORD,7);
  b.oval(...q(0,52,4),6,6,6,c.rim,c.metal,8,4);
 }
}

function tally(b,p,c){
 const q=rotate(p,0,0,0,-.07);
 slab(b,q,0,0,203,94,5,c.dark,WOOD);
 for(const f of [-1,1]){
  slab(b,q,93*f,0,15,95,15,c.panel,WOOD);
  slab(b,q,0,43*f,193,10,17,shade(c.panel,1.4),PLANK);
 }
 for(let i=0;i<7;i++){
  const x=(i-3)*24;
  b.tube(q(x,-41,12),q(x,41,12),1.65,c.rim,c.metal,6);
  for(let j=0;j<5;j++){
   const y=-33+j*12+(j>[1,4,2,0,3,1,2][i]?18:0);
   b.tube(q(x,y-5,12),q(x,y+5,12),9.6,j===3?red:i%2?0xc09356:paper,WOOD,9,8);
  }
 }
}
function consignment(b,p,c){
 const q=rotate(p,-18,0,0,.085);
 slab(b,q,-33,0,151,85,8,0x604228,WOOD);
 slab(b,q,-33,-1,143,81,5,paper,IVORY,8);
 for(let i=0;i<6;i++){
  const y=29-i*11;
  b.line(q(-92,y,13.5),q(-46+(i*7)%19,y,13.5),.86,ink,IVORY);
  for(let j=0;j<=i%4;j++)b.line(q(-18+5*j,y,13.5),q(-17+5*j,y+6,13.5),.94,red,IVORY);
 }
 const pack=rotate(p,69,5,0,-.117);
 slab(b,pack,0,0,93,67,40,0xb7854f,CLOTH);
 for(const f of [-1,1])b.pipe([pack(28*f,-34),pack(28*f,-34,42),pack(28*f,34,42),pack(28*f,34)],2.8,rope,CORD,6);
 b.pipe([pack(-47,0),pack(-47,0,42),pack(47,0,42),pack(47,0)],2.7,rope,CORD,6);
 slab(b,pack,1,1,37,21,1.5,paper,IVORY,43);
 b.tube(pack(3,2,45),pack(3,2,47),8.7,red,LACQUER,8);
}

function tackle(b,p,c){
 const pts=[];
 for(let i=0;i<=144;i++){
  const a=i*TAU/24;
  pts.push(p(-39+(31+i*.32)*Math.cos(a),(18+i*.19)*Math.sin(a),5.1+i*.044));
 }
 b.pipe(pts,5.14,rope,CORD,5);
 const block=rotate(p,74,1,0,-.53);
 b.tube(block(0,0,4),block(0,0,22),31,c.edge,WOOD,15);
 b.tube(block(0,0,21),block(0,0,24),24,c.bolt,IRON,15);
 b.tube(block(0,0,24),block(0,0,29),8,c.rim,c.metal,10);
 ring(b,block,0,40,15,12,4,c.rim,IRON,15);
 b.pipe([block(26,-46,11),block(30,-1,11),block(13,29,11),block(-13,29,11),block(-30,-1,11),p(35,1,12)],4.5,rope,CORD,6);
}
function barb(b,p,c){
 const q=rotate(p,0,0,11,.219);
 b.tube(q(-122),q(36),8,0x764429,PLANK,12,6.7);
 for(let x=-109;x<-62;x+=6)b.tube(q(x),q(x+5.31),9.17,rope,CORD,9);
 b.tube(q(29),q(107),8.33,c.bolt,IRON,10,4.5);
 for(const f of [-1,1]){
  b.tri(q(126,0,3),q(62,27*f,6),q(78,0,8),0x8b9c98,IRON);
  b.tri(q(126,0,3),q(62,27*f,6),q(78,0,-5),0x535958,IRON);
  b.line(q(126,0,3),q(62,27*f,6),1.78,0xb5b9b2,SILVER);
 }
 for(const x of [-52,25])b.arc(q(x),[0,13,0],[0,0,13],0,TAU,3.45,c.rim,c.metal,15);
}

function valves(b,p,c){
 const pair=c.f==='twin';
 for(const x of pair?[-53,53]:[0]){
  b.pipe([p(x-44,-44),p(x-44,7,17),p(x+44,7,17),p(x+44,-44)],8.7,c.rim,c.metal,9);
  b.tube(p(x,7,4),p(x,7,33),13,c.bolt,IRON,10,8);
  const wheel=rotate(p,x,7,33,0),r=pair?32:42;
  ring(b,wheel,0,0,0,r,4.71,red,LACQUER);
  for(let i=0;i<5;i++){
   const a=TAU*i/5;
   b.line(wheel(0),wheel(r*Math.cos(a),r*Math.sin(a)),3.79,red,LACQUER);
  }
  b.tube(wheel(0),wheel(0,0,7),10,c.rim,c.metal,6);
 }
}
function bearing(b,p,c){
 const q=rotate(p,0,0,0,.078);
 slab(b,q,0,0,174,86,18,c.trim,IRON);
 for(const f of [-1,1]){
  const x=f*68;
  for(let j=0;j<4;j++)slab(b,q,x,26-j*17,23,5,2,c.accent,c.rail,18);
 }
 b.tube(q(0,0,18),q(0,0,28),42,c.bolt,IRON,16);
 for(let i=0;i<3;i++){
  const a=i*TAU/3+.2;
  b.arc(q(0,0,49),[43*Math.cos(a),6*i,43*Math.sin(a)],[0,36,6],0,TAU,3.24,
   i===1?c.accent:c.rim,i===1?c.rail:c.metal,28);
 }
 b.oval(...q(0,0,47),17,17,17,c.vector?0x4ec0cd:0xa77843,c.vector?BIOLUM:GOLD,16,7);
}
function living(b,p,c){
 for(let j=-4;j<=4;j++){
  const x=23*j;
  const root=p(x,-47,0),crown=p(x*.86,5,36-3*Math.abs(j)),tip=p(x*.72,38,10);
  b.tube(root,crown,8.84,c.trim,LACQUER,8,5.72);
  b.tube(crown,tip,5.72,shade(c.rim,.74),LACQUER,8,2.64);
  b.oval(...tip,5,5,5,c.accent,BIOLUM,7,4);
 }
 b.oval(...p(0,-9,38),22,16,22,0x5db8a6,GLASS,16,8);
 ring(b,p,0,-9,35,24,2.18,c.accent,BIOLUM);
}

function nacre(b,p,c){
 // An open shell and a pearl in the starboard cradle.
 const hinge=p(0,-37,4);
 const rim=i=>{
  const a=i*Math.PI/14;
  return p(103*Math.cos(a),-19+64*Math.sin(a),11+19*Math.sin(a));
 };
 for(let i=0;i<14;i++){
  b.tri(hinge,rim(i),rim(i+1),c.trim,LACQUER,c.rim,c.rim);
  if(i%2===0)b.tube(hinge,rim(i),1.2,c.rim,LACQUER,5,3);
 }
 b.oval(...p(0,-14,21),20,20,20,0xcbe1bf,GLASS,12,6);
 ring(b,p,0,-14,17,22,1.66,c.accent,BIOLUM,16);
}
function rectifier(b,p,c){
 slab(b,p,0,0,182,82,9,c.trim,IRON);
 for(const x of [-54,0,54]){
  const pole=(v,h)=>p(x,v,h);
  b.tube(pole(-32,26),pole(32,26),16,0x55acb8,BIOLUM,9);
  for(const f of [-1,1]){
   slab(b,p,x,f*28,41,13,21,c.bolt,IRON,9);
   b.tube(pole(f*25,26),pole(f*37,26),21,c.rim,SILVER,9,17);
  }
 }
}
const keepsakes={
 kite:[],swift:[dispatch,signals],freight:[tally,consignment],
 winch:[tackle,barb],paddle:[valves,bearing],twin:[valves],
 screw:[null,valves],living:[living,nacre],vector:[rectifier,bearing]
};
// Make room behind the brass rail, leaving the working edge clear. Scale
// the completed tool so tube radii and turned parts stay in proportion.
function rearTray(b,side,c,draw){
 const p=point(side),u=side*34;
 slab(b,p,u,104,190,87,9,c.edge,c.grip,-14);
 slab(b,p,u,145,190,6,10,c.rim,c.metal,-5);
 for(const dx of [-78,78])slab(b,p,u+dx,84,10,74,12,c.panel,c.surface,-22);
 const first=b.p.length,center=p(u,104,-5);
 draw(b,rotate(p,u,104,-5,0),c);
 for(let i=first;i<b.p.length;i++){
  const m=center[i%3];
  b.p[i]=m+(b.p[i]-m)*.67;
 }
}

// The twin shaft's valve pair stays on the left. Keep both ends of the
// telescope on screen at 1280 without moving the central dial rack.
function mounts(layout){
 const side=layout.family==='twin'?1:-1;
 return {spy:rotate(point(side),-side*32,0,0,side>0?Math.PI:0),
  book:rotate(point(-side),side*26,0,0,0)};
}
export function deskTools(layout){
 const {spy,book}=mounts(layout),chart=layout.family==='kite';
 return {spy:[...spy(0,0,23),226,74],
  book:[...book(chart?-8:0,0,chart?6:11),chart?208:188,76]};
}
export function makeCounter(layout,c){
 const b=new Forge('desk'+layout.frame);
 worktop(b,c);
 const {spy,book}=mounts(layout);
 spyglass(b,spy,c);
 if(layout.family==='kite')seaChart(b,book,c);
 else journal(b,book,c);
 for(const [i,draw] of keepsakes[layout.family].entries())if(draw)rearTray(b,i?1:-1,c,draw);
 return b;
}
