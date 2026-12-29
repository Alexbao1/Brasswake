import {esc,timer} from '../math.js';
import {GOALS} from '../sim/battle.js';
import {PARTS} from '../sim/world.js';
import {ico} from './kit.js';

const word=(s,fallback='')=>esc(typeof s==='string'&&s?s.slice(0,96):fallback);
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const seconds=ms=>(count(ms)/1000).toFixed(2)+' 秒';
const ship=s=>word(s?.name,'未命名舰');
const side=n=>n===-1?'左舷':n===1?'右舷':'舰艏炮';
const pretty=n=>count(n).toLocaleString('zh-CN');
const limited=(s,cls='')=>`<span class="debriefText ${cls}" title="${s}">${s}</span>`;
const back=`<button type="button" class="debriefBack btn primary" data-act="back">${ico('left',18)}返回战报</button>`;

function heading(report){
 return `<header class="debriefHead">
  ${ico('compass',32)}<h2>战术复盘</h2>${limited((report?.preview?'演练中 · ':'')+word(report?.name,'海上交战'))}
  <span class="debriefTime">${ico('clock',16)}${timer(Math.floor(Math.max(0,Number.isFinite(report?.time)?report.time:0)))}</span>
 </header>`;
}
function fleetLine(f,enemy){
 const start=count(f?.start),end=count(f?.end),width=start?Math.min(100,100*end/start):0;
 return `<div class="debriefStrength ${enemy?'debriefEnemy':''}">
  <span>${enemy?'敌方':'我方'}</span><strong>${count(f?.active)} / ${count(f?.total)}</strong>
  <span class="debriefTrack" aria-hidden="true"><i style="width:${width}%"></i></span>
  <span>${pretty(start)} → ${pretty(end)}</span>
 </div>`;
}
function mission(report,d){
 const obj=!report.preview&&d.objective,goal=typeof d.goal==='string'&&Object.hasOwn(GOALS,d.goal)?GOALS[d.goal]:'海上交战';
 const status=obj?.status==='prize'?'已被接管':obj?.status==='disabled'?'失去战力':
  obj?.status==='escaped'?'已离场':obj?.status==='safe'?'仍可作战':'';
 const subject=obj?`<div class="debriefSubject">${limited(ship(obj))}<span>${status} · 舰体 ${pretty(obj.remaining)} / ${pretty(obj.capacity)}</span></div>`:'';
 return `<section class="debriefMission">
  <div class="debriefGoal"><h3>${ico('flag',18)}${word(goal)}</h3>
   ${limited(word(report.reason,report.preview?'返回后可继续演练':'战斗结束'),'debriefReason')}${subject}
  </div>
  <div class="debriefForces">
   <div class="debriefCaptions"><span>可战舰数</span><span>舰体总量　开战 → ${report.preview?'当前':'结束'}</span></div>
   ${fleetLine(d.fleet.ally,false)}${report.preview?'':fleetLine(d.fleet.enemy,true)}
  </div>
 </section>`;
}

function bowTotals(b){
 return `<div class="debriefBowCount"><span>实发 <b>${count(b.shots)}</b> 发</span><span>有效命中 <b>${count(b.hits)}</b> 发</span>
   <span>伤及 <b>${count(b.contacts)}</b> 艘次</span></div>`;
}
function bowRow(bow,enemy=false){
 if(!bow?.shots||!bow.first)return '';
 const b=bow.first,types=Array.isArray(bow.types)?bow.types.slice(0,2):[];
 const main=`<div><h3>${ico('target',18)}${enemy?'敌方':'我方'}舰艏炮 ${types.length?'<small>分炮型</small>':''}</h3>
   ${limited('首发 '+seconds(b.atMs)+' · '+ship(b)+' · '+word(b.action)+' ±'+count(b.arc)+'°')}
  </div>${bowTotals(bow)}`;
 const cls='debriefBow'+(enemy?' debriefBowEnemy':'');
 if(!types.length)return `<section class="${cls}">${main}</section>`;
 return `<details class="debriefByType"><summary class="${cls}">${main}</summary>${types.filter(Boolean).map(t=>
  `<div class="${cls} debriefBowType">${limited(word(t.action)+' ±'+count(t.arc)+'°')}${bowTotals(t)}</div>`).join('')}</details>`;
}
function barrageRow(m){
 const b=m.first,arc=m.device==='mortar'?' ±'+count(b.arc)+'°':'';
 return `<section class="debriefBow ${m.team?'debriefBowEnemy':''}">
  <div><h3>${ico('target',18)}${m.team?'敌方':'我方'}${word(b.action)}${arc}</h3>
   ${limited('首发 '+seconds(b.atMs)+' · '+ship(b)+' · 爆炸伤敌计为命中')}
  </div>${bowTotals(m)}
 </section>`;
}
// A mixed fleet may fire six distinct sets of mounted weapons in addition
// to its broadsides. Preserve the mission and opening timeline above the fold.
function otherGuns(d,barrage,sides){
 const rows=[bowRow(d.bow),bowRow(d.enemyBow,true),...barrage.map(barrageRow)].filter(Boolean);
 if(rows.length<=(sides?1:2))return rows.join('');
 const labels=[];
 if(d.bow.shots||d.enemyBow?.shots)labels.push('舰艏炮');
 if(barrage.some(m=>m.device==='mortar'))labels.push('臼炮');
 if(barrage.some(m=>m.device==='organ'))labels.push('火箭');
 const total=team=>{
  const bank=team?d.enemyBow:d.bow;
  let shots=count(bank?.shots),hits=count(bank?.hits);
  for(const m of barrage)if(m.team===team){shots+=count(m.shots);hits+=count(m.hits)}
  if(!shots)return '';
  return `<span class="debriefTally ${team?'debriefEnemy':''}">${team?'敌方':'我方'} ${shots} 发 · 命中 ${hits} 发</span>`;
 };
 return `<details class="debriefArsenal">
  <summary>${ico('target',18)}<b>${labels.join(' · ')}</b>${total(0)}${total(1)}<span>分项</span></summary>
  ${rows.join('')}
 </details>`;
}
function opening(team,isEnemy){
 const label=isEnemy?'敌方':'我方';
 const msg=team?ship(team)+' · '+side(team.side)+' ±'+count(team.arc)+'°':'未发射侧舷炮';
 return `<div class="debriefOpenSide ${isEnemy?'debriefEnemy':''}">
   <div>${label} <strong>${team?seconds(team.atMs):'—'}</strong></div>
   ${limited(msg)}
 </div>`;
}
function openingRow(first){
 const a=first.ally,b=first.enemy;
 const diff=a&&b?b.atMs-a.atMs:null;
 const delta=diff==null?'仅'+(a?'我方':'敌方')+'开舷炮':diff===0?'同时开火':(diff>0?'我方':'敌方')+'早 '+seconds(Math.abs(diff));
 return `<section class="debriefFirst">${opening(a,false)}
  <div class="debriefDelta"><span>侧舷炮首轮</span><b>${delta}</b></div>
  ${opening(b,true)}
 </section>`;
}
function batteryLine(data,label){
 const shots=count(data.shots),hits=count(data.hits);
 return `<tr><th scope="row">${label}</th><td>${count(data.salvos)} 轮</td><td>${shots} 发</td>
  <td>${hits} 发</td><td>${shots?Math.round(hits/shots*100)+'%':'—'}</td></tr>`;
}
function batteryTable(d){
 const pair=d.dual.first,secondsLimit=count(d.dual.windowMs)/1000;
 let example='';
 if(pair){
  const gap=Math.abs(pair.portMs-pair.starboardMs);
  example=limited('首次 · '+ship(pair)+'　'+(gap?'两舷相隔 '+seconds(gap):'两舷同时开火'),'debriefPair');
 }
 return `<section class="debriefBattery">
  <h3>${ico('fleet',19)}我方侧舷炮</h3>
  <table aria-label="我方侧舷炮"><thead><tr><th>舷侧</th><th>齐射</th><th>实发</th><th>有效命中</th><th>命中率</th></tr></thead>
   <tbody>${batteryLine(d.port,'左舷')}${batteryLine(d.starboard,'右舷')}</tbody>
  </table>
  <div class="debriefDual"><b>双舷窗口 ${count(d.dual.count)} 次</b><span>同舰两舷首发相隔 ≤ ${secondsLimit} 秒</span></div>
  ${example}
 </section>`;
}

// A diagram of the specific hit, not the hull's final damage state. Stations
// match the simulation from aft (0) to bow (4), including reverse penetration.
function cutaway(hit){
 const a=hit.from,b=hit.to;
 if(!Number.isInteger(a)||!Number.isInteger(b)||!PARTS[a]||!PARTS[b]||a===b)return '';
 const shapes=['M5 12Q19 6 54 6V38Q18 38 5 32Z','M57 6H119V38H57Z','M122 6H180V38H122Z',
  'M183 6H243V38H183Z','M246 6Q282 6 310 22Q283 38 246 38Z'];
 const centers=[31,88,151,213,271],x=centers[a],y=centers[b],dir=Math.sign(y-x);
 const cells=shapes.map((path,i)=>{
  const lit=i>=Math.min(a,b)&&i<=Math.max(a,b);
  return `<g class="debriefCell ${lit?'debriefCut':''}"><path d="${path}"/><text x="${centers[i]}" y="27" text-anchor="middle">${esc(PARTS[i])}</text></g>`;
 }).join('');
 return `<svg class="debriefSketch" viewBox="0 0 316 60" role="img" aria-label="${esc(PARTS[a])}穿向${esc(PARTS[b])}">
   ${cells}<circle cx="${x}" cy="50" r="3" fill="currentColor"/>
   <path d="M${x} 50H${y}m${-7*dir} -5l${7*dir} 5l${-7*dir} 5" fill="none" stroke="currentColor" stroke-width="1.8"/>
 </svg>`;
}
function evidence(d){
 const {best,count:n}=d.rakes;
 if(best&&n>0){
  return `<section class="debriefDetail">
   <h3>${ico('hull',18)}我方纵贯 <b>${count(n)} 次</b></h3>
   ${limited(seconds(best.atMs)+' · '+ship(best)+' · '+side(best.side))}
   ${limited('最深一击穿过「'+word(best.target)+'」'+count(best.parts)+' 舱','debriefEvent')}
   ${cutaway(best)}
   <p>单发在同一敌舰上连续损伤至少三舱。</p>
  </section>`;
 }
 const feat=d.fleet.featured;
 const blast=Array.isArray(d.barrage)&&d.barrage.slice(0,4).find(m=>m&&!m.team&&m.mostTargets>1);
 let detail='本场未记录到连续损伤三舱的舷炮或舰艏炮弹。';
 if(d.bow.mostTargets>1)detail='舰艏炮一发伤及 '+count(d.bow.mostTargets)+' 艘敌舰。';
 else if(blast)detail=word(blast.first?.action)+'一发伤及 '+count(blast.mostTargets)+' 艘敌舰。';
 else if(feat)detail='「'+ship(feat)+'」使用「'+word(feat.action)+'」'+count(feat.casts)+' 次。';
 else if(!d.port.shots&&!d.starboard.shots&&!d.bow.shots)detail='本场我方未发射侧舷炮或舰艏炮。';
 return `<section class="debriefDetail">
  <h3>${ico('ship',19)}我方舰队行动</h3>
  <div class="debriefActions"><span>舰技 <b>${count(d.fleet.casts)} 次</b></span><span>接管 <b>${count(d.fleet.boarded)} 艘</b></span><span>修复 <b>${pretty(d.fleet.repairs)}</b></span></div>
  <p class="debriefFact">${detail}</p>
 </section>`;
}
// Sector relative to this gunner's own bow. Only the direction at discharge
// is known. No mark here represents a target or a hit.
function gunSector(b,title){
 const deg=Number.isFinite(b.offset)?b.offset:0;
 const arc=Math.max(0,Math.min(count(b.arc),85));
 const line=deg===0?'沿舰艏中线':(deg<0?'偏左 ':'偏右 ')+Math.abs(deg).toFixed(1)+'°';
 const end=(a,r)=>[+(108+r*Math.cos(a*Math.PI/180)).toFixed(2),+(65+r*Math.sin(a*Math.PI/180)).toFixed(2)];
 const radius=Math.min(126,Math.floor(60/Math.sin(arc*Math.PI/180)));
 const edgeA=end(-arc,radius),edgeB=end(arc,radius),point=end(deg,Math.min(radius+18,Math.floor(62/Math.abs(Math.sin(deg*Math.PI/180)))));
 return `<section class="debriefSector">
  <h3>${ico('compass',19)}${title}首发方向 <b>${line}</b></h3>
  <svg viewBox="0 0 300 130" role="img" aria-label="以舰艏为中线，半射角 ${arc} 度，出膛方向${line}">
   <g stroke="#315262" fill="none"><circle cx="108" cy="65" r="44"/><circle cx="108" cy="65" r="91"/>
    <path d="M108 4v122M8 65H286" stroke-dasharray="3 5"/></g>
   <path d="M108 65 L${edgeA.join(' ')}A${radius} ${radius} 0 0 1 ${edgeB.join(' ')}Z" stroke="#70d7cb" fill="#26605f" fill-opacity=".59"/>
   <g stroke="#a2c8d0" fill="#234852" stroke-linejoin="round">
    <path d="M13 58L25 53L77 53Q96 55 108 65Q96 75 77 77L25 77L13 72Z"/>
    <path d="M25 57H74L89 65L74 73H25Z" fill="#122e40"/>
    <circle cx="42" cy="65" r="5"/><circle cx="63" cy="65" r="5"/>
    <path d="M76 62H104V68H76Z" fill="#926f3c" stroke="#dfc28e"/>
   </g>
   <path d="M108 65H271" stroke="#b8d8d7" stroke-dasharray="5 5"/>
   <path d="M108 65L${point.join(' ')}" stroke="#ffcf79" stroke-width="2"/>
   <circle cx="108" cy="65" r="3.5" fill="#ffcf79"/>
   <text x="283" y="19" fill="#91dcd6" text-anchor="end">±${arc}°</text>
  </svg>
  <p>青色为炮座射界，金线为出膛方向。</p>
 </section>`;
}

function actionLine(f){
 const parts=[];
 if(f.casts)parts.push('舰技 '+pretty(f.casts)+' 次');
 if(f.boarded)parts.push('接管 '+pretty(f.boarded)+' 艘');
 if(f.repairs)parts.push('修复舰体 '+pretty(f.repairs));
 if(!parts.length)return '';
 const featured=f.featured;
 const label=featured?ship(featured)+' · '+word(featured.action)+' '+count(featured.casts)+' 次':'';
 return `<div class="debriefService"><span>全队行动</span><span>${parts.join('　')}</span>${limited(label)}</div>`;
}

function quietTable(d){
 return `<details class="debriefFold"><summary>${d.first.enemy?'我方侧舷炮未开火':'双方均未发射侧舷炮'}<span>舷炮明细</span></summary>${batteryTable(d)}</details>`;
}
function body(d){
 const sides=d.first.ally||d.first.enemy?openingRow(d.first):'';
 const barrage=Array.isArray(d.barrage)?d.barrage.slice(0,4).filter(m=>m?.first&&m.shots):[];
 const forward=otherGuns(d,barrage,sides);
 if(d.first.ally){
  const services=d.rakes.best?actionLine(d.fleet):'';
  return services+forward+sides+`<div class="debriefMain">${batteryTable(d)}${evidence(d)}</div>`;
 }
 const mortar=barrage.find(m=>!m.team&&m.device==='mortar');
 const ownBow=d.bow.shots&&d.bow.first;
 if(ownBow||mortar){
  const chart=ownBow?gunSector(ownBow,'舰艏炮'):gunSector(mortar.first,'臼炮');
  return forward+sides+`<div class="debriefMain">${chart}${evidence(d)}</div>`+quietTable(d);
 }
 const f=d.fleet;
 const other=f.featured?.ram?'撞角舰技按启动次数记录，撞击次数未单独统计。':'';
 return actionLine(f)+forward+sides+(other?`<div class="debriefQuiet">${ico('info',18)}<span>${other}</span></div>`:'')+quietTable(d);
}

// A live rehearsal can be resumed. Only include readings from friendly
// crews, even when a through-shot has struck a previously unseen hull.
function rehearsal(d){
 const guns=[bowRow(d.bow),...(d.barrage||[]).filter(m=>m&&!m.team&&m.first&&m.shots).map(barrageRow)].join('');
 const first=d.first.ally;
 const record=first?`<section class="debriefFirst">${opening(first,false)}
  <div class="debriefDelta"><span>侧舷炮首轮</span><b>我方开火</b></div>
  <div class="debriefOpenSide">双方先后留待战后对照</div></section>`:'';
 const summary=`<section class="debriefDetail"><h3>我方舰队行动</h3>
  ${actionLine(d.fleet)}<p class="debriefFact">演练中只列我方记录。交战结束后可对照敌舰和穿舱位置。</p></section>`;
 return guns+record+`<div class="debriefMain">${batteryTable(d)}${summary}</div>`;
}
function valid(d){
 return d?.version===1&&d.fleet?.ally&&d.fleet?.enemy&&d.first&&d.port&&d.starboard&&d.dual&&d.rakes&&d.bow;
}
export function debriefPanel(report){
 const d=report?.debrief;
 if(!valid(d))return `<section class="debriefPanel debriefLegacy">${heading(report)}
  <p>这份战报没有可用的逐炮记录，原战果仍可查看。</p><footer class="debriefFoot">${back}</footer></section>`;
 return `<section class="debriefPanel">
  ${heading(report)}
  <div class="debriefScroll" data-scroll="debrief" tabindex="0" aria-label="战术复盘详情">
   ${mission(report,d)}${report.preview?rehearsal(d):body(d)}
  </div>
  <footer class="debriefFoot"><p>${d.barrage?.some(m=>m&&(!report.preview||!m.team))
   ?'炮表仅计舷炮、舰艏直射炮、臼炮和舰载火箭。<br>直接或爆炸损伤敌舰舰体计为有效命中，每发只计一次。'
   :'炮表仅计侧舷炮和舰艏炮，不含撞击、接舷及其他武器。<br>有效命中按直接损伤敌舰船体的炮弹计，每发只计一次。'}</p>${back}</footer>
 </section>`;
}
