import * as T from 'three';

// At fleet distances a battery consists of identical castings. The individual
// trunnion transforms stay in their joint hierarchy. Fire effects, muzzle
// positions, recoil and yaw still refer to each gun by index and side.
export function mountBattery(groups,parent,forge,material,action,origin){
 const {side,barrel,length,M,mouth}=action;
 let bank=groups.find(b=>b.parent===parent&&b.side===side&&b.barrel===barrel&&
   b.length===length&&b.M===M&&b.mouth===mouth);
 if(!bank){
  bank={parent,side,barrel,length,M,mouth,geometry:forge.geometry(),material,pivots:[]};
  groups.push(bank);
 }
 const pivot=new T.Object3D();
 pivot.position.set(...origin);
 parent.add(pivot);bank.pivots.push(pivot);
 return pivot;
}

export function launchBatteries(groups){
 for(const bank of groups){
  const {parent,geometry,material,pivots}=bank;
  const batch=bank.mesh=new T.InstancedMesh(geometry,material,pivots.length);
  batch.name=bank.side<0?'左舷炮列':'右舷炮列';
  batch.receiveShadow=true;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<pivots.length;i++){
   pivots[i].updateMatrix();
   batch.setMatrixAt(i,pivots[i].matrix);
  }
  // Account for the reachable arc and recoil. Recomputing an axis-aligned
  // bound per barrel on every tick would offset the benefit of instancing.
  batch.computeBoundingSphere();
  batch.boundingSphere.radius+=bank.length+bank.M;
  parent.add(batch);
  // The scene releases geometry on removal. Instance buffers live on Mesh.
  geometry.addEventListener('dispose',()=>batch.dispose());
 }
}

export function trainBatteries(groups){
 for(const {pivots,mesh} of groups){
  let changed=false;
  for(let i=0;i<pivots.length;i++){
   const pivot=pivots[i],p=pivot.position,yaw=pivot.rotation.y;
   if(pivot.userData.yaw===yaw&&pivot.userData.x===p.x&&pivot.userData.z===p.z)continue;
   pivot.userData.yaw=yaw;pivot.userData.x=p.x;pivot.userData.z=p.z;
   pivot.updateMatrix();mesh.setMatrixAt(i,pivot.matrix);
   changed=true;
  }
  if(changed)mesh.instanceMatrix.needsUpdate=true;
 }
}
