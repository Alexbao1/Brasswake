import {angle,D} from '../math.js';
import {fleetStats,lading} from './company.js';
import {clearanceAt,keelGap,steerShip} from './shiphandling.js';
import {open} from './pilotage.js';
import {BATTLE_RULES} from './battleRules.js';

// Only transfer machinery which is actually moving. Orders, warp lines,
// the battle AI, world positions and the navigator's plot never cross here.
function momentum(u,p,s){
 const sail=s.drive==='sail';
 const {speed,shaft,wheel=0,rudder=0,canvas=0,trim=0,leeway=0,pivot=0,transverse=0}=u;
 if(![speed,shaft,wheel,rudder,canvas,trim,leeway,pivot,transverse].every(Number.isFinite)||
    Math.max(Math.abs(wheel),Math.abs(rudder),Math.abs(trim),Math.abs(pivot),Math.abs(transverse))>1||
    canvas<0||canvas>1||Math.abs(leeway)>10)return null;
 // A burst of extra power can leave real way on the hull. Stay inside
 // the envelope accepted by a subsequent measured contact, even on Q.
 const top=Math.min(60,s.speed*(1.13+s.sail)),astern=sail?0:-.65*s.speed;
 if(!Number.isFinite(top)||speed<astern||speed>top||shaft<astern||shaft>1.8*s.speed||Math.abs(shaft)>=65||
    sail&&u.sheet!=null&&(!Number.isFinite(u.sheet)||u.sheet< -1||u.sheet>2))return null;
 const x=Math.cos(p.h),z=Math.sin(p.h);
 return {speed,shaft,wheel,rudder,canvas,trim,leeway,pivot,transverse,
  ...(sail&&u.sheet!=null?{sheet:u.sheet}:{}), // retain the player's sheetSet
  vx:x*speed-z*leeway,vz:z*speed+x*leeway,gear:0,anchored:false};
}

// Coast copies under a neutral telegraph, with no rescue acceleration or
// snap turns. Keep a margin for current, quay faces and half-second steps.
// The screen reforms at the chart positions, not the last combat positions.
function roomToCoast(c,ships,info,wind){
 const dt=.5,still={x:0,z:0},order={speed:0,helm:0,wind};
 const load=lading(c);
 for(const [i,s] of info.entries()){
  s.lading=load;
  if(!open(ships[i],s.length*.5+20))return false;
 }
 for(let t=0;t<=90;t+=dt){
  let moving=false;
  for(const [i,p] of ships.entries()){
   const s=info[i];
   if(clearanceAt(p)<=s.length*.5+22+Math.min(36,t*1.15)+Math.abs(p.speed)*dt)return false;
   for(let j=0;j<i;j++){
    const b=ships[j];
    if(keelGap(p,b,s,info[j]).gap<5+dt*Math.hypot(p.vx-b.vx,p.vz-b.vz))return false;
   }
   if(Math.abs(p.speed)+Math.abs(p.shaft)+Math.abs(p.leeway)>.025)moving=true;
  }
  if(!moving)return true;
  for(const [i,p] of ships.entries())steerShip(p,info[i],order,dt,still,c.cruise.time+t);
 }
 return false;
}

export function returnWake(c,spec,result,w){
 const n=c?.cruise,r=result?.atSea;
 if(!w||w.outcome!==result||result?.won!==true||!spec?.battleId||w.battleId!==spec.battleId||
    result.battleId!==spec.battleId||!Number.isInteger(spec.rules)||spec.rules<10||spec.rules>BATTLE_RULES||w.rules!==spec.rules||!spec.cruise||!spec.seaTrack||
    !w.marine||!w.atSea||!r||!spec.approach?.marine||!n?.underway||n.v!==2||n.anchor!=='up'||
    n.lines||n.gear!==0||n.split||n.path?.length||n.hold!=null||n.cruiseMark!=null||n.navigation||
    !Array.isArray(n.fleet)||!n.fleet.length||n.fleet.length!==c.fleet?.length||
    n.fleet.length!==spec.friends?.length||!Array.isArray(w.ships)||!Array.isArray(result.log))return false;
 if(![n.time,w.wind,r.x,r.z,r.h,r.run,r.turn,result.time].every(Number.isFinite)||
    !Array.isArray(c.ships)||!Array.isArray(c.fleet)||!Array.isArray(spec.friends)||
    new Set(c.fleet).size!==c.fleet.length||
    c.fleet.some((id,i)=>c.ships.find(v=>v?.id===id)?.type!==spec.friends[i]?.type)||
    w.ships.some(u=>!u)||result.log.some(u=>!u)||n.fleet.some(p=>!p)||
    result.time!==w.time||result.time<=0||r.turn<0||r.run<0||r.run>result.time*85+100||
    Math.hypot(r.x,r.z)>Math.min(4100,r.run+.1))return false;
 const units=w.ships.filter(u=>u.team===0),log=result.log.filter(u=>u.team===0);
 const info=fleetStats(c),changes=[],preview=[];
 if(units.length!==n.fleet.length||log.length!==units.length||info.length!==units.length)return false;
 for(const [i,p] of n.fleet.entries()){
  const f=spec.friends[i],s=info[i],u=units.find(v=>v.serial===p.id),a=log.find(v=>v.serial===p.id);
  if(!u||!a||!f||!Number.isSafeInteger(p.id)||p.id!==c.fleet[i]||p.id!==f.id||
     u.id!==a.id||u.type!==f.type||u.type!==a.type||u.s?.drive!==s.drive||p.drive!==s.drive||
     ![p.x,p.z,p.h,u.h,u.hull,a.end].every(Number.isFinite)||a.end!==u.hull)return false;
  const aligned=Math.abs(angle(u.h-p.h))<=(i?15*D:1e-5);
  const safe=aligned&&!u.disabled&&u.hull>0&&a.status==='safe';
  if(!i&&(!safe||u.id!==w.flag||Math.abs(angle(u.h-r.h))>1e-5||
     u.x-w.atSea.x!==r.x||u.z-w.atSea.z!==r.z||r.run!==w.atSea.run||r.turn!==w.atSea.turn))return false;
  // A disabled or differently oriented escort has already been towed
  // into place by settlement. Count its footprint but never propel it.
  const motion=safe?momentum(u,p,s):{speed:0,shaft:0,vx:0,vz:0,gear:0};
  if(!motion)return false;
  changes.push(motion);preview.push({...p,...motion});
 }
 if(!roomToCoast(c,preview,info,w.wind))return false;
 for(const [i,p] of n.fleet.entries())Object.assign(p,changes[i]);
 return true;
}
