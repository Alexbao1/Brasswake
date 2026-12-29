import * as T from 'three';
import swatches from '../../assets/materials.png';

// Use the same hand-painted base materials in harbour, in battle and on portrait plates.
// A data URI keeps the downloadable edition usable without a local HTTP server.
export function pigments(){
 return finishPigments(new T.TextureLoader().load(swatches));
}
export function finishPigments(t){
 t.flipY=false;t.anisotropy=4;t.minFilter=T.LinearMipmapLinearFilter;
 return t;
}
