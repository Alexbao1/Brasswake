import {baySites} from './baySites.js';
// Local X is the surveyed bearing. Circular obstacles cover even the
// low submerged spans; no collision proxy between the two sighting piers.
const bounds={
 white:[[0,0,3.4],[65,0,3.3],[135,0,3.3]],yellow:[[0,0,3.4]],
 vane:[[0,0,5]],belfry:[[0,0,4.7]],veil:[[0,0,5]],dome:[[0,0,5]],blow:[[0,0,5]],
 station:[[-4,0,4],[0,0,4],[4,0,4]],
 arch:[[-8,0,3.4],[-4,0,3.4],[0,0,3.4],[4,0,3.4],[8,0,3.4]],
 wreck:[[-6,0,4.4],[0,0,4.4],[6,0,4.4]],
 salt:[[-4,0,4],[0,0,4],[4,0,4]],nets:[[-5,0,4.1],[0,0,4.1],[5,0,4.1]]
};
export function bayFootprints(site){
 const {kind,x,z,h=0}=site,c=Math.cos(h),s=Math.sin(h);
 if(!Object.hasOwn(bounds,kind))return [];
 return bounds[kind].map(([u,v,r])=>({x:x+c*u-s*v,z:z+s*u+c*v,r}));
}

export const bayBodies=baySites.flatMap(s=>bayFootprints(s).map(b=>({...b,site:s.key})));
