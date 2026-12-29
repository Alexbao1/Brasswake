// Isolated material import. Expose only the two GLSL strings and grid to
// the offscreen check. Never instantiate the texture loader or a game.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const hooks=registerHooks({
 resolve(s,ctx,next){
  if(/\.(png|webp|jpeg|jpg)$/.test(s))return {url:'data:text/javascript,export default ""',shortCircuit:true};
  return next(s,ctx);
 },
 load(url,ctx,next){
  const res=next(url,ctx);
  if(url.endsWith('/view/ocean.js?old')){
   res.source=readFileSync(new URL('../../../../.coordination/ref18/view/ocean.js',import.meta.url),'utf8');
  }
  if(url.endsWith('/view/ocean.js')||url.endsWith('/view/ocean.js?old'))res.source+='\nexport {waterVertex,waterFragment,grid};';
  return res;
 }
});
export const {Ocean,WEATHER,waterVertex,waterFragment,grid}=await import('../../../src/view/ocean.js');
export const oldMaterial=process.argv.includes('--old')?await import('../../../src/view/ocean.js?old'):null;
export const {noiseTexture}=await import('../../../src/view/forge.js');
hooks.deregister();
