// Isolated shader probe. Do not load an image, renderer, or a live game.
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
const reference=new URL('../../../../.coordination/ref18-water/view/',import.meta.url);
const hooks=registerHooks({
 resolve(id,ctx,next){
  if(/\.(png|webp|jpeg|jpg)$/.test(id))return {url:'data:text/javascript,export default ""',shortCircuit:true};
  const r=next(id,ctx);
  if(ctx.parentURL?.endsWith('?frozen')&&/\/(seaState|waveGroups)\.js$/.test(r.url))r.url+='?frozen';
  return r;
 },
 load(url,ctx,next){
  const old=url.endsWith('?frozen');
  const name=new URL(url).pathname.split('/').at(-1);
  const r=old?{shortCircuit:true,format:'module',source:readFileSync(new URL(name,reference),'utf8')}:next(url,ctx);
  if(name==='ocean.js')r.source+='\nexport {waterVertex,waterFragment,grid};';
  return r;
 }
});
export const current=await import('../../../src/view/ocean.js');
export const {noiseTexture}=await import('../../../src/view/forge.js');
export const original=existsSync(new URL('ocean.js',reference))?await import('../../../src/view/ocean.js?frozen'):null;
export const {SeaState}=await import('../../../src/view/seaState.js');
export const BeforeState=original?(await import('../../../src/view/seaState.js?frozen')).SeaState:null;
hooks.deregister();
