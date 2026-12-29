import * as T from 'three';
import { Forge, add, mix, blend, shade, GOLD, WOOD, LAMP, GLASS, IRON, LEAF, STONE, ROOF, SAIL, CORD, ROCK } from './forge.js';
import { TAU, PI, clamp, lerp, rng } from '../math.js';
import { horn, feather, path, facets, pavilion, armillary, G, bone, night, jade, fire, teal, aqua, sun } from './sculpt.js';

const THEMES=[
 [0x486672,0x518d76,0x1f8786,0xec5c4d,0xffda8b,0xd75947],
 [0x49465d,0x824341,0x953929,0xff7f1a,0xffb637,0xd55d21],
 [0x3a4757,0x30597a,0x393e68,0x986bbb,0x63dbf8,0x506aa6],
 [0x2d5958,0x36a876,0x14735b,0xf76778,0xffc570,0x7eb94b],
 [0x474354,0x6e6564,0x873b46,0xb0532a,0xffb552,0x873b46],
 [0x3d4867,0x746aa8,0x283773,0xff9097,0x78e2ff,0xc185be],
 [0x484261,0x50a799,0x3a7181,0xea9373,0xfac973,0xdd4946],
 [0x2b4655,0x267b7d,0x154e66,0x9becc4,0x58fbdc,0x7ce7b7]
];
function floatRock(b,x,y,z,r,h,P,weight=1){
 const R=b.R,n=weight>0?22:11,phase=R(0,TAU),skew=R(-.22,.21);
 let edge;
 for(const [i,a] of [[0,-1],[1,-.49],[2,-.25],[3,-.086],[4,0]]){
  const rim=[];
  for(let j=0;j<n;j++){
   const u=j*TAU/n,d=r*[.018,.43,.81,1,.945][i]*(1+.088*Math.cos(4*u+phase)+R(-.084,.08));
   const dy=h*(a+R(-.026,.019));
   rim.push([x+Math.cos(u)*d+dy*skew,y+dy,z+Math.sin(u)*d]);
  }
  if(edge)for(let j=0;j<n;j++){
   const e=(j+1)%n;
   const col=shade(P[0],R(.58,1.37)),d=i===4?blend(col,P[1],.8):col;
   b.quad(edge[j],edge[e],rim[e],rim[j],shade(col,.52),ROCK,shade(col,.63),d,d);
   if(i===4)b.tri([x,y+r*.021,z],rim[j],rim[e],P[1],LEAF);
  }
  edge=rim;
 }
 for(let j=0;j<n;j++){
  const p=edge[j];
  const rad=R(.061,.18)*r;
  b.cyl(p[0],p[1]-h*.172,p[2],rad*.045,h*R(.37,.88),shade(P[0],R(.6,1.18)),ROCK,5,rad);
  if(weight>0&&j%3===0){
   const q=mix([x,y,z],p,.87);
   b.oval(q[0],q[1],q[2],rad*1.61,rad*.744,rad*1.24,shade(P[1],R(.67,1.14)),LEAF,6,4);
  }
 }
 if(weight>0)for(let j=0;j<9;j++){
  const p=edge[j*3%n],q=mix([x,y,z],p,.81);
  const c=R()>.56?P[3]:P[5],h=R(.105,.386)*r;
  const tr=[q[0],q[1]+h*.65,q[2]];
  b.tube(q,tr,h*.114,night,WOOD,5,h*.041);
  const rnd=rng(5982+j*19+Math.floor(r));
  for(let k=0;k<(weight>0?9:3);k++){
   const p=add(tr,[rnd(-.48,.48)*h,rnd(.03,.53)*h,rnd(-.49,.49)*h]);
   const a=rnd(.185,.47)*h;
   b.tube(add(tr,[0,-.29*h,0]),p,h*.047,night,WOOD,5,h*.012);
   b.oval(...p,a,a*rnd(.42,.84),a*.78,shade(c,rnd(.59,1.41)),LEAF,6,3);
  }
 }
}
function obelisk(b,p,h,r,P,scale=1){
 const [x,y,z]=p,R=b.R,style=R();
 const lower=style<.6?bone:P[2];
 b.cyl(x,y+h*.21,z,r,h*.52,shade(lower,.91),STONE,10,r*.64);
 b.cyl(x,y+h*.41,z,r*.843,.058*h,G,GOLD,10,r*.99);
 b.cyl(x,y+h*.46,z,r*.93,.043*h,P[4],GLASS,10);
 b.cyl(x,y+h*.55,z,r*.91,h*.14,lower,STONE,10,r*.56);
 b.cyl(x,y+h*.684,z,r*.58,h*.164,night,IRON,10);
 b.cyl(x,y+h*.665,z,r*.63,h*.041,P[4],LAMP,10,r*.59);
 b.cyl(x,y+h*.847,z,r*.817,h*.276,P[2],ROOF,10,.087);
 b.cyl(x,y+h*.923,z,.183,h*.362,G,GOLD,5,.058);
 if(scale)for(let j=0;j<6;j++){
  const a=j*PI/3,u=Math.cos(a),w=Math.sin(a);
  const root=[x+u*r,y,z+w*r];
  const top=[x+r*.57*u,y+h*.788,z+r*.57*w];
  const ctrl=[x+u*r*.53,y+h*.722,z+w*r*.53];
  b.pipe(path([root,ctrl,top],9),r*.080,G,GOLD,5);
 }
}
function ringGate(b,p,r,P,detail){
 const side=[r,0,0],up=[0,r,0];
 b.arc(p,side,up,0,TAU,r*.055,P[2],0,mid(detail),8);
 for(const k of [1,-1]){
  b.arc(p,[r*(1+.055*k),0,0],[0,r*(1+.055*k),0],0,TAU,r*.016,G,GOLD,mid(detail),6);
 }
 b.arc(p,[r*.894,0,0],[0,r*.894,0],.27,PI-.27,r*.009,P[4],LAMP,mid(detail)/2,5);
 for(let j=0;j<12;j++){
  const t=j*TAU/12;
  const q=add(p,[r*Math.cos(t),r*Math.sin(t),0]);
  const h=add(p,[1.23*r*Math.cos(t),1.23*r*Math.sin(t),0]);
  b.oval(...q,.085*r,.085*r,.081*r,G,GOLD,9,5);
  b.tube(q,h,.068*r,G,GOLD,6,0);b.oval(q[0],q[1],q[2]+r*.073,r*.049,r*.049,r*.035,P[4],LAMP,9,5);
 }
}
const mid=t=>t?80:40;
function aqueduct(b,p,q,P,steps){
 const at=(t,v)=>add(mix(p,q,t),[0,Math.sin(t*PI)*3.9+v,0]);
 const joints=[];
 for(let j=0;j<=steps;j++){
  const a=at(j/steps,0);
  b.cyl(a[0],a[1]*.46,a[2],1.62,a[1]*1.12,P[0],STONE,8,1.14);
  b.cyl(a[0],a[1]+2.33,a[2],.54,5,G,GOLD,8,.22);
  b.oval(a[0],a[1]+4.89,a[2],.57,.82,.57,P[4],LAMP,7,4);
  joints.push(a);
  if(j){
   const a0=joints[j-1],a1=joints[j];
   b.tube(a0,a1,1.712,P[2],0,10);
   b.line(add(a0,[0,1.62,0]),add(a1,[0,1.62,0]),.25,G,GOLD);
   b.pipe(path([add(a0,[0,-9,0]),add(mix(a0,a1,.24),[0,4,0]),add(mix(a0,a1,.76),[0,4,0]),add(a1,[0,-9,0])],13),.59,G,GOLD,6);
  }
 }
}
function skydrifter(mat,R,P){
 const b=new Forge(),col=P[2];
 const r=R(4,6);
 b.oval(0,0,0,2.39*r,r,r,bone,SAIL,22,14);
 for(let j=0;j<9;j++){
  const t=TAU*j/9;
  const path=[];
  for(let i=0;i<23;i++){
   const a=i*PI/22;
   path.push([r*2.391*Math.cos(a),r*Math.sin(a)*Math.cos(t),r*Math.sin(a)*Math.sin(t)]);
  }
  b.pipe(path,.097,G,GOLD);
 }
 b.arc([0,0,0],[r*2.8,0,0],[0,1.32*r,r*.119],0,TAU,.15,G,GOLD,33);
 b.arc([0,0,0],[r*2.51,0,0],[0,.013,r*1.19],0,TAU,.146,G,GOLD,33);
 b.oval(0,-r*1.46,0,1.14*r,.32*r,.45*r,col,0,12,6);
 b.oval(0,-r*1.31,0,1.11*r,.18*r,.48*r,sun,LAMP,11,5);
 for(const f of [-1,1]){
  b.line([r*1.35,0,f*r*.5],[r*.89,-1.38*r,f*r*.28],.076,night);
  b.line([-r*1.35,0,f*r*.5],[-r*.89,-1.38*r,f*r*.28],.076,night);
  b.tri([-r,0,0],[-r*2.57,r*.54,0],[-r*1.3,-r*.26,r*f*1.46],P[3],SAIL);
 }
 const mesh=b.mesh(mat,false);mesh.receiveShadow=false;return mesh;
}

export function realm(mat,id=0,harbor=true){
 const group=new T.Group(),P=THEMES[id%THEMES.length],b=new Forge(773+id*4),R=b.R,drifters=[],wheels=[],falls=[];
 const island=(x,y,z,r,h,mode,detail=true)=>{
  floatRock(b,x,y,z,r,h,P,detail?1:0);
  if(mode!==0){
   const n=detail?9:3;
   for(let i=0;i<n;i++){
    const a=TAU*i/n,d=r*R(.39,.71);
    obelisk(b,[x+Math.cos(a)*d,y,z+Math.sin(a)*d],r*R(.35,.96),r*R(.077,.135),P,detail?1:0);
   }
   const tall=mode===2?1.78:1.18;
   obelisk(b,[x,y,z],r*tall,r*.191,P);
   if(mode===2){
    const sp=new Forge(),p=[x,y+r*.88,z];
    ringGate(sp,[0,0,0],r*.65,P,detail);
    const mesh=sp.mesh(mat,false);mesh.position.set(...p);
    mesh.rotation.y=R(-.15,.66);group.add(mesh);
    wheels.push({mesh,rate:R(.022,.036)});
   }
  }
  if(y>37&&detail){
   const a=R(-1.19,1.19),f=[x+r*.915*Math.sin(a),y,z+r*.917*Math.cos(a)];
   falls.push({x:f[0],z:f[2],y:y,w:r*.135});
   for(let j=0;j<12;j++){
    const o=R(-r*.076,r*.076);
    const p=add(f,[o,1.26,0]),q=add(f,[o-1,-y-1,8]);
    const col=j%3?0x95e9e7:0x4aafcf;
    b.tube(p,q,r*.015,col,GLASS,5,R(.09,.45));
   }
  }
 };
 if(harbor){
  // High needle cities stand off-axis, with a clear sightline through the entrance.
  const main=[-203,18,-138];
  island(...main,66,46,2);
  island(-47,13,-261,41,42,1);
  island(87,9,-174,54,36,1);
  island(-274,12,29,39,45,1);
  aqueduct(b,[-206,28,-136],[-46,23,-254],P,9);
  aqueduct(b,[-48,23,-254],[87,21,-176],P,7);
  aqueduct(b,[-202,21,-138],[-274,22,32],P,7);
  for(const [x,z,k] of [[-66,-161,1],[99,-82,.87],[-151,-34,1.24],[133,41,1.03],[-227,135,.73]]){
   floatRock(b,x,6,z,17*k,24,P);
   pavilion(b,x,5,z,9.1*k,20.7*k,P[2],bone,9,1);
   const a=[x,25*k,z];
   b.cyl(x,29*k,z,.457,17*k,G,GOLD,9);
   ringGate(b,[x,32*k,z],6.91*k,P,0);facets(b,x,32*k,z,1.89*k,4.3*k,P[4],7,LAMP);
   for(const side of [-1,1]){
    const A=[x+side*8,16,z],C=[x+side*17,10,z+4];
    b.tri(A,C,[x+side*5,3,z],P[3],SAIL);
    b.line(A,C,.107,G,GOLD);
   }
  }
  for(let i=0;i<7;i++){
   const a=i*TAU/7+.2,r=R(427,682);
   island(r*Math.cos(a),R(62,166),r*Math.sin(a),R(28,65),R(39,89),i%3,!!(i%2));
  }
  for(const [x,y,z,r] of [[-199,63,-309,26],[74,107,-361,36],[209,52,-116,25],[-306,106,62,39],[240,111,50,28]]){
   island(x,y,z,r,r*1.307,x>0?1:0);
  }
  if(id===5||id===7)ringGate(b,[27,69,-365],92,P,true);
  if(id===3||id===6)for(let j=0;j<7;j++){
   const a=TAU*j/7,t=R(148,195),x=Math.cos(a)*t,z=Math.sin(a)*t;
   for(let k=0;k<9;k++){
    const u=k*TAU/9;
    b.oval(x+6*Math.cos(u),3,z+6*Math.sin(u),4,7,4,P[3],SAIL,7,5);
   }
   b.oval(x,9,z,4,4,4,P[4],LAMP,8,5);
  }
 }
 // Suspended island silhouettes beyond the playable region are deliberately sparse.
 const d=harbor?1:3.35;
 for(let i=0;i<22;i++){
  const a=i/22*TAU,r=d*R(663,964);
  island(Math.cos(a)*r,d*R(50,172),Math.sin(a)*r,R(10,23)*d,R(24,58)*d,i%5===0?1:0,false);
 }
 for(let i=0;i<(harbor?6:4);i++){
  const mesh=skydrifter(mat,R,P);
  if(!harbor)mesh.scale.setScalar(2.73);
  group.add(mesh);
  drifters.push({mesh,r:d*R(harbor?153:535,harbor?319:776),angle:i*TAU/6-.32,rate:R(.007,.026),y:d*R(39,73)});
 }
 const mesh=b.mesh(mat,false);mesh.receiveShadow=false;group.add(mesh);
 return {mesh:group,drifters,wheels,falls};
}
export function moveRealm(scene,view,t){
 if(!scene)return;
 for(const {mesh,rate} of scene.wheels)mesh.rotation.z=rate*t;
 for(const o of scene.drifters){
  const a=o.angle+t*o.rate;
  o.mesh.position.set(Math.cos(a)*o.r,o.y+Math.sin(t*.34+a)*1.81,Math.sin(a)*o.r);
  o.mesh.rotation.y=-a-PI/2;
 }
 const m=view.effects.mist;
 for(const {x,y,z,w} of scene.falls){
  for(let i=0;i<10;i++){
   const h=(i*.10+t*.31)%1;
   m.put(x-1.31*h,y*(1-h),z+h*8,w*1.04,w*1.8,0,1,[.73,.94,1],.25+h*.4);
   m.put(x+w*.86*Math.cos(i),1.1+h*5,z+7+w*.73*Math.sin(i),w*2,w,0,0,[.72,.91,1],.29*(1-h));
  }
 }
}
