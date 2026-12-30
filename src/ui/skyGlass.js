import {angle,D,clamp,esc,heading,cardinal,xy} from '../math.js';
import {instruments,sightLine,sightError,inTolerance,takeSight,courseSlip} from '../game/sextant.js';
import {sightReceiptText} from '../game/paperLog.js';
import {fisherSlip} from '../game/openingPassage.js';
import {followingClue,lampPassage} from '../game/lampPassage.js';
import {sightSheet,putSight,pencil,sightDelta,ringAngle} from '../game/sightPlot.js';
import {skyPosition,canHandOff} from '../game/reckoning.js';
import {dms,dialTime,hiddenSky} from '../game/almanac.js';
import {btn,keycap} from './kit.js';
import {starMenu,starLine,reading,doublePrint,readAngle} from '../game/skyLines.js';
import {expose} from '../game/emberLens.js';
import {watchCard} from './northCard.js';
import {aimPolar,polarInstrument,notch,setPlate,sightValues,stowInstrument} from './meridianWatch/mechanism.js';
import {drawPolar,mountDial,removePolar} from './meridianWatch/display.js';
import {polarKeys,lever} from './meridianWatch/controls.js';

const by=id=>document.getElementById(id);
const delta=x=>Math.abs(x)<.05*D?'修正 0°':(x<0?'左修 ':'右修 ')+Math.abs(x/D).toFixed(1)+'°';
const offsetSignal=err=>err>0?'↓ 偏高':'↑ 偏低';
function observations(v,first){
 const n=v.n,{weather,cloud}=v.convoy;
 const lights=!v.tactical&&!first?instruments(n,weather).filter(k=>k.startsWith('lamp')):[];
 const list=n.ember.left&&!v.a?.meridian?starMenu(n,weather,cloud,first?.line).map(o=>o.kind):[];
 return [...lights,...list];
}
function receipt(v,q,host){
 const log=v.n.ember;
 const marks=q.plate?.pair.map(r=>`<div><span>${esc(r.name)}</span><b>${readAngle(r.alt)}</b></div>`).join('')||
   `<div><span>${esc(q.line.name)}</span><b>${heading(q.line.bearing)}</b></div><div><span>估计灯距</span><b>${q.lampRange} 米</b></div>`;
 host.innerHTML=`<section class="glassBoard receipt emberResult">
  <small>烬镜　${dialTime(q.line)}　${q.plate?'余 '+log.left+' 张':'望灯 · 免烬膜'}</small>
  <div class="emberMeasures">${marks}</div>
  <footer>${q.plate&&!v.tactical?btn('nav:cross',keycap('M')+'海图交会','primary'):''}
  ${btn('nav:foldGlass',keycap('R')+'收起')}</footer></section>`;
}
function recordAngle(v,q,line){
 const fail=()=>note(v,offsetSignal(sightError(line,q.index)));
 if(!inTolerance(sightError(line,q.index)))return fail();
 if(line.top){
  // Vertical angle to a lighthouse. A bearing and a rough range only.
  const observed=line.altitude/D;
  const alt=observed+clamp((q.index-observed)*.18,-observed*.2,observed*.2);
  q.lampRange=Math.max(10,Math.round(line.height/Math.tan(alt*D)/10)*10);
  v.n.ember.lamp={at:v.n.time,name:line.name,bearing:line.bearing,range:q.lampRange};
 }else{
  const result=reading(line,q.index);
  if(!result)return fail();
  if(!q.first){
   // The held exposure is discarded with the instrument on cancel.
   q.first={line,angle:result};
   openGlass(v,true);
   return;
  }
  const plate=doublePrint(v.n,q.first.angle,result);
  const e=v.tactical?v.a.c.cruise.ember:v.n.ember;
  if(!plate||!expose(e,plate,!!v.tactical)){
   closeGlass(v);v.a.say(!e?.left?'没烬膜':'本时刻已印片');return;
  }
  if(v.tactical)v.n.ember=structuredClone(e);
  q.plate=plate;
 }
 q.shot={at:v.n.time,read:q.index};q.line=line;q.fix=true;
 renderGlass(v);v.a.audio.play('seal',.7);v.a.persist();v.refresh=0;
}
function read(v){
 const q=v.instrument;
 if(!q)return;
 if(q.ash&&!q.kind.startsWith('lamp'))return starLine(v.n,v.convoy.weather,v.convoy.cloud,q.kind);
 const eye=v.view.cameraMoving||!v.view.eye?null:v.view.camera.position;
 return sightLine(v.n,v.convoy.weather,q.kind,v.sightEye?.(eye)||eye);
}
function update(id,t){const e=by(id);if(e&&e.textContent!==t)e.textContent=t}
function note(v,t){update('glassAdvice',t)}
export function renderGlass(v){
 const q=v.instrument,host=by('glassDesk'),root=by('voyage');
 v.view.ocean?.useEmberLens?.(!!(q?.ash&&q.inspect&&q.line?.polar));
 if(!host||!root)return;
 host.classList.remove('inspecting','onLine');
 root.classList.toggle('atGlass',!!q);
 root.classList.toggle('readSlip',!!q?.fix);
 root.classList.toggle('polarOptic',!!q?.polar);
 if(q?.polar){host.dataset.stage='lens';mountDial(v,host);return}
 if(!q){host.innerHTML='';return}
 const line=q.line,alternate=q.ash?q.alternate:instruments(v.n,v.convoy.weather).filter(k=>!v.tactical||!k.startsWith('lamp')).length>1;
 host.dataset.stage=q.fix?'fixed':q.inspect?'search':'index';
 if(q.fix){
  if(q.ash)return receipt(v,q,host);
  const f=q.fix,s=q.slip;
  const manual=sightReceiptText(v.n);
  const discrepancy=manual?'测位读数':f.error<=f.precision?'船位相符':'向'+cardinal(f.bearing)+'修正约 '+Math.max(10,Math.round(f.error/10)*10)+' 米';
  const ref=line.top?'塔距 '+Math.round(f.range)+' 米':line.kind==='star'?'北辰定纬':'测位';
  const extra=s?`<div class="slipRoute"><span>${s.fisher?`木箱方向　${heading(s.bearing)}`:`${esc(q.goal)}　理论航向 ${heading(s.bearing)}`}</span>
   <span>${s.fisher?'约 '+(s.range/1852).toFixed(1)+' 海里':s.tack?'顶风 · 换舷':s.drift?'漂移　'+delta(s.correction):'直航'}</span></div>
   <div class="setCourse">${btn('nav:trimGlass:down','−','sml','逗号 −1° · Shift −5°')}<strong id="glassCourse"></strong>${btn('nav:trimGlass:up','+','sml','句号 +1° · Shift +5°')}</div>`:'';
  host.innerHTML=`<section class="glassBoard receipt"><small>${dialTime(line)}　${line.name}　高度 ${dms(q.shot.read)}</small>
   <h3>${discrepancy}</h3><p>${manual?esc(manual):`${ref}　<i class="logWash"></i>误差约 ${Math.ceil(f.precision/10)*10} 米`}</p>${extra}
   <div class="glassPractice">${v.tactical?(q.logged?'战时观测 · 已记入日志':'本舰观测 · 未记录'):canHandOff(v.n)?'Shift R　航海士':'手测 '+(v.n.sights?.count||0)+' / 3　·　间隔 30 秒'}</div>
   <footer>${s?btn('nav:adoptGlass',keycap('Enter')+(s.fisher&&v.n.anchor==='down'?'设定航向':'保向'),'primary','手动避礁 · 手动换舷'):''}
   ${btn('nav:foldGlass',keycap('R')+(s?'仅记录':'收起'),s?'':'primary')}</footer></section>`;
  if(s)by('glassCourse').textContent='拟定航向 '+heading(s.course+q.trim);
  return;
 }
 const log=line.top? '灯高 '+line.top.y.toFixed(1)+' 米　'+line.code:q.ash?(q.first?q.first.angle.name+'　'+readAngle(q.first.angle.alt):'烬膜　'+v.n.ember.left+' / 3'):'';
 const switcher=alternate?btn('nav:nextGlass',keycap('N')+'换目标','ghost sml'):'';
 const knob=(key,name,label)=>btn('nav:glassPen:'+key,name,'sml','',false,'aria-label="'+label+'"');
 const crew=!q.ash&&!v.tactical&&canHandOff(v.n)?btn('nav:crewSight',keycap('Shift R')+'航海士','ghost sml'):'';
 host.innerHTML=`<section class="glassBoard" aria-label="${q.ash?'烬镜':'六分仪'}">
  <header><b>${q.ash?line.top?'望灯':q.first?'烬镜 2/2':'烬镜 1/2':'六分仪'}</b>　${line.name}${switcher}</header>
  ${log&&q.inspect?`<p>${log}</p>`:''}
  <div class="readAngles"><small id="watchDial"></small>
   ${line.kind==='star'&&q.inspect?'<figure id="northCard"></figure>':''}
   <div class="indexDrive">${q.inspect?'':btn('nav:trimGlass:down','↓','sml','',false,'aria-label="下调"')}<strong id="glassIndex"></strong>${q.inspect?'':btn('nav:trimGlass:up','↑','sml','',false,'aria-label="上调"')}</div>
   ${q.inspect?`<div class="aimKnobs">${knob('left','←','左转')}${knob('right','→','右转')}${knob('up','↑','抬镜')}${knob('down','↓','压镜')}</div>`:''}
  </div>
  <div class="glassRule"><p id="glassAdvice" role="status"></p><small>${q.inspect?'3°':'0.5°'}　${keycap('Shift')} ${q.inspect?'0.5°':'0.1°'}</small></div>
  <footer>${btn('nav:sight',keycap('R')+(q.inspect?'对海平线':!q.ash?'测位':line.top?'估灯距':q.first?'印片 · 1 张':'记角度'),'ghost','Enter',true,'id="readGlass"')}${btn('nav:foldGlass',keycap('Esc')+'收起')}</footer>
  <div class="glassCrew">${crew}${q.inspect?'<small>'+keycap('← ↑ ↓ →')+'</small>':btn('nav:lookGlass',keycap('Q')+'重瞄','ghost sml')}</div>
 </section>`;
}
export function openGlass(v,next=false,from='sight',index=-1){
 const {n,convoy}=v;
 if(n.job||n.report||n.sight>0||v.photo||v.panel){
  v.a.say(n.job?'甲板作业中':n.sight?'航海士测位中':'暂不可观测');return;
 }
 const old=v.instrument,ash=!!n.ember,first=next?old?.first:null;
 if(ash&&v.a?.meridian&&!next&&from!=='coast'){
  v.releaseMark();v.resetInput();v.rate=1;
  const q=v.instrument=polarInstrument(v);
  q.coast=!!observations(v).length;
  if(from==='plate')setPlate(v,q,index);
  if(v.mode==='chart')v.changeView('bow',false);
  sightValues(v,q);
  renderGlass(v);v.a.audio.play('order',.45);v.refresh=0;return;
 }
 const opts=ash?observations(v,first):instruments(n,convoy.weather).filter(k=>!v.tactical||!k.startsWith('lamp'));
 if(!opts.length){
  if(ash&&first)closeGlass(v);
  const reason=ash?(!n.ember.left?'没烬膜':'可见天体不足'):
   hiddenSky(convoy.weather,skyPosition(n,n.fleet[0],convoy.cloud)).split(/[。，]/,1)[0];
  v.a.say(reason);return;
 }
 const kind=opts[next&&old?(opts.indexOf(old.kind)+1)%opts.length:0];
 const line=ash&&!kind.startsWith('lamp')?starLine(n,convoy.weather,convoy.cloud,kind):sightLine(n,convoy.weather,kind);
 if(!line){v.a.say('目标不可见');return}
 v.releaseMark();v.resetInput();v.rate=1;
 const home=old?.home||{mode:v.mode,look:v.look,tilt:v.tilt};
 // Start on the player's horizon, never on the computed celestial line.
 const yaw=old?.yaw??angle(v.lead.h+(v.mode==='chart'?0:v.look||0));
 const pitch=old?.pitch??clamp(v.mode==='chart'?.055:v.tilt||0,0,Math.PI/2);
 v.instrument={kind,ash,first,alternate:opts.length>1,index:0,yaw,pitch,line,home,trim:0,inspect:true,ready:false};
 if(v.mode==='chart')v.changeView('bow',false);
 renderGlass(v);v.a.audio.play('order',.45);v.refresh=0;
}
export function releaseGlass(v){
 const q=v?.instrument;
 if(q?.polar){removePolar(v,q);stowInstrument(v,q)}
}
export function closeGlass(v,restore=true){
 const q=v.instrument;if(!q)return;
 releaseGlass(v);
 v.instrument=null;
 v.resetInput();
 if(restore){
  if(v.mode!==q.home.mode)v.changeView(q.home.mode,false);
  v.look=q.home.look;v.tilt=q.home.tilt;
  if(q.polar){v.gaze=q.home.gaze;v.elevation=q.home.elevation}
 }
 renderGlass(v);v.refresh=0;v.onGlassClose?.();
}

function seek(v,h,tilt){
 const q=v.instrument;
 if(!q?.inspect)return;
 q.yaw=angle(q.yaw+h);
 q.pitch=clamp(q.pitch+tilt,-.025,Math.PI/2-.002);
 q.ready=false;
}
export function pointGlass(v,dx,dy,shift){
 const q=v.instrument;
 if(!q?.inspect)return;
 const step=.0035*(shift?.28:1);
 seek(v,dx*step,-dy*step);
}
export function rewindGlass(v){
 const q=v.instrument;
 if(!q||q.fix||q.shot)return;
 q.inspect=true;q.ready=false;
 renderGlass(v);
}
export function penAction(v,key,shift=false){
 const q=v.instrument;if(!q||q.fix)return;
 if(!q.inspect)return;
 const step=(shift?.5:3)*D;
 const dx=key==='left'?-1:key==='right'?1:0,dy=key==='up'?1:key==='down'?-1:0;
 seek(v,dx*step,dy*step);
}
export function adjustGlass(v,steps){
 const q=v.instrument;
 if(q?.polar){notch(q,Math.sign(steps),Math.abs(steps)<1);return}
 if(!q||!steps)return;
 if(q.fix){
  if(!q.slip)return;
  q.trim=angle(q.trim+steps*D);
  update('glassCourse','拟定航向 '+heading(q.slip.course+q.trim));
 }
 else if(q.inspect){seek(v,0,steps*3*D)}
 else{
  // The pull of the control moves the image, the scale runs in reverse.
  q.index=clamp(Math.round((q.index-steps*.5)*10)/10,0,89.9);
 }
 v.a.audio.play('order',.17);
}
function completeSight(v,q){
 // Keep the rounding and uncertainty of a real log, with one action at the instrument.
 const sheet=sightSheet(v.n,q.shot,!!q.fisher);
 pencil(sheet,sheet.course,sheet.range);
 const f=putSight(v.n,q.shot,sheet);
 if(!f){closeGlass(v);v.a.say('观测已过期');return}
 q.fix=f;
 if(v.tactical)q.logged=!!v.onSight?.(q);
 else{
  const clue=followingClue(v)?lampPassage(v.n,v.lampHint,true):null;
  const goal=clue?{...clue.center,name:'传闻海域'}:v.goal();
  q.slip=v.n.plotByHand?null:q.fisher||courseSlip(v.convoy,goal,f);
  if(q.slip){
   q.goal=goal?.name||'海图标记';
   if(clue&&clue.stage!=='run'&&clue.stage!=='search'){
    q.slip.course=clue.course;q.slip.tack=clue.stage==='tack';q.slip.drift=null;
   }
  }
 }
 renderGlass(v);v.a.audio.play('seal',.7);v.a.persist();v.refresh=0;
}
export function shootGlass(v){
 const q=v.instrument;
 if(q?.polar){lever(v,'expose');return}
 if(!q)return;
 if(q.fix){closeGlass(v);return}
 if(q.shot)return;
 const line=read(v);
 if(!line){closeGlass(v);v.a.say('目标不可见');return}
 if(q.inspect){
  if(!q.ready||!sightDelta(line,q.yaw,q.pitch).centred){note(v,'未入环');return}
  // Carry the angle that the player actually sighted to the horizon.
   q.index=readIndex(q.pitch);
  q.inspect=false;q.ready=false;
  v.a.audio.play('order',.42);renderGlass(v);return;
 }
 if(!q.ready){note(v,'待稳');return}
 if(q.ash)return recordAngle(v,q,line);
 const shot=takeSight(v.n,line,q.index);
 if(!shot){
  const err=sightError(line,q.index);
  note(v,inTolerance(err)?'高度不足':offsetSignal(err));return;
 }
 q.shot=shot;q.line=line;
 q.fisher=!v.n.plotByHand&&!v.tactical&&!v.goal()&&!followingClue(v)&&fisherSlip(v.c);
 completeSight(v,q);
}
export function glassKeys(v,e){
 const q=v.instrument;if(!q||v.panel||v.n.report)return false;
 if(q.polar)return polarKeys(v,e);
 const k=e.code;
 if(q.plate&&k==='KeyM'&&!v.tactical){e.preventDefault();if(!e.repeat)v.action('cross');return true}
 if(!q.ash&&k==='KeyR'&&e.shiftKey&&!v.tactical){e.preventDefault();if(!e.repeat)v.action('crewSight');return true}
 const arrow={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[k];
 if(arrow&&q.inspect){
  e.preventDefault();penAction(v,arrow,e.shiftKey);return true;
 }
 const step={ArrowUp:1,ArrowDown:-1,ArrowRight:1,ArrowLeft:-1,Period:1,Comma:-1}[k];
 if(step){
  e.preventDefault();adjustGlass(v,step*(e.shiftKey?(q.fix?5:.2):1));return true;
 }
 if(['Enter','NumpadEnter','KeyR','KeyN','KeyQ','KeyE','KeyT'].includes(k)){
  e.preventDefault();if(e.repeat)return true;
  if(k==='KeyN'){if(!q.shot)v.action('nextGlass')}
  else if(k==='KeyQ'||k==='KeyE'){if(!q.shot)v.action('lookGlass')}
  else if(k==='KeyT')v.a.say('观测中 · 加速锁定');
  else if(k==='KeyR')v.action('sight');
  else if(q.slip)v.action('adoptGlass');
  else v.action('sight');
  return true;
 }
 return false;
}
export function glassAim(v,dt=0){
 const q=v.instrument;
 if(!q)return null;
 if(q.polar)return aimPolar(v,q,dt);
 const line=q.shot?q.line:read(v);
 if(!line){closeGlass(v);v.a.say('目标不可见');return null}
 q.line=line;
 return {angle:angle((q.inspect?q.yaw:line.bearing)-v.lead.h),tilt:q.inspect?q.pitch:.029};
}
const readIndex=pitch=>clamp(Math.round(pitch/D*10)/10,0,89.9);
const glassRadius=(W,H)=>Math.min(H*.182,W*.139,226);
function finder(v,q){
 const g=v.ctx,{W,H}=v.a,line=q.line;
 const yaw=angle(v.lead.h+v.gaze);
 const {centred,right,up}=sightDelta(line,yaw,v.elevation);
 const stable=!v.view.cameraMoving&&Math.abs(angle(yaw-q.yaw))<.013&&Math.abs(v.elevation-q.pitch)<.013;
 q.ready=stable&&centred&&sightDelta(line,q.yaw,q.pitch).centred;
 const h=H/2,w=W/2;
 const r=Math.tan(ringAngle)*h/Math.tan((v.view.camera.fov||54)*D/2);
 const tint=q.ready?'#9fffe4':'#ffe4a2';
 const bearingMark=Math.abs(right)>Math.abs(up)?(right>0?'→':'←'):(up>0?'↑':'↓');
 note(v,q.ready?'✓ 入环':centred?'待稳':bearingMark);
 update('watchDial',dialTime(line)+'　镜口 '+heading(yaw));
 q.index=readIndex(v.elevation);
 update('glassIndex',dms(q.index));
 if(v.view.cameraMoving)return;
 // The body itself always belongs to the 3-D sky. Draw only the brass
 // finder and the direction to turn. Stars stay behind the moving cloud.
 g.save();g.translate(w,h);g.shadowColor='#07111b';g.shadowBlur=4;
 drawDrum(g,glassRadius(W,H),q.index,q.ready);
 for(let j=0;j<4;j++){
  g.strokeStyle=tint;g.lineWidth=2.1;
  g.beginPath();g.arc(0,0,r,.12,Math.PI/2-.12);g.stroke();
  g.beginPath();g.moveTo(r-8,0);g.lineTo(r+11,0);g.stroke();g.rotate(Math.PI/2);
 }
 if(!centred){
  const arrow=Math.atan2(-up,right);
  g.rotate(arrow);g.translate(r+19,0);
  g.fillStyle=tint;g.beginPath();g.moveTo(0,-9);g.lineTo(17,0);g.lineTo(0,9);g.lineTo(4,0);g.closePath();g.fill();
 }
 g.restore();
}
export function drawGlass(v){
 const q=v.instrument;
 if(!q||q.shot)return;
 if(q.polar){drawPolar(v,q);return}
 const line=q.line,err=sightError(line,q.index);
 watchCard(v,q);
 const plate=by('glassDesk');
 if(!plate)return;
 plate.classList.toggle('inspecting',q.inspect);
 if(q.inspect)finder(v,q);
 else{
  const stable=!v.view.cameraMoving&&Math.abs(angle(v.lead.h+v.gaze-line.bearing))<.013;
  q.ready=stable&&Math.abs(v.elevation-.029)<.009;
  update('watchDial',dialTime(line)+'　'+'高度');
  update('glassIndex',dms(q.index));
  const dial=by('glassIndex')?.parentElement;
  const adjust=!q.ready||inTolerance(err)?'':err>0?'down':'up';
  if(dial&&dial.dataset.adjust!==adjust)dial.dataset.adjust=adjust;
  note(v,!q.ready?'待稳':inTolerance(err)?'✓ 对齐':offsetSignal(err));
 }
 const aligned=q.ready&&(q.inspect||inTolerance(err));
 plate.classList.toggle('onLine',aligned);
 const measure=by('readGlass');
 if(measure&&measure.disabled===aligned)measure.disabled=!aligned;
 if(q.inspect||v.view.cameraMoving)return;
 const {W,H}=v.a,g=v.ctx,eye=v.view.camera.position;
 const horizon=v.project(xy(eye,2000,0,line.bearing),eye.y);
 const y=horizon.visible?clamp(horizon.y,H*.50,H*.55):H*.5;
 const r=glassRadius(W,H);
 g.save();g.translate(W/2,y);
 drawDrum(g,r,q.index,aligned);
 if(q.ready)lens(g,r,err,line.polar?'star':line.kind,aligned);
 g.restore();
}
// A tenth-degree graduation passes the fixed hairline for each click of
// the tangent screw. Both phases drive the same wheel from the same index.
function drawDrum(g,r,index,ready){
 const R=r+29,edge=ready?'#97f6dc':'#ffd48a';
 g.save();g.shadowBlur=0;
 const band=(radius,width,c)=>{
  g.lineWidth=width;g.strokeStyle=c;g.beginPath();g.arc(0,0,radius,.47,Math.PI-.47);g.stroke();
 };
 g.lineWidth=2;g.strokeStyle='#f0c580';g.beginPath();g.arc(0,0,r+3,0,Math.PI*2);g.stroke();
 band(R,42,'#1a1713');band(R,38,'#bf894c');band(R,34,'#102630');
 g.textAlign='center';g.font='bold 15px Georgia';g.textBaseline='middle';
 const dial=Math.round(index*10);
 for(let n=Math.max(0,dial-24);n<=Math.min(900,dial+24);n++){
  const a=(n-dial)*.043;
  g.save();g.rotate(a);
  g.fillStyle=n%5?'#cdac79':'#ffdda3';
  g.fillRect(-.9,R-16,1.8,n%5?6:11);
  if(n%10===0)g.fillText(n/10+'°',0,R+6);
  g.restore();
 }
 // The small knurled wheel meshes with the lower right end of the brass arc.
 g.save();g.rotate(-1.10);g.translate(0,R+7);g.rotate(-index*4.3);
 g.fillStyle='#8e6238';g.strokeStyle='#ffdb94';g.lineWidth=1.3;
 g.beginPath();
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24,l=i%4<2?20:17;g.lineTo(l*Math.cos(a),l*Math.sin(a));
 }
 g.closePath();g.fill();g.stroke();
 g.fillStyle='#282b29';g.beginPath();g.arc(0,0,11,0,Math.PI*2);g.fill();g.stroke();
 g.fillStyle=edge;g.fillRect(-2,-14,4,13);g.restore();
 g.fillStyle=edge;g.beginPath();g.moveTo(-7,R-24);g.lineTo(7,R-24);g.lineTo(0,R-9);g.closePath();g.fill();
 g.strokeStyle='#ff8961';g.lineWidth=2;g.beginPath();g.moveTo(0,R-22);g.lineTo(0,R-2);g.stroke();
 g.fillStyle='#091c25';g.strokeStyle=edge;g.fillRect(-46,R+18,92,27);g.strokeRect(-46,R+18,92,27);
 g.fillStyle=edge;g.font='bold 18px Georgia';g.fillText(dms(index),0,R+32);
 g.restore();
}
function lens(g,r,err,kind,aligned){
 const brass='#e6bb76',on=aligned?'#90ffdf':'#ffdc91';
 function arc(r,a,b,color,w){
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(0,0,r,a,b);g.stroke();
 }
 function stroke(ax,ay,bx,by,c,w=1){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
 }
 g.save();
 g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.clip();
 const glass=g.createLinearGradient(0,-r,0,r);
 glass.addColorStop(0,'#06272fcc');glass.addColorStop(.66,'#10393888');glass.addColorStop(1,'#193536b5');
 g.fillStyle=glass;g.fillRect(0,-r,r,r*2);
 // Mirror side: the residual angle is magnified; increasing the index
 // lowers the reflected body towards the real, stabilized horizon.
 const offset=-clamp(err/3,-.86,.86)*r;
 g.save();g.translate(19,offset);
 const color=kind==='moon'?'#def6ff':kind==='sun'?'#ffdd75':'#fff8cc';
 g.shadowColor=color;g.shadowBlur=kind==='star'?4:22;g.fillStyle=color;g.beginPath();g.arc(0,0,kind==='sun'?10:kind==='moon'?9:kind==='star'?2:5,0,Math.PI*2);g.fill();
 if(kind.startsWith('lamp'))for(let i=0;i<4;i++){stroke(0,0,0,16,color,1.5);g.rotate(Math.PI/2)}
 g.restore();
 g.fillStyle='#051f28a1';g.fillRect(-r,-1,r*2,3);
 stroke(-r,0,r,0,on,1.4);stroke(0,-r,0,r,'#fff6cb9c');
 for(let i=-8;i<=8;i++){
  const y=i*r/10,major=i%2===0;
  stroke(47,y,major?68:56,y,i===0?on:brass,major?1.5:1);
 }
 // The split ring stays on the horizon. The reflected body moves into it.
 for(const sign of [-1,1]){
  const start=sign===1?0:Math.PI;
  arcAtHorizon(start,'#021621',5);
  arcAtHorizon(start,on,aligned?3:2);
 }
 function arcAtHorizon(start,color,width){
  g.beginPath();g.arc(19,0,15,start-.92,start+.92);
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
 }
 g.restore();
 const a=Math.PI*2;
 arc(r+3,0,a,'#161810bc',9);arc(r+3,0,a,brass,2);arc(r+7,0,a,'#423422',1.2);
 for(const sign of [-1,1]){
  stroke(sign*(r+9),0,sign*(r+28),0,'#152729',9);
  stroke(sign*(r+9),0,sign*(r+28),0,brass,3);
 }
}
