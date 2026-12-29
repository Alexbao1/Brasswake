import {angle,D,dist} from '../math.js';
import {paceReading} from '../game/cruisePace.js';
import {ico} from './kit.js';

const badge='pace-century';
const size=100;
const hull='M-12-4Q5-6 13 0Q5 6-12 4Z';

// This is a voluntary side game aboard the current formation. One invitation,
// no separate scenario, autopilot, changes to time scale or saved run state.
export function paceMatch(v,clear=true){
 const {n,lead,convoy:c}=v,call=c.call;
 let m=v.paceRun;
 const clock=v.clock??n.time;
 if(m?.active&&!v.waterWatch){v.paceRun=null;return null}
 if(m&&!m.active&&clock>m.until){v.paceRun=null;return null}
 if(!clear||v.drill||v.panel||v.instrument||v.weatherPeek||v.focusMark||v.photo||
    v.a?.modal||n.report||n.approach||n.signal||n.sight||n.fleet.length<2||
    lead.drive==='sail'||!n.plot||!Number.isFinite(n.plot.miles)){
  if(m?.active&&!m.win)m.sample=null;
  return null;
 }
 if(!m){
  if(call?.move!=='astern'||call.urgent||call.cause!=='pace')return null;
  if(n.time>call.until&&!(v.talk===call&&clock<v.talkUntil))return null;
  if(v.paceOffered||n.seenCues?.includes(badge)||v.paused||n.gear<=0)return null;
  if(paceReading(c).limit==null)return null;
  const wing=n.fleet[call.i];
  if(!wing||!call.i)return null;
  v.paceOffered=true;
  m=v.paceRun={i:call.i,id:wing.id,form:n.form,until:clock+24};
 }
 const wing=n.fleet[m.i];
 if(!wing||wing.id!==m.id||n.form!==m.form||paceReading(c).locked||
    !m.active&&call?.move==='caught'&&call.i===m.i){
  v.paceRun=null;return null;
 }
 if(m.win)return m;
 const gap=dist(wing,c.station(m.i));
 if(!m.active){
  // Already recovering under the player's own orders: withdraw the offer.
  m.peak=Math.max(m.peak??gap,gap);
  if(gap<70||m.peak-gap>=2||n.gear<=0){v.paceRun=null;return null}
  return m;
 }
 if(v.paused)return m;
 const now={time:n.time,log:n.plot.miles,gap,h:lead.h};
 const prev=m.sample;
 if(!prev||now.log<prev.log||n.time<prev.time||n.gear<=0||
    Math.abs(angle(now.h-m.heading))>6*D){
  Object.assign(m,{sample:now,heading:now.h,progress:0,gain:0,phase:n.gear>0?'ready':'idle'});
  return m;
 }
 if(n.time-prev.time<.55)return m;
 m.sample=now;
 const gained=prev.gap-gap,run=now.log-prev.log;
 if(gained<-.06||run<=0){
  if(m.phase!=='losing')m.from=prev.gap;
  m.phase=run>0?'losing':'idle';m.progress=0;m.gain=m.from-gap;
  return m;
 }
 // Don't count the flagship's head start. Begin timing when the wing starts
 // to gain. Once close, holding the station also counts.
 if(!m.progress&&gained<.04&&gap>43){
  if(m.phase==='losing')m.gain=m.from-gap;
  return m;
 }
 if(!m.progress){m.from=prev.gap;m.start=prev.time}
 m.gain=m.from-gap;
 m.progress+=run;
 m.phase='running';
 if(m.progress>=size){
  m.seconds=n.time-m.start-(m.progress-size)/run*(n.time-prev.time);
  m.gain-=(m.progress-size)*gained/run;
  m.progress=size;m.win=true;m.phase='win';
 }
 return m;
}

export function enterMatch(v,m){
 if(!m||v.paceRun!==m||m.active||v.panel||v.paused)return;
 if(!v.waterWatch)v.action('water');
 if(!v.waterWatch)return;
 resetRun(m);
 const seen=v.n.seenCues??=[];
 if(!seen.includes(badge)&&seen.length<256)seen.push(badge);
 v.refresh=0;
}

function resetRun(m){
 Object.assign(m,{active:true,phase:'ready',win:false,progress:0,gain:0,sample:null});
}
function raceStrip(m){
 const x=16+224*m.progress/size;
 const score=m.win?m.seconds.toFixed(1)+' 秒':Math.floor(m.progress)+' / 100 米';
 const previous=m.previous?'上次 '+m.previous.toFixed(1)+' 秒。':'';
 const metres=Math.abs(m.gain).toFixed(Math.abs(m.gain)<10?1:0)+' 米';
 const note=m.phase==='idle'?'等起步':m.phase==='ready'?'试调动力':
  m.gain<-.05?'拉远 '+metres:m.gain>.05?'追近 '+metres:'间距不变';
 const title=m.win?`<button type="button" class="paceAgain" data-tip="留在当前海面，再跑一次。本次 ${score}。${previous}">${ico('clock',15)}再跑</button>`:'<b>同行百米</b>';
 return `<div class="paceScore">${title}<span>${note}</span><strong>${score}</strong></div>
 <svg viewBox="0 0 268 31" width="268" height="31" aria-hidden="true">
 <path d="M15 15.5H249" stroke="#719799" stroke-dasharray="3 5"/>
 <path d="M72 3v25M128 3v25M184 3v25" stroke="#d2edeb33"/>
 <path d="M250 2v27m0-26h15l-5 5 5 5h-15Z" stroke="#ebcd91" fill="#ebcd91"/>
 ${[0,1].map(i=>{
  const y=8+i*15,color=i?'#9ce3e1':'#ffda89';
  const pos=m.phase==='losing'?(i?16:16+Math.min(180,Math.abs(m.gain)*2.24)):
   i?Math.max(16,Math.min(240,x+2.24*m.gain)):x;
  return `<g transform="translate(${pos} ${y})"><path d="M-11 0H${Math.min(-11,14-pos)}" stroke="${color}" stroke-opacity=".45" stroke-width="3"/>
   <path d="${hull}" fill="${color}"/><path d="M-8 0H3" stroke="#13333d" stroke-width="3"/></g>`;
 }).join('')}</svg>`;
}

// Keep the launch button mounted between HUD updates so it can be focused
// and clicked even when distance changes several times a second.
export function drawMatch(v,m){
 const note=document.getElementById('stationNote'),dial=document.getElementById('paceDial');
 if(!note||!dial?.parentElement)return;
 const board=dial.parentElement;
 let slot=board.querySelector('#paceRun');
 const open=!!v.waterWatch;
 if(!m||!open){slot?.remove();slot=null}
 const invite=!m||m.active?null:open?board:note;
 for(const parent of [note,board]){
  const button=parent.querySelector('.paceInvite');
  if(!button)continue;
  if(parent===invite&&button._run===m)return;
  button.remove();
 }
 if(invite){
  const b=document.createElement('button');
  b.type='button';b.className='paceInvite';b._run=m;
  b.innerHTML=ico('flag',16)+'同行百米'+ico('next',14);
  b.dataset.tip='调动力，带着'+v.convoy.vessels[m.i].name+'跑完 100 米，别让它越落越远。';
  b.onclick=()=>enterMatch(v,m);
  if(open)board.insertBefore(b,dial);else note.append(b);
 }else if(open&&m?.active){
  if(!slot){
   slot=document.createElement('div');slot.id='paceRun';
   slot.dataset.tip='后船追近时计程。甩开后船，这一趟从头计。';
   board.insertBefore(slot,dial);
  }
  const html=raceStrip(m);
  if(slot._html!==html){
   slot._html=html;slot.innerHTML=html;slot.dataset.phase=m.phase;
   if(m.win)slot.querySelector('.paceAgain').onclick=()=>{
    if(m===v.paceRun&&v.waterWatch&&m.win){m.previous=m.seconds;resetRun(m);v.refresh=0}
   };
  }
 }
}
