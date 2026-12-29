import {dist} from '../math.js';
import {diver,reefBetween,signal,unit,zone} from './world.js';

// Cargo from an arc enters the same wind, fuse, contact and sight code as
// ordinary deck gear. In particular a miss leaves a real hazard in the sea.
export function landPayload(w,shot){
 const u=unit(w,shot.owner);
 signal(w,'splash',shot,{owner:u.id,team:u.team});
 switch(shot.payload){
  case 'flare':zone(w,'flash',shot,86,12,u,{beacon:true});break;
  case 'smoke':zone(w,'smoke',shot,48,16,u);break;
  case 'mine':zone(w,'mine',shot,22,58,u,{wet:true,fuse:2});break;
  case 'net':zone(w,'net',shot,26,25,u,{fuse:.42});break;
  case 'decoy':zone(w,'decoy',shot,8,21,u,{type:'barrel'});break;
  case 'oil':zone(w,'oil',shot,24,w.weather==='squall'?7.5:15,u,{poured:true,y:.24});break;
 }
}
export function beacon(w,z){
 // Light reveals either flag. A silhouette still does not disclose class,
 // damage or name through the fog.
 for(const t of w.ships)if(!t.disabled&&!diver(t)&&dist(t,z)<=z.r&&!reefBetween(w,z,t))
  t.mark=Math.max(t.mark,.65);
}
