import * as T from 'three';
import {clamp,smooth} from '../math.js';

// These are visual damage paths during the existing salvage window. A
// strike to a propeller, a capture or a ship that can be called back never
// implies broken keels. Only extensive, adjoining structural losses do.
export function lossOf(w,u){
 if(!u.disabled||u.defeat==='escaped')return '';
 if(u.defeat==='prize')return 'prize';
 if(u.hull>.001||!u.parts||!u.recalled&&w.ships.some(q=>
  q!==u&&q.team===u.team&&q.device==='dawn'))return 'adrift';
 const [,aft,mid,fore]=u.parts;
 const neighbour=Math.min(aft,fore);
 if(mid<.12&&neighbour<.5&&!u.s.bulkhead&&!u.s.lift&&u.device!=='dock')return 'broken';
 if(neighbour<.13&&mid<.56||mid<.24&&neighbour<.65)return 'capsize';
 return 'adrift';
}

// Split a large static ship mesh once in the ship's own coordinates. Keep
// the art, normals, sails, UVs and original materials. Only the crossing
// faces need new positions. Other fittings stay on their own half. Nothing
// is rewritten in the original mesh (recall and shared LODs are safe).
function twoShores(g,m,cut){
 const pos=g.attributes.position,e=m.elements,n=pos.count;
 const at=i=>e[0]*pos.getX(i)+e[4]*pos.getY(i)+e[8]*pos.getZ(i)+e[12]-cut;
 const centre=g.boundingSphere?.center;
 if(centre&&Math.abs(centre.x*e[0]+centre.y*e[4]+centre.z*e[8]+e[12]-cut)>
    g.boundingSphere.radius*Math.hypot(e[0],e[4],e[8]))return null;
 if(g.index||!g.attributes.kind||n<90||pos.itemSize!==3||!pos.array)return null;
 const Index=n>65535?Uint32Array:Uint16Array;
 const indices=[new Index(n),new Index(n)],counts=[0,0],border=[];
 for(let i=0;i<n;i+=3){
  const x=at(i),y=at(i+1),z=at(i+2);
  const neg=x<0||y<0||z<0,pos=x>0||y>0||z>0;
  if(neg&&pos)border.push(i);
  if(neg||!pos){let k=counts[0];indices[0][k++]=i;indices[0][k++]=i+1;indices[0][k++]=i+2;counts[0]=k}
  if(pos){let k=counts[1];indices[1][k++]=i;indices[1][k++]=i+1;indices[1][k++]=i+2;counts[1]=k}
 }
 if(!counts[0]||!counts[1])return null;
 // Do not leave a full-length rail or yard bridging the two moving
 // halves. Project its cut end onto the local fracture plane.
 const inv=m.clone().invert().elements;
 return indices.map((index,j)=>{
  const part=new T.BufferGeometry();
  for(const [key,a] of Object.entries(g.attributes))part.setAttribute(key,a);
  part.setIndex(new T.BufferAttribute(index.subarray(0,counts[j]),1));
  if(border.length){
   const dst=pos.clone(),arr=dst.array;
   for(const i of border)for(let k=i;k<i+3;k++){
    const d=at(k);
    if(j?d>=0:d<=0)continue;
    arr[k*3]-=d*inv[0];arr[k*3+1]-=d*inv[1];arr[k*3+2]-=d*inv[2];
   }
   part.setAttribute('position',dst);
  }
  part.boundingSphere=g.boundingSphere?.clone()??null;
  return part;
 });
}

function split(ship){
 const {model}=ship,cut=0;
 model.updateMatrixWorld(true);
 const inverse=model.matrixWorld.clone().invert(),pieces=[new T.Group(),new T.Group()];
 const old=model.children.map(q=>[q,q.visible]),owned=[];
 model.traverseVisible(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position||m.isInstancedMesh)return;
  // Running rigging is re-tensioned from intact mast joints every frame.
  // Let it part at the break rather than stretching across open water.
  if(m===model.userData.runningLines)return;
  const local=new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld);
  const shapes=twoShores(m.geometry,local,cut);
  const install=(g,side)=>{
   const o=new T.Mesh(g,m.material);
   o.matrixAutoUpdate=false;o.matrix.copy(local);
   o.renderOrder=m.renderOrder;o.receiveShadow=m.receiveShadow;o.frustumCulled=m.frustumCulled;
   pieces[side].add(o);
  };
  if(shapes){
   owned.push(...shapes);shapes.forEach(install);
  }else if(ship.flags?.includes(m)){
   // Wind can blow the cloth centre across the break. Attach at the
   // halyard (the mesh origin), never by the free end of the pennant.
   install(m.geometry,local.elements[12]<cut?0:1);
  }else{
   if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
   const x=m.geometry.boundingSphere.center.clone().applyMatrix4(local).x;
   install(m.geometry,x<cut?0:1);
  }
 });
 model.add(...pieces);
 return {pieces,old,owned};
}
function release(q){
 if(!q)return;
 for(const o of q.pieces)o.removeFromParent();
 for(const [o,visible] of q.old)o.visible=visible;
 for(const g of q.owned)g.dispose();
}
export class BattleWrecks{
 constructor(w){this.w=w;this.broken=new Map();this.contacts=[];this.last=0}
 update(ship,t,view){
  const {v:u,model,length:L,beam:B}=ship;
  const w=this.w;
  if(this.last<w.event){
   for(let i=w.events.length-1;i>=0;i--){
    const e=w.events[i];
    if(e.id<=this.last||e.t<t-1.6)break;
    if(e.kind!=='crash'||!e.a)continue;
    if(e.b&&(!this.contacts[e.b]||this.contacts[e.b].id<e.id))this.contacts[e.b]=e;
    if(!this.contacts[e.a]||this.contacts[e.a].id<e.id)this.contacts[e.a]=e;
   }
   this.last=w.event;
  }
  const contact=this.contacts[u.id];
  if(contact&&model.visible&&!u.disabled){
   const age=t-contact.t;
   if(age>=0&&age<1.6&&view.battleFrame?.visibleEvent?.(contact)!==false){
    const reduced=view.battleFrame?.reduced;
    const a=contact.normal-ship.h,side=contact.a===u.id?1:-1;
    // A short compression, then one smaller counter-roll. SeaView resets
    // the mesh to the interpolated pose each frame. Never offset the unit,
    // its firing solution, the camera or the helm's reference heading.
    const press=smooth(age/.15)*(1-smooth((age-.24)/.59));
    const release=.22*smooth((age-.49)/.38)*(1-smooth((age-.9)/.64));
    const impulse=(press-release)*clamp(contact.closing/14,.28,1.26)*side*(reduced?.24:1);
    model.rotation.x-=Math.sin(a)*impulse*.148;
    model.rotation.z+=Math.cos(a)*impulse*.105;
    model.position.y+=Math.abs(impulse)*B*.046;
    if(!reduced){
     const p=ship.pose??u,nx=Math.cos(contact.normal),nz=Math.sin(contact.normal);
     const lever=((contact.x-p.x)*nz-(contact.z-p.z)*nx)*2/u.s.length;
     const recoil=press*impulse*Math.min(1.96,B*.14);
     model.position.x+=nx*recoil;model.position.z+=nz*recoil;
     model.rotation.y-=clamp(lever,-1,1)*impulse*.071;
    }
   }
  }
  let q=this.broken.get(u.id);
  if(q&&(!u.disabled||t-u.outTime>15)){
   release(q);this.broken.delete(u.id);q=null;
  }
  if(!u.disabled){ship.loss='';return}
  const mode=ship.loss=lossOf(w,u);
  if(!model.visible)return;
  // Remove the generic legacy list applied before the machinery update.
  model.rotation.x-=.201;
  if(mode==='prize'||!mode)return;
  model.position.y+=1.7;
  const age=Math.max(0,t-u.outTime),begin=smooth(age/1.3);
  // Legacy rule 1 retires the projectile target only. Never rebuild a
  // submerged wreck each frame if that archived hull remains in the list.
  if(age>15&&mode!=='adrift'){model.visible=false;return}
  const side=u.casualty?.side||Math.sign(u.parts[1]-u.parts[3])||1;
  const roll=side*(-.182*begin-.071*Math.sin(age*3.8)*Math.exp(-.52*age));
  model.rotation.x+=roll;
  model.rotation.z+=clamp(u.parts[0]-u.parts[4],-1,1)*.096*begin;
  model.position.y-=B*.091*begin;
  if(mode==='adrift')return;
  if(mode==='capsize'){
   const turn=smooth((age-.27)/4.9);
   model.rotation.x-=side*(1.87*turn+.47*smooth((age-3.1)/4.6));
   // Leave a visible wreck above the surface while the original fifteen
   // second collision window is active, even on a very shallow hull.
   model.position.y-=B*(.086*turn+1.7*smooth((age-13.1)/1.9));
   return;
  }
  if(age<.36)return;
  if(!q){q=split(ship);this.broken.set(u.id,q)}
  // Machinery may have updated individual visibility flags this frame.
  for(const [o] of q.old)o.visible=false;
  const crack=smooth((age-.36)/1.64),fold=smooth((age-.85)/4.9);
  model.position.y-=L*(.061*crack+.227*fold+.83*smooth((age-13.1)/1.9));
  for(let i=0;i<2;i++){
   const sign=i?1:-1,g=q.pieces[i];
   g.position.set(sign*L*(.039*crack+.071*fold),0,sign*B*.18*fold);
   g.rotation.set(side*sign*(.18*crack+.52*fold),sign*.13*fold,sign*(.128*crack+.82*fold),'YXZ');
  }
 }
 dispose(){for(const q of this.broken.values())release(q);this.broken.clear()}
}
