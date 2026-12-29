// Local, visual pilotage only. The quay is always vertical. Its inboard side
// changes when the vessel passes abeam. Nothing here is a world-map fix.
import {angle,clamp,D} from '../math.js';
import {readBerth} from '../game/leadingLine.js';

const canvas=(body,label)=>`<svg width="264" height="112" viewBox="0 0 264 112" class="berthDial" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const yellow='#ffd884',white='#fff0ce',sea='#89eacf',line='#537f80';
const whole=v=>Math.round(v);
const value=(y,n,t,ok)=>`<text x="137" y="${y}" fill="#bed8d4" font-size="15">${n}</text>
 <text text-anchor="end" x="259" y="${y}" font-size="16" font-weight="600" fill="${ok?sea:yellow}">${t}</text>`;
function flag(x,y,side){
 return `<path d="M${x} ${y+8}v-16" stroke="${white}" stroke-width="1.6"/>
 <path d="M${x} ${y-8}l${11*side} 4 ${-11*side} 4Z" fill="${yellow}"/>`;
}
// Only the close-quarters views sample the quay. The practice diagram,
// leading lights and salvage scope never enter this watch.
export function liveBerth(v,q,coast){
 const motion=readBerth(v,q);
 return berthDial(q,v.lead.h,coast.metres??coast,v.lead.speed<0,false,motion,coast.seconds||0);
}
function gapArrow(x,y,side,closing,urgent){
 const speed=Math.abs(closing);
 if(speed<.04)return '';
 // Positive closing points toward the quay, whichever side is alongside.
 const direction=closing>0?-side:side,half=7+Math.round(12*clamp(speed/.9));
 const path=`M${-half} 0H${half}m-6-5 6 5-6 5`;
 return `<g class="gapArrow" transform="translate(${x} ${y}) scale(${direction} 1)" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="${path}" stroke="#061c28" stroke-width="6"/>
  <path d="${path}" stroke="${urgent?'#ff8169':sea}" stroke-width="3"/>
 </g>`;
}
export function berthDial(q,h,run=0,reverse=false,practice=false,motion=null,coastSeconds=0){
 const s=q.side==='左舷'?1:-1,delta=angle(h-q.facing);
 const post=s>0?19:105,dx=s*q.x;
 const px=g=>post+s*(12+clamp(g,-.6,32)*2);
 const py=t=>56-clamp(t*.75,-42,42);
 const x=px(q.gap),y=py(dx);
 const hull='M0 -13Q10 -5 6 11L-6 11Q-10 -5 0 -13Z';
 const closing=motion?.closing||0;
 // Closing already includes the bow component. Only residual drift belongs
 // on top of the neutral glide, with outward drift increasing the gap.
 const glide=run*(reverse?-1:1),slide=(motion?.drift||0)*coastSeconds;
 const stopX=px(q.gap+glide*s*Math.sin(delta)+slide),stopY=py(dx+glide*Math.cos(delta));
 const urgent=closing>.08&&q.gap<=14&&q.gap<=closing*6;
 // Prefer the stern side of the icon. At the limits of the dial, keep
 // both the white stopping point and the signal visible.
 const arrowY=y+(y<30||(!reverse&&y<=82)?21:-21);
 const crowded=run>2&&Math.abs(stopY-arrowY)<12&&Math.abs(stopX-x)<26;
 const arrowX=crowded?(stopX<62?stopX+28:stopX-28):x;
 const pass=dx>40,inside=Math.abs(dx)<=40;
 const slim=q.along<=15*D,close=q.gap>=-.6&&q.gap<=14;
 return canvas(`<rect width="124" height="112" rx="9" fill="#061c28"/>
  <rect x="${post-(s<0?40:0)}" y="26" width="40" height="60" rx="2" fill="#57ceb724" stroke="#6de8c0" stroke-dasharray="3 3"/>
  <path d="M${post} 2v108" stroke="#bd9662" stroke-width="5"/>
  <path d="M${post-6*s} 2v108" stroke="#735638" stroke-width="7" stroke-dasharray="4 1"/>
  <path d="M4 56h116" stroke="${line}" stroke-dasharray="2 4"/>
  ${flag(post,26,s)+flag(post,86,s)}
  ${run>2?`<path d="M${x} ${y}L${stopX} ${stopY}" stroke="#f7efcc" stroke-dasharray="3 2"/>`:''}
  <g transform="translate(${x} ${y})rotate(${whole(delta/D)})">
   <path d="${hull}" fill="${q.safe?sea:yellow}" stroke="#281e13" stroke-width="1.6"/>
   <path d="M0 -9v15M-3 6h6" stroke="#55351c" stroke-width="1.7"/></g>
  ${run>2?`<circle cx="${stopX}" cy="${stopY}" r="4" fill="#fffcf0" stroke="#0f3641" stroke-width="1.6"/>`:''}
  ${gapArrow(arrowX,arrowY,s,closing,urgent)}
  ${value(21,practice?'黄旗':inside?'中线':pass?'已过':'距标',practice?'±40 米':whole(Math.abs(q.x))+' 米',inside)}
  ${value(47,practice?'离岸':q.side,practice?'≤14 米':Math.max(0,q.gap).toFixed(1)+' 米',close)}
  ${value(73,'夹角',practice?'≤15°':(Math.abs(delta)<.5?'':delta>0?'↶ ':'↷ ')+whole(q.along/D)+'°',slim)}
  ${value(100,practice?'抛锚':q.safe?'泊位':'余程',practice?'≤3.2 节':q.safe?'✓ 到位':run+' 米',q.safe)}`,practice?'黄旗泊位标准':'黄旗泊位'+
  (Math.abs(closing)<.04?'':(closing>0?'，靠岸':'，离岸')+Math.abs(closing).toFixed(2)+' 米每秒'+(urgent?'，靠岸过快':'')));
}
export function transitDial(t,gap=null){
 const dx=clamp(t.split/(.9*D),-1,1)*32,aligned=Math.abs(t.split)<.12*D;
 return canvas(`<rect width="124" height="112" rx="9" fill="#061c28"/>
 <path d="M62 5v94M8 87h108" stroke="#86afa6" stroke-dasharray="3 3"/>
 <path d="M52 21l10 10 10-10" stroke="${white}" stroke-width="4" fill="none"/>
 <circle cx="62" cy="16" r="10" fill="#ffdc7a33"/><circle cx="62" cy="16" r="5" fill="#fff0aa"/>
 <circle cx="${62+dx}" cy="70" r="12" fill="#ffbd3230"/><circle cx="${62+dx}" cy="70" r="7" stroke="${yellow}" stroke-width="2" fill="#ffad20"/>
 <path d="M42 81H82M25 100Q62 90 99 100" fill="none" stroke="#97baac" stroke-width="2"/>
 ${value(33,'前后灯',t.turn?'转向':t.word,aligned&&!t.turn)}
 ${gap==null?value(63,'灯差','&lt; 0.12°',true):value(63,'离岸',Math.max(0,gap).toFixed(1)+' 米',false)}
 <path d="M137 85h122" stroke="${line}"/>
 <path d="M196 81v9" stroke="${white}"/><path d="M${197+dx*1.6} 85l-4 8h8Z" fill="${aligned?sea:yellow}"/>`,gap==null?'前后灯对齐示意':'前后灯与离岸距离');
}
// White dot = end of the unpowered run. Magnify the last few ship lengths.
export function cargoDial(r,d,radius,coast,reverse,closing){
 const scale=46/Math.max(2*radius,d+radius,coast),x=61+d*scale*Math.sin(r),y=55-d*scale*Math.cos(r);
 const p=55+coast*scale*(reverse?1:-1),w=radius*scale;
 const take=d<=radius,pass=Math.hypot(x-61,y-p)<=w;
 return canvas(`<rect width="124" height="112" rx="9" fill="#061c28"/>
  <circle cx="61" cy="55" r="47" stroke="${line}" fill="none"/>
  <path d="M61 5v99M11 55h100" stroke="${line}" stroke-dasharray="2 3"/>
  <circle cx="${x}" cy="${y}" r="${w}" fill="#69ffe92b" stroke="${take?sea:yellow}" stroke-dasharray="4 2"/>
  <g transform="translate(${x} ${y})" fill="#b97636" stroke="${yellow}" stroke-width="1.4"><rect x="-5" y="-5" width="10" height="10"/><path d="M-5 -5l10 10M5 -5l-10 10"/></g>
  <path d="M61 45Q70 55 66 63H56Q52 55 61 45" fill="${white}" stroke="#0d3746" stroke-width="1.3"/>
  ${coast>2?`<path d="M61 55V${p}" stroke="${pass?sea:white}" stroke-width="2" stroke-dasharray="3 3"/>
   <circle cx="61" cy="${p}" r="4.3" stroke="${pass?sea:'#0f3641'}" stroke-width="1.6" fill="#fffcf0"/>`:''}
  ${value(23,'货箱',whole(d)+' 米',take)}
  ${value(49,'舷角',Math.abs(r)<.65*D?'正前方':(r<0?'左 ':'右 ')+whole(Math.abs(r)/D)+'°',Math.abs(r)<3*D)}
  ${value(74,closing<-.1?'远离':closing>.1?'接近':'相对',Math.abs(closing).toFixed(1)+' 米/秒',closing>.1)}
  ${value(99,'余程',coast+' 米',pass)}`,'货箱与余程');
}
