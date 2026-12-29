import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,Color,Group} from 'three';
import {shipSize} from '../game/shipSize.js';
import {HULLS} from '../game/hulls.js';

// A first sighting is a single uncountable patch of sails. Once the lookouts
// agree on the number, draw common outlines with only approximate dimensions.
// Ships with real flags, armament, wakes and rigging are built at close range.
const length={'小型':46,'中型':66,'大型':92};
export function outlines(p,tier){
 return tier===1?[60]:tier===2?p.types.map(k=>length[shipSize(HULLS[k])]):[];
}
function shape(){
 const points=[],tints=[];
 function face(col,...verts){
  const c=new Color(col);
  for(let i=2;i<verts.length;i++)for(const v of [verts[0],verts[i-1],verts[i]]){
   points.push(...v);tints.push(c.r,c.g,c.b);
  }
 }
 const deck=[[-29,7,0],[-20,6,-5],[8,6,-6],[23,7,-3],[30,8,0],[23,7,3],[8,6,6],[-20,6,5]];
 face(0x47616a,...deck);
 for(let i=0;i<deck.length;i++){
  const a=deck[i],b=deck[(i+1)%deck.length],bottom=([x,,z])=>[x*.9,-.8,z*.72];
  face(0x324c56,a,b,bottom(b),bottom(a));
 }
 for(const [x,y,w] of [[-7,32,10],[10,25,7]]){
  face(0x445963,[x-.46,5,0],[x+.46,5,0],[x+.36,y,0],[x-.36,y,0]);
  const rib=k=>[[x+k*4,9,-k*w],[x+3+k*3,y*.59,-k*w*.93],[x+k*3,y-2,-k*w*.68]];
  for(const k of [-1,1]){
   const a=rib(k),b=rib(0);
   face(0x839494,a[0],a[1],b[1],b[0]);
   face(0x9ba9a5,a[1],a[2],b[2],b[1]);
  }
 }
 face(0x869d9c,[12,22,0],[14,9,0],[26,10,1.6]);
 const g=new BufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute(points,3));
 g.setAttribute('color',new Float32BufferAttribute(tints,3));
 return g;
}
export class SailShadows{
 constructor(scene){this.scene=scene;this.active=new Set()}
 create(length,tier){
  this.geometry??=shape();
  this.ink??=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  const model=new Group(),mesh=new Mesh(this.geometry,this.ink);
  const k=length/60;
  mesh.scale.setScalar(k);model.add(mesh);this.scene.add(model);
  model.userData.highest=32*k;model.userData.haze=tier;
  this.active.add(model);
  return {model,length,beam:12*k,s:{deck:6*k},tier};
 }
 locate(s,p,t){
  s.x=p.x;s.z=p.z;
  s.model.position.set(s.x,Math.sin(t+s.x*.06)*.25,s.z);
  s.model.rotation.set(0,-(p.h||0),.01*Math.cos(t+s.z*.05),'YXZ');
 }
 drop(s){s.model.removeFromParent();this.active.delete(s.model)}
 dispose(){
  for(const m of this.active)m.removeFromParent();
  this.active.clear();this.ink?.dispose();this.geometry?.dispose();
 }
}
