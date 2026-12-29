// The watch belongs to a registered hull. An appointment, a fresh coat of
// paint or a different formation moves neither its people nor their practice.
import {HULLS} from './hulls.js';

const CAP=1000,INTRO=100;
const skills=['seamanship','gunnery','repair','signals'];
const ledger=['at','battle',...skills];
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const number=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max;
const count=x=>Number.isSafeInteger(x)&&x>=0;
const serial=x=>count(x)&&x>0;
const valid=h=>exact(h,ledger)&&number(h.at,Number.MAX_SAFE_INTEGER)&&count(h.battle)&&
 skills.every(k=>number(h[k],CAP))&&count(h.gunnery)&&count(h.repair);
const record=v=>v.hands??={seamanship:0,gunnery:0,repair:0,signals:0,at:0,battle:0};
// Sea watches retain fractions across physics steps. Only whole points have
// an effect so the figures on the ship's books agree with the next encounter.
function points(v,key){
 const xp=v?.hands?.[key];
 return number(xp,CAP)?Math.floor(xp+1e-9):0;
}
export function trainingOf(v){
 return {gunnery:points(v,'gunnery')/CAP,seamanship:points(v,'seamanship')/CAP,
  repair:points(v,'repair')/CAP,signals:points(v,'signals')/CAP};
}
// Scale only wind and swell disturbance, never commanded helm, speed or
// turning radius. Flag response takes both the sender and the reader.
export const seaTouch=v=>1-.16*points(v,'seamanship')/CAP;
export const replyTime=(flag,escort)=>1-.07*(points(flag,'signals')+points(escort,'signals'))/CAP;

function underWay(p){
 return !p.anchored&&!p.towing&&!p.warp&&!p.warpSpeed&&Number.isFinite(p.speed)&&
  Math.abs(p.speed)>=.5&&Math.abs(p.speed)<=60;
}
// A stationary or towed ship, a tidal set and the position correction from a
// collision do not count. A reloaded convoy cannot earn the same tick twice.
export function logSeaHands(v,dt){
 const {c,n,vessels}=v;
 if(v.drill||!n?.underway||n!==c?.cruise||c.battle||n.report||n.lines||n.anchor!=='up'||
   n.exerciseFront||n.practiceShift!=null||!number(dt,1)||!dt||!number(n.time,Number.MAX_SAFE_INTEGER)||
   !n.time||n.fleet.length!==vessels.length)return;
 const lead=n.fleet[0];
 let flagMetres=0,connected=true;
 for(let i=0;i<vessels.length;i++){
  const u=vessels[i],p=n.fleet[i];
  if(!serial(u?.id)||p?.id!==u.id||c.fleet[i]!==u.id||!underWay(p)){
   connected=false;continue;
  }
  const h=record(u);
  if(h.at>=n.time)continue;
  const metres=Math.abs(p.speed)*Math.min(dt,n.time-h.at);
  h.at=n.time;
  h.seamanship=Math.min(CAP,h.seamanship+metres/320);
  if(!i){flagMetres=metres;continue}
  if(!underWay(lead))continue;
  if(n.form==='wake'&&!n.approach){
   // Flags travel down a column ship to ship. Do not walk hundreds of
   // saved wake positions per watch per tick to test that contact.
   const a=n.fleet[i-1];
   const gap=(a.x-p.x)**2+(a.z-p.z)**2;
   connected=connected&&gap>=(.35*n.pitch)**2&&gap<=(1.85*n.pitch)**2;
   if(!connected)continue;
  }else{
   const at=v.station(i);
   if(!((at.x-p.x)**2+(at.z-p.z)**2<=(n.pitch*.85)**2))continue;
  }
  h.signals=Math.min(CAP,h.signals+metres/480);
  if(flagMetres){
   // The flagship practises once per tick, even with eleven escorts.
   const f=vessels[0].hands;
   f.signals=Math.min(CAP,f.signals+flagMetres/480);
   flagMetres=0;
  }
 }
}

// Called once per actual broadside or repair, never per gun, frame, key or
// preview. Only introductory work can be completed outside combat.
export function logSeaPractice(v,kind){
 const key=kind==='fire'?'gunnery':kind==='repair'?'repair':null;
 if(!key||!serial(v?.id)||!Object.hasOwn(HULLS,v.type)||
   v.hands!==undefined&&!valid(v.hands)||points(v,key)>=INTRO)return 0;
 const h=record(v),before=h[key];
 h[key]=Math.min(INTRO,before+20);
 return h[key]-before;
}

const tally=(x,max)=>count(x)&&x<=max?x:0;
// Consume the resolved campaign report once. No experience is attached to
// speculative combat actors, the command log, a prize or an allied guest.
export function logBattleHands(c,result){
 const spec=c.battle?.spec,round=c.battleSerial;
 if(!spec||!Number.isInteger(spec.rules)||spec.rules<10||!serial(round)||!spec.battleId||
   result?.battleId!==spec.battleId||!Array.isArray(result.log)||!Array.isArray(result.prizes)||
   !Array.isArray(spec.friends)||spec.gunneryDrill||spec.id==='training'||spec.id==='trial')return;
 const rows=new Map();
 let replies=0;
 for(const a of result.log){
  if(a?.team!==0||!serial(a.serial)||rows.has(a.serial)||!c.fleet.includes(a.serial))continue;
  const f=spec.friends.find(q=>q.id===a.serial),v=c.ships.find(q=>q.id===a.serial);
  if(!f||!v||v.type!==f.type||a.type!==v.type||v.hands!==undefined&&!valid(v.hands))continue;
  const orders=spec.officers?.posts?.some(p=>p.serial===a.serial)?tally(a.officer?.orders,4096):0;
  rows.set(v.id,{a,v,orders});
  replies=Math.max(replies,orders);
 }
 for(const {a,v,orders} of rows.values()){
  if(v.hands?.battle>=round)continue;
  const shots=tally(a.shots,65536),hits=Math.min(shots,tally(a.hits,65536));
  const fire=Math.min(140,2*shots+5*hits);
  // Count hull actually restored, including assistance to other vessels.
  // Taking damage or burning a kit on an intact hull earns nothing.
  const repair=number(a.repairs,1e6)&&number(a.max,1e5)&&a.max>=1?
   Math.min(140,Math.round(360*a.repairs/a.max)):0;
  const flags=24*Math.min(4,v.id===c.fleet[0]?replies:orders);
  if(!fire&&!repair&&!flags)continue;
  const h=record(v);
  h.battle=round;
  h.gunnery=Math.min(CAP,h.gunnery+fire);
  h.repair=Math.min(CAP,h.repair+repair);
  h.signals=Math.min(CAP,h.signals+flags);
 }
}

export function checkHands(c){
 if(!Array.isArray(c?.ships)||!c.ships.every(v=>v&&v.training===undefined&&
  (v.hands===undefined||valid(v.hands)&&v.hands.at<=(c.cruise?.time??0)&&v.hands.battle<=(c.battleSerial??0))))return false;
 if(Array.isArray(c.cruise?.fleet)&&c.cruise.fleet.some(p=>p?.hands!==undefined||p?.training!==undefined))return false;
 const s=c.battle?.spec;
 if(!s)return true;
 const ships=s.friends;
 if(!Array.isArray(ships))return false;
 const current=s.rules>=10;
 if(current&&(!serial(c.battleSerial)||!Array.isArray(c.fleet)||ships.length<c.fleet.length||
   ships.length>c.fleet.length+1))return false;
 return ships.every((q,i)=>{
  if(!q||q.hands!==undefined)return false;
  if(!current&&q.training===undefined)return true;
  if(!serial(q.id))return i>=c.fleet.length&&q.id===-1&&q.training===undefined;
  if(q.id!==c.fleet[i]||!exact(q.training,skills))return false;
  const v=c.ships.find(x=>x.id===q.id);
  if(!v||q.type!==v.type||current&&v.hands?.battle>=c.battleSerial)return false;
  const actual=trainingOf(v);
  return skills.every(k=>q.training[k]===actual[k]);
 });
}

const gain=(xp,max)=>+(max*(xp?xp/CAP:1)).toFixed(2)+'%';
export function handsSummary(v){
 const s=Object.hasOwn(HULLS,v?.type)&&HULLS[v.type];
 if(!s)return {total:0,rows:[]};
 // Fixed complements by hull design. Both gun decks have their own hands.
 // A refit or a replacement officer cannot create or remove a watch.
 const rows=[];
 function add(key,label,post,count,practice,effect,max){
  const xp=points(v,key);
  rows.push({key,label,post,count,xp,cap:CAP,percent:Math.floor(xp*100/CAP),practice,
   effect:(xp?'':'练满后')+effect+' '+gain(xp,max)});
 }
 add('seamanship','船艺','甲板班',Math.ceil(s.length/5.5),'按航程积累，拖带时不计','风浪偏航减轻',16);
 add('gunnery','炮术','炮班',4*s.guns+2*(s.bow||0),'开炮和命中敌舰，试射可练至一成','炮弹散布缩小',30);
 add('repair','损管','抢修班',Math.ceil(s.hp/110),'抛锚抢修可练至一成，实战抢修继续积累','持续抢修加快',30);
 add('signals','信号','旗手',s.length>=80?4:2,'跟队航行、战时收发旗令','战时传令用时缩短',12);
 return {total:rows.reduce((n,r)=>n+r.count,0),rows};
}
