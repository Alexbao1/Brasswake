import {InstancedMesh,DynamicDrawUsage,Sphere,Vector3} from 'three';

// The draw is culled as one district. Three's default instance bounding
// sphere is only computed on first use and would then miss a moving flock.
export function harbourBatch(root,mat,name,geometry,count,z){
 const o=new InstancedMesh(geometry,mat,count);
 o.name=name;
 o.boundingSphere=new Sphere(new Vector3(0,19,z),144);
 o.instanceMatrix.setUsage(DynamicDrawUsage);
 // The common SeaView disposer frees geometries on a scene switch.
 // Instance matrices and tint layers have separate GPU allocations.
 geometry.addEventListener('dispose',()=>o.dispose());
 root.add(o);return o;
}
