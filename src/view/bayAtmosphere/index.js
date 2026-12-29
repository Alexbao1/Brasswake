import * as T from 'three';
import {clamp,lerp,smooth} from '../../math.js';
import {createBayWater} from './water.js';
import {createBayContacts} from './contacts.js';
import {createBayShore} from './shore.js';

// Warm masonry, blue sky fill and a single raking sun. Its direction and
// occlusion still come from the actual watch (including cloud movement).
const key=new T.Color(0xffdeb0),sky=new T.Color(0xc6dcff),ground=new T.Color(0xb8b3a7);
const fillColor=new T.Color(0xffe0bf),air=new T.Color(0xa7c4d5);
const upper=new T.Vector3(-146,153,414),lower=new T.Vector3(62,-185,306);
function daylight(v){
 const {u,bank}=v.ocean;
 // The moon can be at the same elevation as the morning sun. A front
 // straddling the sector edge must follow its physical coverage, not a
 // boolean weather change as the watch crosses the chart boundary.
 if(u.lunar.value||v.ocean.watch?.night)return 0;
 const elevation=smooth((v.sunDir.y-.035)/.25);
 const clear=1-smooth((u.cloud.value-.28)/.31);
 return elevation*clear*(1-u.night.value)*(1-smooth(bank.depth));
}

function lightRig(v){
 const {sun,fill,hemi,bounce,scene,ocean}=v,{fog}=scene,u=ocean.u;
 const sh=sun.shadow,cam=sh.camera,offset=new T.Vector3();
 const vectors=[sun.color,hemi.color,hemi.groundColor,fill.color,fill.position,bounce.position,
  fog.color,u.fogColor.value];
 const saved=vectors.map(x=>x.clone());
 const numbers=[[sun,'intensity'],[hemi,'intensity'],[fill,'intensity'],[bounce,'intensity'],
  [scene,'environmentIntensity'],[fog,'density'],[u.fogK,'value'],[sh,'bias'],[sh,'normalBias'],
  [cam,'left'],[cam,'right'],[cam,'bottom'],[cam,'top'],[cam,'near'],[cam,'far']];
 // Keep the base shadow intact. Three allocates the new map on the first
 // lit draw. Restore/sailingSky/setCamera cycles only swap references.
 const limit=Math.min(4096,v.renderer.capabilities.maxTextureSize);
 const own=v.renderer.shadowMap.enabled&&limit>sh.mapSize.x;
 const size=new T.Vector2(),matrix=new T.Matrix4(),bayMatrix=new T.Matrix4();
 let baseMap=null,visitMap=null;
 function apply(w){
  for(let i=0;i<vectors.length;i++)saved[i].copy(vectors[i]);
  for(const item of numbers)item[2]=item[0][item[1]];
  const direct=clamp(u.directGain.value);
  sun.intensity=lerp(sun.intensity,4.72*(.47+.53*direct),w);
  sun.color.lerp(key,w);
  hemi.color.lerp(sky,w);hemi.groundColor.lerp(ground,w);
  hemi.intensity=lerp(hemi.intensity,1.37,w);
  fill.color.lerp(fillColor,w);fill.intensity=lerp(fill.intensity,1.09,w);
  bounce.intensity=lerp(bounce.intensity,.284,w);
  fill.position.lerp(offset.copy(sun.target.position).add(upper),w);
  bounce.position.lerp(offset.copy(sun.target.position).add(lower),w);
  scene.environmentIntensity=lerp(scene.environmentIntensity,.35,w);
  fog.color.lerp(air,w);u.fogColor.value.lerp(air,w);
  fog.density=lerp(fog.density,.000533,w);u.fogK.value=fog.density;
  if(own){
   baseMap=sh.map;size.copy(sh.mapSize);matrix.copy(sh.matrix);
   sh.map=visitMap;sh.mapSize.setScalar(limit);
   if(visitMap)sh.matrix.copy(bayMatrix);
  }
  // Keep the berth centred for the harbour composition. From the deck
  // keep the existing crop towards the pier, leaving the ship in frame.
  const x=v.harbor?0:clamp((cam.left+cam.right)*.5,-106,106);
  const y=v.harbor?0:clamp((cam.bottom+cam.top)*.5,-106,106);
  cam.left=lerp(cam.left,x-179,w);cam.right=lerp(cam.right,x+179,w);
  cam.bottom=lerp(cam.bottom,y-179,w);cam.top=lerp(cam.top,y+179,w);
  cam.near=lerp(cam.near,50,w);cam.far=lerp(cam.far,1340,w);
  sh.bias=lerp(sh.bias,-.00005,w);sh.normalBias=lerp(sh.normalBias,.042,w);
  cam.updateProjectionMatrix();
 }
 function restore(){
  for(let i=0;i<vectors.length;i++)vectors[i].copy(saved[i]);
  for(const item of numbers)item[0][item[1]]=item[2];
  if(own){
   visitMap=sh.map;bayMatrix.copy(sh.matrix);
   sh.map=baseMap;sh.mapSize.copy(size);sh.matrix.copy(matrix);
  }
  cam.updateProjectionMatrix();
 }
 return {apply,restore,dispose(){visitMap?.dispose()}};
}

// One controller per visit. The owner restores the preceding frame before
// the watch or camera is updated. No renderer hooks or ship skin overrides:
// the moving vessels already use the shared wear, finish and rain shaders.
export function createBayAtmosphere(view){
 const weight={value:0},o=view.ocean,end=view.finish;
 let light,water,contacts,shore,original,active=false,disposed=false;
 function restore(){
  shore?.restore();
  if(!active)return;
  active=false;
  weight.value=0;
  light.restore();
  if(o.mesh.material===water.material)o.mesh.material=original;
  if(o.bayWater===water)o.bayWater=null;
  if(contacts&&end.bayContacts===contacts)end.bayContacts=null;
 }
 function update(near){
  restore();
  if(disposed||view.quality<2||view.picture?.w||!Number.isFinite(near)||near<=0)return;
  const strength=clamp(near),w=strength*daylight(view);
  shore??=createBayShore(view);
  shore?.attach(strength,w);
  if(!(w>0))return;
  if(!light){
   light=lightRig(view);
   water=createBayWater(view,weight);
   if(end)contacts=createBayContacts(end,weight);
  }
  weight.value=w;
  active=true;
  light.apply(w);
  original=o.mesh.material;o.mesh.material=water.material;o.bayWater=water;
  if(contacts)end.bayContacts=contacts;
 }
 function dispose(){
  if(disposed)return;
  restore();disposed=true;
  shore?.dispose();water?.dispose();contacts?.dispose();light?.dispose();
 }
 return {update,restore,dispose};
}
