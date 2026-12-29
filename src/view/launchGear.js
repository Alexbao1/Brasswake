import {InstancedMesh,DynamicDrawUsage,Matrix4,Quaternion,Vector3,Color} from 'three';
import {lerp,PI,TAU} from '../math.js';
import {Forge,CORD,GOLD,WOOD,LAMP,IRON} from './forge.js';

const black=0x22353e,bronze=0xde983e,steel=0x43606b,ivory=0xe7d9a1;
const axis=new Vector3(0,1,0);

// All cables, short runs of dock line and the chain use one reusable draw.
// Positions are relative to the flagship so the rope remains round far out
// at sea. There is no new BufferGeometry or material per frame.
export class Rigging{
 constructor(root,mat){
  const b=new Forge('tackle',2);
  b.tube([0,-.5,0],[0,.5,0],1,0xffffff,CORD,6,1,false);
  const mesh=this.mesh=new InstancedMesh(b.geometry(),mat,116);
  mesh.frustumCulled=false;mesh.name='Working lines';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.geometry.addEventListener('dispose',()=>mesh.dispose());
  mesh.setColorAt(0,new Color(0xffffff));
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  root.add(mesh);
  this.v=new Vector3();this.c=new Vector3();this.s=new Vector3();
  this.q=new Quaternion();this.mx=new Matrix4();this.tint=new Color();
 }
 begin(){this.index=0}
 segment(a,b,r,col){
  const {v,c,q,s,mx,mesh}=this;
  v.set(b.x-a.x,b.y-a.y,b.z-a.z);
  const d=v.length();
  if(d<.008)return;
  c.set(a.x+v.x*.5,a.y+v.y*.5,a.z+v.z*.5);
  q.setFromUnitVectors(axis,v.multiplyScalar(1/d));
  s.set(r,d+.037,r);
  mesh.setMatrixAt(this.index,mx.compose(c,q,s));
  mesh.setColorAt(this.index++,this.tint.setHex(col));
 }
 run(a,b,sag,r=.119,col=0xe7c184,steps=14,striped=false){
  let p=a;
  for(let i=1;i<=steps;i++){
   const u=i/steps;
   const q={x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),y:lerp(a.y,b.y,u)-4*u*(1-u)*sag};
   this.segment(p,q,r,striped&&i%3===1?0x5e3c2a:col);
   p=q;
  }
 }
 end(){
  this.mesh.visible=this.index>0;
  this.mesh.count=this.index;
  this.mesh.instanceMatrix.needsUpdate=this.mesh.instanceColor.needsUpdate=true;
 }
}

export function anchorMesh(mat,light=false){
 const b=new Forge('anchor',1);
 b.arc([0,0,0],[.367,0,0],[0,.367,0],0,TAU,.127,bronze,GOLD,12);
 b.cyl(0,-1.54,0,.176,2.63,black,IRON,7);
 b.tube([0,-.753,-1.02],[0,-.753,1.021],.157,bronze,GOLD,6);
 b.oval(0,-2.81,0,.396,.321,.329,black,IRON,7,4);
 for(const f of [-1,1]){
  b.pipe([[0,-2.89,0],[.83*f,-2.525,0],[1.35*f,-1.848,0]],.213,steel,IRON,6);
  b.tri([.684*f,-2.147,0],[1.46*f,-1.23,0],[1.751*f,-2.17,0],bronze,GOLD);
  b.oval(0,-.747,1.015*f,.207,.219,.208,steel,IRON,7,3);
 }
 const m=b.mesh(mat,true);m.name=light?'Side anchor':'Bower anchor';
 m.scale.setScalar(light?.719:1);
 return m;
}
export function grappleMesh(mat){
 const b=new Forge('cargo hook',1);
 b.cyl(0,.784,0,.298,1.588,black,IRON,8);
 b.cyl(0,1.241,0,.803,.54,bronze,GOLD,8);
 b.cyl(0,1.07,0,.829,.178,0xfbb754,LAMP,8);
 b.tube([-.83,.51,0],[.84,.51,0],.352,steel,IRON,8);
 for(const s of [-1,1])for(const f of [-1,1]){
  b.pipe([[.611*s,.67,0],[1.35*s,-.45,1.18*f],[1.37*s,-2.06,1.16*f],[.98*s,-2.18,1.03*f]],.148,bronze,GOLD,5);
 }
 const m=b.mesh(mat,true);m.name='Recovery grab';return m;
}
export function heavingBall(mat){
 const b=new Forge('messenger',2);
 b.oval(0,0,0,.359,.361,.367,ivory,CORD,7,4);
 b.arc([0,0,0],[.348,0,0],[0,0,.347],0,TAU,.089,0xc65228,WOOD,10,3);
 const m=b.mesh(mat,false);
 m.name='Heaving line';return m;
}
export function shipDerrick(mat){
 const b=new Forge('short derrick',2);
 b.cyl(0,-.3,0,.27,.85,steel,IRON,7);
 b.tube([0,0,-.88],[0,0,.88],.876,black,IRON,8);
 for(const f of [-1,1]){
  b.tube([0,0,f*.852],[0,0,f*1.086],.923,bronze,GOLD,8);
  b.tube([0,0,f*1.099],[0,0,f*1.227],.412,black,IRON,7);
 }
 b.arc([0,0,0],[1.16,0,0],[0,1.16,0],0,PI,.125,bronze,GOLD,12,4);
 const m=b.mesh(mat,true);
 m.name='Derrick head';return m;
}
