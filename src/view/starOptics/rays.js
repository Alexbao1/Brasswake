import * as T from 'three';

const D=Math.PI/180;
export const guard=1.088;
const finite=(x,otherwise=0)=>Number.isFinite(x)?x:otherwise;
export const unit=(x,fallback=0)=>Math.min(1,Math.max(0,finite(x,fallback)));
export const power=q=>q.zoom===16?16:q.zoom===4?4:1;
export const prism=q=>finite(q.prism)%360;
export function direction(degrees,out){
 const a=finite(degrees)*D;
 return out.set(-Math.sin(a),Math.cos(a));
}
export function field(q){
 return Math.tan(.5*D*T.MathUtils.clamp(finite(q.focus,24/power(q)),.02,96));
}
export function clearRadius(width,height){
 return Math.min(.385*height,.404*width);
}

// World up in the centre objective's basis, for a ray (x*f, y*f, -1).
// Keep the mechanical zero independent of the dip correction on the
// finite water mesh, and of both the index mirror and the azimuth prism.
export function levelPlane(q,tangent,out){
 if(q.mode!=='sight'||power(q)===1)return out.set(0,0,0);
 const pitch=finite(q.pitch)*D,roll=finite(q.roll)*D,c=Math.cos(pitch);
 return out.set(c*Math.sin(roll),c*Math.cos(roll),Math.sin(pitch)/tangent);
}

// A positive roll is clockwise in the image. X east, -Z north.
// The secondary camera observes a different pencil of rays from the
// same pivot. A second reflection in the horizon glass rights the image.
export function aim(camera,source,q,tangent,reflected,dip=0){
 const pitch=finite(q.pitch)+(reflected?finite(q.alt):-dip/D);
 camera.position.setFromMatrixPosition(source.matrixWorld);
 const bearing=finite(q.yaw)+(reflected?0:prism(q));
 camera.rotation.set(pitch*D,-bearing*D,finite(q.roll)*D,'YXZ');
 camera.layers.mask=source.layers.mask;
 camera.near=source.near;camera.far=source.far;
 camera.fov=2*Math.atan(guard*tangent)/D;
 camera.updateProjectionMatrix();
 camera.updateMatrixWorld(true);
 return camera;
}

// The geometry ends at the last sea ring, below the observer's horizontal.
// Correct for the height of the eye on the direct objective only. Never
// insert a drawn horizon through a headland, deck, haze or wave.
export function horizonDip(view){
 const edge=view.ocean?.mesh?.geometry?.userData?.rings?.at(-1)?.r;
 if(!Number.isFinite(edge)||edge<1)return 0;
 const y=view.camera.matrixWorld.elements[13];
 return Math.atan2(Math.max(0,y),Math.min(view.camera.far,edge));
}

export function projectCore(camera,tangent,q,out){
 const h=finite(q.starH)*D,s=Math.sin(h),c=Math.cos(h);
 const m=camera.matrixWorld.elements;
 // In the camera basis, +Z points out of the eyepiece towards the observer.
 const z=c*m[10]-s*m[9];
 if(z<=0||!Number.isFinite(q.starH))return out.set(0,0,0);
 const x=(s*m[1]-c*m[2])/(z*tangent),y=(s*m[5]-c*m[6])/(z*tangent);
 return out.set(x,y,q.visible&&h>0?1:0);
}
