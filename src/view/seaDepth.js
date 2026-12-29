import * as T from 'three';
import {BED_SIZE,BED_STEP} from './seaState.js';
import {sounding} from '../game/world/shoalField.js';

// Seabed.r is an exposure / shelf-width field, not a chart sounding.
// Encode only the part shallower than the game's 9 m sounding limit,
// in exactly the same frame and at the same texel centres as Seabed.
const size=BED_SIZE,step=BED_STEP;
export const maxDepth=9;
export class SeaDepth{
 constructor(){
  this.at=null;
  this.revision=-1;
 }
 dispose(){
  this.at?.dispose();
  this.at=null;
  this.revision=-1;
  this.bed=null;
 }
 sample(bed){
  if(!bed?.chart||!bed.count)return null;
  if(bed===this.bed&&bed.revision===this.revision)return this.at;
  if(!this.at){
   this.at=new T.DataTexture(new Uint8Array(size*size),size,size,T.RedFormat);
   this.at.minFilter=this.at.magFilter=T.LinearFilter;
  }
  const x=bed.origin[0],z=bed.origin[1],bytes=this.at.image.data;
  // Re-use the chart overlap even on a diagonal tile move. Sampling
  // pilotage on every camera turn would be both wasteful and incorrect.
  const dx=(x-this.x)/step,dz=(z-this.z)/step;
  const reuse=bed===this.bed&&Math.abs(dx)<size&&Math.abs(dz)<size;
  const left=Math.max(0,-dx),right=Math.min(size,size-dx);
  const top=Math.max(0,-dz),bottom=Math.min(size,size-dz);
  if(reuse){
   const shift=dx+dz*size;
   bytes.copyWithin(Math.max(0,-shift),Math.max(0,shift));
  }
  const point={x:0,z:0},a=bed.bytes;
  for(let j=0;j<size;j++){
   const same=reuse&&j>=top&&j<bottom;
   point.z=z+(j+.5)*step;
   for(let i=0;i<size;i++){
    if(same&&i===left){i=right;if(i===size)break}
    const p=j*size+i;
    // Signed margin G covers -32..86 m. No surveyed ledge extends
    // beyond 58 m of its parent. Do not skip the dredged cut inland.
    if(a[p*2+1]<60){bytes[p]=0;continue}
    point.x=x+(i+.5)*step;
    const found=sounding(point);
    bytes[p]=found?Math.round((1-found.depth/maxDepth)*255):0;
   }
  }
  this.x=x;this.z=z;this.bed=bed;this.revision=bed.revision;
  this.at.needsUpdate=true;
  return this.at;
 }
}

// The existing HDR scene target has four samples at quality 2/3, zero
// at 1. Without HDR use the existing key-light tier (2048 vs 1024).
// Neither the viewport size nor camera zoom is a quality selector.
export function detailedSurface(renderer,sunShadow){
 const hdr=renderer?.getRenderTarget?.();
 return hdr?hdr.samples>=4:(sunShadow?.mapSize?.x??0)>=2048;
}

export function depthVariant(material,enabled){
 if((material.defines.CHANNEL_DEPTH===1)===enabled)return;
 if(enabled)material.defines.CHANNEL_DEPTH=1;
 else delete material.defines.CHANNEL_DEPTH;
 material.needsUpdate=true;
}
