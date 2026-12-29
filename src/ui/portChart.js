// Port charts never launch a convoy. Give the shared renderer the ink and
// named objects the crew can file ashore, not a copy of the live simulation.
import {dist,direction,heading} from '../math.js';
import {berths} from '../game/archipelago.js';
import {openLog} from '../game/survey.js';
import {mile} from '../game/openingPassage.js';
import {cacheAt} from '../game/pilotage.js';
import {reportedMark} from '../game/sightings.js';
import {knownLight,lights} from '../game/lights.js';
import {drawMap,mapHit,distance,printedPort,publicHint} from './seaChart.js';
import {plotSpace,zoomSheet,paperPixel,paperUnder,zoomCenter,panSheet,onSheet as constrain} from './paperScale.js';

export function portPaper(c){
 const log=c.cruise;
 const n={
  passage:log?.passage??(c.openingLetter?{}:undefined),
  survey:log?.survey,collected:log?.collected||[],cacheRest:log?.cacheRest,
  time:log?.time,respite:log?.respite||{},receipt:log?.receipt,
  coastBook:{forge:log?.coastBook?.forge,south:log?.coastBook?.south}
 };
 const visited=c.visited.includes(c.at)?c.visited:[...c.visited,c.at];
 const paper={at:c.at,visited,day:c.day,trips:c.trips,cruise:n};
 // Legacy saves may predate surveys. Bootstrap the same visited-port patches
 // that openLog uses at sea, on this temporary object only.
 const survey=n.survey||openLog(paper);
 const ports=berths.filter(p=>printedPort(paper,p));
 const visible=ports.slice(),echoes=[];
 for(const id of survey.finds||[]){
  if(n.collected.includes(id))continue;
  const item=cacheAt(n,id);
  if(item)visible.push({x:item.x,z:item.z,name:item.name,id,kind:'cache'});
 }
 for(const id of Object.keys(survey.reports||{})){
  const echo=reportedMark(paper,+id);
  if(echo)echoes.push({...echo,lastId:+id});
 }
 return {paper,ports,filed:{visible,echoes}};
}

const point=p=>({x:p.x,z:p.z});

const sheetOf=(a)=>a.screen?.querySelector('#portMap');
const states=new WeakMap();

// A sheet may be redrawn after a cargo or plan change. Retain only the
// reader's view, never a cached roster, an old chart, or a canvas reference.
export function mountPortChart(a){
 const canvas=sheetOf(a);
 if(!canvas||a.page!=='chart'||a.c?.cruise?.underway)return;
 const {paper,ports,filed}=portPaper(a.c);
 const home=berths[paper.at],target=ports.find(p=>p.id===a.to&&p.id!==paper.at);
 let view=states.get(a);
 if(!view||view.owner!==a.c||view.at!==paper.at){
  view={owner:a.c,at:paper.at,center:point(home),level:0,foot:null,search:null};
  states.set(a,view);
 }
 const panel=canvas.closest('.chartPanel');
 const display=panel.querySelector('.chartReading');
 const source=canvas.ownerDocument.createElement('canvas');
 source.width=canvas.width;source.height=canvas.height;
 const g=canvas.getContext('2d'),cache=source.getContext('2d');
 const current=()=>a.page==='chart'&&a.c===view.owner&&a.c.at===view.at&&sheetOf(a)===canvas&&!a.modal&&!a.c.cruise?.underway;
 let drag=null,discardClick=false;
 const reset=(dx=0,dy=0)=>{
  g.clearRect(0,0,canvas.width,canvas.height);g.drawImage(source,dx,dy);
  display.textContent=view.search!=null?lights[view.search].clue:
   view.foot?'尺脚已落 · 移动鼠标量图':'本港外锚地 · '+home.name;
 };
 const paint=()=>{
  if(view.search!=null&&(!publicHint(paper,view.search)||knownLight(paper.cruise,lights[view.search].key)))view.search=null;
  canvas._paper={...view.center,level:view.level,foot:view.foot,search:view.search};
  drawMap(canvas,paper,target,true,false,filed);
  cache.clearRect(0,0,source.width,source.height);cache.drawImage(canvas,0,0);
  for(const button of panel.querySelectorAll('[data-level]')){
   const active=+button.dataset.level===view.level;
   button.classList.toggle('aqua',active);button.setAttribute('aria-pressed',String(active));
  }
  panel.querySelector('[data-act="portMap:out"]').disabled=view.level===0;
  panel.querySelector('[data-act="portMap:in"]').disabled=zoomSheet(view.level,'in')===view.level;
  panel.querySelector('[data-act="portMap:clear"]').disabled=!view.foot&&view.search==null;
  reset();
 };
 const pixel=e=>paperPixel(canvas,e);
 const zoom=(level,anchor)=>{
  if(level===view.level&&(level||!view.center.panned))return;
  if(!level)view.center=point(home);
  else view.center=zoomCenter(canvas,level,anchor);
  view.level=level;paint();
 };
 canvas._portCommand=(v,id)=>{
  if(!current())return false;
  if(v==='clear'){view.foot=null;view.search=null}
  else if(v==='light'){
   if(!publicHint(paper,+id)||knownLight(paper.cruise,lights[+id].key))return false;
   view.search=view.search===+id?null:+id;view.level=0;view.center=point(home);
  }else if(v==='tower'){
   const tower=lights[+id];
   if(!tower||!knownLight(paper.cruise,tower.key))return false;
   view.center=point(tower);view.level=2;view.search=null;
  }else if(v==='target'){
   if(!target)return false;
   view.center=point(target);view.level=2;view.search=null;
  }else if(v==='home'){
   view.center=point(home);view.level=2;view.search=null;
  }else if(v==='region'||v==='local'){
   view.level=v==='region'?1:2;
  }else if(['in','out','all'].includes(v)){
   zoom(zoomSheet(view.level,v));return true;
  }else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(v)){
   view.level ||= 1;
   const {k}=plotSpace({width:canvas.width,height:canvas.height,_paper:{...view.center,level:view.level}});
   const dx=Number(v==='ArrowRight')-Number(v==='ArrowLeft'),dz=Number(v==='ArrowDown')-Number(v==='ArrowUp');
   view.center=constrain(view.center.x+dx*canvas.width*.2/k,view.center.z+dz*canvas.height*.2/k);
  }else return false;
  paint();return true;
 };
 canvas.onwheel=e=>{
  if(!current())return;
  e.preventDefault();e.stopPropagation();
  if(!drag&&e.deltaY)zoom(zoomSheet(view.level,e.deltaY>0?'out':'in'),pixel(e));
 };
 canvas.oncontextmenu=e=>{
  e.preventDefault();e.stopPropagation();if(!current())return;
  view.foot=view.foot?null:paperUnder(canvas,pixel(e));paint();
 };
 canvas.onpointerdown=e=>{
  if(!current()||e.button!==0)return;
  discardClick=false;
  drag={id:e.pointerId,from:pixel(e),pan:panSheet(canvas,p=>{
   if(current()){view.center={...p,panned:true};paint()}
  })};
  canvas.setPointerCapture?.(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!current())return;
  if(drag){
   if(e.pointerId!==drag.id)return;
   const [u,v]=pixel(e),dx=u-drag.from[0],dy=v-drag.from[1];
   if(Math.hypot(dx,dy)>8)discardClick=true;
   if(discardClick)drag.pan(dx,dy);
   return;
  }
  reset();
  const pick=mapHit(canvas,e,paper),{at}=plotSpace(canvas),[x,y]=at(pick);
  const origin=view.foot||home;
  g.save();g.lineWidth=3;g.strokeStyle='#ffe2a0';
  if(view.foot){g.setLineDash([12,7]);g.beginPath();g.moveTo(...at(view.foot));g.lineTo(x,y);g.stroke();g.setLineDash([])}
  g.beginPath();g.arc(x,y,19,0,Math.PI*2);g.stroke();g.restore();
  if(pick.kind==='trace'){display.textContent=pick.note;return}
  const label=pick.name;
  const metres=dist(origin,pick);
  const measure=metres<1?'':(view.foot?'尺脚':'本港外锚地')+'量起　'+heading(direction(origin,pick))+
   '　'+distance(origin,pick)+'　'+(metres/mile).toFixed(2)+' 海里';
  display.textContent=[label,measure].filter(Boolean).join(' · ')||home.name;
 };
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const [u,v]=pixel(e),[x,y]=drag.from,{pan}=drag;
  drag=null;
  if(Math.hypot(u-x,v-y)>8)discardClick=true;
  if(discardClick)pan(u-x,v-y,true);
 };
 canvas.onpointercancel=()=>{drag?.pan(0,0,true);drag=null;discardClick=true;reset()};
 canvas.onpointerleave=()=>{if(!drag)reset()};
 canvas.onclick=e=>{
  if(!current()||discardClick){discardClick=false;return}
  const pick=mapHit(canvas,e,paper);
  if(pick.kind==='port')a.click(pick.id===paper.at?'portInfo':'choosePort:'+pick.id);
  else{
   view.center=point(pick);view.level ||= 1;paint();
  }
 };
 paint();
}

export function portChartCommand(a,v,id){
 return sheetOf(a)?._portCommand?.(v,id)??false;
}
export function portChartKey(a,e){
 if(a.page!=='chart'||!a.c||a.c.cruise?.underway||a.modal||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||
    e.target?.closest?.('input,select,textarea,[contenteditable=true]'))return false;
 const k=e.code||'';
 if(k==='KeyM'){
  e.preventDefault();if(!e.repeat)a.go('port');return true;
 }
 const order={Minus:'out',NumpadSubtract:'out',Equal:'in',NumpadAdd:'in',Digit0:'all',Numpad0:'all',Home:'home'}[k]||
  (k.startsWith('Arrow')?k:null);
 if(!order||!portChartCommand(a,order))return false;
 e.preventDefault();return true;
}
