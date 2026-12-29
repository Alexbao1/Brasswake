import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Trusted self-contained local GLB only. One parse per asset, clone per anchor.
export async function loadBollard(bytes){
 const {scene}=await new GLTFLoader().parseAsync(bytes,'');
 scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
 return scene;
}
