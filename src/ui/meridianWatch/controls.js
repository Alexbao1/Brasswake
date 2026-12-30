import {clamp} from '../../math.js';
import {ringPrints} from '../../game/polarSight.js';
import {annotate,changeLens,dragSight,notch,observedLog,setHair,setPlate,tripShutter,useSight,adjustDial} from './mechanism.js';

export function lever(v,key,fine=false){
 const q=v.instrument;
 if(!q?.polar||v.a.modal)return;
 q.msg='';
 switch(key){
 case 'back':v.action('foldGlass');return;
 case 'atlas':case 'almanac':case 'coast':
  annotate(v,q);v.openMeridian(key);return;
 case 'pause':if(!v.tactical)v.action('pause');return;
 case 'seat':if(!q.tool||q.mode!=='sight')return;q.bench=!q.bench;q.held.clear();break;
 case 'prism':q.prism=(q.prism+90)%360;break;
 case 'level':q.pitch=0;break;
 case 'film':
  if(q.mode!=='sight')return;
  if(!q.loaded&&!observedLog(v).left){q.msg='无烬膜';break}
  q.loaded=!q.loaded;break;
 case 'expose':
  if(q.mode!=='sight')return;
  q.msg=tripShutter(v,q);
  if(!q.msg)v.a.audio.play('seal',.65);
  break;
 case 'toggle':
  if(q.mode==='plate'){useSight(v,q);break}
  if(!setPlate(v,q))q.msg='无留影';
  break;
 case 'live':useSight(v,q);break;
 case 'before':case 'after':{
  const ps=ringPrints({ember:observedLog(v)});
  const at=ps.indexOf(q.plate);
  if(ps.length)setPlate(v,q,(at+(key==='before'?ps.length-1:1))%ps.length);
  break;
 }
 case 'power':changeLens(q);break;
 case 'smaller':case 'larger':
  notch(q,key==='smaller'?-1:1,fine);break;
 case 'step':q.step=(q.step+1)%3;break;
 case 'degree':case 'minute':case 'second':q.step=['degree','minute','second'].indexOf(key);break;
 case 'ink':
  if(q.mode!=='plate')return;
  q.dirty=true;annotate(v,q);v.a.audio.play('seal',.45);break;
 default:return;
 }
 if(q.msg)q.until=q.t+1.6;
 else if(!['smaller','larger','expose','ink'].includes(key))v.a.audio.play('order',.32);
}
const actions={
 KeyR:'back',Escape:'back',KeyM:'atlas',KeyB:'almanac',KeyV:'seat',KeyT:'toggle',KeyG:'film',KeyH:'prism',
 Enter:'expose',NumpadEnter:'expose',Space:'pause',KeyZ:'power',Digit0:'level',
 Digit1:'degree',Digit2:'minute',Digit3:'second',Comma:'smaller',Period:'larger',
 BracketLeft:'before',BracketRight:'after'
};
const continuous=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Period','Comma'];
export function polarKeys(v,e){
 const q=v.instrument,k=e.code;
 if(e.ctrlKey||e.metaKey||e.altKey)return true;
 if(k==='Tab')return true;
 if(['Enter','NumpadEnter','Space'].includes(k)&&e.target?.closest?.('[data-polar]'))return true;
 e.preventDefault();
 if(e.repeat)return true;
 if(continuous.includes(k)){
  q.held.add(k);
  if(k==='Comma'||k==='Period'){q.holdTime=0;q.finePress=!!e.shiftKey}
 }
 if(actions[k])lever(v,actions[k],e.shiftKey);
 return true;
}
export function releaseKey(v,code){
 const q=v?.instrument;
 if(!q?.polar)return;
 if(code)q.held.delete(code);else q.held.clear();
 if(q.mode==='plate'&&!q.held.size)annotate(v,q);
}
export function instrumentPoint(v,e){
 const a=v.a;
 const x=e.clientX/a.scale,y=e.clientY/a.scale;
 const radius=Math.min(a.H*.385,a.W*.404);
 return [(x-a.W*.5)/radius,(y-a.H*.46)/radius];
}
export function grasp(v,e){
 const q=v.instrument,[x,y]=instrumentPoint(v,e);
 const dial=e.button!==0||q.bench===false&&Math.hypot(x,y)>1.01;
 const hair=q.mode==='plate'&&!dial&&!e.shiftKey;
 v.drag={x:e.clientX,y:e.clientY,glass:true,dial,hair};
 if(hair)setHair(q,x,y);
}
export function pull(v,e){
 const q=v.instrument,d=v.drag;
 if(!d||!q?.polar)return;
 const dx=(e.clientX-d.x)/v.a.scale,dy=(e.clientY-d.y)/v.a.scale;
 d.x=e.clientX;d.y=e.clientY;
 const fine=e.shiftKey;
 if(q.bench||q.mode==='sight'&&!d.dial)dragSight(q,dx,dy,fine);
 else if(d.hair&&!fine)setHair(q,...instrumentPoint(v,e));
 else if(q.mode!=='glow'){
  const unit=fine||q.step===2?1/3600:q.step===1?1/60:.18;
  adjustDial(q,clamp((dx-dy)*(fine?.32:1),-140,140)*unit);
 }
}
export function settleDial(v){
 const q=v.instrument;
 v.drag=null;
 if(!q?.polar)return;
 if(q.mode==='plate')annotate(v,q);
}
