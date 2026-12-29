import {bellSpec} from '../game/bellBattle.js';
import {btn,bn} from './kit.js';
import {direction,angle,esc,xy,dist} from '../math.js';

const lines=[
 ['西堤四号钟楼','「六月雪」请回答！西堤要塌了，快掩护货轮「满仓」从东口撤离！'],
 ['满仓 · 舵手','「满仓」收到！敌舰堵住了东口。我船上还有头幼鲸，得带它出去！'],
 ['六月雪 · 飞行长','船长，投网机准备好了。您下令，我就飞过去，拿网缠住敌舰的螺旋桨。']
];
export function bellIntro(a){
 const i=a.preWatch?.line||0,[who,text]=lines[i];
 return `<section class="bellIntro solid fill">
  <header><small>十七年前　/　西堤外海</small><h1>断钟夜</h1><div>机母「六月雪」</div></header>
  <button class="skipBell ghost" data-act="bellSkip">跳过序章　›</button>
  <div class="bellWords"><b>${esc(who)}</b><p>${esc(text)}</p>
   <div class="actions end">${btn('bellNext',i===lines.length-1?bn('接过指挥','compass',23):'下一句　›','primary')}</div>
  </div></section>`;
}
export function nextBell(a){
 if(!a.preWatch||a.page!=='bell'||a.modal)return;
 if(++a.preWatch.line<lines.length){a.render();return}
 a.launch(bellSpec());
}
export function boardBell(d){
 if(!d.w.bell)return;
 const u=d.w.ships.find(s=>s.id===d.w.flag),p=d.w.ships.find(s=>s.id===d.w.priority);
 d.rate=d.a.options.slow?.5:1;
 d.changeView('pilot');d.targetId=p?.id||0;
 // The bridge sits aft. Aim once from that eye, then leave the camera
 // to the player. The firing solution remains measured at each gun.
 const eye=u&&d.view?.ships?.get(u.id)?.model?.userData?.helmSeat?.eye;
 d.tilt=-.07;
 if(p&&u){
  const station=eye?xy(u,eye[0],eye[2]):u;
  d.look=angle(direction(station,p)-u.h);
  if(eye)d.tilt=Math.atan2((p.s?.deck??4)+1-eye[1],dist(station,p));
 }
 d.lookHold=12;d.advice=1;d.refresh=0;
 d.paused=true;
}
// Preserve the same interactive shot throughout. The hint goes away when
// the player acts. Hint lifetime is measured in simulation time.
export function bellBanner(a){
 const d=a.d;
 if(!d?.w.bell||!a.preWatch)return;
 let el=a.screen.querySelector('.bellOrders');
 const state=d.photo||d.tools?.active||a.modal||d.finished||d.w.time>10?'':
  d.w.time===0?'wait':d.w.bell.nets?'clear':'running';
 if(!state){el?.remove();return}
 if(!el){
  el=document.createElement('div');el.className='bellOrders';a.screen.append(el);
 }
 if(el.dataset.state===state)return;
 el.dataset.state=state;
 el.innerHTML=state==='wait'?'护送「满仓」驶出东口　<kbd>G</kbd> 放网拦船　<kbd>空格</kbd> 开始':
  state==='clear'?'拦截舰已中网　·　掩护「满仓」撤离':'护送「满仓」驶出东口';
}
