// Fictional archipelago on an equinoctial sphere. The almanac uses a
// 24-hour reference meridian and a simplified moon opposite the sun.
// Increasing x is east, increasing z is south. One arcminute = 1 NM.
import {PI,D,mod,angle,clamp} from '../math.js';

const latitude=35*D;
const northing=60*1852/D,easting=northing*Math.cos(latitude);
// The fictional equinox begins with hour angle zero on the J2000
// equinox at local noon. The star clock gains one rotation per year.
// HYG 4.1, HIP 11767. The same star is in the offline rendering buffer.
export const polaris={ra:.6622870748653336,dec:1.5579526129751475};
export const solarDay=9000;
export const siderealDay=solarDay/1.00273790935;
export function horizontal(lat,sidereal,ra,dec){
 const h=sidereal-ra,C=Math.cos(h)*Math.cos(dec),V=Math.sin(dec);
 const east=-Math.sin(h)*Math.cos(dec);
 const up=Math.cos(lat)*C+Math.sin(lat)*V;
 const south=Math.sin(lat)*C-Math.cos(lat)*V;
 return {bearing:Math.atan2(south,east),altitude:Math.asin(clamp(up,-1,1))};
}
export function watchSky(time,point){
 const clock=mod(7.5+time/(solarDay/24),24);
 const lat=latitude-(point?.z||0)/northing,lon=(point?.x||0)/easting;
 const sun=angle((clock-12)*15*D+lon);
 const night=Math.cos(sun)<0;
 const hour=angle(sun+(night?PI:0)),c=Math.cos(hour);
 const east=-Math.sin(hour),south=Math.sin(lat)*c;
 const siderealHome=angle(-4.5*15*D+time*(2*PI/siderealDay));
 const sidereal=angle(siderealHome+lon);
 return {clock,night,lat,sidereal,siderealHome,bearing:Math.atan2(south,east),
  altitude:Math.asin(clamp(Math.cos(lat)*c,-1,1)),
  star:horizontal(lat,sidereal,polaris.ra,polaris.dec)};
}

// The watch officer takes a simultaneous azimuth and watch reading.
// At night the polar star gives latitude, the moon supplies hour angle.
// Do not pretend that one altitude alone is a two-dimensional fix.
export function reduceSight(watch,altitude,polar=false){
 const a=polar?watch.altitude:altitude;
 const up=Math.sin(a),east=Math.cos(a)*Math.cos(watch.bearing);
 const south=Math.cos(a)*Math.sin(watch.bearing);
 const hour=Math.atan2(-east,Math.hypot(south,up));
 const ref=(watch.clock-12)*15*D+(watch.night?PI:0);
 const longitude=angle(hour-ref);
 // Polaris circles the pole. Use the timed lunar observation to find
 // local hour angle, then invert the measured altitude for latitude.
 let lat=Math.atan2(south,up);
 if(polar){
  const H=watch.siderealHome+longitude-polaris.ra;
  const q=Math.sin(polaris.dec),k=Math.cos(polaris.dec)*Math.cos(H);
  lat=Math.asin(clamp(Math.sin(altitude)/Math.hypot(q,k),-1,1))-Math.atan2(k,q);
 }
 if(!polar&&Math.hypot(south,up)<1e-6)return null;
 return {x:easting*longitude,z:northing*(latitude-lat)};
}

export function dms(deg){
 const m=Math.round(Math.abs(deg)*60);
 return Math.trunc(m/60)+'° '+String(m%60).padStart(2,'0')+'′';
}
export const dialTime=s=>String(Math.floor(s.clock)).padStart(2,'0')+':'+String(Math.floor(s.clock%1*60)).padStart(2,'0');

export const seaTime=n=>n.time+(n.practiceShift||0);
export function skyIsClear(sky,weather,polar=false){
 if(weather==='fog'||weather==='wind'||sky.masked||polar&&(!sky.night||sky.star?.masked))return false;
 // The horizon hides the last sliver of the disc. A tower can still be seen.
 return sky.altitude>=D*(polar?2:1.5);
}
export const hiddenSky=(weather,sky)=>weather==='wind'?'雨太密了。找盏近处的灯，或等雨小些再量。':weather==='fog'?'雾遮住了天，靠近亮着的灯塔也能量。':sky?.masked?'云挡住了，等那朵云过去再量。':'日月贴着海面，看不清。先按罗盘走一段。';
