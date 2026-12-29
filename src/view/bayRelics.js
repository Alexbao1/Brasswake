import * as T from 'three';
import {Forge,WOOD,IRON,CORD,ROCK,STONE,GOLD,PLANK,CLOTH,LAMP,ROOF} from './forge.js';
import {TAU} from '../math.js';

const bone=0xfff5d6,amber=0xffb311,red=0xab3627,tar=0x252f35,oak=0x825131,
 sea=0x23726c,copper=0xcb8842,sand=0xb6a289,slate=0x485660;
function lamp(b,fine,white){
 const paint=white?0xfffdf2:amber;
 b.cyl(0,-.41,0,1.61,2.38,tar,IRON,16,2.67);
 b.cyl(0,.97,0,2.66,.45,paint,IRON,16,2.42);
 b.cyl(0,1.27,0,2.49,.19,oak,PLANK,16);
 b.cyl(0,3.19,0,1.25,3.72,paint,IRON,12,.72);
 b.cyl(0,3.3,0,1.038,.73,white?sea:tar,IRON,12,.941);
 b.cyl(0,5.17,0,1.62,.29,tar,IRON);
 b.cyl(0,6.14,0,.84,1.69,white?0xd5faff:0xff8f16,LAMP,12);
 b.cyl(0,7.71,0,1.61,1.52,paint,ROOF,white?12:4,white?.29:1.13);
 if(white)b.oval(0,8.65,0,.351,.43,.351,paint,IRON);
 else b.box(0,8.64,0,1.99,.45,1.99,paint,IRON);
 if(fine){
  for(let i=0;i<8;i++){
   const a=i*TAU/8,c=Math.cos(a),s=Math.sin(a);
   b.cyl(c,6.14,s,.069,1.68,tar,IRON,6);
   b.cyl(2.21*c,1.74,2.21*s,.074,.79,tar,IRON,6);
   b.sag([2.21*c,2.11,2.21*s],[2.21*Math.cos(a+TAU/8),2.11,2.21*Math.sin(a+TAU/8)],.162,.044,copper,CORD,5);
  }
  for(const y of [.41,1.13,5.28,6.92])b.arc([0,y,0],[y<2?2.55:1.26,0,0],[0,0,y<2?2.55:1.26],0,TAU,.081,copper,GOLD,20);
 }
}
function piers(b,fine){
 for(const [x,h] of [[65,17],[135,26]]){
  b.cyl(x,-1,0,3.12,7,slate,STONE,8,2.61);
  b.cyl(x,h/2+1,0,2.32,h-2,sand,STONE,8,1.57);
  for(const y of [2.54,h-.43])b.cyl(x,y,0,y<4?2.69:2.23,.83,sea,IRON,8);
  b.box(x,h+.42,0,3.45,.87,4.42,bone,STONE);
  for(const d of [-1,1])b.box(x,h+1.39,d*1.64,1.38,1.12,.66,tar,IRON);
  if(fine){
   for(let i=3;i<h-1;i++)b.box(x-2.36+.75*(i-2)/(h-2),i,0,.29,.139,i%5?.87:1.74,tar,IRON);
   for(const d of [-1,1])b.line([x-1.88,2,d*1.09],[x-1.24,h,d*.84],.14,copper,GOLD);
  }
 }
}
function sails(b,salt,fine){
 const width=salt?5.36:3.88;
 for(const f of [-1,1]){
  b.cyl(f*width,2.37,0,.21,10.2,oak,WOOD);
  b.line([f*width,6.81,0],[f*width,1.19,2.08],.066,tar);
  b.line([f*width,6.81,0],[f*width,1.19,-2.08],.066,tar);
  b.box(f*width,1,0,.58,.51,4.51,oak,WOOD);
  b.cyl(f*width,7.53,0,.29,.27,copper,GOLD);
 }
 b.line([-width,7,0],[width,7,0],.143,tar,IRON);
 const n=fine?24:8;
 for(const f of [-1,1]){
  const panel=(i,t)=>{
   const a=i/n,s=Math.sin(a*Math.PI);
   const x=f*(.14+(width-.37)*a);
   const high=6.92-(salt?4.16*(1-a):s*.82);
   const low=salt?1.43:1.88+1.47*a+.19*Math.sin(15*a);
   return [x,low+t*(high-low),s*(.47+.41*Math.sin(t*Math.PI))+.105*Math.sin(a*19)*(1-t)];
  };
  for(let j=0;j<n;j++){
   for(let t=0;t<2;t++)b.quad(panel(j,t/2),panel(j+1,t/2),panel(j+1,(t+1)/2),panel(j,(t+1)/2),
    salt?bone:j%4===1?0xb8d5d0:0xf4fff8,CLOTH);
   b.line(panel(j,0),panel(j+1,0),.08,salt?sea:copper,GOLD);
  }
  if(!salt)for(let i=1;i<6;i++){
   const u=panel(i*n/6,1);
   b.line(u,[u[0],7,0],.05,oak);
  }
 }
 if(salt)for(let j=-1;j<=1;j++){
  b.box(j*3.67,.64,0,3.58,.73,4.28,oak,WOOD);
  b.box(j*3.67,1.03,0,3.27,.09,3.95,0xaddacb,STONE);
  b.oval(j*3.67,1.1,-1.23,1.43,.64,.74,bone,STONE);
 }
}
function span(b,fine){
 for(const f of [-1,1]){
  b.box(f*8,-.47,0,3.54,6.68,4.43,slate,STONE);
  b.box(f*8,2.75,0,3.93,.48,4.63,sand,STONE);
  const arch=(t,h)=>[8*t,3.21-4.54*(1-t*t)+h,1.69*f];
  const n=fine?20:8;
  for(let i=0;i<n;i++){
   const a=2*i/n-1,c=2*(i+1)/n-1;
   for(const h of [0,1.57])b.line(arch(a,h),arch(c,h),.221,tar,IRON);
   b.line(arch(a,i%2*1.57),arch(c,(1-i%2)*1.57),.125,copper,IRON);
   if(fine&&i%2===0)b.line(arch(a,0),arch(a,1.57),.11,sea,IRON);
  }
 }
 for(let x=-7;x<=7;x++)b.box(x,3.21-4.54*(1-x*x/64),0,.78,.18,3.87,oak,PLANK);
}

function landmark(b,kind,fine){
 if(kind==='belfry'){
  b.cyl(0,1,0,4.4,10,slate,STONE,8,3.27);
  b.cyl(0,6.2,0,3.66,.57,sand,STONE,8);
  for(const x of [-2.13,2.13])for(const z of [-2.13,2.13]){
   b.box(x,9.42,z,.71,6,.71,sea,IRON);
   b.box(x,11.97,z,1.04,.58,1.04,copper,GOLD);
  }
  b.box(0,12.44,0,6.19,.55,6.19,oak,WOOD);
  b.cyl(0,14.99,0,4.48,4.73,sea,ROOF,8,.25);
  b.cyl(0,11.67,0,.21,1.37,tar,IRON);
  b.cyl(0,9.63,0,1.68,3.38,copper,GOLD,16,.81);
  b.cyl(0,7.96,0,1.94,.36,copper,GOLD,16);
  b.oval(0,7.61,0,.41,.48,.41,tar,IRON);
  if(fine)for(let i=0;i<16;i++){
   const a=i*TAU/16;
   b.box(3.59*Math.cos(a),4.39,3.59*Math.sin(a),.19,i%4?.76:1.88,.23,bone,STONE,a);
  }
 }else if(kind==='station'){
  for(let x=-6;x<=6;x+=3)for(const f of [-1,1])b.cyl(x,-.53,2*f,.24,7.53,oak,WOOD);
  const count=fine?32:9;
  for(let i=0;i<count;i++)b.box(-6.5+13*(i+.5)/count,2,0,12.7/count,.39,4.68,i%2?oak:0x9a6744,PLANK);
  b.box(-2,3.39,0,5.94,2.42,3.39,sea,WOOD);
  for(const f of [-1,1]){
   b.quad([-5.55,4.54,f*2.19],[1.52,4.54,f*2.19],[1.52,5.97,0],[-5.55,5.97,0],red,ROOF);
   b.tri([-2+f*2.97,4.59,1.69],[-2+f*2.97,4.59,-1.69],[-2+f*2.97,5.97,0],oak,WOOD);
   b.box(-2,3.59,1.73*f,3.79,.78,.13,tar,IRON);
   if(fine)for(let x=-4;x<=0;x++)b.box(x,3.59,1.82*f,.12,.91,.12,bone,WOOD);
  }
  b.cyl(5,4.37,0,.137,4.69,oak,WOOD);
  b.box(5,5.72,0,.19,1.24,2.46,red,WOOD);
  b.box(5,5.72,0,.22,.34,1.41,bone,WOOD);
 }else if(kind==='dome'){
  b.cyl(0,-.71,0,4.83,6.48,slate,STONE,16,4.53);
  b.cyl(0,2.5,0,4.78,.46,copper,GOLD,16);
  for(let j=0;j<8;j++){
   const a=j*TAU/8,c=Math.cos(a),s=Math.sin(a);
   b.arc([0,2.71,0],[c*4.43,0,s*4.43],[0,5.36,0],0,Math.PI/2,.146,sea,IRON,fine?12:5);
  }
  b.arc([0,5.39,0],[3.87,0,0],[0,0,3.87],0,TAU,.147,copper,GOLD,32);
  b.cyl(0,3.56,0,.51,2.13,oak,WOOD);
  b.tube([-1.47,3.26,-.56],[3.11,7.47,1.27],.32,copper,GOLD,12,.83);
  b.tube([3.11,7.47,1.27],[3.28,7.63,1.34],.84,tar,IRON);
 }else if(kind==='wreck'){
  for(const f of [-1,1]){
   const p=(i,y)=>[i*1.16,y+.37*i,f*(2.52-.043*i*i)+.13*y];
   for(let i=-7;i<7;i++){
    b.quad(p(i,-3),p(i+1,-3),p(i+1,1),p(i,1),i%3?red:0x863323,WOOD);
    b.line(p(i,1),p(i+1,1),.136,copper,WOOD);
    if(fine||i%2===0)b.line(p(i,-2),p(i,1.3+(i%3)*.29),.112,oak,WOOD);
   }
  }
  for(const i of [-7,7]){
   const end=(f,y)=>[i*1.16,y+.37*i,f*(2.52-.043*i*i)+.13*y];
   b.quad(end(-1,-3),end(1,-3),end(1,1),end(-1,1),red,WOOD);
  }
  b.box(0,-1.4,0,12,.37,3.24,tar,PLANK);
  b.tube([0,-2,0],[4,10,-2.42],.39,oak,WOOD,9,.18);
  b.line([3.42,8.26,-2.84],[3.42,8.26,1.99],.141,oak,WOOD);
  b.tri([3.42,8.26,-2.48],[3.42,8.26,1.82],[2.32,4.91,-.29],red,CLOTH);
  b.sag([3.42,8.26,1.92],[7,3.28,1.35],.29,.058,tar);
 }else if(kind==='nets'){
  for(const f of [-1,1]){
   for(const x of [-6,0,6])b.cyl(x,.26,2.32*f,.164,7.53,oak,WOOD);
   for(const x of [-6,0]){
    b.sag([x,3.81,2.32*f],[x+6,3.81,2.32*f],1.09,.093,tar);
    const count=fine?9:5;
    for(let i=1;i<count;i++){
     const u=i/count,v=x+6*u,y=3.81-4.36*u*(1-u);
     b.line([v,y,2.32*f],[v,-1,2.32*f],.044,sea);
     b.oval(v,y-.29,2.32*f,.19,.25,.19,i%3?bone:amber,IRON,6,4);
     if(fine)b.line([v,y-.43,2.32*f],[v+.66,.08,2.32*f],.031,tar);
    }
   }
   b.box(0,.56,1.42*f,12.72,.59,.81,oak,PLANK);
  }
  for(const x of [-6,0,6])b.box(x,.79,0,.77,.29,4.98,oak,WOOD);
 }else if(kind==='blow'){
  for(let i=0;i<9;i++){
   const a=i*TAU/9;
   b.cyl(2.38*Math.cos(a),-.32,2.38*Math.sin(a),2.39,4.68+2.06*Math.cos(a*4),i%2?slate:tar,ROCK,5,1.32);
  }
  b.cyl(0,.02,0,1.89,2.61,tar,ROCK,8);
 }
}

export function bayRelic(kind,material,fine){
 const root=new T.Group();root.name='bay-'+kind;
 const forge=()=>new Forge(kind,fine?0:2);
 const batch=b=>{const m=b.mesh(material,fine);root.add(m);return m};
 const b=forge(),floating=kind==='white'||kind==='yellow';
 let moving,spray;
 if(floating){
  lamp(b,fine,kind==='white');
  if(kind==='white'){const fixed=forge();piers(fixed,fine);batch(fixed)}
 }else if(kind==='arch')span(b,fine);
 else if(kind==='veil'||kind==='salt')sails(b,kind==='salt',fine);
 else if(kind==='vane'){
  b.cyl(0,3.5,0,2.5,15,bone,STONE,12,1.12);
  b.cyl(0,11.8,0,1.82,1.77,sea,ROOF,10,.1);
  const rotor=forge();
  rotor.cyl(0,0,0,.47,.93,copper,GOLD);
  for(let i=0;i<6;i++){
   const a=i*TAU/6,c=Math.cos(a),s=Math.sin(a);
   const p=(u,v)=>[u*c-v*s,u*s+v*c,.04*v];
   rotor.line(p(0,0),p(4.49,0),.099,oak,WOOD);
   rotor.quad(p(1.02,0),p(4.46,0),p(4.12,1.19),p(1.01,.39),i%2?red:bone,CLOTH);
  }
  b.tube([0,9.9,0],[0,9.9,2.26],.33,tar,IRON);
  moving=batch(rotor);moving.position.set(0,9.9,2.24);
 }else landmark(b,kind,fine);
 const main=batch(b);
 if(kind==='blow'){
  // Launch short slugs and separate droplets from the rock throat.
  // Only this batch moves; the common scene material remains shared.
  const jet=forge(),drops=[];
  for(let i=0;i<(fine?116:46);i++){
   const a=2.4*i,v=.22+.93*jet.R(),r=.057+.139*jet.R();
   const first=jet.p.length/3;
   jet.oval(0,0,0,r,r*(1.18+jet.R()*1.79),r,i%3?0xd4eff5:0x7bb9c8,CLOTH,4,3);
   drops.push({first,last:jet.p.length/3,delay:jet.R()*.88,up:8.4+jet.R()*5.3,dx:v*Math.cos(a),dz:v*Math.sin(a)});
  }
  moving=batch(jet);moving.position.y=1.25;
  const geom=moving.geometry,pos=geom.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  geom.boundingSphere=new T.Sphere(new T.Vector3(0,4,0),8);
  spray=t=>{
   const age=t%8.4;
   moving.visible=age<3.82;
   if(!moving.visible)return;
   for(const d of drops){
    const u=Math.max(0,age-d.delay),rise=u*(d.up-4.905*u);
    for(let i=d.first;i<d.last;i++){
     pos.setXYZ(i,jet.p[i*3]+u*d.dx,jet.p[i*3+1]+Math.max(-3,rise),jet.p[i*3+2]+u*d.dz);
    }
   }
   pos.needsUpdate=true;
  };
 }
 return {root,animate(surface,x,z,h,t){
  if(floating){
   const u=1.78*Math.cos(h),v=1.78*Math.sin(h);
   main.position.y=surface.height(x,z);
   main.rotation.z=Math.atan2(surface.height(x+u,z+v)-surface.height(x-u,z-v),3.56)*.69;
   main.rotation.x=Math.atan2(surface.height(x+v,z-u)-surface.height(x-v,z+u),3.56)*.69;
  }
  if(kind==='vane')moving.rotation.z=t*.74;
  if(spray)spray(t);
 }};
}
