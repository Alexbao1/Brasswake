import {clamp} from '../math.js';
import {helmKeys,driveNames} from '../game/propulsion.js';
import {btn,keycap} from './kit.js';
import {engineLog,windRose} from './instruments.js';
import {gearFraction} from '../sim/navalMotion.js';

const marks=Array.from({length:17},(_,i)=>`<path d="M0 -37V${i%4?-34:-31}" transform="rotate(${(i-8)*9})" stroke="${i===8?'#ffefa4':'#d7ac66'}" stroke-width="${i%4?1:1.7}"/>`).join('');
const pointer='<path class="handlePointer" d="M0 -39L-3 -28L0 -25L3 -28Z" fill="#fff1b0" stroke="#67421c" stroke-width="1"/>';
const glyphs={
 sail:'<path d="M-17 6Q-4 1-2-15L-2 6ZM1 5V-16Q11-9 14 5ZM-18 9Q1 13 18 8L12 14H-10Z"/>',
 paddle:'<circle r="12" fill="none" stroke-width="2"/><circle r="3"/>'+Array.from({length:8},(_,i)=>`<path transform="rotate(${45*i})" d="M0-15V0M-3-15H3" stroke-width="2" fill="none"/>`).join(''),
 screw:Array.from({length:3},(_,i)=>`<path transform="rotate(${120*i})" d="M1 -2C-2-16 9-18 12-12Q13-5 1-2"/>`).join('')+'<circle r="2"/>',
 living:'<path d="M0 13C-1 2-16 2-18-11C-8-10-2-7 0-1C4-8 10-11 18-10C16 2 6 0 0 13Z"/>',
 vector:'<path d="M0-16 12 8 0 3-12 8ZM-15-4-21 2-15 8M15-4 21 2 15 8M-9 12 0 9 9 12" fill="none" stroke-width="2.5" stroke-linejoin="round"/>'
};
glyphs.twin=`<g transform="translate(-10 0) scale(.65)">${glyphs.screw}</g><g transform="translate(10 0)scale(.65)">${glyphs.screw}</g>`;
const needle=`<path d="M0 5Q-9 3-12-5L0 -15L12-5Q9 3 0 5Z" fill="#133940" stroke="#dbac64" stroke-width="1.7"/><path d="M0 -14L-1 4H1Z"/><circle cy="5" r="2.8"/>`;
const icon=(drive,turn=false)=>turn?needle:glyphs[drive]||glyphs.screw;
function dial(drive,turn){
 return `<div class="handleDial ${turn?'steerFace':'powerFace'}" aria-hidden="true">
  <svg viewBox="-43 -43 86 86" fill="none">
   <circle r="40.5" stroke="#96774c"/>
   <path d="M-35 -11A36.6 36.6 0 0 1 0-36.6" stroke="${turn?'#d78764':'#927048'}" stroke-width="3.2" opacity=".8"/>
   <path d="M0 -36.6A36.6 36.6 0 0 1 35-11" stroke="#73b6a6" stroke-width="3.2" opacity=".9"/>
   ${marks}${turn?'':'<path class="neutralPin" d="M-2-40 0-35 2-40Z" fill="#ffcb84" transform="rotate(-36)"/><circle class="requestedPin" cy="-32" r="2.4" stroke="#08232a" fill="#ffbd55"/>'}${pointer}
   <g class="handleGlyph" fill="#e6c487" stroke="#e6c487" transform="translate(0 -6)">${icon(drive,turn)}</g>
   ${turn?'':'<path class="clothTravel" d="M22 -14V3M17 -2 22 3 27 -2" stroke="#a3f4de" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>'}
   <path d="M-12 30Q0 36 12 30" stroke="#a67c47"/><path d="M-5 32 0 29 5 32 0 35Z" fill="#f4c97d"/>
  </svg>
  <small>${turn?'正舵':driveNames[drive]}</small>
 </div>`;
}
export function helmHandles(drive,combat=false,layout=null,ember=false){
 const q=helmKeys(drive);
 const key=(nav,battle,k,label,tip,move)=>btn(combat?'b:'+battle:'nav:'+nav,keycap(k)+label,'handGrip '+move,tip);
 const turnTip=q.rudder+(!combat&&drive==='vector'?'按住 Shift 和 A 或 D 横移。':'');
 if(layout){
  const socket=(id,component)=>{
   const [x,y,r]=layout.stations[id];
   return `<div class="socket bay-${id}" style="--sx:${x}px;--sy:${y}px;--sr:${r}px">${component}</div>`;
  };
  const actions={A:'rudder:-1',D:'rudder:1',W:'gear:1',S:'gear:-1'};
  const grip=(id,cmd,word,hint,css)=>socket(id,key(cmd,actions[id],id,word,hint,css));
  const split=!combat&&(drive==='paddle'||drive==='twin');
  const levers=[['port','左',1],['starboard','右',3]].map(([side,name,n])=>
   `<div class="shaftLever ${side}">${btn('nav:shaft:'+side+'-down',keycap(n)+' −','leverDown',name+'侧减一挡')}<span data-shaft="${side}">${name}停</span>${btn('nav:shaft:'+side+'-up',keycap(n+1)+' +','leverUp',name+'侧加一挡')}</div>`).join('');
  return socket('wheel',engineLog(combat))+
   socket('rose',combat?windRose():`<button type="button" data-act="nav:sight" aria-label="取${ember?'烬镜':'六分仪'}" data-tip="R ${ember?'取烬镜 · 两个角合印一张，望灯不耗烬膜':'取六分仪 · 练熟后可用 Shift + R 请航海士代测'}">${windRose()}</button>`)+
   socket('helm',dial(drive,true))+socket('power',dial(drive,false))+
   `<div class="gripArm steeringArm">${grip('A','port','左舵',turnTip,'pushLeft')}${grip('D','starboard','右舵',turnTip,'pushRight')}</div>`+
   `<div class="gripArm driveArm">${grip('S','astern',q.less,q.down,'easeOff')}${grip('W','ahead',q.more,q.up,'giveWay')}</div>`+
   (split?`<div class="splitLevers">${levers}</div>`:'');
 }
 return `<div class="gripArm steeringArm">
  ${key('port','rudder:-1','A','左舵',turnTip,'pushLeft')}
  ${dial(drive,true)}
  ${key('starboard','rudder:1','D','右舵',turnTip,'pushRight')}
 </div>${engineLog(combat)}
 <div class="gripArm driveArm">
  ${key('astern','gear:-1','S',q.less,q.down,'easeOff')}
  ${dial(drive,false)}
  ${key('ahead','gear:1','W',q.more,q.up,'giveWay')}
 </div>`;
}
const update=(el,text)=>{if(el&&el.textContent!==text)el.textContent=text};
const dialRatio=(drive,f)=>drive==='sail'?f:f<0?.25+f*(.25/.3):.25+.75*f;
export function updateHandles(host,u,gear,drive=u.drive||u.s?.drive||'screw',s=u.s,strafe=false,manual=null,seaTime=null){
 if(!host)return;
 const refs=host._handles??={
  power:host.querySelector('.powerFace small'),helm:host.querySelector('.steerFace small'),
  mark:host.querySelector('.powerFace .handleGlyph'),left:host.querySelector('.pushLeft'),right:host.querySelector('.pushRight'),
  pin:host.querySelector('.powerFace .requestedPin'),drive:host.querySelector('.powerFace .handlePointer'),
  turn:host.querySelector('.steerFace .handlePointer'),blade:host.querySelector('.steerFace .handleGlyph'),
  plus:host.querySelector('.giveWay'),minus:host.querySelector('.easeOff')
 };
 if(!refs.power)return;
 const movingSideways=drive==='vector'&&(strafe||Math.abs(u.transverse||0)>.03);
 const wheel=clamp((movingSideways?u.transverse:u.wheel)||0,-1,1);
 const degrees=Math.round(wheel*(movingSideways?100:35));
 const real=drive==='sail'?clamp(u.canvas||0):clamp((u.shaft||0)/Math.max(.1,s?.speed||1),-.30,1);
 const measured=Math.round(real*100);
 // Read movement of the cloth, not speed or requested sail. A fair tide or
 // dropping into irons cannot light the arrow by itself.
 if(seaTime!=null&&drive==='sail'){
  if(host._sailAt!==seaTime||host._sailHull!==u){
   const diff=host._sailHull===u&&host._sailAt<seaTime?real-host._cloth:0;
   const trend=diff<-.00001?'down':diff>.00001?'up':'';
   if(host.dataset.cloth!==trend)host.dataset.cloth=trend;
   host._sailHull=u;host._sailAt=seaTime;host._cloth=real;
  }
 }else if(host._sailHull){host._sailHull=null;delete host.dataset.cloth}
 if(host.dataset.plant!==drive){
  host.dataset.plant=drive;refs.mark.innerHTML=icon(drive);
 }
 const ratio=dialRatio(drive,real);
 const label=drive==='vector'&&strafe?'移':drive==='living'||drive==='vector'?'转':'舵';
 if(host._sideLabel!==label){
  host._sideLabel=label;
  for(const [el,side] of [[refs.left,'左'],[refs.right,'右']]){
   if(el?.lastChild?.nodeType===3)el.lastChild.nodeValue=side+label;
  }
 }
 if(host._gear!=null&&host._gear!==gear){
  const key=gear>host._gear?refs.plus:refs.minus;
  key?.querySelector('kbd')?.animate?.([
   {transform:'translateY(2px)',filter:'brightness(1.85)'},{transform:'none',filter:'none'}
  ],{duration:260,easing:'ease-out'});
 }
 host._gear=gear;
 // Rotate in the signed coordinates of the viewBox. A CSS percentage
 // origin puts the axle outside the dial in older WebView2 runtimes.
 const set=(node,d,base='')=>{
  const val=base+'rotate('+Math.round(d)+')';
  if(node&&node.getAttribute('transform')!==val)node.setAttribute('transform',val);
 };
 set(refs.drive,144*ratio-72);set(refs.turn,wheel*72);
 set(refs.pin,144*dialRatio(drive,gearFraction(gear))-72);
 set(refs.blade,wheel*48,'translate(0 -6) ');
 update(refs.power,(drive==='sail'?'实展 ':drive==='living'?'鳍 ':drive==='paddle'?'轮 ':drive==='vector'?'推 ':'桨 ')+measured+'%');
 update(refs.helm,!degrees?movingSideways?'横移':'正舵':(degrees<0?'左 ':'右 ')+Math.abs(degrees)+(movingSideways?'%':'°'));
 if(host.classList.contains('mounted')){
  const disk=host.querySelector('.woodwheel');
  if(disk)disk.style.setProperty('--wheel',Math.round(wheel*175)+'deg');
 }
 // A turning wheel and a held key are different signals. Leave the
 // blade needle live when the mate or the pilot is steering.
 const hand=manual??wheel;
 refs.left.classList.toggle('turned',hand<-.08);refs.right.classList.toggle('turned',hand>.08);
 refs.plus.classList.toggle('atStop',gear===3);refs.minus.classList.toggle('atStop',gear===(drive==='sail'?0:-1));
}
