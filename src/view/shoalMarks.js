// Low, fixed rock and broken crests. No point sprites, chart marker,
// separate reflection pass or private texture. A single nearby mesh shares
// the ship material (including night lighting, rain and scene fog).
import {DynamicDrawUsage} from 'three';
import {TAU} from '../math.js';
import {headDepth,shoalHeads,reefSight} from '../game/world/shoalField.js';
import {Forge,ROCK,IRON,WOOD,CORD,CLOTH} from './forge.js';

function post(b){
 // A driven spar with two tarred basket topmarks, a vermilion middle
 // course, white cuffs and rusted feet. Unlit, unlike the harbour lamps.
 const tar=0x252327,red=0xc34726,ivory=0xeee5bf;
 b.cyl(0,.02,0,.62,2.3,0x403c34,ROCK,9,.46);
 b.cyl(0,2.07,0,.29,4.54,tar,WOOD,8,.17);
 for(const [y,r,h,color] of [[1.35,.83,1.12,tar],[2.47,.83,1.12,red],[3.59,.83,1.12,tar],[4.17,.57,.126,ivory],[.76,.68,.12,ivory]]){
  b.cyl(0,y,0,r,h,color,WOOD,10);
 }
 for(let j=0;j<4;j++){
  const a=TAU*j/4,x=Math.cos(a),z=Math.sin(a);
  b.line([1.16*x,-1,1.16*z],[.32*x,.72,.32*z],.126,0x72533d,IRON);
  b.line([.78*x,.86,.78*z],[.78*x,4,.78*z],.074,0x4b3023,IRON);
 }
 b.cyl(0,5.68,0,.114,3.25,0x866d4d,WOOD,7);
 for(const y of [5.17,6.78]){
  b.oval(0,y,0,.64,.64,.64,tar,CLOTH,10,6);
  b.cyl(0,y,0,.663,.057,0x6e6145,CORD,10,.663,false);
  b.cyl(0,y-.661,0,.19,.125,ivory,WOOD,7);
 }
}

// The wet cap ends at the depth used in the sounding. Waves wash across
// it. The basalt foot runs below the seabed rather than hovering at zero.
function knuckle(b,x,z,r){
 const n=11,ring=[];
 for(let j=0;j<n;j++){
  const a=TAU*j/n,dx=r*Math.cos(a)*b.R(.84,1.04),dz=r*Math.sin(a)*b.R(.89,1.06);
  ring.push([[x+dx*1.44,-6,z+dz*1.37],[x+dx,-headDepth-b.R(.44,1.1),z+dz],
   [x+dx*.56-.11*r,-headDepth-b.R(.05,.29),z+dz*.63]]);
 }
 for(let j=0;j<n;j++){
  const a=ring[j],c=ring[(j+1)%n];
  b.quad(a[0],a[1],c[1],c[0],0x182c2b,ROCK,0x2a3b35,0x414839,0x192f34);
  b.quad(a[1],a[2],c[2],c[1],0x384331,ROCK,0x64634b,0x565645,0x2b3936);
  b.tri([x,-headDepth,z],c[2],a[2],0x464239,ROCK,0x625948,0x464d44);
 }
}

function breaker(b,waves,x,z,r,angle,span,offset){
 const base=b.p.length,knots=[],vertices=[],sectors=7;
 const per=offset===0?1:.6;
 for(let j=0;j<=sectors;j++){
  const u=j/sectors,a=angle+span*(u-.5),size=r+offset+b.R(-.49,.37);
  const cx=Math.cos(a),cz=Math.sin(a),rise=Math.sin(u*Math.PI)*per*b.R(.62,1.31);
  const point=(d,y)=>[x+cx*(size+d),y,z+cz*(size+d)];
  knots.push({face:point(.67*rise+.25,-.21),curl:point(0,.12+rise*.65),
   wash:point(-.41-rise*1.15,-.12),rise});
 }
 for(let j=0;j<sectors;j++){
  const a=knots[j],c=knots[j+1],white=j%3===0?0xc9e3db:0xf2f2d7;
  b.quad(a.face,a.curl,c.curl,c.face,0x467f7b,0,white,0xd9eadc,0x65a399);
  b.quad(a.curl,a.wash,c.wash,c.curl,white,0,0x70a5a0,0x477e7e,0xdce7d7);
  // Keep Forge's emitted order once instead of making arrays each frame.
  vertices.push(a.face,a.curl,c.curl,a.face,c.curl,c.face,
   a.curl,a.wash,c.wash,a.curl,c.wash,c.curl);
 }
 waves.push({base,knots,vertices,phase:b.R(0,TAU),rate:b.R(1.21,1.61)});
}

export function reefMark(material,head){
 const b=new Forge('wash-'+head.x,1),waves=[];
 const tended=head.source.port!=null||head.source.beacon;
 if(tended)post(b);
 const {nx,nz}=head;
 const points=head.teeth.map(q=>{
  const dx=q.x-head.x,dz=q.z-head.z;
  const x=nx*dx+nz*dz,z=nx*dz-nz*dx;
  knuckle(b,x,z,q.r);
  return {x,z,r:q.r};
 });
 const first=b.p.length;
 for(const {x,z,r} of points){
  breaker(b,waves,x,z,r,.13,2.43,0);
  breaker(b,waves,x,z,r,1.66,1.56,1.7);
  breaker(b,waves,x,z,r,-.91,1.36,2.5);
 }
 const mesh=b.mesh(material,false),geo=mesh.geometry;
 mesh.name='Reef wash';
 mesh.position.set(head.x,0,head.z);mesh.rotation.y=-head.h;
 geo.boundingSphere.radius+=3;
 const pos=geo.attributes.position;
 pos.setUsage(DynamicDrawUsage);
 let lastTime;
 const sample=(surface,q)=>surface?.height?
  surface.height(head.x+nx*q[0]-nz*q[2],head.z+nz*q[0]+nx*q[2]):0;
 // Only the crest vertices move. At most 27 surface samples per frame
 // follow the swell, shared by all the seams of each short broken arc.
 mesh.userData.wash=(t,surface)=>{
  if(t===lastTime)return;
  lastTime=t;
  for(const a of waves){
   const k=a.knots,l=k.length-1,phase=a.phase+t*a.rate;
   const left=sample(surface,k[0].curl),mid=sample(surface,k[3].curl),right=sample(surface,k[l].curl);
   let u=a.base+1;
   for(let j=0;j<=l;j++){
    const q=k[j],f=j<=3?j/3:(j-3)/(l-3),y=j<=3?left+(mid-left)*f:mid+(right-mid)*f;
    const lift=.11+.89*(.5+.5*Math.sin(phase+.52*j))**2;
    q.curl[1]=y+.067+q.rise*lift;
    q.wash[1]=y-.15+q.rise*.13*lift;
    q.face[1]=y-.17;
   }
   for(const pt of a.vertices){pos.array[u]=pt[1];u+=3}
  }
  pos.clearUpdateRanges();pos.addUpdateRange(first,pos.array.length-first);pos.needsUpdate=true;
 };
 return mesh;
}

// No prebuilt map of meshes. The islands are many kilometres apart.
// Release the one working patch on a crossing, retain it through a gust.
export function streamShoals(root,material){
 let active,mesh;
 return (at,t,context)=>{
  const range=reefSight(context.weather);
  if(active&&Math.hypot(active.x-at.x,active.z-at.z)>1360){
   mesh.removeFromParent();mesh.geometry.dispose();active=mesh=null;
  }
  if(!active){
   for(const q of shoalHeads){
    if(Math.abs(q.x-at.x)>range||Math.abs(q.z-at.z)>range||Math.hypot(q.x-at.x,q.z-at.z)>range)continue;
    mesh=reefMark(material,q);active=q;root.add(mesh);break;
   }
  }
  if(mesh){
   mesh.visible=Math.hypot(active.x-at.x,active.z-at.z)<=range;
   if(mesh.visible)mesh.userData.wash(t,context.surface);
  }
 };
}
