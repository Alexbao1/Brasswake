// The first random draw builds the summit in both terrain LODs. A sight
// uses the same seed without touching the live terrain generator.
import {mod,rng,smooth} from '../math.js';
import {islets} from './archipelago.js';

export function beaconStation(rock,draw=rng(rock.id+937)){
 const {r}=rock,high=r*draw(.42,.86),height=Math.min(53,r*.44),base=high-10;
 // coast.beacon seats the lantern cylinder at 96.6% of the tower height.
 return {x:-r*.19,z:r*.11,high,height,base,y:base+height*.966};
}
export function beaconGlass(rock){
 const {x,y,z}=beaconStation(rock);
 return {x:rock.x+x,z:rock.z+z,y};
}

// One group per tower in the chart's order, timed in real watch seconds.
// Every group ends with a two-second eclipse, long enough to count flashes
// but short enough that a 2.5 s sight always catches the light.
const codes=['短','短短','长短','短长','长','短短短','长长','短长短'];
function pattern(code){
 let end=0;
 const flashes=Array.from(code,c=>{
  const start=end?end+.42:0;
  end=start+(c==='短'?.56:1.18);
  return {start,end};
 });
 return {code,flashes,period:end+2};
}
const signals=new Map(islets.filter(p=>p.beacon).map((p,i)=>[p.id,pattern(codes[i])]));
export const beaconCode=rock=>signals.get(rock.id)?.code??'';
export function beaconPulse(rock,t){
 const signal=signals.get(rock.id);
 if(!signal)return 0;
 const phase=mod(t,signal.period);
 for(const {start,end} of signal.flashes){
  if(phase>=start&&phase<end)return smooth((phase-start)/.09)*smooth((end-phase)/.14);
 }
 return 0;
}
