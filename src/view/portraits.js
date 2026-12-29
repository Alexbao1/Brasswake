import * as T from 'three';
import {makeShip,makeFlag,updateFlag} from './ships.js';
import {updateMachines} from './sculpt.js';

// A persistent portrait renderer can sit idle for a whole voyage. Empty
// the r180 draw list now, keeping its reusable records but no ship references.
export function releasePortrait(renderer,scene,model,material){
 const list=renderer.renderLists.get(scene,0);
 list.init();
 list.finish();
 scene.remove(model);
 const mats=new Set();
 model.traverse(child=>{
  child.geometry?.dispose();
  if(child.material&&child.material!==material&&!child.material.userData?.sharedSkin)mats.add(child.material);
 });
 for(const m of mats)m.dispose();
}

// The survey camera is shared by printed class cards and live owner portraits.
// It trims the waterline and frames the posed ship, including its moving spars.
export function painter(material,width=768){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 return portraitStudio(material,renderer,width,canvas=>canvas.toDataURL('image/webp',.942));
}

// Start the capture before releasing the posed model. The worker retains
// its drawing buffer while the encoder runs; printed cards remain synchronous.
export function portraitStudio(material,renderer,width,capture){
 renderer.setSize(width,Math.round(width*9/16),false);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09;
 renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),.01)];
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-16,16,9,-9,.05,2500);
 const light=new T.DirectionalLight(0xffedcd,2.98),rim=new T.DirectionalLight(0xaaddff,3.25);
 light.position.set(240,510,270);rim.position.set(10,250,-190);
 scene.add(new T.HemisphereLight(0xc7e2fa,0xbb9988,1.33),light,rim);
 const draw=(ship,{a=1.09,p=.24,scale=1,active=false,level=1}={})=>{
  // A saved mooring state may be passed in by the fleet or founder screen.
  // The class card always shows the ship underway with the anchor weighed.
  const v={...ship,x:undefined,z:undefined,moored:false,anchor:false,anchorDepth:0,
    shaft:undefined,trim:undefined,pivot:0,speed:0,canvas:undefined,rig:1,active:active?1:0};
  const model=makeShip(v,material,level);
  scene.add(model);
  try{
   model.userData.flags.forEach(f=>{const m=makeFlag(f,level);updateFlag(f,m,5,-1,.21);(f.parent||model).add(m)});
   const item={model,v,speed:0};
   updateMachines(item,0,.01);
   const age=({lantern:4.31,mortar:.89,layer:.83,winch:1.75,fog:2.61})[v.type]??3.1;
   updateMachines(item,age,age);
   model.updateMatrixWorld(true);
   cam.position.set(480*Math.cos(a)*Math.cos(p),480*Math.sin(p),480*Math.sin(a)*Math.cos(p));
   cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
   const bounds=new T.Box2(),point=new T.Vector3();
   model.traverseVisible(child=>{
    if(!child.geometry)return;
    const attr=child.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
     point.fromBufferAttribute(attr,i).applyMatrix4(child.matrixWorld);
     if(point.y<-.048)continue;
     point.applyMatrix4(cam.matrixWorldInverse);
     bounds.expandByPoint(point);
    }
   });
   const size=bounds.getSize(new T.Vector2()),c=bounds.getCenter(new T.Vector2());
   const half=Math.max(size.x*.28125,size.y*.5)*1.08/scale;
   cam.left=c.x-half*16/9;cam.right=c.x+half*16/9;cam.top=c.y+half;cam.bottom=c.y-half;
   cam.updateProjectionMatrix();
   renderer.render(scene,cam);
   return capture(renderer.domElement);
  }finally{
   releasePortrait(renderer,scene,model,material);
  }
 };
 return {renderer,draw};
}
