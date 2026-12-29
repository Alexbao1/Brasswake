import {startCareer,moor,actStory,engagePatrol} from '../../../src/game/campaign.js';
import {Convoy,holdCourse,drive,toggleAnchor,targetOf,brake,startSalvage,sailTo,berths} from '../../../src/game/voyage.js';
import {firstBearing,salvageStep} from '../../../src/game/sailLesson.js';
import {meridianChapter as pack} from '../../../src/game/meridianChapter.js';
import {read} from '../../../src/game/story.js';
import {serialized,parseArchive} from '../../../src/ui/archive.js';
import {compareReady,fileLight} from '../../../src/game/coveEvents.js';
import {dist} from '../../../src/math.js';
export {pack};
export function beginning(seed=32){
 const c=startCareer({lead:'freight',seed,pack});
 for(const id of ['t_wake','t_ash','t_chart']){
  if(c.story.at!==id)throw Error('unexpected story '+c.story.at);
  read(pack,c.story,c.at,999);const why=actStory(c,pack,0);if(why)throw Error(why);
 }
 return new Convoy(c);
}
export const reload=c=>parseArchive(serialized(c),pack);
export function raised(seed=32,reaction=1,log=()=>{}){
 const v=beginning(seed),{c,n,lead:l}=v,box=targetOf(c,'c0');
 holdCourse(n,firstBearing);toggleAnchor(n);v.step(4);drive(n,1);v.step(2);drive(n,2);
 for(let i=0;i<360;i++){
  v.step(1);if(!n.survey.finds.includes(0))continue;
  const phase=salvageStep(n,box);
  if(['watch','coast','chain'].includes(phase))continue;
  log([phase,n.time|0,dist(l,box)|0,l.speed.toFixed(2),n.anchor,n.report]);
  if(reaction>1)v.step(reaction-1);
  if(phase==='reef')drive(n,1);
  else if(phase==='stop')brake(n);
  else if(phase==='anchor')toggleAnchor(n);
  else if(phase==='lift'){
   const err=startSalvage(c,0);if(err)throw Error(err);
   v.step(n.job.total+1);break;
  }else break;
 }
 if(!c.tide.lifted)throw Error('missed, '+(dist(l,box)|0)+' m, '+n.anchor+', '+n.report?.id);
 return v;
}
export function run(seed,act,wait=1){
 const log=console.log;
 const v=raised(seed,wait,log),{c,n,lead:l}=v;
 log('lifted',n.time|0,Math.round(l.x),Math.round(l.z),compareReady(v),c.tide.sites);
 if(compareReady(v))fileLight(v,'white');
 reload(c);
 if(act==='home'){
  toggleAnchor(n);v.step(5);log('route',sailTo(n,berths[0]));
 }
 for(let i=0;i<880;i++){
  v.step(.6);
  if(n.report){
   log('reported',n.time|0,n.report.id,dist(l,targetOf(c,'e'+n.report.id))|0);
   n.report=null;
  }
  if(v.forced!=null){
   const id=v.forced;
   log('fight',n.time|0,id,dist(l,berths[0])|0,engagePatrol(c,id,false));
   log('hulls',reload(c).battle?.spec.enemies);return;
  }
  if(act==='home'&&dist(l,berths[0])<145&&Math.abs(l.speed)<.55){
   if(n.anchor==='up')toggleAnchor(n);
   if(n.anchor==='down'){
    log('moor',moor(c,0),c.tide.paid,c.fleet.length,c.story.at);
    reload(c);return;
   }
  }
 }
 log('end',n.time|0,dist(l,berths[0])|0,n.anchor,n.path.length,n.impacts,n.lastImpact,n.gear);
}
if(process.argv[1]?.endsWith('voyages.mjs'))run(+process.argv[2]||32,process.argv[3]||'home',+process.argv[4]||1);
