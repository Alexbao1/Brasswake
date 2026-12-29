import {Raycaster,Vector3} from 'three';

// Aim and range are in hull metres. Only cast against the ship when a
// candidate enters the cone or the observer moves, never on every idle frame.
function blocked(w,model,tool){
 if(!model?.isObject3D)return false;
 const [x,y,z]=w.eye,cache=w.sight;
 if(cache?.tool===tool&&cache.x===x&&cache.y===y&&cache.z===z)return cache.hit;
 model.updateWorldMatrix(true,true);
 const start=new Vector3(x,y,z).applyMatrix4(model.matrixWorld);
 const delta=new Vector3(...tool.point).applyMatrix4(model.matrixWorld).sub(start);
 const far=delta.length()*(1-.34/Math.hypot(...tool.point.map((p,i)=>p-w.eye[i])));
 const ray=new Raycaster(start,delta.normalize(),.055,far);
 const hit=far>.055&&ray.intersectObject(model,true).some(({object})=>{
  if(!object.isMesh)return false;
  for(let o=object;o;o=o.parent)if(!o.visible)return false;
  return true;
 });
 w.sight={tool,x,y,z,hit};
 return hit;
}

export function fittingAt(w,model){
 if(!w?.walk.tools?.length)return null;
 const h=Math.cos(w.pitch),fx=h*Math.cos(w.yaw),fy=Math.sin(w.pitch),fz=h*Math.sin(w.yaw);
 let best=Math.cos(.29),focus=null;
 for(const tool of w.walk.tools){
  const x=tool.point[0]-w.eye[0],y=tool.point[1]-w.eye[1],z=tool.point[2]-w.eye[2];
  const d=Math.hypot(x,y,z);
  if(!d||d>tool.range)continue;
  const dot=(x*fx+y*fy+z*fz)/d;
  if(dot>best&&!blocked(w,model,tool)){best=dot;focus=tool}
 }
 return focus;
}
