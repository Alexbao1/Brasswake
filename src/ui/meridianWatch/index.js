import {createSextantFrame} from '../../view/sextantBench/index.js';
import {createStarOptics} from '../../view/starOptics/index.js';
import {mountMeridian} from '../meridianChart/index.js';
import {mountMeridianBook} from '../meridianBook/index.js';

// Keep WebGL and the chart backends out of the campaign, save format and
// low-level headless instruments. The app owns all four presentation hooks.
function layers(view){
 const rays=createStarOptics(view);
 let mount;
 try{mount=createSextantFrame(view)}
 catch(error){rays.dispose();throw error}
 return {
  draw(q){rays.draw(q);mount.draw(q)},
  canExpose(){return rays.canExpose()},
  dispose(){mount.dispose();rays.dispose()}
 };
}
export const meridian=Object.freeze({layers,chart:mountMeridian,book:mountMeridianBook});
