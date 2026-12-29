import {clamp,dist,xy} from '../math.js';
import {sideOf,spotted,canSee,diver,width} from '../sim/world.js';
import {gunWindow,gunSight} from '../sim/guns.js';
import {pointWindow} from '../sim/pointGunnery.js';
import {bankOpening} from '../sim/navalBattery.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {aceOf,aceRun,checkAce} from '../sim/ultimate.js';
import {publicMessage} from './battleIntel.js';
import {friendlyPlan} from './signalPlans.js';
import {observing} from './battleCamera.js';

// Only the helm changes the meaning of a click. The chart, the scope and
// archived commands still have their own selection / firing conventions.
export function atGuns(d){
 return d.w.rules>=12&&d.bridge&&!d.photo&&!observing(d)&&!d.a.modal&&!d.w.outcome&&!!d.leader;
}
export function fireWindow(w,u,t,level=intelLevel(w,t),trim=0){
 if(w.rules<12||!u||u.disabled||!t?.team||t.disabled||!located(level)||!spotted(w,t))return null;
 const side=sideOf(u,t);
 if(w.rules>=13){
  const {ready,total,error,opening}=pointWindow(w,u,t);
  return {side,ready,total,error,opening,adjustable:false};
 }
 const bank=gunWindow(w,u,t,side,trim);
 return {...bank,side,trim,opening:bankOpening(w,u,side),
  adjustable:!!bank.ready&&level==='identified'&&canSee(w,u,t,true)};
}

// The zero mark is the middle of the *displayed hull*, not the computed
// intercept. Pointing in the middle or on the name never double-leads.
// Scale in metres of hull and give an end-on vessel a usable short ruler.
export function leadRuler(item){
 const {a,b,q,u}=item;
 if(!item.bank?.adjustable||a.visible===false||b.visible===false)return null;
 const dx=a.x-b.x,dy=a.y-b.y,n=Math.hypot(dx,dy);
 if(!(n>1.5&&Number.isFinite(n)))return null;
 const span=clamp(n*.6+17,40,118),dead=clamp(n*.16,10,23);
 // The hull centre and the default lead diamond both request zero.
 // If they are separated, use a continuous neutral zone between them,
 // instead of snapping back to zero partway along a correction.
 let lead=0;
 if(item.zero?.visible){
  const x=item.zero.x-q.x,y=item.zero.y-q.y;
  if(Math.abs(x*dy-y*dx)/n<=14)lead=(x*dx+y*dy)/n;
  if(Math.abs(lead)>span+6)lead=0;
 }
 const fore=Math.max(dead,lead+3),aft=Math.max(dead,-lead+3);
 return {x:q.x,y:q.y,dx:dx/n,dy:dy/n,span:Math.max(span,Math.max(fore,aft)+27),fore,aft,
  metres:Math.min(80,Math.round(u.s.length*.55))};
}
export function onName(item,p){
 const l=item.label;
 return l&&Math.abs(p.x-l.x)<l.w*.51&&Math.abs(p.y-l.y)<Math.max(6,(l.h||25)*.5);
}
export function onLead(item,p){
 const q=item.zero;
 return q?.visible&&Math.abs(p.x-q.x)<=16&&Math.abs(p.y-q.y)<=12;
}
export function alongRuler(item,p){
 const r=item.ruler;
 if(!r||!p||onName(item,p))return null;
 const x=p.x-r.x,y=p.y-r.y;
 const f=x*r.dx+y*r.dy,cross=x*r.dy-y*r.dx;
 if(Math.abs(cross)>14||Math.abs(f)>r.span+6)return null;
 const dead=f>0?r.fore:r.aft;
 return Math.sign(f)*Math.round(clamp((Math.abs(f)-dead)/(r.span-dead))*r.metres)||0;
}

export function sightAt(w,u,item,p){
 const {bank,u:t,level}=item;
 const trim=alongRuler(item,p)??0;
 const window=trim?fireWindow(w,u,t,level,trim):bank;
 if(!window)return null;
 const picture=window.adjustable?(!trim&&item.preset)||gunSight(w,u,t,window.side,trim):null;
 return {...window,picture};
}

// Capture the actual marked ship and correction. A bank that was closed
// when the button went down must not fire just because it has since loaded.
export function pressAim(d,t,p){
 if(!atGuns(d)||d.w.rules>=13||!t?.team)return null;
 const item=d.hud.contact?.find(i=>i.u===t);
 const trim=item?.bank?.adjustable?alongRuler(item,p)??0:0;
 const window=fireWindow(d.w,d.leader,t,undefined,trim);
 return {owner:d.leader.id,target:t.id,trim,ready:!!window?.ready};
}
export function releaseAim(d,press,t,p,selectOnly){
 if(!press||!atGuns(d)||d.leader.id!==press.owner||press.target!==t?.id||
    d.hud.hit(p)!==t||!spotted(d.w,t))return;
 const level=intelLevel(d.w,t);
 if(level==='unknown')return;
 const bank=fireWindow(d.w,d.leader,t,level,press.trim);
 if(d.targetId!==t.id||d.leader.focus!==t.id)d.aim(t.id);
 // A vanished track, an intervening friendly or an unavailable gun must
 // never redirect a shot to the next available ship.
 if(d.w.rules===12&&!selectOnly&&press.ready&&bank?.ready&&(!press.trim||bank.adjustable)){
  d.send('fire',{target:t.id,trim:press.trim});
 }else{
  d.a.audio.play('order');
  if(!selectOnly&&bank?.error)d.a.say('已选定 · '+publicMessage(d.w,bank.error));
 }
 d.refresh=0;
}
export function keyedShot(d,t){
 const args={target:t?.id||0};
 if(!t||!atGuns(d)||d.drag||!d.pointerOnWater||d.hud?.hit(d.pointer)!==t)return args;
 const item=d.hud.contact?.find(i=>i.u===t);
 const trim=item&&alongRuler(item,d.pointer);
 if(trim&&intelLevel(d.w,t)==='identified'&&canSee(d.w,d.leader,t,true))args.trim=trim;
 return args;
}

export const reserveCard=(w,u)=>w.rules>=12?aceOf(u):null;
export const reserveId=(card,t)=>card?.aim==='enemy'&&t?.team?t.id:0;

// Use area()'s hull footprint. A ship may still turn or a pilot may
// abort the pass, so this is a warning, not a predicted damage count.
function dangerAt(w,u,point,radius,seconds){
 for(const v of w.ships){
  if(v.team!==u.team||v===u||v.disabled||diver(v))continue;
  const cs=Math.cos(v.h),sn=Math.sin(v.h),beam=width(v)*.48;
  for(const s of [0,seconds]){
   const x=point.x-v.x-s*(v.vx||0),z=point.z-v.z-s*(v.vz||0);
   const f=Math.max(0,Math.abs(cs*x+sn*z)-v.s.length*.407);
   const r=Math.max(0,Math.abs(cs*z-sn*x)-beam);
   if(f*f+r*r<radius*radius)return v;
  }
 }
 return null;
}
// Flight time is staggered by aircraft and release slot. Applying the
// centre's ETA to the whole lane falsely warned about the opening cargo.
export function strikeRisk(w,u,line,planes=null){
 const {a,b,radius,h}=line,step=dist(a,b)/5;
 for(let i=0;i<6;i++){
  const q=planes?.find(p=>p.i===i%3);
  if(planes&&(!q||q.home||q.passed>Math.floor(i/3)))continue;
  const point=xy(a,i*step,0,h);
  const time=q?.flightPhase==='away'?2.25+dist(q,point)/q.speed:
   Math.max(0,4.3+dist(u,point)/69+.95*(i%3)-(q?.life||0));
  const ally=dangerAt(w,u,point,radius,time);
  if(ally)return ally;
 }
 return null;
}
export function bombing(w,u,t){
 if(w.rules<12||u?.device!=='hive'||u.team||u.disabled)return null;
 if(u.aceUsed){
  // The launch fixed this line. Do not follow a target into fog or read
  // enemy flight plans, even if the player subsequently changed the lock.
  const planes=w.flights.filter(q=>q.owner===u.id&&q.strike&&!q.home&&q.passed<2);
  const line=planes[0]?.line,falling=[];
  let risk=null;
  for(const shot of w.shots){
   if(!shot.strike||shot.owner!==u.id)continue;
   const drop={x:shot.startX+shot.range*shot.dx,z:shot.startZ+shot.range*shot.dz,radius:shot.blastRadius};
   falling.push(drop);
   risk??=dangerAt(w,u,drop,drop.radius,(shot.range-shot.travel)/shot.speed);
  }
  if(!line&&!falling.length)return null;
  if(line)risk??=strikeRisk(w,u,line,planes);
  return {line,falling,active:true,risk};
 }
 if(!t?.team||!located(intelLevel(w,t))||!canSee(w,u,t,true))return null;
 const line=aceRun(w,u,t.id);
 if(!line)return null;
 return {line,active:false,risk:strikeRisk(w,u,line)};
}
export function reserveState(d){
 const {w,leader:u,target:t}=d,card=reserveCard(w,u);
 if(!card)return null;
 const id=reserveId(card,t);
 const error=d.selection?.length!==1?'请单选一艘船':publicMessage(w,checkAce(w,u,id));
 const strike=bombing(w,u,t);
 const risk=strike?.risk;
 const warning=risk?'「'+risk.name+'」可能进入投弹带':u.device==='hive'?'投弹也会伤到友舰':'';
 const status=strike?.active?(strike.line?'攻击机在途':'炸弹下落中'):u.aceUsed?'本战已用':error||'本战可用一次';
 const tip=[status,card.hint,warning,card.aim==='enemy'?(w.rules>=13?'退出瞄准后点选敌舰。':'右键选定敌舰。'):''].filter(Boolean).join('\n');
 return {card,id,error,warning,status,tip,risk,strip:!!strike,used:!!u.aceUsed};
}

// Keep the existing movable lookout card, with its title, captain and
// condition intact. The final field shares a line with the sailing plan.
export function decorateSight(d,note,u,item){
 const {w}=d;
 if(!note||w.rules<12)return;
 if(note.ally){
  const parts=friendlyPlan(w,u).split(' · ');
  const nav=parts.find(v=>/^(距阵位|下个航点|艏向)/.test(v));
  const waiting=parts.find(v=>v.startsWith('待传达'));
  if(u.watch){
   const task=parts.filter(v=>v!==nav&&v!==waiting);
   note.order=waiting?task[0]+' · '+waiting:task.join(' · ');
  }
  if(nav)note.hull+=' · '+nav;
  return;
 }
 if(!atGuns(d)||!located(item.level))return;
 const s=item.solution||item.bank;
 if(!s)return;
 if(w.rules>=13){
  note.order=s.ready?'点击选舰 · Q 瞄准海面':'点击选定敌舰';
  return;
 }
 const shot=s.ready?(s.opening?'左键预令':'左键开炮'):'';
 note.order=(shot||'')+(shot?' · ':'')+'右键选舰';
 if(s.trim)note.order=(s.trim>0?'向前 ':'向后 ')+Math.abs(s.trim)+' 米 · '+(shot||'炮线受阻');
}
