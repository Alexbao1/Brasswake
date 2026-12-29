import {esc,dist,heading} from '../math.js';
import {TACTICS} from '../game/captains.js';
import {SUPPORT,REQUIRE_TARGET} from '../sim/devices.js';
import {live} from '../sim/world.js';
import {btn,ico,keycap} from './kit.js';
import {signalPreview} from './signalPreview.js';
import {lessonPennant} from './navalLesson.js';
import {contactRange} from './battleIntel.js';
import {boardState,chooseSignal,course,friendlyPlan,signalIdentity,pendingText,plotBoard} from './signalPlans.js';

const action=(verb,id)=>'pennant:'+verb+':'+id;
const range=(w,f,t)=>t.level?contactRange(w,f,live(w,t.id),t.level):Math.round(dist(f,t))+' 米';
const skill=u=>u.s?.trait?.action||'舰技';
function initial(d,arg){
 const state=boardState(d.w,arg);
 if(state.scope.aim!=null||state.scope.enemy!=null)return state;
 const lock=state.contacts.find(t=>t.id===d.targetId)||(!arg&&d.flagLesson&&state.contacts[0]);
 return lock?{...state,aim:lock.id,target:lock,scope:{...state.scope,aim:lock.id}}:state;
}
function reason(state,tactic){
 const {target,ships,aim}=state;
 if(!ships.length)return '请先选僚舰';
 if(!['focus','device'].includes(tactic))return '';
 if(aim&&!target)return '目标已失效';
 if(tactic==='focus')return target?.level?'':'请选择敌舰';
 if(ships.some(u=>REQUIRE_TARGET.includes(u.device))&&!target?.level)return '请指定敌舰';
 if(ships.some(u=>SUPPORT.includes(u.device))&&target?.level)return '请选择友舰';
 return '';
}
export function boardAction(a,verb,x,y,issue){
 const {w}=a.d,m=a.modal,state=initial(a.d,m.arg);
 if(verb!=='send'){
  a.storeScroll();
  m.arg=chooseSignal(w,state.scope,verb,Number(x));a.renderModal();return;
 }
 const target=['focus','device'].includes(x)?Number(y):0;
 const current=boardState(w,{...state.scope,aim:target});
 const error=reason(current,x);
 if(error||state.scope.ships?.length>state.ships.length){
  a.renderModal();return a.say(error||'编队已变，请重选僚舰',true);
 }
 return issue({ships:state.ships.map(u=>u.id),tactic:x,target});
}

function chart(w,state){
 const {flag,ships,aim}=state,{marks,project,scale}=plotBoard(w,state);
 const unit=[50,100,200,500,1000,2000,5000].find(n=>n*scale>=44)||5000;
 const lines=[],buttons=[];
 for(const m of marks){
  const {id,u,level,x,y,a,b}=m,lead=u===flag,selected=ships.includes(u),foe=!u;
  const ship=u||live(w,id);
  const unknown=level==='silhouette';
  const angle=unknown?0:ship.h*180/Math.PI;
  const name=foe?m.name:u.name;
  const closing=level==='identified'?((ship.x-flag.x)*(ship.vx-flag.vx)+(ship.z-flag.z)*(ship.vz-flag.vz))/Math.max(1,dist(flag,ship)):0;
  const intent=u?friendlyPlan(w,u):unknown?'舰影':(closing< -1?'接近 · ':closing>1?'远离 · ':'')+'艏向 '+heading(ship.h);
  const tip=[name,range(w,flag,m.u||m),intent].join(' · ');
  if(selected||lead){
   const way=course(w,u),attack=state.contacts.find(t=>t.id===u.attack);
   if(way.length||attack)lines.push(`<polyline points="${[[x,y],...(way.length?way:[attack.point]).map(project)].join(' ')}" fill="none" stroke="${attack&&!way.length?'#ffcb82':'#83ebdf'}" stroke-dasharray="6 4" stroke-width="2"/>`);
  }
  if(x!==a||y!==b)lines.push(`<path d="M${x} ${y}L${a} ${b}" stroke="#c2d8ce"/><circle cx="${x}" cy="${y}" r="3" fill="#ffebbc"/>`);
  const icon=unknown?'?':`<svg viewBox="-12 -12 24 24" width="21" height="21" aria-hidden="true"><path transform="rotate(${angle})" fill="currentColor" d="M-9 -5H3L12 0 3 5H-9L-6 0Z"/></svg>`;
  buttons.push(`<button type="button" class="plotShip ${lead?'lead':foe?'hostile':'friendly'}" data-act="${action(lead||foe?'aim':'pick',id)}" style="left:${a/5.6}%;top:${b/4}%" aria-pressed="${selected||aim===id}" aria-label="${esc(tip)}" data-tip="${esc(tip)}">${icon}<b>${lead?'旗':foe?'敌':id}</b></button>`);
 }
 const reefs=(w.reefs||[]).map(q=>{const [x,y]=project(q);return `<circle cx="${x}" cy="${y}" r="${q.r*scale}" fill="#887350" stroke="#cab47e"/>`}).join('');
 return `<div class="signalChart"><svg viewBox="0 0 560 400" aria-hidden="true">${reefs}${lines.join('')}
 <path d="M16 373v7h${unit*scale}v-7" stroke="#f5daad" stroke-width="2" fill="none"/><text x="16" y="368" fill="#f5daad" font-size="16">${unit} 米</text><text x="512" y="25" fill="#f5daad">北 ↑</text></svg>${buttons.join('')}</div>`;
}

export function signalBoard(d,arg){
 const {w}=d,state=initial(d,arg);
 const {flag,wing,ships,contacts}=state;
 if(!flag)return btn('back','返回桥楼');
 const preview=k=>signalPreview(w,ships,k,state.target?.id);
 const example=!arg&&lessonPennant(d,ships,state.target,k=>preview(k).enabled);
 const picked=state.scope.ships||state.scope.ship||state.scope.division;
 const group=n=>btn(action('group',n),n?n+' 队':'全选','sml');
 const row=u=>{
  const on=ships.includes(u),wait=pendingText(w,u.watch),identity=signalIdentity(u);
  const reveal=state.scope.ship===u.id?'data-reveal="ship'+u.id+'"':'';
  return `<div class="boardShip"><button type="button" data-act="pennant:pick:${u.id}" ${reveal} aria-pressed="${on}" data-tip="${esc(friendlyPlan(w,u))}">
   <b>${on?'✓':'○'} ${u.id}　${esc(u.name)}</b>${identity?`<small class="signalRecipient">${esc(identity)}</small>`:''}<small>${esc(skill(u))} · ${esc(u.watch.station||TACTICS[u.watch.tactic]?.short||'就位')}</small>
   ${wait?'<em>待传达 '+esc(wait)+'</em>':''}</button>
   ${btn(action('aim',u.id),ico('target',18),'ghost','设为友方舰技目标 · '+u.name,false,'aria-label="指定友舰 '+esc(u.name)+'"')}</div>`;
 };
 const send=k=>{
  const device=k==='device',t=TACTICS[k],err=reason(state,k),p=device||err?null:preview(k);
  const tip=err||(device?ships.map(u=>u.name+' · '+skill(u)).join(' / '):t.desc);
  const target=k==='focus'||device?state.aim:0;
  const guide=example?.order===k?'data-reveal="lessonFlag" autofocus':'';
  return btn('pennant:send:'+k+':'+target,ico(device?'skill':t.icon,19)+(device?'舰技':t.name)+
   '<small>'+esc(err||p?.label||(ships.length===1?skill(ships[0]):ships.length+' 艘'))+'</small>',
   device?'boardDevice':'',tip,!!err||p?.enabled===false,guide);
 };
 const target=state.target;
 return `<div class="signalBoard">
  <header><h2>分队旗令</h2>${group(0)}${btn('pennant:clear','清空','sml ghost')}
  ${[...new Set(wing.map(u=>u.division).filter(Boolean))].map(group).join('')}
  <b>已选 ${ships.length} / ${wing.length}</b></header>
  <div class="boardBody">
   <aside class="scroll" data-scroll="flagList">${wing.map(row).join('')||'暂无僚舰'}</aside>
   <section class="boardCenter"><div><b>● 我方</b><span>◆ 敌方</span>　虚线 · 航路与追击</div>
    ${chart(w,state)}
    <div class="boardTarget"><span class="ellipsis">${target?(target.level?'敌 · ':'友 · ')+esc(target.name)+' · '+range(w,flag,target):state.aim?'目标已失效':'点击红标指定敌舰'}</span>
     ${state.aim?btn('pennant:aim:0','清除目标','sml ghost'):''}</div>
   </section>
   <aside class="boardOrders scroll" data-scroll="pennants">
    ${['guard','strike','rear','resume','focus','device'].map(send).join('')}
    <div class="boardTargets">${contacts.map(t=>btn(action('aim',t.id),esc(t.name)+' · '+range(w,flag,t),state.aim===t.id?'active':'')).join('')||'暂无目击'}</div>
   </aside>
  </div>
  <footer>${btn('crew:bonds','协作记录 · '+w.officers.links.length,'sml')}<span>${example?'回车发「'+TACTICS[example.order].name+'」 · '+example.text:picked?'点蓝标增减僚舰 · 已暂停':'点蓝标单选，再点其他船多选 · 已暂停'}</span>${btn('back',keycap('Tab')+' 返回桥楼','primary')}</footer>
 </div>`;
}
