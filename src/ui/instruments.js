import {heading,cardinal,clamp} from '../math.js';
import {ico} from './kit.js';

// Gold follows the bow clockwise from chart north. The blue chevron marks
// the direction the wind blows towards. East is zero in world coordinates.
const ticks=(count,from,sweep,r,major,minor,every,loop=false)=>Array.from({length:count+Number(!loop)},(_,i)=>{
 const strong=i%every===0;
 return `<path transform="rotate(${from+sweep*i/count})" d="M0 ${-r}v${strong?major:minor}" stroke="${strong?'#ffe3a3':'#b89a63'}" stroke-width="${strong?1.9:.95}"/>`;
}).join('');
const star=Array.from({length:8},(_,i)=>{
 const r=i%2?18:24;
 return `<g transform="rotate(${i*45})"><path d="M-4 0L0 -${r}L4 0Z" fill="#b28751"/><path d="M-4 0L0 -${r}V0Z" fill="#ffe5a4"/></g>`;
}).join('');
const compassTicks=ticks(72,0,360,45,6,3,9,true);
export const windRose=()=>`<div class="windRose" aria-hidden="true"><svg viewBox="-56 -56 112 112" fill="none">
 <circle r="51" fill="#031625" stroke="#5e3f26" stroke-width="4"/><circle r="50" stroke="#f2c276" stroke-width="2"/>
 <circle r="47" stroke="#8f693e"/>${compassTicks}
 <g class="windLimit"><path d="M-24.5 37.75A45 45 0 0 0 24.5 37.75" stroke="#fa8061" stroke-width="5" opacity=".91"/>
 <path d="M-37.7 24.5L-31.9 20.7 M37.7 24.5L31.9 20.7" stroke="#75ffd7" stroke-width="4"/></g>
 <circle r="37" stroke="#936b35"/><g opacity=".62">${star}</g>
 <g fill="#ffe5b9" style="font: bold 11px Georgia,serif" text-anchor="middle"><text y="-25">N</text><text x="30" y="4">E</text><text y="33">S</text><text x="-30" y="4">W</text></g>
 <path class="courseMark" style="display:none" d="M0 -44L-4.5 -39L0 -34L4.5 -39Z" fill="#ffdd73" stroke="#312112" stroke-width="1.5"/>
 <path class="windPointer" d="M0 -55L8 -45L0 -48L-8 -45Z" fill="#69e5dd" stroke="#163139" stroke-width="1.25"/>
 <g class="bowPointer" stroke-linejoin="round"><path d="M0-25L-7 11L0 7L7 11Z" stroke="#331d0c" stroke-width="2" fill="#ed9144"/><path d="M0-25V7L-7 11Z" fill="#ffea91"/></g>
 <circle r="3" fill="#fcd592" stroke="#835132"/>
</svg></div>`;
export const coursePlate=()=>`<div class="coursePlate helmAlmanac">
 <button class="plateWing" id="navHeading" data-act="nav:lock" data-tip="B 让舵手稳住方向 · 再按或打舵接手" aria-label="当前朝向与舵手保向"></button><div class="chartLog" id="chartLog"></div><button class="plateWing" id="navWind" data-act="nav:water" aria-label="风向与尾迹" data-tip="看尾迹和偏流 · P"></button>
 </div>`;
const speedMarks=ticks(30,-120,240,49,6.5,3,5);
export function engineLog(combat=false){
 return `<div class="logSpeed">
  <i class="woodwheel"></i>
  <div class="logFace">
   <svg viewBox="-55 -55 110 110" fill="none" aria-hidden="true">
    <circle r="52" stroke="#e4bd7b" stroke-width="1.2"/>
    ${speedMarks}
    <path d="M-36 20A41.5 41.5 0 1 1 36 20" stroke="#a7844e" stroke-width="1"/>
    <path d="M-42.4 24.5A49 49 0 1 1 42.4 24.5" class="logTrace" stroke="#6ce7cb" stroke-width="3.5" pathLength="100"/>
    <path class="logHand" d="M-4-38L0-50L4-38Z" fill="#fff2b2" stroke="#986233" stroke-width=".9"/>
    <path d="M-27 32Q0 51 27 32M-23 34Q0 56 23 34" stroke="#c29d65" stroke-width=".94"/>
    <path d="M0 34L5 40L0 46L-5 40Z" fill="#d5ac64" stroke="#0c2128"/>
   </svg>
   <div class="logNumber"><strong id="${combat?'combatSpeed':'knots'}">0.0</strong> 节</div>
   <small id="${combat?'combatMode':'driveMode'}">停船</small>
  </div>
 </div>`;
}

export function updateDials(h,wind,speed,sailing=false){
 const set=(node,key,value)=>{if(node&&node.style.getPropertyValue(key)!==value)node.style.setProperty(key,value)};
 const rose=document.querySelector('.windRose');
 if(rose){
  set(rose,'--course',h+Math.PI/2+'rad');set(rose,'--wind',wind+Math.PI/2+'rad');
  rose.classList.toggle('sailing',sailing);
  const course=document.getElementById('navHeading'),sky=document.getElementById('navWind');
  const a=cardinal(h)+'　'+heading(h),b='风往'+cardinal(wind);
  if(course&&course.textContent!==a)course.textContent=a;
  if(sky&&sky.dataset.direction!==b){sky.dataset.direction=b;sky.innerHTML=ico('wind',18)+' '+b+' <kbd>P</kbd>'}
 }
 const log=document.querySelector('.logSpeed');
 if(!log)return;
 const fraction=clamp(speed/30);
 set(log,'--pointer',(fraction*240-120).toFixed(1)+'deg');
 set(log,'--trace',(100*fraction).toFixed(1)+' 100');
 set(log,'--wheel',(h*180/Math.PI+90).toFixed(1)+'deg');
}
