import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import * as T from 'three';
import {founderPreview} from '../../src/game/founder.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
async function bundle(mock=false){
 const result=await build({
  absWorkingDir:root,write:false,bundle:true,platform:'browser',target:'chrome110',
  minify:true,format:'iife',external:mock?['three']:[],
  ...(mock?{stdin:{contents:`import './src/view/portraitWorker.js';
    export {painter} from './src/view/portraits.js';
    export {craftMaterial} from './src/view/forge.js';`,resolveDir:root},globalName:'api'}
    :{entryPoints:['src/view/portraitWorker.js']}),
  plugins:[{name:'desktop-png',setup(b){
   b.onLoad({filter:/materials\.png$/},()=>({contents:'export default "assets/materials.png"',loader:'js'}));
  }}]
 });
 return result.outputFiles[0].text;
}

function fixture(){
 const messages=[],frames=[],requests=[],contexts=[],disposed=new Set(),geometries=new Set();
 const self={location:{href:'https://local.test/game/ship-portraits.js'},postMessage:m=>messages.push(m)};
 const send=async data=>{
  const count=messages.length;
  await self.onmessage({data});
  assert.equal(messages.length,count+1);
  assert.equal(messages.at(-1).id,data.id);
  return messages.at(-1);
 };
 class Canvas{
  constructor(width,height){Object.assign(this,{width,height})}
  getContext(kind){
   assert.equal(kind,'2d');
   return new Proxy({},{get(o,k){assert.doesNotMatch(String(k),/font|Text/);return ()=>{}}});
  }
  async convertToBlob({type,quality}){
   assert.equal(quality,.942);
   if(self.failEncode)throw Error('encoder unavailable');
   return {size:10,type};
  }
 }
 class Renderer{
  constructor(options){
   contexts.push(options);
   this.domElement=options.canvas??{toDataURL:(type,q)=>type+':'+q};
   this.renderLists={get:()=>({init(){},finish(){}})};
  }
  setSize(w,h,style){assert.equal(style,false);assert.deepEqual([w,h],[768,432])}
  getContext(){return {isContextLost:()=>false}}
  render(scene,cam){
   assert.equal(scene.children.length,4);
   const model=scene.children[3];
   model.traverse(o=>{
    if(!o.geometry)return;
    geometries.add(o.geometry);
    o.geometry.addEventListener('dispose',()=>disposed.add(o.geometry));
   });
   const shader={...T.ShaderLib.standard,uniforms:{}};
   model.userData.main.material.onBeforeCompile(shader);
   assert.equal(shader.uniforms.goldLeaf.value.image.width,2048);
   const paint=shader.uniforms.paints.value;
   assert.equal(paint.anisotropy,4);assert.equal(paint.flipY,false);
   frames.push({scene,projection:cam.projectionMatrix.toArray(),pose:cam.matrixWorld.toArray()});
  }
 }
 const scope={self,URL,AbortController,OffscreenCanvas:Canvas,Path2D:class{},console,
  require:id=>{assert.equal(id,'three');return {...T,WebGLRenderer:Renderer}},
  fetch:async url=>{requests.push(url.href);return {ok:!self.missing,status:404,blob:async()=>({})}},
  createImageBitmap:async()=>({close(){}}),
  FileReaderSync:class{readAsDataURL(blob){return 'data:'+blob.type+';base64,QQ=='}}
 };
 return {self,send,scope,requests,frames,contexts,geometries,disposed};
}

test('desktop iife starts without DOM and reports asset failures with request id',async()=>{
 const {self,scope,send,requests}=fixture();
 delete scope.require;
 const code=await bundle();
 console.log('standalone worker bytes',Buffer.byteLength(code));
 runInNewContext(code,scope);
 assert.equal(requests.length,0);
 self.missing=true;
 assert.match((await send({id:1,ship:{type:'kite'},level:1})).error,/404/);
 assert.deepEqual(requests,['https://local.test/assets/materials.png']);
 delete scope.OffscreenCanvas;
 assert.match((await send({id:2,ship:{type:'swift'},level:0})).error,/OffscreenCanvas/);
});

test('one lazy studio, real ship pose matches sync painter and failed encoding releases models',async()=>{
 const {self,scope,send,requests,frames,contexts,geometries,disposed}=fixture();
 runInNewContext(await bundle(true),scope);
 assert.equal(contexts.length,0);
 const ship=founderPreview(771,{lead:'kite',parts:[0],paint:1}).flagship;
 const job={ship,level:1};
 const first=await send({...job,id:3});
 assert.equal(first.error,undefined,first.error);
 assert.match(first.url,/^data:image\/webp;base64,/);
 self.failEncode=true;
 assert.match((await send({...job,id:4,level:0})).error,/encoder/);
 self.failEncode=false;
 assert.equal((await send({...job,id:5})).url,first.url);
 assert.equal(contexts.length,1);assert.equal(requests.length,1);
 assert.equal(contexts[0].preserveDrawingBuffer,true);
 assert.equal(frames[0].scene,frames[2].scene);
 assert.equal(frames[0].scene.children.length,3);
 const {painter,craftMaterial}=scope.api;
 const sync=painter(craftMaterial(null,{anisotropy:4,flipY:false}));
 assert.equal(sync.draw(ship,{level:1}),'image/webp:0.942');
 assert.deepEqual(frames[0].projection,frames.at(-1).projection);
 assert.deepEqual(frames[0].pose,frames.at(-1).pose);
 assert.ok(geometries.size>0);assert.equal(disposed.size,geometries.size);
});
