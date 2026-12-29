import {supplyAt,takeFilms,dockingState,sightSupply} from '../game/roadsteadCall.js';
import {btn,keycap} from './kit.js';

// The lookout recognises a signal. Neither the camera nor a local
// observation writes a course, survey, player position or destination.
export function islandWatch(v){
 const {convoy:q,n}=v;
 if(!n.ember||v.drill||v.instrument||v.panel||v.photo||v.foot||v.awayStep||n.report||n.job||
    q.contact||q.threat||q.forced!=null||n.time<(v.nextLightCheck||0))return;
 v.nextLightCheck=n.time+.65;
 const s=sightSupply(q);
 if(!s)return;
 const log=v.signalTimes??=new Map();
 if(n.time-(log.get(s.id)??-Infinity)<180)return;
 log.set(s.id,n.time);
 if(!q.newLight)v.a.say(s.signal+'　'+s.name+' · 补给灯');
 v.refresh=0;
}
export function supplyCue(v,near){
 const q=v.convoy,n=v.n;
 if(near||!q||n.job||n.report||v.drill||v.teaching||q.contact||q.threat||n.approach||n.detail||n.path?.length)return null;
 const s=supplyAt(n);
 if(!s)return null;
 const state=dockingState(q,s),served=n.ember.call===s.id;
 return {title:s.name+' · 锚地',note:served?s.work:state||'烬膜　'+n.ember.left+' / 3',
  actions:state?'':btn('nav:supply:'+s.id,keycap('F')+'靠泊补片','primary big',s.work)};
}
export function replenish(v,id){
 const r=takeFilms(v.convoy,id);
 if(r.error){v.a.say(r.error,true);return false}
 v.a.audio.play('lines',.62);v.refresh=0;
 v.a.say(r.name+'　烬膜 +'+r.count);v.a.persist();
 return true;
}
