// EXE diagnostic bundles only. Both groups use the same render path and camera.
import {Box3} from 'three';
import {globalPoint,shores} from '../../src/game/archipelago.js';
import {deckLevel} from '../../src/view/wharfTimber.js';
import {loadBollard} from '../../src/view/modelling/bollard.js';

const land0=shores[0],target=globalPoint(land0,0,land0.r+41);
const shots={near:[3,20,18],far:[12,20,11],glance:[3,56,9]};
const time=12,aimY=deckLevel+.39;
let mode=null,asset=null,error='',basin=null,instance=null,skipped=false;

export async function prepareAsset(group){
 if(group!=='A'&&group!=='C')throw Error('Expected A or C');
 mode=group;asset=basin=instance=null;error='';skipped=false;
 if(mode==='A')return true;
 try{
  const response=await fetch('assets/bollard.glb');
  if(!response.ok)throw Error('GLB HTTP '+response.status);
  const model=await loadBollard(await response.arrayBuffer());
  const box=new Box3().setFromObject(model);
  if(Math.abs(box.min.y)>.001||Math.abs(box.max.y-1.17)>.001||
     Math.abs(box.max.x-1.029)>.001||box.isEmpty())throw Error('Unexpected bollard dimensions');
  asset=model;
  return true;
 }catch(e){
  error=String(e);
  return false;
 }
}

export function replaceBollard(id,x){
 if(!asset||id!==0||x!==0)return false;
 skipped=true;
 return true;
}

export function addBollard(port,land){
 if(land.port!==0)return;
 basin=port;
 if(!asset||!skipped||instance?.parent===port)return;
 instance=asset.clone();
 instance.name='Study centre bollard';
 instance.position.set(0,deckLevel,land.r+41);
 port.add(instance);
}

export function installViewProbe(game){
 let lens='reset',view,original,frames=0,stable=0,calls=0,tris=0,position=null;
 function read(){
  const replaced=!!instance&&instance.parent===basin;
  return {mode,lens,frames,stable,calls,tris,loaded:!!asset,replaced,error,
   ready:stable>=8&&!error&&(mode==='A'||replaced),
   t:time,position,target:[target.x,aimY,target.z],
   distance:shots[lens]?.[0]??null,quality:view?.quality??null};
 }
 function render(){
  const v=view,info=v.renderer.info;
  const [distance,angle,elevation]=shots[lens];
  const state={helmCamera:v.helmCamera,eye:v.eye,distance:v.distance,yaw:v.yaw,pitch:v.pitch};
  const center=v.center.clone(),auto=info.autoReset;
  try{
   v.helmCamera=null;v.eye=null;
   v.center.set(target.x,aimY,target.z);
   v.distance=distance;v.yaw=land0.yaw+Math.PI/2-angle*Math.PI/180;
   v.pitch=elevation*Math.PI/180;
   info.autoReset=false;info.reset();
   original.call(v,time,0);
   calls=info.render.calls;tris=info.render.triangles;
   position=v.camera.position.toArray();
   frames++;
   const visible=basin?.visible&&basin.parent?.visible&&basin.parent.parent===v.islands;
   stable=visible&&calls>0&&tris>0?stable+1:0;
  }catch(e){
   error=String(e);stable=0;throw e;
  }finally{
   info.autoReset=auto;v.center.copy(center);Object.assign(v,state);
  }
 }
 window.assetReadout=read;
 window.assetLens=name=>{
  if(name!=='reset'&&!Object.hasOwn(shots,name))throw Error('Unknown lens');
  if(view&&view.render===render)view.render=original;
  view=null;lens='reset';frames=stable=calls=tris=0;position=null;
  if(name==='reset')return read();
  if(!game.view||!game.c||!mode)return {...read(),error:'Load wharf before selecting a lens'};
  view=game.view;original=view.render;lens=name;view.render=render;
  return read();
 };
}
