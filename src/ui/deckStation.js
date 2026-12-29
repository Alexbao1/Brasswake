import {D,angle,dist,heading,direction,clamp} from '../math.js';
import {shores,globalPoint,QUAY_EDGE} from '../game/archipelago.js';
import {approachPier} from '../game/roadstead.js';
import {radius} from '../game/pilotage.js';
import {observedLocally,shoreMarks} from '../game/chartPosition.js';
import {cargoDial,transitDial,liveBerth} from './berthDial.js';
import {btn,keycap} from './kit.js';
import {leadTransit} from '../game/leadingLine.js';

const fittings={
 kite:'左手掌舵，右手管帆。',
 swift:'这船转得快，舵打轻些。',
 freight:'左帆右舵。满载得早些收帆。',
 winch:'右手管帆，绞盘交给我。',
 twin:'左桨快，船头就往右偏。',
 paddle:'两轮反着转，船就能原地掉头。',
 screw:'桨能倒转。船动了，舵才管用。',
 living:'尾巴动了，轻点儿，别让它蹿出去。',
 vector:'这船能横着走。我先把墨水瓶收好。'
};
export function atNewHelm(v,force=false){
 const n=v.n,key=v.layout.family;
 if(v.drill)return;
 if(!force&&(!n.guide||n.receipt||v.currentLesson||n.seenHelms?.includes(key)||n.anchor!=='down'||n.job||n.lessonLight===false))return;
 const book=n.seenHelms??=[];
 if(!book.includes(key))book.push(key);
 const split=key==='twin'||key==='paddle';
 v.helmGreeting={id:'console-'+key,mood:'warm',text:fittings[key],forced:force,requestedWhileHidden:force&&!n.guide,until:v.clock+10,
  cue:force?{label:'舵轮转向　罗盘外圈保向'}:split?{label:'1 / 2 左车　3 / 4 右车　X 全停'}:key==='vector'?{label:'Shift + A / D 横移'}:
   {target:n.anchor==='down'?'anchor':'ahead',label:n.anchor==='down'?'起锚':'前进一挡',key:n.anchor==='down'?'Z':'W'}};
 v.refresh=0;
}


const desc=(name,hint,action)=>`<b>${name}</b>${hint?`<span>${hint}</span>`:''}${action}`;

// A range call needs a visible object. An out-of-date rumour or an escort
// alone is insufficient. The pilot can glance at it without turning the ship.
export function localMark(v){
 const {n,lead:l,convoy}=v,goal=v.goal(),near=v.closest();
 if(n.report||near?.kind==='enemy'||v.panel||v.instrument)return null;
 const cargo=[goal,near,...(v.contacts||[])].find(p=>p?.kind==='cache'&&
   observedLocally(n,p,convoy.weather==='fog'||convoy.weather==='wind')&&dist(p,l)<660);
 const manual=n.approach?.stage==='helm';
 const tiedAtHome=n.lines||(!n.job&&n.home!=null&&shoreMarks(l)?.id===n.home&&approachPier(v.c,n.home,convoy.info[0]).gap<22);
 if(cargo&&!manual&&!tiedAtHome&&(!n.job||n.job.kind==='lift')&&(!goal||goal.key===cargo.key||near?.key===cargo.key)){
  return {kind:'cargo',key:cargo.key,p:cargo,y:2.7,name:'漂流货箱',radius:radius(cargo)};
 }
 const port=n.approach?.port??shoreMarks(l)?.id;
 if(port==null)return null;
 const land=shores[port],hull=convoy.info[0],q=approachPier(v.c,port,hull);
 if(q.distance>650)return null;
 const leaving=port===n.home&&!manual&&(!goal||goal.key!=='p'+port)&&!n.job;
 if(leaving&&q.gap>24&&!n.lines&&n.legMiles>300)return null;
 const side=Math.sign(Math.cos(q.facing-land.yaw))||1;
 const point=leaving?globalPoint(land,side*240,land.r+105):
  globalPoint(land,0,land.r+QUAY_EDGE-1.22);
 const transit=!leaving&&manual&&leadTransit(n,l,hull.beam,v.view?.eye&&!v.view.cameraMoving?v.view.camera.position:null);
 if(transit)return {kind:'berth',key:'pier'+port,p:transit.a,y:22.4,name:'前后灯',q,land,side,transit};
 const flags=!leaving&&manual?[-40,40].map(x=>globalPoint(land,x,land.r+QUAY_EDGE-1.22)):null;
 return {kind:leaving?'exit':'berth',key:(leaving?'exit':'pier')+port,p:point,y:leaving?2:4.3,
  name:leaving?'出港':'泊位',q,land,side,flags};
}
export function aimAt(v,mark){
 const l=v.lead,eye=v.view.camera.position;
 const from=v.view.cameraMoving||!v.view.eye?l:eye;
 const h=direction(from,mark.p);
 const d=dist(from,mark.p);
 const pitch=Math.atan2(mark.y-(from.y||8),Math.max(1,d));
 return {angle:angle(h-l.h),tilt:clamp(pitch+.032,-.94,.55)};
}
export function localMeasurements(v,mark,coast){
 const {lead:l,n}=v,{kind,p,q}=mark;
 const h=direction(l,p),d=dist(l,p),r=angle(h-l.h);
 const sign=l.speed<0?-1:1;
 const ahead=(l.vx||0)*Math.cos(h)+(l.vz||0)*Math.sin(h);
 if(kind==='cargo')return [cargoDial(r,d,mark.radius,coast,sign<0,ahead),''];
 if(kind==='exit'){
  const away=(l.vz||0)*Math.cos(mark.land.yaw)-(l.vx||0)*Math.sin(mark.land.yaw);
  const hint=n.lines?'已系缆':away<-.05?'靠近护舷':'出港 '+heading(h);
  return [q.side+'离岸 '+Math.max(0,q.gap).toFixed(1)+' 米',hint];
 }
 if(mark.transit)return [transitDial(mark.transit,q.gap),''];
 return [liveBerth(v,q,coast),''];
}
export function pilotNote(v,coastRange){
 const host=document.getElementById('nearLens');
 if(!host)return;
 const mark=v.mode!=='chart'&&!v.photo&&!v.n.job&&!v.instrument&&!v.n.sight&&!v.weatherPeek&&!v.convoy.contact&&localMark(v);
 if(!mark){
  if(!host.hidden)host.hidden=true;
  if(v.focusMark)v.releaseMark();
  return;
 }
 const coast=mark.kind==='berth'&&!mark.transit?coastRange(v,true):
  mark.kind==='cargo'&&Math.abs(v.lead.speed)>.1?coastRange(v):0;
 const [title,info]=localMeasurements(v,mark,coast);
 const html=desc(title,info,btn('nav:bearing',keycap('H')+(v.focusMark?'回正':mark.kind==='exit'?'看出港方向':mark.kind==='cargo'?'看货箱':mark.transit?'看前后灯':'看泊位'),'sml','只转头看，船头方向不变'));
 if(html!==host._html){host._html=html;host.innerHTML=html}
 host.hidden=false;
}
export function markGlance(v,mark){
 if(!mark||v.view.cameraMoving||mark.transit)return;
 const g=v.ctx,{W,H}=v.a;
 g.save();g.lineWidth=1.6;g.strokeStyle='#fff0b2';g.shadowColor='#081b23';g.shadowBlur=4;
 const sights=mark.flags||[mark.p];
 for(const p of sights){
  const q=v.project(p,mark.flags?14.7:mark.y);
  if(!q.visible||q.x<18||q.x>W-18||q.y<90||q.y>H-236)continue;
  const r=clamp(3200/Math.max(1,dist(v.lead,p)),13,49);
  g.save();g.translate(q.x,q.y);g.beginPath();
  for(let i=0;i<4;i++){g.moveTo(r*.49,-r);g.lineTo(r,-r);g.lineTo(r,-r*.49);g.rotate(Math.PI/2)}
  g.stroke();g.restore();
 }
 g.restore();
}
