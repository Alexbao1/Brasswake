import {PI,D,xy,dist} from '../math.js';
import {waterLayer} from './worldOverlay.js';
import {btn,ico,keycap} from './kit.js';
import {chooseGuns,lowerGuns,mayAim,relativeShot,battleShot} from './watchAim.js';
import {waterPoint,drawPointGuns,togglePointAim} from './pointGuns.js';
import {sealedBattery,practiceAim,practiceVolleyAt,seaDevice,readyDeck,directContact,needsDeckTarget} from '../game/watchDeck.js';
import {patchQuote,beginPatch} from '../game/fieldRepair.js';
import {batteryAt} from '../game/battery.js';
import {engagePatrol} from '../game/campaign.js';

export function watchKeys(){
 return `<div id="watchDeck">
  <div id="watchOrders" hidden>
   <div class="plumbGuns">
    ${btn('nav:volley:port','左舷','ghost','向左舷试射或攻击目视敌舰',false,'id="portGun"')}
    ${btn('nav:volley:star','右舷','ghost','向右舷试射或攻击目视敌舰',false,'id="starGun"')}
   </div>
   ${btn('nav:patch',ico('repair',17)+'海上抢修','ghost','',false,'id="repairBoat"')}
   <small id="patchCost"></small>
  </div>
  <div class="plumbGuns">
   ${btn('nav:skill',keycap('G')+'<span></span>','ghost','',false,'id="deckAbility"')}
    ${btn('nav:volley',ico('target',16)+'<span>齐射</span>','ghost','Shift + Q 瞄准 · 左键开炮 · 右键或 Esc 退出',false,'id="trialBattery" aria-pressed="false"')}
    ${btn('nav:battery',ico('repair',17),'ghost','指定炮舷、查看抢修',false,'id="deckOrder" aria-label="指定炮舷及抢修" aria-expanded="false" aria-controls="watchOrders"')}
  </div>
 </div>`;
}
function threat(v,skill=false){
 if(v.drill||skill&&!needsDeckTarget(v.convoy.info[0],v.n))return;
 let best;
 for(const p of v.objects){
  if(p.kind!=='enemy')continue;
  const target=directContact(v.lead,p,v.convoy.info[0],v.convoy.weather,skill);
  if(!target)continue;
  if(!best||target.canBear&&!best.canBear||target.canBear===best.canBear&&target.range<best.range)best=target;
  if(p.key===v.n.route)return target;
 }
 return best;
}
const tips={
 winch:'打捞时启动绞盘，9 秒内收索速度翻倍。交战时改用鲸索。',
 freight:'在船尾放桶，引开追兵 8 秒。贴身仍会接战。',
 vigil:'旗舰熄灯 14 秒，减速潜行。开炮或靠近敌船至 117 米内会暴露。僚舰仍可被发现。'
};
const second=t=>Math.ceil(t)+'秒';
const write=(el,txt)=>{if(el&&el.textContent!==txt)el.textContent=txt};
export function refreshDeck(v){
 const el=document.getElementById('watchDeck');
 if(!el)return;
 const {n,convoy}=v,d=readyDeck(convoy),t=convoy.info[0].trait;
 el.hidden=!!(v.instrument||v.scope||v.focusMark||v.review||n.report||v.panel||v.teaching&&n.anchor==='down'&&!n.job);
 if(el.hidden)return;
 const active=d.active>0||n.decoy?.until>n.time;
 const button=el.querySelector('#deckAbility');
 const wait=n.studding?0:d.active||n.decoy?.until-n.time||d.skill;
 button.dataset.tip='舰技 · '+(tips[t.device]||t.combat||t.action);
 button.classList.toggle('casting',active);
 button.style.setProperty('--ready',d.skill?Math.max(0,1-d.skill/t.cool)*100+'%':'100%');
 const action=n.studding?'收侧帆':t.device==='ray'&&d.active>0?'收回水翼':t.action;
 write(button.querySelector('span'),action+(wait>0?' '+second(wait):''));
 const q=el.querySelector('#deckOrder'),panel=el.querySelector('#watchOrders');
 q.setAttribute('aria-expanded',String(!!v.openDeck));
 const trial=el.querySelector('#trialBattery');
 if(trial){
  trial.setAttribute('aria-pressed',String(!!v.gunAim));
  const side=v.gunAim?.side;
  write(trial.querySelector('span'),n.patch?'抢修 '+second(n.patch.total-n.patch.elapsed):
   !v.gunAim?'齐射':side?side<0?'左舷':'右舷':threat(v)?'接战':'瞄准');
 }
 panel.hidden=!v.openDeck;
 if(!v.openDeck)return;
 const enemy=threat(v),sealed=sealedBattery(convoy);
 for(const [id,side,k] of [['portGun','左舷','port'],['starGun','右舷','star']]){
  const gun=el.querySelector('#'+id);
  const bearing=enemy?.canBear&&(k==='star')===(enemy.side>0);
  write(gun,side+' '+(sealed?(t.device==='ray'?'挡炮':'闭壳'):d[k]>.022?second(d[k]):enemy?(bearing?'接战':'转舷'):'试射'));
  gun.disabled=sealed||d[k]>.022;
 }
 const patch=patchQuote(convoy);
 const repair=el.querySelector('#repairBoat');
 write(repair,patch.label);repair.disabled=!patch.enabled;
 write(el.querySelector('#patchCost'),patch.hint);
}
export function drawGalleries(v){
 if(!v.openDeck&&!v.gunAim||v.n.report||v.instrument||v.scope||v.panel||v.view.cameraMoving)return;
 const water=waterLayer(v.view.camera,v.a.W,v.a.H,1,v.mode==='chart'?0:v.convoy.info[0].length);
 if(!water)return;
 const g=v.ctx,d=readyDeck(v.convoy),ship=v.lead;
 g.save();
 for(const f of [-1,1]){
  const ready=!sealedBattery(v.convoy)&&d[f>0?'star':'port']<=.022;
  const s=batteryAt(v.convoy.info[0],f);
  const bearing=ship.h+f*PI*.5;
  const sector=[ship];
  for(let i=-10;i<=10;i++)sector.push(xy(ship,s.range,0,bearing+s.arc*D*i/10));
  const color=ready?'#b2ebd894':'#ccb49370';
  water.draw(g,sector,color,1.4,ready?'rgba(109,235,218,.07)':'rgba(66,66,69,.1)',[5,6]);
  const b=water.point(xy(ship,s.range*.69,0,bearing));
  if(b){g.strokeStyle=color;g.beginPath();g.arc(b.x,b.y,6,0,2*PI);g.stroke()}
 }
 g.restore();
}
export function trialPlan(v,p){
 const hit=waterPoint(v.view,p,v.a.scale);
 const plan=practiceAim(v.convoy,hit,v.gunAim?.side||0);
 // Only commit a transition that was indicated while aiming. The enemy
 // ID selects the engagement but never supplies the point of impact.
 if(plan.ready){
  const enemy=threat(v);
  if(enemy&&enemy.side===plan.side)plan.contact=enemy.id;
 }
 return plan;
}
export function drawTrial(v){
 if(!v.gunAim)return;
 if(!mayAim(v)){lowerGuns(v);return}
 if(!v.gunCursor||v.drag?.moved||v.view.cameraMoving)return;
 const plan=v.drag?.salvo||trialPlan(v,v.gunCursor);
 drawPointGuns(v.ctx,v.view,v.a.W,v.a.H,v.gunCursor,plan);
}
export function commitTrial(v,plan){
 const {convoy,a}=v,enemy=threat(v),side=plan.side;
 const contact=enemy?.side===side?enemy.id:null;
 if(contact!==(plan.contact??null))return a.say('敌情有变，请重新瞄准。');
 const current=practiceAim(convoy,plan.point,side);
 if(current.error||!current.ready)return a.say(current.error||'这边暂时不能开炮。',true);
 if(contact!==null){
  const offset=relativeShot(v.lead,plan.point);
  if(!a.run(c=>engagePatrol(c,contact,false,'fire',offset))||!a.d)return;
  const d=a.d;
  togglePointAim(d);
  if(d.pointAim&&d.send('fire',battleShot(d.leader,offset)))d.paused=false;
  a.persist();
  return;
 }
 const salvo=practiceVolleyAt(convoy,plan.point,side);
 if(salvo.error)return a.say(salvo.error,true);
 v.seaShots.fire(salvo);
 a.audio.play(salvo.caliber>=23?'big':salvo.rounds.length>3?'volley':'shot');
 v.rate=1;v.paused=false;v.refresh=0;
 if(!v.drill)a.persist();
 refreshDeck(v);
}
function openSkill(v,hit){
 const {a}=v;
 if(!a.run(c=>engagePatrol(c,hit.id,false,'skill'))||!a.d)return;
 const d=a.d,target=d.w.ships.filter(u=>u.team===1)[hit.index];
 if(target)d.targetId=target.id;
 d.send('skill',{target:target?.id||0,right:hit.side>0});
 a.persist();
}
export function deckAction(v,key,param){
 const {convoy,a}=v;
 if(key==='volley'){
  chooseGuns(v,param==='port'?-1:param==='star'?1:0);refreshDeck(v);return;
 }
 if(key==='battery'){
  v.openDeck=!v.openDeck;refreshDeck(v);v.refresh=0;return;
 }
 lowerGuns(v);
 if(key==='patch'){
  const err=beginPatch(convoy);
  if(err)return a.say(err,true);
  a.audio.play('lines');v.openDeck=false;
 }else{
  const enemy=threat(v,true),d=readyDeck(convoy);
  if(enemy){
   if(d.skill>.01)return a.say('还要等 '+second(d.skill)+'。');
   return openSkill(v,enemy);
  }
  const r=seaDevice(convoy);
  if(r.error)return a.say(r.error,true);
  a.audio.play(v.lead.drive==='sail'?'canvas':'order');
  a.say(r.name+(r.note?'　'+r.note:''));
 }
 v.rate=1;v.paused=false;v.refresh=0;
 if(!v.drill)a.persist();
 refreshDeck(v);
}
export function presentDeck(v,dt){
 const hits=v.seaShots.update(v.n.time,dt);
 if(hits.length&&(!v.hitNoise||v.clock-v.hitNoise>.12)){
  v.hitNoise=v.clock;
  const q=hits[0];
  v.a.audio.play(q.land?'hit':'splash',.73*Math.max(.32,1-dist(v.lead,q)/760));
 }
 const {convoy,a}=v;
 if(convoy.patchNote){
  a.say(convoy.patchNote);convoy.patchNote='';a.audio.play('seal',.6);a.persist();v.refresh=0;
 }
 if(convoy.deckCall){
  if(!v.talk?.urgent||v.talkUntil<v.clock){
   v.talk={...convoy.deckCall,side:'帆令'};v.talkUntil=v.clock+3.8;
  }
  convoy.deckCall=null;
 }
}
