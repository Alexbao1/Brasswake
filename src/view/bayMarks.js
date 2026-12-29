import {bayRelic} from './bayRelics.js';

import {bayFootprints} from '../game/world/bayBodies.js';
export {bayFootprints};

export class BayMarks{
 constructor(view,sites){
  this.view=view;
  this.entries=sites.filter(p=>bayFootprints(p).length).map(site=>({site,cache:[]}));
 }
 update(n,t,dt){
  const {scene,quality,ocean,material}=this.view,ship=n?.fleet?.[0];
  const clock=Number.isFinite(n?.time)?n.time:t??0;
  const visibility=1.8/(scene.fog?.density||.0001);
  for(const e of this.entries){
   const {site,cache}=e,{x,z,kind,h=0}=site;
   const light=kind==='white'||kind==='yellow';
   const range=Math.min(visibility,light?1480:quality===0?710:1040);
   const d=ship?Math.hypot(x-ship.x,z-ship.z):Infinity;
   if(!(d<range+(kind==='white'?135:0))){
    if(e.live)e.live.root.visible=false;
    continue;
   }
   const fine=quality!==0&&d<(e.live&&e.live===cache[1]?335:285);
   const obj=cache[+fine]??=bayRelic(kind,material,fine);
   if(e.live!==obj){
    e.live?.root.removeFromParent();scene.add(obj.root);e.live=obj;
    obj.root.position.set(x,0,z);obj.root.rotation.y=-h;
   }
   obj.root.visible=true;
   obj.animate(ocean.surface,x,z,h,clock);
  }
 }
 dispose(){
  for(const e of this.entries)for(const obj of e.cache)if(obj){
   obj.root.removeFromParent();
   obj.root.traverse(o=>o.geometry?.dispose());
  }
  this.entries.length=0;
 }
}
