// The camera listens at its sea-level focus. Vertical zoom contributes a
// modest distance term so opening the tactical chart cannot silence a ship.
import {clamp} from '../math.js';

export function battleSound(e,view={},flag){
 let cue;
 switch(e.kind){
  case 'gun':cue='shot';break; // Actual discharge. 'volley' only trains guns.
  case 'mine':case 'down':case 'detonate':cue='big';break;
  case 'hit':case 'splash':cue=e.kind;break;
  case 'glance':cue='ricochet';break;
  case 'crash':cue='collision';break;
  case 'bell':cue='toll'+e.i;break;
  case 'prize':case 'chime':cue='bell';break;
  case 'device':cue=e.type==='choir'?'resonance':'go';break;
  default:return null;
 }
 const dx=(e.x??0)-(view.center?.x??0),dz=(e.z??0)-(view.center?.z??0);
 const d=Math.hypot(dx,dz),zoom=Math.max(0,view.distance||0);
 const h=view.yaw??Math.PI*.5,range=d+Math.max(0,zoom-145)*.102;
 const pan=clamp((dx*Math.sin(h)-dz*Math.cos(h))/Math.max(177,zoom*.49),-.87,.87);
 const own=flag!=null&&(e.owner===flag||e.target===flag);
 const amount=cue==='hit'?clamp(.696+(e.amount||0)/66,.72,1.19):1;
 const gain=Math.max(own?.902:.342,1/Math.sqrt(1+(range/537)**2))*amount;
 return {cue,pan,gain,far:range>675&&!own,range,own};
}

// A short owner-local cooldown removes duplicate muzzle pops from one
// battery, never a second ship. Grant the flagship a reserved slot, then
// stagger/attenuate other transients instead of piling them on one sample.
const families={
 shot:[.051,.233,5],big:[.094,.367,3],splash:[.075,.227,4],hit:[.047,.204,5],
 collision:[.18,.383,2],ricochet:[.111,.288,3],go:[.066,.21,3]
};
export class SoundBudget{
 constructor(){this.recent=new Map()}
 clear(){this.recent.clear()}
 take(s,e,t){
  const spec=families[s.cue];if(!spec)return {gain:s.gain,delay:0};
  const [cool,span,count]=spec;
  const key=e.owner??e.target??(Math.round((e.x||0)/51)+','+Math.round((e.z||0)/51));
  const events=this.recent.get(s.cue)||[];
  while(events.length&&t-events[0].t>=span)events.shift();
  if(events.length>=count+(s.own?1:0)||events.some(q=>q.key===key&&t-q.t<cool))return null;
  const n=events.length;
  events.push({t,key});this.recent.set(s.cue,events);
  const gain=s.gain*(s.own?1/Math.sqrt(1+n*.144):1/Math.sqrt(1+n*.293));
  return {gain,delay:s.own?0:Math.min(.052,n*.009+s.range*.000018)};
 }
}
