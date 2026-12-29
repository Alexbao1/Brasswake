// Isolated in-memory WebGL harness. Does not start the game or a server.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../../qa/modelling/',import.meta.url);
const js=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Forge,noiseTexture,ROCK} from './src/view/forge.js';
import {bollard} from './src/view/harbourWorks.js';
import {plankedDeck} from './src/view/wharfTimber.js';
import {shoreMaterial} from './src/view/shoreMaterial.js';
import {coastTrial} from './src/view/modelling/coastTrial.js';
import {loadBollard} from './src/view/modelling/bollard.js';
window.compare=async base64=>{
 const sample=await loadBollard(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer);
 const r=new T.WebGLRenderer({antialias:true});
 r.setSize(760,500);r.toneMapping=T.ACESFilmicToneMapping;
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
 const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment()).texture;
 const noise=noiseTexture(),camera=new T.PerspectiveCamera(36,760/500,.05,300);
 const canvas=document.createElement('canvas');canvas.width=1520;canvas.height=1000;
 const ctx=canvas.getContext('2d');
 for(let i=0;i<4;i++){
  const scene=new T.Scene(),sun=new T.DirectionalLight(0xffebcf,2.6);
  scene.background=new T.Color(0xadcbd2);scene.environment=env;scene.environmentIntensity=.55;
  scene.add(sun,new T.HemisphereLight(0xe0efff,0xc2a085,1.1));
  sun.position.set(-3,9,4);sun.castShadow=true;sun.shadow.normalBias=.008;
  sun.shadow.mapSize.setScalar(1024);
  const mat=shoreMaterial(noise,noise,new T.Vector4(0,0,0,0));
  const b=new Forge('compare',1);
  if(i<2){
   camera.position.set(1.8,5.1,3.25);camera.lookAt(0,3.64,0);
   plankedDeck(b,0,3.13,0,10,10,true);
   if(i===0)bollard(b,0,0,3.13);
   else{sample.position.y=3.13;scene.add(sample)}
  }else{
   if(i===3)coastTrial(mat);
   camera.position.set(2,5,6);camera.lookAt(0,4,-1);
   plankedDeck(b,0,3.13,0,14,7,true);
   for(let j=-4;j<5;j++)b.cyl(j*2.8,1,-6+Math.sin(j),2.4,16,0x918474,ROCK,7,1.7,false);
  }
  scene.add(b.mesh(mat,true));r.render(scene,camera);
  ctx.drawImage(r.domElement,(i%2)*760,Math.floor(i/2)*500);
 }
 return canvas.toDataURL();
};` }});
const browser=await chromium.launch({channel:'msedge',headless:true,args:[]});
try{
 const page=await browser.newPage(),errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addScriptTag({content:js.outputFiles[0].text});
 const png=await page.evaluate(s=>window.compare(s),(await readFile(new URL('bollard.glb',root))).toString('base64'));
 if(errors.length)throw Error(errors.join('\n'));
 await writeFile(new URL('compare.png',root),Buffer.from(png.split(',')[1],'base64'));
}finally{await browser.close()}

