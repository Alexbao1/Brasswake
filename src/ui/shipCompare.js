import {esc,clamp} from '../math.js';
import {stats} from '../game/hulls.js';
import {viewBank} from '../game/battery.js';
import {turnRadius,coastRun} from '../game/maneuver.js';
import {driveNames} from '../game/propulsion.js';
import {typeName} from '../game/shipNames.js';
import {gearFraction,toKnots} from '../sim/navalMotion.js';
import {stat} from './kit.js';

const round=n=>Number(n.toFixed(1));
const middleSpeed='中挡 · 标称航速 '+Math.round(gearFraction(2)*100)+'%';
export const turnTip=middleSpeed+' · 横风满舵';
export const coastTip=middleSpeed+' · 收帆 / 收车停推至 0.25 米/秒 · 未抛锚、未倒车';
export const stopping=s=>Math.round(coastRun(s,s.speed*gearFraction(2)).distance);
export function keyNumbers(s){
 const sail=s.drive==='sail';
 return '<div class="candidateStats">'+
  stat(sail?'标称帆速':'静风航速',round(toKnots(s.speed))+' 节',sail?'横风满帆':'')+
  stat('转弯半径',turnRadius(s)+' 米',turnTip)+
  stat('日养护',s.wage+' 银铢')+
  stat('货舱容量',s.cargo+' 箱')+
  stat('单舷炮',s.guns+' 门')+
  stat('舷侧装甲',s.armor+' 点')+'</div>';
}

// Read both sides of a refit. A right-only change must never look like a
// change to the port gallery. Costs, skills and gear are not global upgrades.
function differences(before,after,label=''){
 if(!before||!after||before===after)return;
 const s=stats(before),t=stats(after),out=[];
 function number(name,old,now,unit,better=1){
  const a=round(old),b=round(now),d=round(b-a);
  if(!d)return;
  const color=!better?'':d*better>0?'good':'bad';
  out.push({name,html:`<div class="diffRow"><span>${name}</span><span>${a}</span><b>${b} ${unit}</b><strong class="${color}">${d>0?'+':''}${d}</strong></div>`});
 }
 function change(name,old,now){
  if(old===now)return;
  out.push({name,html:`<div class="diffRow changedGear"><span>${name}</span><span>${esc(old)}</span><b>${esc(now)}</b></div>`});
 }
 const sail=s.drive==='sail',same=sail===(t.drive==='sail');
 change('动力',driveNames[s.drive],driveNames[t.drive]);
 number('全长',s.length,t.length,'米',0);
 if(same)number(sail?'标称帆速':'静风航速',toKnots(s.speed),toKnots(t.speed),'节');
 else change('标称航速',(sail?'横风 ':'静风 ')+round(toKnots(s.speed))+' 节',(!sail?'横风 ':'静风 ')+round(toKnots(t.speed))+' 节');
 number('转弯半径',turnRadius(s),turnRadius(t),'米',-1);
 number('回转率',s.turn,t.turn,'°/秒');
 number('日养护',s.wage,t.wage,'银铢',-1);
 number('货舱容量',s.cargo,t.cargo,'箱');
 number('舷侧装甲',s.armor,t.armor,'点');
 number('船体耐久',s.hp,t.hp,'点');
 number('单舷炮',s.guns,t.guns,'门');
 for(const side of s.starboard||t.starboard?[-1,1]:[0]){
  const a=viewBank(s,side),b=viewBank(t,side),p=side>0?'右舷':side<0?'左舷':'';
  number(p+'射程',a.range,b.range,'米');
  number(p+'弹重',a.bore,b.bore,'磅');
  number(p+'半射界',a.arc,b.arc,'°');
  number(p+'装填',a.reload,b.reload,'秒',-1);
  number(p+'初速',a.velocity,b.velocity,'米/秒');
 }
 number('抢修',s.kits,t.kits,'次');
 number('烟幕',s.smokes,t.smokes,'罐');
 change('水密隔断',s.bulkhead?'有':'无',t.bulkhead?'有':'无');
 change('装甲撞角',s.reinforced?'有':'无',t.reinforced?'有':'无');
 change('普通技能',s.trait.action,t.trait.action);
 if(!out.length&&!label)return;
 const title=label||typeName(after);
 return {title,base:before.name||typeName(before),rows:out};
}

// The short list echoes the six fields on the charter. Keep the same
// relative order in both views so existing figures stay easy to find.
const limit=8;
const primary=new Set(['动力','标称帆速','静风航速','标称航速','转弯半径','日养护','货舱容量','舷侧装甲','单舷炮','普通技能']);
function summary(rows){
 const chosen=new Set(rows.filter(row=>primary.has(row.name)).slice(0,limit));
 for(const row of rows){
  if(chosen.size===limit)break;
  chosen.add(row);
 }
 return rows.filter(row=>chosen.has(row));
}
function body(diff,mode){
 if(!diff)return '';
 const {title,base,rows}=diff;
 const visible=mode==='summary'?summary(rows):rows;
 const note=visible.some(row=>row.name==='转弯半径')?'半径 · 横风中挡满舵':'';
 const hint=mode==='all'?'':mode==='summary'&&rows.length>visible.length?'Shift · 全部 '+rows.length+' 项':mode==='full'?'Shift · 展开中':'';
 return `<header><b>${esc(title)}</b><small>对照${esc(base)}</small></header>
 ${rows.length?'<div class="diffHeader"><span>项目</span><span>当前</span><span>预览</span><span>变化</span></div>'+visible.map(row=>row.html).join(''):'<p>主要性能相同</p>'}
 ${hint||note?'<small>'+(hint?'<b class="diffHint">'+hint+'</b>':'')+note+'</small>':''}`;
}
export function compareShips(...args){
 return body(differences(...args),'all');
}

// The app replaces the page on every selection. Track Shift once per screen
// and dispatch only to a currently mounted tooltip. A held key can precede
// both keyboard focus and pointer entry.
const pending=new WeakMap(),modifiers=new WeakMap(),draws=new WeakMap();
function shiftState(screen){
 if(modifiers.has(screen))return modifiers.get(screen);
 const state={held:false},host=screen.ownerDocument?.defaultView;
 function sync(event){
  if(event.type!=='blur'&&event.key!=='Shift'&&!['ShiftLeft','ShiftRight'].includes(event.code))return;
  state.held=event.type==='keydown';
  const card=screen.querySelector('.shipCompare');
  if(card)draws.get(card)?.(state.held);
 }
 host?.addEventListener('keydown',sync,true);
 host?.addEventListener('keyup',sync,true);
 host?.addEventListener('blur',sync);
 modifiers.set(screen,state);
 return state;
}

function placeCard(a,button,card){
 const {W,H,screen}=a,scale=a.scale||1,w=card.offsetWidth,h=card.offsetHeight;
 const origin=screen.getBoundingClientRect?.()||{left:0,top:0};
 function box(node){
  if(!node)return;
  const r=node.getBoundingClientRect();
  return {x:(r.left-origin.left)/scale,y:(r.top-origin.top)/scale,right:(r.right-origin.left)/scale,bottom:(r.bottom-origin.top)/scale};
 }
 const panel=selector=>box(screen.querySelector?.(selector));
 const {x,y,right,bottom}=box(button);
 // Borrow the bidder column, or the part of the yard list away from
 // the hovered hull. Neither should cover the lot being inspected.
 const auction=panel('.auctionFeature [data-starter-view]');
 const yard=panel('.yardFeatured [data-starter-view]');
 const preview=auction||yard;
 const view=preview||panel('.starterArt [data-starter-view]');
 const active=p=>p&&p.right>p.x&&p.bottom>p.y;
 const bars=['.captainBar','.barLower','.roomHead'].map(panel).filter(active);
 const panes=['.charterSheet','.shipOptions','.charterTabs','.auctionRoom > .scroll',
  '.auctionOffer','.auctionName','.wharfDetails','.wharfShips','.showroomSheet','.showroomHead'];
 if(!auction)panes.push('.auctionRoom > aside');
 if(!yard)panes.push('.yardRoom > .scroll');
 const panels=panes.map(panel).filter(active);
 const target={x,y,right,bottom};
 const selector=auction?'.auctionRoom > aside button,.auctionFeature button':
  yard?'.yardFeatured button':'.creation button,.creation input';
 const controls=view?[...screen.querySelectorAll(selector)].map(box).filter(active):[];
 const axis=view&&(view.x+view.right)/2;
 const xs=new Set([10,W-w-10]),ys=new Set([10,H-h-10,(y+bottom-h)/2]);
 if(view){
  ys.add((view.y+view.bottom-h)/2);
  ys.add(view.bottom-h-8);
  for(const p of controls){ys.add(p.y-h-10);ys.add(p.bottom+10)}
 }
 for(const p of [target,...panels,...bars]){
  xs.add(p.x-w-12);xs.add(p.right+12);
  ys.add(p.y-h-12);ys.add(p.bottom+12);
 }
 let best=Infinity,left=10,top=10;
 for(const px of xs)for(const py of ys){
  const l=clamp(px,10,W-w-10),t=clamp(py,10,H-h-10);
  const overlap=p=>Math.max(0,Math.min(l+w,p.right+6)-Math.max(l,p.x-6))*
   Math.max(0,Math.min(t+h,p.bottom+6)-Math.max(t,p.y-6));
  const dx=view?Math.abs(l+w/2-axis):0;
  const modelCost=preview?8*overlap(view):view?Math.max(0,W-dx)+(l+w/2<axis?12:0):0;
  const controlCost=preview?controls.reduce((sum,p)=>sum+16*overlap(p),0):controls.some(overlap)?1e10:0;
  const cost=(overlap(target)?1e12:0)+controlCost+
   bars.reduce((sum,p)=>sum+48*overlap(p),0)+
   panels.reduce((sum,p)=>sum+overlap(p),0)+modelCost+
   (Math.abs(l+w/2-(x+right)/2)+Math.abs(t+h/2-(view?(view.y+view.bottom)/2:(y+bottom)/2)))/(W+H);
  if(cost<best){best=cost;left=l;top=t}
 }
 card.style.left=clamp(left,10,W-w-10)+'px';
 card.style.top=clamp(top,10,H-h-10)+'px';
}

export function mountComparisons(a,resolve){
 const screen=a.screen,page=a.page;
 if(!screen?.appendChild)return;
 pending.set(screen,resolve);
 queueMicrotask(()=>{
  if(pending.get(screen)!==resolve)return;
  pending.delete(screen);
  const root=screen.firstElementChild;
  if(!root||page!==a.page)return;
  const shift=shiftState(screen);
  let current=null,card=null;
  function hide(){
   card?.remove();card=null;current=null;
  }
  function enter(event){
   const button=event.target.closest?.('button[data-act]');
   if(a.modal||!button||button.disabled||button===current)return;
   hide();
   const result=resolve(...button.dataset.act.split(':'));
   if(!result)return;
   const diff=differences(...result);
   if(!diff)return;
   card=document.createElement('aside');current=button;
   card.className='shipCompare pass';card.setAttribute('role','tooltip');
   let last='';
   function draw(held){
    const mode=diff.rows.length<=limit?'all':held?'full':'summary';
    if(mode===last)return;
    last=mode;
    card.setAttribute('data-mode',mode);
    card.innerHTML=body(diff,mode);
    placeCard(a,button,card);
   }
   screen.appendChild(card);
   draws.set(card,draw);
   draw(shift.held||event.shiftKey);
  }
  function leave(event){
   if(current&&!current.contains(event.relatedTarget))hide();
  }
  root.addEventListener('pointerover',enter);
  root.addEventListener('focusin',enter);
  root.addEventListener('pointerout',leave);
  root.addEventListener('focusout',leave);
  root.addEventListener('scroll',hide,true);
  root.addEventListener('click',hide);
 });
}
