import {islands} from './archipelago.js';
import {coastClearance} from './world/coasts.js';

// Contacts use a local metre grid, centred on the two sighted leaders.
// A distant headland still belongs to the world chart. Do not draw a
// second, non-colliding rock inside an encounter's navigable square.
export function beyondArena(p,arena){
 const dx=Math.max(0,Math.abs(p.x-arena.x)-arena.bound);
 const dz=Math.max(0,Math.abs(p.z-arena.z)-arena.bound);
 return dx*dx+dz*dz>(p.r+40)**2;
}
export function mainlandOutside(arena){
 const r=arena.bound*Math.SQRT2+200;
 return coastClearance(arena,r)>r;
}
export function openContact(spec){
 const p=spec.approach,o=spec.skyOrigin;
 if(!o||!p?.marine||p.lesson||spec.rules<10)return false;
 const x=o.x+p.dx/2,z=o.z+p.dz/2;
 let bound=Math.max(1120,Math.max(spec.friends.length,spec.enemies.length)*111+520);
 for(const s of p.stations)bound=Math.max(bound,Math.abs(s.dx-p.dx/2)+260,Math.abs(s.dz-p.dz/2)+260);
 for(const s of p.patrol||[])bound=Math.max(bound,Math.abs(s.dx+p.dx/2)+260,Math.abs(s.dz+p.dz/2)+260);
 const a={x,z,bound:Math.ceil(bound)};
 return mainlandOutside(a)&&islands.every(q=>beyondArena(q,a));
}
