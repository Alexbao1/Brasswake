import {dist,clamp} from '../math.js';
import {bounds} from './archipelago.js';
import {tacticalSky} from '../sim/seaWeather.js';

// The log and the hull are different records. Reading an instrument cannot
// move a ship, change an order or consume a tick of the deterministic battle.
export function blindRun(run,turn){
 return Math.min(3600,run*(.72+Math.min(.28,turn*.12))+Math.min(340,turn*60));
}

function pencil(n,o,elapsed,track){
 const {x,z}=o;
 const at=n.time+o.seconds;
 const run=Math.max(0,track.run-o.run),turn=Math.max(0,track.turn-o.turn);
 const unlogged=blindRun(run,turn);
 n.plot={x,z,fixX:x,fixZ:z,at,miles:0,afloat:0,...(unlogged?{unlogged}:{})};
 n.lastFix={kind:o.kind,at,paper:{x,z},combat:true,precision:o.precision,bearingRead:o.bearing,reading:o.read,
  altitude:o.read,bearing:o.correction,error:o.error};
 if(o.sights)n.sights={...o.sights};
 return Math.max(0,elapsed-o.seconds);
}

export function useBattleSight(n,entry,seconds,run){
 if(!entry||!run||entry.seconds>seconds+.0001||entry.run>run.run+.001||entry.turn>run.turn+.001)return null;
 return pencil(n,entry,seconds,run);
}
export function validObservation(c){
 const b=c.battle,o=b?.observation;
 if(o==null)return true;
 const n=c.cruise,s=b.spec,a=s?.skyOrigin,limit=Number.isFinite(s?.limit)?s.limit:420;
 if(!n?.underway||!s?.cruise||s.rules<10||!s.seaTrack||!a||!['sun','star','moon'].includes(o.kind))return false;
 if(![o.x,o.z,o.run,o.turn,o.read,o.bearing,o.precision,o.seconds,o.correction,o.error].every(Number.isFinite))return false;
 if(o.x<bounds.left||o.x>bounds.right||o.z<bounds.top||o.z>bounds.bottom||
   o.seconds<0||o.seconds>limit+.05||o.run<0||o.run>o.seconds*85+100||o.turn<0||o.turn>1e5||
   o.precision<35||o.precision>1200||o.read<0||o.read>90||Math.abs(o.bearing)>Math.PI*2||
   Math.abs(o.correction)>Math.PI||o.error<0||dist(o,a)>o.run+o.precision+220)return false;
 // A checkpoint is written when the player commits the sight.
 if(b.record&&o.seconds>b.record.at*.05+.001)return false;
 const v=o.sights;
 return !!(v&&Number.isInteger(v.count)&&v.count>=1&&v.count<=3&&Number.isFinite(v.at)&&
  v.at>=0&&v.at<=n.time+o.seconds+.001&&v.count>=(n.sights?.count||0));
}
import {copyPaperOrigin} from './paperLog.js';
export function battlePaper(c,w){
 const n=structuredClone(c.cruise),a=w.atSea,flag=w.ships.find(u=>u.id===w.flag);
 if(!a||!w.skyOrigin||!flag)return null;
 const sky=tacticalSky(w.skyOrigin,w.time,flag,a);
 copyPaperOrigin(c.cruise,n);
 const dt=useBattleSight(n,c.battle?.observation,w.time,a);
 if(dt==null){
  const lost=blindRun(a.run,a.turn);
  if(lost)n.plot.unlogged=Math.hypot(n.plot.unlogged||0,lost);
 }
 n.plot.afloat=(n.plot.afloat??Math.max(0,n.time-n.plot.at))+(dt??w.time);
 n.plot.battleAt=sky.time;
 n.time=sky.time;n.day=sky.day;
 // For the almanac only. Chart presentation uses paperPointOf(n).
 Object.assign(n.fleet[0],sky.p,{h:flag.h,speed:flag.speed});
 n.sight=0;n.job=null;n.report=null;delete n.sightingLight;
 return {n,sky};
}
export function enterObservation(c,w,n){
 const f=n.lastFix,a=w.atSea;
 if(!f||!a||!c.battle||!n.sights||Math.abs(f.at-n.time)>.001)return false;
 // Store a rounded pencil mark and an uncertainty, never a world position
 // from the engine. Unmodelled set during the action remains uncertain.
 const round=x=>Math.round(x/10)*10;
 const o={seconds:w.time,run:a.run,turn:a.turn,kind:f.kind,read:f.reading,
  bearing:f.bearingRead,correction:f.bearing,error:round(f.error),
  x:clamp(round(n.plot.x),bounds.left,bounds.right),z:clamp(round(n.plot.z),bounds.top,bounds.bottom),
  precision:clamp(Math.ceil(f.precision+8+w.time*.55),55,1200),sights:{...n.sights}};
 const b={...c.battle,observation:o,record:{at:w.tick}};
 if(!validObservation({...c,battle:b}))return false;
 c.battle.observation=o;
 return true;
}
