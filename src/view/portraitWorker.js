import * as T from 'three';
import swatches from '../../assets/materials.png';
import {craftMaterial,noiseTexture} from './forge.js';
import {finishPigments} from './pigments.js';
import {portraitStudio} from './portraits.js';

const width=768;
let studio,busy=false;

async function webp(canvas){
 const blob=await canvas.convertToBlob({type:'image/webp',quality:.942});
 if(blob.type!=='image/webp'||!blob.size)throw Error('WebP 编码失败');
 const url=new FileReaderSync().readAsDataURL(blob);
 if(!url.startsWith('data:image/webp;base64,'))throw Error('无法读取实舰画');
 return url;
}

async function openStudio(){
 const canvas=new OffscreenCanvas(width,width*9/16);
 if(!canvas.convertToBlob||typeof FileReaderSync==='undefined')throw Error('不支持离屏编码');
 const response=await fetch(new URL('../'+swatches,self.location.href));
 if(!response.ok)throw Error('船漆贴图加载失败 '+response.status);
 const bitmap=await createImageBitmap(await response.blob(),{imageOrientation:'none',premultiplyAlpha:'none'});
 let renderer,noise,paint,material;
 try{
  // Keep the same source for context restoration, with a single bitmap
  // owned by the studio for its lifetime. Match pigments.js sampler settings.
  paint=finishPigments(new T.Texture(bitmap));
  paint.needsUpdate=true;
  noise=noiseTexture();
  material=craftMaterial(noise,paint);
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  return portraitStudio(material,renderer,width,webp);
 }catch(error){
  bitmap.close();paint?.dispose();noise?.dispose();material?.dispose();renderer?.dispose();
  throw error;
 }
}

// The client dispatches one ship at a time. Never retain a failed startup.
self.onmessage=async event=>{
 const {id,ship,level}=event.data??{};
 if(busy){self.postMessage({id,error:'实舰画正在绘制'});return}
 busy=true;
 try{
  if(!ship?.type)throw Error('缺少船型');
  if(!studio)studio=await openStudio();
  if(studio.renderer.getContext().isContextLost())throw Error('离屏绘图上下文中断');
  const url=await studio.draw(ship,{level});
  self.postMessage({id,url});
 }catch(error){
  self.postMessage({id,error:String(error?.message||error||'实舰画生成失败')});
 }finally{busy=false}
};
