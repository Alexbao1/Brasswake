import * as T from 'three';
import {smooth} from '../math.js';
import {clearance} from './wildWater.js';

// Three birds share a single small dynamic buffer. Jointed outer wings
// lag the shoulders, folding in toward the body on the recovery stroke.
export class BayWings{
 constructor(scene){
  const g=new T.BufferGeometry(),colors=[];
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
   for(const tint of [0xdee2e1,0xffffff,0xa3b1be,0xf4f5ef,0x212e39,0xffffff,0xd49444]){
    const c=new T.Color(tint);
    for(let v=0;v<3;v++)colors.push(c.r,c.g,c.b);
   }
  }
  this.pos=new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',this.pos);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  this.mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  this.mesh.name='湾鸥';this.mesh.raycast=()=>{};this.mesh.frustumCulled=false;
  scene.add(this.mesh);
  this.p={length:3};
 }
 fly(site,t,surface,ships,strength){
  let n=0;
  const p=this.p,at=(x,y,z)=>this.pos.setXYZ(n++,x,y,z);
  for(let i=0;i<3;i++){
   const a=t*.178+i*.31,r=58+7*i;
   p.x=site.x+Math.cos(a)*r;p.z=site.z+Math.sin(a)*r*.74;
   if(clearance(p,ships)<.95)continue;
   const h=Math.atan2(.74*Math.cos(a),-Math.sin(a)),c=Math.cos(h),s=Math.sin(h);
   const y=surface.height(p.x,p.z)+9+4.6*Math.sin(a*2+i)+2*i;
   const stroke=smooth((Math.sin(a*4+i)+.13)*2),phase=t*14.8+i*2;
   const lift=.14+.43*stroke*Math.sin(phase),tip=.27*stroke*Math.sin(phase-.92);
   const dot=(u,v,w)=>at(p.x+strength*(u*c-w*s),y+v*strength,p.z+strength*(w*c+u*s));
   for(const d of [-1,1]){
    const root=()=>dot(.15,0,d*.04),tail=()=>dot(-.39,.063,d*.128);
    const elbow=()=>dot(.1,lift,d*.57),wrist=()=>dot(-.12,lift-.042,d*.58);
    const end=()=>dot(-.24,lift+tip,d*(.879-.13*Math.abs(tip)));
    root();tail();wrist();root();wrist();elbow();
    tail();root();dot(.24,-.102,0);
    elbow();wrist();end();
    elbow();end();dot(-.356,lift+tip-.087,1.04*d);
    root();dot(.24,-.102,0);dot(.29,.055,0);
    dot(.29,.055,0);dot(.24,-.102,0);dot(.394,-.016,0);
   }
  }
  this.mesh.visible=n>0;
  this.mesh.geometry.setDrawRange(0,n);
  this.pos.needsUpdate=true;
 }
}
