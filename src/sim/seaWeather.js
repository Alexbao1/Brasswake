// A campaign engagement keeps a compact observation of the entry point.
// There is no mutable campaign reference in a battle or replay. The
// training scenarios and saves from before this feature retain presets.
import {waterWeather,seaWind} from '../game/weather.js';
import {watchSky} from '../game/almanac.js';
import {D} from '../math.js';

export function contactAir(n){
 const {x,z}=n.fleet[0];
 return {x,z,day:n.day,time:n.time};
}
export function validAir(a){
 return a&&[a.x,a.z,a.time].every(Number.isFinite)&&Math.max(Math.abs(a.x),Math.abs(a.z))<400000&&
  Number.isSafeInteger(a.day)&&a.day>0&&a.time>=0;
}
export function tacticalSky(a,time,flag,origin,look=true){
 const p={x:a.x+flag.x-origin.x,z:a.z+flag.z-origin.z},at=a.time+time;
 const field=waterWeather(p,at,a.day,null,look);
 const front=field.zone?.kind||'';
 const s=watchSky(at,p);
 const weather=front==='wind'?'squall':front==='fog'?'mist':s.altitude<5*D?'dusk':s.night?'moon':'fair';
 const wind=seaWind(a.day,at,field.pressure);
 const bank=field.bank;
 if(bank)bank.wind=wind;
 return {p,time:at,day:a.day,front,weather,bank,wind,pressure:field.pressure};
}
export function advanceSky(w,flag){
 const a=tacticalSky(w.skyOrigin,w.time,flag,w.atSea,false);
 w.weather=a.weather;
 // Keep the actual measured direction in the opening contact frame.
 if(w.tick)w.wind=a.wind;
}
