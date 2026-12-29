// These are live diagrams. index, err, proposed heading and tack are all
// real inputs. Nothing here reads a hidden crate position or a true map fix.
import {clamp,D,heading} from '../math.js';
import {sightError,inTolerance} from '../game/sextant.js';
import {offsetError} from '../game/sailLesson.js';

const ink=(label,body,h=122)=>`<svg class="chalk" viewBox="0 0 312 ${h}" role="img" aria-label="${label}">
 <defs><pattern id="watchLines" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#77c3b2" opacity=".11"/></pattern></defs>
 <rect width="312" height="${h}" fill="url(#watchLines)"/>${body}</svg>`;
const hull=`<path fill="#9edad1" stroke="#0b3338" stroke-width="1.4" d="M0 -17Q10 -7 6 13Q0 16 -6 13Q-10 -7 0 -17Z"/><path fill="#174d50" d="M-4 7 V-3 L0 -10 L4 -3 V7Z"/><path d="M-9 -4L8 -4M0 -6V13" stroke="#fbeac0" stroke-width="1.6"/>`;
const sun=(x,y,r=7)=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#ffd682"/><circle r="${r+4}" fill="none" stroke="#ffd682" stroke-width="2.3" stroke-dasharray="1.4 4.1"/></g>`;

export function mirrorDiagram(q){
 const error=q?sightError(q.line,q.index):2,flat=inTolerance(error),y=flat?78:78-clamp(error*8.8,-25,33);
 return ink('测量太阳离海平线的夹角。转动镜面，让镜里的太阳碰到海平线。',`
 <path d="M0 78H312V100Q248 119 192 98T80 104T0 96Z" fill="#246168" opacity=".44"/>
 <path d="M0 78H312" stroke="#80ded3" stroke-width="1.8"/>
 <path d="M31 78L127 21 M81 78A50 50 0 0 0 74 53" stroke="#f2cb7b" fill="none" stroke-width="1.8"/>
 <path d="M24 76L31 65L45 76 M13 80H53L44 86H23Z" fill="#d1e7d6"/>
 ${sun(127,21)}<text x="89" y="65">夹角</text><text x="68" y="101">海平线</text>
 <circle cx="239" cy="78" r="38" stroke="#e3ce99" fill="#08252f" stroke-width="2"/>
 <path d="M201 78H277M239 40V47M239 109V116" stroke="#80ded3" stroke-width="1.8"/>
 <text x="216" y="23">镜中</text>${sun(239,y,6)}
 ${flat?'<path d="M253 60l5 5 9 -12" stroke="#80eed6" stroke-width="3" fill="none"/>':`<path d="M263 ${y}V78l-4 ${y>78?5:-5}m4 ${y>78?-5:5}l4 ${y>78?5:-5}" fill="none" stroke="#fad897" stroke-width="1.8"/>`}`);
}

export function bearingDiagram(q){
 const theta=clamp(-offsetError(q)*2.6,-65,65);
 return ink('金线是木箱的大致方向，青针是拟定航向。',`
 <path d="M104 103V9" stroke="#ebc779" stroke-width="2" stroke-dasharray="4 4"/>
 <circle cx="104" cy="14" r="5" fill="#ebc779"/>
 <g transform="translate(104 103) rotate(${theta})"><path d="M0 0V-78l-4 8M0 -78l4 8" stroke="#74e5d5" stroke-width="2.5" fill="none"/>${hull}</g>
 <g text-anchor="middle" transform="translate(225 0)">
  <text y="31">木箱方向　${heading(q.slip.bearing)}</text>
  <text y="62">拟定航向</text>
  <text class="figureCourse" y="95">${heading(q.slip.course+q.trim)}</text>
 </g>`);
}

export function tackDiagram(t){
 const kick=t.first||Math.sign(t.degrees)||1,k=-kick*54;
 return ink('风从上方来。船头正对风时帆不受力。先斜着走，换舷，走一个之字。',`
 <path fill="#a85044" opacity=".4" d="M83 92L23 0H143Z"/>
 <g stroke="#a7d3c2" fill="none" stroke-width="1.6">${[12,42,83,124,154].map(x=>`<path d="M${x} 4v20l-4 -6m4 6l4 -6"/>`).join('')}</g>
 <path d="M83 92L16 42M83 92L150 42" stroke="#c4d3b4" stroke-dasharray="3 5" fill="none"/>
 <g transform="translate(83 92) rotate(${t.degrees})">${hull}<path d="M0 -19V-50" stroke="#7de0cf" stroke-width="2.8" stroke-dasharray="${t.drive?50:3} 3"/></g>
 <text x="190" y="22">${t.drive>.56?'帆吃上风了':t.drive?'还差一点':'顶风，帆瘪了'}</text>
 <g transform="translate(231 107)"> <path d="M0 0l${k*-1} -35l${k} -35" fill="none" stroke="#adcaba" opacity=".63" stroke-width="2.2" stroke-dasharray="4 4"/>
 ${t.first?`<path d="M0 0l${-k} -35${t.done?'l'+k+' -35':''}" stroke="#ffd584" fill="none" stroke-width="3"/>`:''}
 <path d="M0 -65V-77H17L13 -73L17 -69H0" stroke="#f7d682" fill="#f8c375"/> </g>`);
}
