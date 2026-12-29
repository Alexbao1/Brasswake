// Large landmarks share the survey material and the same streamer as the
// banks beneath them. Local X is the direction of the missing span, so the
// long axis of the machinery points exactly where the chart says it does.
import * as T from 'three';
import {causeways,relayRock,zeroPoint,onDyke} from '../game/world/meridian.js';
import {mainlandRange} from '../game/world/coasts.js';
import {Forge,shade,GOLD,IRON,STONE,CLOTH,WOOD} from './forge.js';
import {followLight} from './coastStone.js';

const tau=Math.PI*2;
const brass=0xdca957,bronze=0x9d682e,copper=0x488079,ink=0x263239,
 stone=0x8e836b,block=0x584e45,salt=0xe2d3ad,rust=0x934c32;
function finished(b,site,yaw,material,key){
 const g=b.geometry();
 g.setAttribute('chalk',new T.BufferAttribute(Float32Array.from(b.k,
  k=>k===GOLD?-5:k===IRON?-6:k===CLOTH?-7:-4),1));
 g.deleteAttribute('kind');g.deleteAttribute('uv');
 const m=new T.Mesh(g,material);
 m.position.set(site.x,0,site.z);m.rotation.y=-yaw;
 m.name='Meridian '+key;m.renderOrder=-4;
 followLight(m);
 return m;
}

// Fill the dry side of a low bank up to the exact summit vertices. The
// normal mountain curtain alone would leave an empty pool on the inside.
function pavement(b,sections,site,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const land=sections.map(q=>{
  const [x,y,z]=q.points[5],u=x-site.x,v=z-site.z;
  return [u*c+v*s,y,v*c-u*s];
 });
 const outline=land.map(p=>new T.Vector2(p[0],p[2]));
 for(const [i,j,k] of T.ShapeUtils.triangulateShape(outline,[]))
  b.tri(land[i],land[k],land[j],shade(stone,b.R(.74,.91)),STONE);
}
function ring(b,x,y,z,r,band,col,n=12){
 b.cyl(x,y,z,r,band,col,GOLD,n);
}

// The same replaceable, double-lug bell hangs from every shore. The gap
// under the crown and the striking weight are visible from a boat below.
function bell(b,x,y,z,r){
 const tiers=[[0,1],[.13,.99],[.21,.85],[.5,.69],[1.14,.6],[1.31,.49],[1.43,.22]];
 for(let i=1;i<tiers.length;i++){
  const [a,u]=tiers[i-1],[h,v]=tiers[i];
  b.cyl(x,y+(a+h)*r*.5,z,u*r,(h-a)*r,i===1||i===4?brass:bronze,GOLD,18,v*r,false);
 }
 b.cyl(x,y+.055*r,z,.94*r,r*.07,ink,IRON,16);
 b.cyl(x,y+.58*r,z,.092*r,r*1.97,ink,IRON,9);
 b.oval(x,y-.37*r,z,.21*r,.28*r,.21*r,brass,GOLD,9,5);
 for(const f of [-1,1])b.arc([x,y+1.42*r,z+f*.16*r],[.16*r,0,0],[0,.29*r,0],0,Math.PI,.07*r,copper,GOLD,9,6);
}
function frame(b,x,y,z,k){
 const post=(u,v,w)=>[x+k*u,y+k*v,z+k*w];
 for(const s of [-1,1]){
  const foot=post(0,0,s*42),neck=post(0,121,s*34);
  b.tube(foot,neck,13*k,stone,STONE,8,7*k);
  b.tube(post(0,10,s*42),post(0,19,s*41),14*k,block,STONE,8,14*k);
  b.tube(post(0,84,s*36),post(0,88,s*36),10*k,brass,GOLD,8);
  for(let j=1;j<6;j++){
   const h=20+j*14;
   b.tube(post(0,h,s*(42-h*.066)),post(0,h+1.45,s*(42-h*.066)),(13.75-h*.048)*k,
    j===3?copper:block,STONE,8);
  }
  for(const t of [-1,1]){
   b.tube(post(t*24,0,s*49),post(t*5,70,s*37),5*k,block,STONE,5,3*k);
   b.line(post(t*12,65,s*39),post(t*2,137,s*34),.79*k,brass,GOLD);
  }
 }
 b.box(x,y+120*k,z,18*k,9*k,102*k,ink,IRON);
 b.box(x,y+127*k,z,21*k,5*k,111*k,copper,GOLD);
 for(let j=-4;j<=4;j++){
  b.tube(post(-10,120,j*10),post(10,120,j*10),1.55*k,brass,GOLD,7);
 }
 for(const s of [-1,1]){
  b.tube(post(0,128,s*35),post(0,149,s*35),4*k,brass,GOLD,7,.55*k);
  b.line(post(0,128,s*42),post(0,139,0),3*k,ink,IRON);
 }
 b.cyl(x,y+111*k,z,1.99*k,17*k,ink,IRON,8);
 bell(b,x,y+70*k,z,21*k);
}
function relay(material){
 const b=new Forge('tidal-relay'),d=causeways[0];
 // Bedrock is the existing reef, not an additional buoy or collision disc.
 b.cyl(0,26,0,53,86,block,STONE,12,42);
 for(let j=0;j<12;j++){
  const a=tau*j/12;
  b.tube([54*Math.cos(a),-6,54*Math.sin(a)],[42*Math.cos(a),56,42*Math.sin(a)],7,stone,STONE,5,4);
 }
 ring(b,0,56,0,47,4,copper);
 ring(b,0,65,0,45,2,brass);
 b.cyl(0,70,0,57,6,stone,STONE,12);
 frame(b,0,72,0,1.04);
 return finished(b,relayRock,Math.atan2(d.uz,d.ux)+Math.PI/2,material,'relay');
}

// Stream independently of the low rock's 3 km LOD. A high bell frame
// remains the first silhouette in the south-east on a clear morning.
export function relayStream(parent,surface){
 let mesh;
 return (p,weather,deadline)=>{
  const reach=mainlandRange(weather),d=Math.hypot(p.x-relayRock.x,p.z-relayRock.z);
  if(d>reach+relayRock.r){
   if(mesh&&d>reach+1800){mesh.removeFromParent();mesh.geometry.dispose();mesh=null}
   if(mesh)mesh.visible=false;
   return true;
  }
  if(!mesh){
   if(performance.now()>=deadline)return false;
   mesh=relay(surface());parent.add(mesh);
  }
  mesh.visible=true;
  mesh.material.uniforms.observerXZ.value.set(p.x,p.z);
  mesh.material.uniforms.reach.value=reach;
  return true;
 };
}

function sailYard(b){
 // Paired spars and translucent-coloured drying cloth. Triangular scraps
 // hang from the windward frames where there is no room to spread a sail.
 for(const [i,x] of [-121,-46,62].entries()){
  const y=[137,185,126][i],z=[-62,-101,-71][i];
  b.cyl(x,y*.5,z,3.3,y,ink,WOOD,8,1.55);
  b.line([x-6,y-5,z-20],[x+4,27,z+95],2.1,bronze,WOOD);
  b.line([x,y-5,z],[x-6,y-5,z-20],1.4,ink,IRON);
  b.line([x,32,z],[x+4,27,z+95],1.7,bronze,WOOD);
  b.sag([x,y-1,z],[x+32,15,z-99],8,.7,ink);
  b.sag([x,y-1,z],[x-45,15,z+60],4,.8,ink);
  const cloth=(u,t)=>[x-5+10*u+12*Math.sin(u*Math.PI)*Math.sin(t*2.5),
   y-9-u*(y-45)-t*11*u,z-15+91*u*t];
  for(let a=0;a<7;a++)for(let j=0;j<5;j++){
   const s=a/7,t=j/5;
   const color=(j===0||a===5)?0xa74328:i===1?0xffda7a:0xdbceb0;
   if(!a)b.tri(cloth(0,0),cloth(1/7,t),cloth(1/7,t+.2),color,CLOTH);
   else b.quad(cloth(s,t),cloth(s+1/7,t),cloth(s+1/7,t+.2),cloth(s,t+.2),color,CLOTH);
  }
  b.line([x-6,y-9,z-15],[x+5,36,z-15],1.1,brass,WOOD);
  b.line([x+5,36,z-15],[x+5,25,z+76],1.1,brass,WOOD);
 }
}
function steamYard(b){
 // A stepped flue, clamped expansion joints and the exposed wheel of the
 // winding engine. The rail runs into the surviving part of the roadway.
 b.box(-62,27,0,113,52,144,block,STONE);
 for(let j=0;j<3;j++){
  const x=-90+j*34,z=-47+j*42,h=[149,205,117][j];
  b.cyl(x,h/2,z,17,h,rust,STONE,12,10);
  for(let i=0;i<6;i++)ring(b,x,h*(.46+.1*i),z,15-i*.7,i===5?9:2.7,i%2?ink:brass);
  b.cyl(x,h,z,13,10,ink,IRON,12);
  b.pipe([[x,78,z],[x-24,78,z],[x-30,67,z],[x-30,45,z]],3.5,copper,GOLD,7);
 }
 for(const t of [-1,1]){
  b.box(-69,56,t*70,134,7,14,ink,IRON);
  b.cyl(-59,73,t*78,6,61,bronze,IRON,8);
  b.arc([-59,95,t*85],[38,0,0],[0,38,0],0,tau,4.3,brass,GOLD,26,6);
  for(let j=0;j<12;j++){
   const a=tau*j/12;b.line([-59,95,t*85],[-59+38*Math.cos(a),95+38*Math.sin(a),t*85],1.52,ink,IRON);
  }
  b.tube([-59,95,t*74],[-59,95,t*90],6,copper,GOLD,10);
 }
}
function skyYard(b){
 // Sparse paired catcher towers, visibly open between the two tracks.
 for(const t of [-1,1]){
  const a=[-101,205,t*114],u=[-155,17,t*71],v=[-29,17,t*69];
  b.tube(u,a,6.3,ink,IRON,6,3.6);b.tube(v,a,6.5,copper,IRON,6,2.7);
  for(let j=0;j<7;j++){
   const edge=(p,k)=>p.map((q,i)=>q+(a[i]-q)*k/7);
   b.line(edge(u,j),edge(v,j+1),1.5,bronze,IRON);
   b.line(edge(v,j),edge(u,j+1),1.5,ink,IRON);
  }
  b.line(a,[-101,17,t*170],1.4,ink);
  b.tube([-90,174,t*105],[-132,233,t*125],6,brass,GOLD,8,1);
  for(let j=0;j<6;j++)b.tube([-101-9*j,205-j*2,t*114],[-110-9*j,203-j*2,t*114],
   8-j,j%2?0xe2914b:salt,CLOTH,8,7-j,false);
 }
 b.sag([-101,205,-114],[-101,205,114],52,1.35,bronze,IRON);
 b.sag([-101,184,-109],[-101,184,109],54,1,ink);
 for(const t of [-1,1])b.tube([-109,184,t*109],[-92,184,t*109],3,copper,GOLD,8);
 for(let i=-3;i<=3;i++)b.line([-101,153+i*i*3.25,i*28.5],[-101,130+i*i*3.4,i*27.25],.72,brass);
}
function tideYard(b){
 // Bleached horn-like resonators carry sound into the sheltered channel.
 for(let j=0;j<6;j++)for(const t of [-1,1]){
  const x=-194+j*36,h=81+63*Math.sin((j+1)*.48);
  const at=a=>[x+31*(1-Math.cos(a)),11+h*Math.sin(a),t*(36+59*Math.cos(a))];
  for(let k=0;k<9;k++)b.tube(at(k*.15),at((k+1)*.15),9-.82*k,
   k===2||k===7?copper:salt,k===2?GOLD:STONE,7,9-.82*(k+1));
  b.sag(at(1.35),[x+6,h*.48,t*8],13,.9,0x755735);
  b.cyl(x+6,h*.31,t*8,1,h*.6,ink,WOOD,6);
  if(j<5){
   const p=at(.45),dy=(81+63*Math.sin((j+2)*.48)-h)*Math.sin(.45);
   b.sag(p,[p[0]+36,p[1]+dy,p[2]],13,1.9,0x3b665f);
   for(const t of [.25,.5,.75])b.oval(p[0]+t*36,p[1]+dy*t-52*t*(1-t)-3.8,p[2],2,5.7,2.4,0x8dcbbe,CLOTH,6,4);
  }
 }
}

const yards={sail:sailYard,forge:steamYard,sky:skyYard,whale:tideYard};
function bridge(b,{road,span}){
 const length=span.b-span.a,w=road.width,terminal=span===road.spans.at(-1);
 const n=Math.max(3,Math.floor(length/185)),step=(length-220)/n;
 // Basalt keystones record the direction even when all the iron has gone.
 // Leave the whole cross-channel free at each break.
 for(let j=0;j<n;j++){
  const x=-length+110+(j+.5)*step,y=17+2.3*Math.sin(j*2.02);
  b.box(x,y*.5,0,step-.88,y,w*.71,shade(block,b.R(.9,1.22)),STONE);
  for(const t of [-1,1]){
   b.box(x,y+1,t*w*.29,step-1,2,4.1,brass,GOLD);
   if(terminal&&x> -206||b.R(0,1)<.21)continue;
   const z=t*w*.43;
   const high=b.R(26,52),u=x-step*.23;
   b.box(u,high*.5,z,16,high,18,stone,STONE);
   b.box(u,high,z,20,4,21,copper,IRON);
   if(j%4!==1){
    b.box(u,high*.87,z,19,3,21,brass,GOLD);
    b.tube([u,high,z],[u+29,high-3,z],2.6,bronze,IRON,6);
   }
  }
 }
 if(!terminal)return;
 b.box(-23,11,0,452,22,240,stone,STONE);
 b.box(-25,23,0,418,4,227,block,STONE);
 b.box(54,28,0,190,7,158,copper,IRON);
 for(const t of [-1,1]){
  b.box(122,23,t*85,151,5,12,brass,GOLD);
  for(let j=0;j<5;j++){
   b.box(156-j*11,22+j*1.7,t*68,11,2.6,14,stone,STONE);
   const height=22-j*2;
   b.box(95,height*.5,t*(122+j*9),28,height,9.1,stone,STONE);
  }
 }
 frame(b,108,30,0,1.03);
 yards[road.id](b);
}
function colonnade(b,x,z,a,r,h){
 const at=(d,y,u=0)=>[x+Math.cos(a)*d-Math.sin(a)*u,y,z+Math.sin(a)*d+Math.cos(a)*u];
 for(const sign of [-1,1]){
  const foot=at(sign*r,0);
  b.cyl(foot[0],h/2,foot[2],11,h,stone,STONE,8,7);
  ring(b,foot[0],h-3,foot[2],11,6,block,8);
  ring(b,foot[0],h-10,foot[2],9,1.8,copper,8);
 }
 const arch=t=>at(r*Math.cos(t),h+r*Math.sin(t));
 const span=b.R(.46,1.8);
 for(let j=0;j<12;j++){
  if(span<1&&Math.abs(j-5.5)<3)continue;
  const s=Math.PI/12;b.tube(arch(j*s),arch((j+1)*s),6.2,j===6?brass:stone,STONE,6);
 }
}
function ward(b,bank){
 // Broken galleries follow the crown of the outer breakwater. The raised
 // mouths are dry land; navigable streets are the water between wards.
 const w=bank.ward,n=w.points.length/2;
 for(let j=1;j<n-1;j++){
  const a=w.points[j],p=w.points[2*n-1-j];
  const x=(a.x+p.x)*.5-w.seat.x,z=(a.z+p.z)*.5-w.seat.z;
  const angle=Math.atan2(a.z-p.z,a.x-p.x)+Math.PI/2;
  const h=b.R(45,116);
  colonnade(b,x,z,angle,52,h);
  for(let k=-2;k<=2;k++){
   const d=k*53,off=b.R(-32,32),length=b.R(26,91);
   const t=x+d*Math.cos(angle)-off*Math.sin(angle);
   const u=z+d*Math.sin(angle)+off*Math.cos(angle);
   b.box(t,length*.5,u,28,length,41,shade(block,b.R(.83,1.55)),STONE,angle);
  }
 }
}
function dial(b){
 // A gnomon, a fractured meridian arc and a tilted equatorial hoop, open
 // to the sky. There is no painted clock face or luminous quest marker.
 for(let i=0;i<4;i++){
  const r=432-i*55;
  b.cyl(0,22+i*15,0,r,30,i%2?block:stone,STONE,32,r-15);
  ring(b,0,34+i*15,0,r-11,3,copper,32);
 }
 for(let j=0;j<22;j++){
  const a=tau*j/22,h=j%5===2?b.R(28,52):b.R(81,158);
  const x=531*Math.cos(a),z=531*Math.sin(a);
  b.cyl(x,h*.5,z,20,h,stone,STONE,8,14);
  b.cyl(x,h,z,19,12,block,STONE,8);
  if(j%5!==2)ring(b,x,h-16,z,16,2.8,brass,8);
  if(j%3===1)colonnade(b,454*Math.cos(a),454*Math.sin(a),a+Math.PI/2,44,h*.7);
 }
 for(let i=0;i<4;i++){
  const d=causeways[i];
  const a=-d.ux,s=-d.uz;
  b.tube([178*a,59,178*s],[133*a,248,133*s],34,block,STONE,8,20);
  b.tube([133*a,243,133*s],[118*a,283,118*s],25,copper,GOLD,8,5);
  b.tube([206*a,67,206*s],[351*a,54,351*s],4.5,brass,GOLD,6);
 }
 b.cyl(0,159,0,54,167,stone,STONE,12,32);
 b.cyl(0,240,0,55,17,ink,IRON,12);
 b.tube([0,220,0],[0,407,22],18,brass,GOLD,8,2);
 const arc=(a,r)=>[r*Math.cos(a),266+r*Math.sin(a),0];
 for(let j=0;j<64;j++){
  const a=tau*j/64,t=tau/64;
  if(j>=6&&j<=13||j===37)continue;
  const p=arc(a,185),q=arc(a+t,185);
  b.tube(p,q,11.3,j%4?copper:brass,GOLD,8,11.3,false);
  b.tube(arc(a,169),arc(a+t,169),3.5,bronze,GOLD,6,3.5,false);
  if(j%2===0)b.tube(arc(a,162),arc(a,j%8===0?214:200),j%8===0?3.9:2.1,salt,GOLD,6);
 }
 b.arc([0,258,0],[109,-62,0],[0,0,138],-.5,5.44,6,brass,GOLD,56,8);
 b.tube([-212,266,0],[212,266,0],5,bronze,IRON,8);
 for(const t of [-1,1]){
  b.tube([t*210,68,0],[t*195,266,0],14,stone,STONE,8,11);
  b.oval(t*195,266,0,18,18,18,brass,GOLD,12,7);
  b.sag([t*210,263,0],[t*174,93,80],18,1.7,ink);
 }
}

// One mesh per admitted landform. The bank itself owns its lifetime, with
// no material or texture per bell, roof or column.
export function builtShore(bank,profile,material){
 if(!bank.form)return;
 const b=new Forge('meridian-'+bank.name);
 const d=bank.road,yaw=d?Math.atan2(d.uz,d.ux):0;
 const site=d?onDyke(d,bank.span.b):bank.ward?.seat??zeroPoint;
 pavement(b,profile.sections,site,yaw);
 if(d)bridge(b,bank);
 else if(bank.ward)ward(b,bank);
 else dial(b);
 return finished(b,site,yaw,material,bank.name);
}
