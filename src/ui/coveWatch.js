import {btn,ico} from './kit.js';
import {angle,direction,heading,esc} from '../math.js';
import {setGlass} from './watchTools.js';
import {aimAt} from './deckStation.js';
import {lights} from '../game/firstTide.js';
import {compareReady,fileLight,coveOffer,coveAct,calfWitness,pierBearings} from '../game/coveEvents.js';

function lens(p,k,posts){
 const white=k==='white',h=direction(p,lights[k]),tint=white?'#fffbd6':'#ffd54a';
 return `<svg aria-hidden="true" viewBox="0 0 300 136">
 <path d="M0 78H300V136H0" fill="#33696f"/>
 <path d="M0 78H300M60 96h24m81 2h42m-192 16h134m36 5h87" fill="none" stroke="#d0e1d7" opacity=".57"/>
 ${posts.map((q,i)=>{const x=150+Math.tan(angle(q-h))*485;
  if(Math.abs(angle(q-h))>.3)return '';
  return `<g transform="translate(${x},0)"><path d="M-7 80V${22+i*8}h14V80" fill="${i?'#405865':'#647479'}"/><path d="M-11 ${24+i*8}v-7h22v7zm6 6h3v46h-3" fill="#303f44"/></g>`;
 }).join('')}
 <path d="M149 55v36" stroke="#24373d" stroke-width="5"/>
 <path d="M129 87h42l-5 8h-32zm11-3 4-22h12l4 22z" fill="${tint}" stroke="#292a2b" stroke-width="2"/>
 <path d="M142 75h16" stroke="${white?'#128991':'#241f1b'}" stroke-width="6"/>
 <path d="${white?'M141 60a9 9 0 0 1 18 0z':'M141 60V47h18v13z'}" fill="${tint}" stroke="#233440" stroke-width="2"/>
 <path d="M5 71h30m230 0h30M150 0v10m0 111v14" stroke="#e6ecdb" stroke-width="2"/></svg>
 <b>${white?'白顶旧灯':'黄顶引灯'}</b>　${heading(h)}`;
}
export function lightCard(v){
 const p=v.lead,posts=pierBearings(p);
 return `<div class="navCurtain" role="dialog" aria-modal="true" aria-label="比对两盏灯"><div class="bayVerify"><small>白鲸湾　·　日志夹页</small>
 <h2>「从这儿看，两根柱子叠成一根。」</h2>
 <div>${['white','yellow'].map(k=>`<button data-act="nav:transit:${k}" aria-pressed="${v.c.tide.sight===k}">${lens(p,k,posts)}</button>`).join('')}</div>
 ${btn('nav:close','收起','ghost')}</div></div>`;
}
export function bayButton(v){
 if(v.panel||v.instrument||v.scope||v.photo||v.foot||v.teaching||v.convoy?.threat)return '';
 const q=coveOffer(v.convoy);
 if(!q)return '';
 return btn('nav:shorework:'+q.key,ico('quill',16)+esc(q.label),'bayWork');
}
export function shoreWork(v,k){
 const {a}=v;
 if(k==='lights'){if(compareReady(v.convoy))v.toggle('transit');return}
 const r=coveAct(v.convoy,k);
 if(!r)return;
 if(r.hint){a.say(r.hint);return}
 a.audio.play(k==='belfry'?'bell':'seal',.65);
 a.say(r.body);v.refresh=0;a.persist();
}
export function signTransit(v,choice){
 if(v.panel!=='transit')return;
 if(fileLight(v.convoy,choice)){
  const verified=choice==='white';
  aNote(v,verified?'小满　「对上了。桥柱没动过，挪的是灯。」':'小满　「我先记黄顶。可那两根柱子呢？咱们还能再看一眼。」');
  v.a.persist();
 }
 v.toggle('');
}
function aNote(v,note){v.a.audio.play('seal',.62);v.a.say(note)}
function calm(v){
 const {a,n,convoy}=v;
 return v.c.tide&&!v.c.tide.paid&&!v.drill&&!v.paused&&!a.modal&&!v.panel&&!v.instrument&&
  !v.scope&&!v.photo&&!v.foot&&!v.awayStep&&!v.drag&&!v.focusMark&&!v.weatherPeek&&!n.job&&!n.report&&
  !convoy.threat&&!convoy.contact&&!convoy.obstructed&&!convoy.bank&&!(v.talk?.urgent&&v.clock<v.talkUntil);
}
// Store just the last clear glimpse, never the life system's mutable coordinates.
// If it dives before the click, the glass still points at the ripples.
function recent(v){
 const p=v.calfOffer;
 return p&&v.clock<p.until&&v.n.time-p.at<12&&Math.hypot(p.x-v.lead.x,p.z-v.lead.z)<250;
}
export function lookAtCalf(v){
 if(!calm(v)||!recent(v))return;
 const sight=aimAt(v,{p:v.calfOffer,y:1});
 setGlass(v);
 if(!v.scope)return;
 v.look=sight.angle;v.tilt=sight.tilt-.032;v.gaze=null;v.elevation=null;
 v.calfOffer=null;
}
export function noteWake(v){
 const {a,n,c}=v;
 const button=globalThis.document?.getElementById('calfCall'),quiet=calm(v);
 if(quiet){
  const q=v.view.ocean.life?.calfSight;
  const line=calfWitness(c,q);
  if(line){
   v.noticeAt=n.time+8;a.say(line);a.persist();
   v.calfOffer={x:q.x,z:q.z,at:n.time,until:v.clock+10};
  }else if(recent(v)&&q&&q.distance<225){
   Object.assign(v.calfOffer,{x:q.x,z:q.z,at:n.time});
  }
 }
 if(button){
  const visible=!!(quiet&&recent(v));
  if(button.hidden===visible)button.hidden=!visible;
  if(visible){
   const h=angle(direction(v.lead,v.calfOffer)-v.lead.h);
   const side=Math.abs(h)<.24?'正前方':Math.abs(h)>2.9?'船尾':h<0?'左舷':'右舷';
   const label=side+'的幼鲸';
   if(button.firstElementChild.textContent!==label)button.firstElementChild.textContent=label;
  }
 }
 if(!c.tide||v.drill||v.paused||a.modal||v.panel||v.instrument||v.scope||v.photo||v.foot||n.job||n.report||v.convoy.threat)return;
 if(v.convoy.bayNotice&&n.time>=(v.noticeAt??0)&&!v.teaching){
  a.say(v.convoy.bayNotice);v.convoy.bayNotice='';v.noticeAt=n.time+4;
 }
}
