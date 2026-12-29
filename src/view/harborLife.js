import {Group,Object3D,Matrix4} from 'three';
import {harbourBatch} from './harbourBatch.js';
import {PI} from '../math.js';
import {Forge,SAIL,WOOD,GOLD,CLOTH} from './forge.js';
import {ridgeMill} from './ridge.js';
import {dockMachinery} from './harbourWorks.js';
import {workingCraft} from './workingCraft.js';
import {stevedores} from './stevedores.js';

const oak=0x6e4431,tar=0x2b383b,brass=0xb38547;
function millSails(material){
 const b=new Forge('sails');
 for(let i=0;i<4;i++){
  const a=i*PI*.5;
  const p=(r,s)=>[r*Math.cos(a)-s*Math.sin(a),r*Math.sin(a)+s*Math.cos(a),s*.19];
  b.line(p(0,0),p(16,0),.33,tar,WOOD);
  b.line(p(4,3),p(16,3),.17,oak,WOOD);
  for(let j=4;j<=16;j+=2)b.line(p(j,-.71),p(j,3.21),.14,oak,WOOD);
  b.quad(p(4,0),p(15.95,0),p(15.95,3),p(4,3),0xf1cf90,SAIL);
 }
 b.tube([0,0,-4.2],[0,0,1],1.18,brass,GOLD,9);
 return b.mesh(material,true);
}
function kittiwakes(material,land){
 const birds=new Group();
 const b=new Forge(371),feather=0xece9d8;
 // Each hinged wing has one draw across the flock.
 const wings=[-1,1].map(sign=>{
  const w=new Forge(37);
  const points=[[1,.09,0],[.08,.84,sign*2.65],[-1.23,.18,sign*4.7],[-.87,.59,sign*2.2],[-1,.12,0]];
  const [a,c,d,e,f]=sign>0?points:points.reverse();
  w.quad(f,e,c,a,feather,CLOTH);
  w.tri(c,e,d,0x415062,CLOTH);
  return w.geometry();
 });
 b.oval(0,0,0,1.41,.34,.36,feather,CLOTH,7,4);
 b.line([1.02,0,0],[1.87,-.17,0],.109,0xd29b43,GOLD);
 const body=harbourBatch(birds,material,'Gulls',b.geometry(),4,land.r+16);
 const pair=wings.map(g=>harbourBatch(birds,material,'Gull wings',g,4,land.r+16));
 const pose=new Object3D(),rot=new Matrix4(),joint=new Matrix4();
 birds.userData.update=t=>{
  for(let i=0;i<4;i++){
   const a=t*.184+i*.26-.29*land.port;
   const r=77+10*i;
   pose.position.set(Math.cos(a)*r,38+Math.sin(a*2+i)*3.5+i*2,land.r+16+Math.sin(a)*r*.53);
   pose.rotation.set(.18,-Math.atan2(.53*Math.cos(a),-Math.sin(a)),0,'YXZ');
   pose.updateMatrix();body.setMatrixAt(i,pose.matrix);
   const roll=.15+.49*Math.sin(8*t+i*.17)*Math.max(0,Math.cos(a*3+i*.47));
   for(let j=0;j<2;j++)pair[j].setMatrixAt(i,joint.multiplyMatrices(pose.matrix,rot.makeRotationX(j?-roll:roll)));
  }
  for(const o of birds.children)o.instanceMatrix.needsUpdate=true;
 };
 return birds;
}
export function harborLife(root,land,material){
 const blades=millSails(material),birds=kittiwakes(material,land);
 const dock=new Group();
 const work=dockMachinery(dock,land,material),sail=workingCraft(dock,land,material);
 const crew=stevedores(dock,land,material);
 const p=ridgeMill(land);
 blades.position.set(p.x,p.y+20,p.z+9);
 root.add(dock,blades,birds);
 root.userData.animate=(t,visible,ship,quality=1,close=true)=>{
  dock.visible=birds.visible=visible;
  blades.rotation.z=-(t*.45+land.port);
  if(!visible)return;
  const heave=sail(t),lines=work(t,ship,heave);
  birds.userData.update(t);
  const alarm=root.userData.alarm;
  if(alarm&&t-alarm.start>3.12)delete root.userData.alarm;
  crew(t,close||!!root.userData.alarm,quality,lines,ship,root.userData.alarm);
 };
}
