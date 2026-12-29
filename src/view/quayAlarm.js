import {clamp,smooth} from '../math.js';
import {localPoint,globalPoint,shores} from '../game/archipelago.js';
import {pierDeck} from './harbourWorks.js';

// A warning belongs to this voyage and its streamed quay. Never attach
// timers to the shared island definitions or to the captain's save.
const warnings=new WeakMap();
function passToShift(nav,alarm){
 const root=nav.view.islands?.children?.find(o=>o.name==='Harbour '+alarm.land.port);
 const basin=root?.children.find(o=>o.name==='Inner basin');
 if(basin)basin.userData.alarm=alarm;
}

function impactX(nav,land,point){
 const x=localPoint(land,point).x;
 // Voyage supplies the centre of the hull after contact. Match the keel
 // capsule in keepOff so an oblique blow reaches the crew by the bow or
 // stern. A caller that already has the contact point sends a plain {x,z}.
 const i=nav.n?.fleet?.indexOf(point)??-1;
 const hull=i>=0&&(nav.convoy?.info?.[i]??nav.friends?.[i]);
 if(!hull||!Number.isFinite(point.h))return clamp(x,-67,67);
 const h=point.h-land.yaw;
 const half=Math.max(0,(hull.length-hull.beam)*.5);
 const end=Math.abs(Math.sin(h))<.012?0:-Math.sign(Math.sin(h))*half;
 return clamp(x+Math.cos(h)*end,-67,67);
}

export function warnQuay(nav,port,point,speed=0){
 const land=shores[port],last=warnings.get(nav);
 if(!land||!Number.isFinite(point?.x)||!Number.isFinite(point?.z))return false;
 const x=impactX(nav,land,point);
 const hard=Math.abs(speed)>=2;
 if(last?.land===land&&nav.clock-last.start<3.5&&(!hard||last.hard))return false;
 const alarm={land,x,hard,start:nav.clock,reduced:!!nav.a.options?.reduced};
 alarm.call=hard?'快躲开！船撞上来了！':last?.call==='慢点儿！当心缆桩！'?'收着点，别挤着人！':'慢点儿！当心缆桩！';
 warnings.set(nav,alarm);
 passToShift(nav,alarm);
 return true;
}

// The moving longshoremen and the line handlers use the same displacement
// near one another. The fore-and-aft walking lanes stay clear of the stacks.
export function stepBack(actor,pose,alarm,t){
 if(!alarm||actor.kind!=='linesman'&&actor.kind!=='wharf')return 0;
 const d=Math.abs(pose.x-alarm.x),u=t-alarm.start-d*.009;
 if(d>=32||u<=0||u>=2.7)return 0;
 const amount=(1-smooth((d-9)/23))*(alarm.hard?1:.72);
 const shift=amount*smooth(u/.37)*(1-smooth((u-1.46)/1.24));
 const turn=Math.PI*.5-pose.h;
 pose.h+=Math.atan2(Math.sin(turn),Math.cos(turn))*shift;
 pose.z-=(alarm.reduced?.52:1.27)*shift;
 if(!alarm.reduced)pose.step+=Math.sin(u*14)*shift*(u<.44||u>1.46?.89:.12);
 if(actor.kind==='linesman'){
  pose.lean=pose.lean*(1-shift)-.19*shift;
  pose.grip*=1-shift;
  if(!alarm.speaker||d<=alarm.speaker.d){
   const p=alarm.speaker??={};
   p.d=d;p.x=pose.x;p.z=pose.z;
  }
 }
 return shift;
}

function placeBubble(p,w,h,a,blocks){
 const visible=p.visible&&p.x>23&&p.x<a.W-23&&p.y>18&&p.y<a.H-30;
 const x=visible?p.x:a.W*.5;
 for(const z of [0,-.33,.33]){
  const left=clamp(x-w*(.5+z),12,a.W-w-12);
  for(const offset of visible?[-h-18,-h-78,23]:[0,64,128]){
   const top=visible?p.y+offset:a.H*.24+offset;
   if(top<78||top+h>a.H-112)continue;
   if(blocks?.some(b=>left<b.right+5&&left+w>b.left-5&&top<b.bottom+6&&top+h>b.top-6))continue;
   return {left,top,visible};
  }
 }
 // A worker can be hidden by the bow or outside the bridge aperture.
 return {left:(a.W-w)*.5,top:a.H*.39,visible:false};
}

export function drawQuayAlarm(nav){
 const alarm=warnings.get(nav);
 if(!alarm)return;
 const {land,start,x,speaker}=alarm,elapsed=nav.clock-start;
 if(elapsed>3.12||elapsed<0){warnings.delete(nav);return}
 if(!speaker)passToShift(nav,alarm);
 if(nav.photo||nav.panel||nav.instrument||nav.scope||nav.a.modal)return;
 const p=nav.project(globalPoint(land,speaker?.x??x,land.r+(speaker?.z??40)),pierDeck+2.29);
 const g=nav.ctx;
 g.save();
 g.globalAlpha=smooth((elapsed+.04)/.12)*(1-smooth((elapsed-2.69)/.43));
 g.font='600 18px "Microsoft YaHei UI",sans-serif';g.textBaseline='middle';g.textAlign='left';
 const w=Math.ceil(g.measureText(alarm.call).width)+106,h=44;
 const {left,top,visible}=placeBubble(p,w,h,nav.a,nav.hudBoxes);
 const edge=alarm.hard?'#ffa582':'#f9cf89';
 if(visible){
  const y=p.y<top?top:top+h;
  g.strokeStyle=edge;g.lineWidth=2;g.beginPath();
  g.moveTo(clamp(p.x,left+14,left+w-14),y);g.lineTo(p.x,p.y);g.stroke();
  g.fillStyle=edge;g.beginPath();g.arc(p.x,p.y,3,0,2*Math.PI);g.fill();
 }
 g.lineWidth=1.6;g.strokeStyle=edge;g.fillStyle=alarm.hard?'#391f21f5':'#0a2836f5';
 g.beginPath();g.roundRect(left,top,w,h,9);g.fill();g.stroke();
 g.fillStyle=edge;g.fillText('码头工',left+14,top+h/2);
 g.fillStyle='#fff3db';g.fillText(alarm.call,left+81,top+h/2);
 g.restore();
}
