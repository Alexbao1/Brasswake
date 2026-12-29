import {workPaint,isWorkboat} from '../game/workboat.js';
import {TAU,clamp,lerp} from '../math.js';
import {Forge,shade,blend,IRON,GOLD,SILVER,WOOD,PLANK,LACQUER,BIOLUM,CORD} from './forge.js';

// Different joinery, clearances and materials for each station plan. A
// working hull keeps her rubbed timber trim after an engine conversion.
const palettes={
 // frame, panel, rail, rim, rim material
 kite:[0x452719,0x885233,0x244848,0xb78c56,GOLD],
 swift:[0x503325,0x9c6640,0x254455,0xac9160,GOLD],
 freight:[0x4e3420,0x91612d,0x56583c,0xac7942,GOLD],
 winch:[0x30231b,0x745039,0x343f41,0x858779,IRON],
 paddle:[0x352627,0x663d30,0x254349,0xc27c4d,GOLD],
 twin:[0x243139,0x5b4033,0x2a4247,0xc08450,GOLD],
 screw:[0x36221b,0x70371f,0x234548,0xc79a56,GOLD],
 living:[0x183232,0x236362,0x244850,0x82c2a1,LACQUER],
 vector:[0x132033,0x354661,0x173955,0x86bed5,SILVER]
};
export function consoleFinish(ship,layout){
 const f=layout.family,v=ship.v,paint=workPaint(v),work=isWorkboat(v);
 const [edge,stock,strip,rim,metal]=palettes[f];
 const living=f==='living',vector=f==='vector',machine=living||vector;
 const inset=machine?(living?0x69c9a0:0x6cc3e2):paint.trim;
 return {
  f,work,edge,living,vector,machine,rim,metal,
  panel:work?blend(stock,paint.hull,.24):stock,trim:blend(strip,inset,machine?.17:.39),
  dark:living?0x101f23:vector?0x101823:0x211612,bolt:living?0x487e72:0x353633,
  accent:machine?inset:shade(rim,1.37),rail:machine?BIOLUM:metal,
  surface:living?LACQUER:vector?IRON:PLANK,
  grip:living?LACQUER:vector?IRON:WOOD
 };
}

// A chamfered metal or hardwood plate. Z is the front face.
export function plate(b,x,y,z,w,h,depth,cut,col,kind){
 const d=Math.min(cut,w*.47,h*.47),a=w*.5,c=h*.5;
 const points=[[-a,-c+d],[-a+d,-c],[a-d,-c],[a,-c+d],[a,c-d],[a-d,c],[-a+d,c],[-a,c-d]];
 const q=(i,off)=>[x+points[i][0],y+points[i][1],z+off];
 const wall=shade(col,.6);
 for(let i=0;i<8;i++){
  const j=(i+1)%8;
  b.tri([x,y,z],q(i,0),q(j,0),col,kind);
  b.quad(q(i,-depth),q(j,-depth),q(j,0),q(i,0),wall,kind);
 }
}
function rivet(b,x,y,z,r,c){
 const pin=t=>[x+t*r*.56,y+t*r*.265,z+1.45];
 b.tube([x,y,z-.31],[x,y,z+1.24],r,c.rim,c.metal,7,r*.83);
 b.line(pin(-1),pin(1),.36,c.dark,IRON);
}
function surround(b,layout,c){
 const seats=Object.values(layout.stations);
 const end=f=>Math.max(323,...seats.map(([x,,r])=>x*f+r+20));
 const left=-end(-1),right=end(1),count=72;
 const flat=c.vector||c.f==='freight',high=c.f==='paddle'||c.f==='twin';
 const nodes=[];
 for(let i=0;i<=count;i++){
  const x=lerp(left,right,i/count),edge=Math.min(right-x,x-left);
  let top=flat?134:106;
  for(const [cx,cy,r] of seats){
   const d=Math.abs(x-cx),span=r+(c.living?24:16);
   if(d<=span)top=Math.max(top,cy+Math.sqrt(span*span-d*d));
  }
  if(high&&Math.abs(x)<230)top=185;
  nodes.push({x,top:top-12*clamp(1-edge/18),foot:2+18*clamp(1-edge/35)});
 }
 // Plane the hollows between the crowns without cutting into a bezel.
 for(let k=0;k<(flat?5:3);k++){
  const h=nodes.map(n=>n.top);
  for(let i=1;i<count;i++)nodes[i].top=Math.max(h[i],(h[i-1]+h[i]+h[i+1])/3);
 }
 const outline=(n)=>[
  [n.x,n.foot,-28],[n.x,n.foot+4,-12],[n.x,n.foot+10,-9],
  [n.x,n.foot+16,-17],[n.x,n.foot+18,-18],
  [n.x,n.top-23,-18],[n.x,n.top-15,-17],[n.x,n.top-14,-13],
  [n.x,n.top-6,-12],[n.x,n.top-3,-14],[n.x,n.top,-23],[n.x,n.top-5,-44]
 ];
 const strip=[
  [c.edge,c.surface],[c.trim,c.surface],[c.rim,c.metal],[c.dark,IRON],
  [c.panel,c.surface],[c.edge,c.surface],[c.dark,IRON],[c.trim,c.surface],
  [c.rim,c.metal],[shade(c.panel,1.26),c.surface],[c.edge,c.surface]
 ];
 const points=nodes.map(outline);
 for(let i=1;i<=count;i++){
  const a=points[i-1],p=points[i];
  for(const [j,[col,k]] of strip.entries()){
   const tone=j===4&&!c.machine?shade(col,.87+.049*(Math.floor(i/9)%4)):col;
   b.quad(a[j],p[j],p[j+1],a[j+1],tone,k);
  }
  if(i%9===0&&!c.living){
   b.line(p[4],p[5],.74,c.edge,IRON);
   b.line([p[4][0]+1,p[4][1],-17.8],[p[5][0]+1,p[5][1],-17.8],.46,shade(c.panel,1.33),c.surface);
  }
 }
 // Lower moulding and bevels continue around the end grain of both cheeks.
 for(const [i,f] of [[0,-1],[count,1]]){
  const {x,top,foot}=nodes[i],h=top-foot+2,y=(foot+top)/2;
  const color=c.machine?c.trim:shade(c.panel,1.14);
  plate(b,x-f*3,y,-9,16,h,32,6,color,c.grip);
  plate(b,x-f*3,y,-7,8,h-8,3,3,c.trim,c.surface);
  for(const v of [foot+16,top-16]){
   plate(b,x-f*3,v,-6,16,15,3,2,c.bolt,IRON);
   rivet(b,x-f*3,v,-5.8,3.2,c);
  }
  if(c.f==='swift'||c.f==='winch')for(let j=-2;j<=2;j++)
   b.tube([x-8,y+3.4*j,-4],[x+6,y+3.4*j+3,-4],1.64,j%2?0xa58a61:0xc7ab75,CORD,5);
  if(c.machine){
   for(const sign of [-1,1])
    b.line([x-f*3,y,-5],[x-f*3,y+sign*(h*.5-29),-5],1.43,c.accent,BIOLUM);
  }
 }
 plate(b,0,17,-8,591,30,14,10,c.edge,c.surface);
 plate(b,0,17,-7,580,25,2,8,c.trim,IRON);
 for(const x of [-290,290])rivet(b,x,17,-6,2.49,c);
 if(high)for(const f of [-1,1]){
  const x=f*127;
  for(const dx of [-71,71])plate(b,x+dx,164,-14,15,58,8,4,c.rim,c.metal);
  plate(b,x,191,-11,219,48,19,19,c.edge,IRON);
  plate(b,x,192,-8,214,43,5,18,c.rim,c.metal);
  plate(b,x,192,-5,209,40,4,18,c.trim,IRON);
 }
}

function station(b,c,tag,[x,y,r],seats){
 const wheel=tag==='wheel',button=tag.length===1,n=wheel?44:button?24:32;
 let gap=18;
 for(const [cx,cy,rad] of seats)if(cx!==x||cy!==y)gap=Math.min(gap,Math.hypot(x-cx,y-cy)-r-rad);
 const w=clamp(gap*.49,2,button?5.6:7),rim=r+w;
 // Turn a single exposed profile per collar. Nested closed cylinders
 // would upload and shade five or six complete faces behind every dial.
 const profile=[
  [r-.52,0,c.dark,IRON],[r-.2,-1.62,c.dark,IRON],
  [rim-1.84,-1.64,c.trim,c.surface],[rim-.84,-.28,c.rim,c.metal],
  [rim+.21,-1.39,c.rim,c.metal],[rim-.29,-4,c.trim,c.surface]
 ];
 if(wheel||tag==='rose')profile.push([rim+1.27,-5.43,c.accent,c.rail]);
 profile.push([rim+1,-9,wheel?c.panel:c.rim,wheel?c.surface:c.metal],
  [rim+1.65,-15,c.bolt,IRON],[rim+2.6,-17.9,c.dark,IRON,-3]);
 const row=i=>{
  const a=TAU*i/n,cs=Math.cos(a),sn=Math.sin(a);
  return profile.map(([r,z,,,lift=0])=>[x+r*cs,y+r*sn+lift,z]);
 };
 let prev=row(0);
 const center=[x,y,0];
 for(let i=1;i<=n;i++){
  const next=row(i);
  b.tri(center,prev[0],next[0],wheel?c.panel:c.dark,wheel?c.surface:IRON);
  for(let j=1;j<profile.length;j++)
   b.quad(prev[j-1],prev[j],next[j],next[j-1],profile[j][2],profile[j][3]);
  prev=next;
 }
 const steps=wheel?8:button?2:4;
 for(let j=0;j<steps;j++){
  const a=TAU*(j+.5)/steps+(button?.68:0);
  const mark=r+w*.51,px=x+Math.cos(a)*mark,py=y+Math.sin(a)*mark;
  if(w>=3.1)rivet(b,px,py,-1.21,Math.min(2.13,w*.35),c);
 }
}

export function makePedestal(layout,c){
 const b=new Forge('helm'+layout.frame);
 surround(b,layout,c);
 const seats=Object.values(layout.stations);
 for(const [name,seat] of Object.entries(layout.stations))station(b,c,name,seat,seats);
 return b;
}
