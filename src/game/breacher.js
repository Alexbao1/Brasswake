
// The final 15-20 metres are too fine to approximate with the broad hull
// capsule. The waterline tip belongs to both the artist and the helmsman.
export function beak(s){
 if(s.frame==='bastion'){
  return {root:.39*s.length,tip:s.length*(s.reinforced?.696:.652),radius:s.beam*.102,throat:.438*s.length,depth:2.373};
 }
 if(s.frame==='auger'){
  return {root:.454*s.length,tip:s.length*(s.reinforced?.741:.713),radius:s.beam*.147,throat:.502*s.length,depth:2.875};
 }
 return null;
}
export const impactDepth=s=>beak(s)?.tip||s.length*.473;
export function apron(s){
 const {throat,depth:y,tip}=beak(s),r=s.beam*.469;
 return {hub:[throat,y,0],travel:tip-throat,r,tip};
}
export function helix(s,u,t){
 const {travel,r}=apron(s),p=Math.PI*2*(2.227*u+t);
 const w=r*(1-u)**.76*(.937-.064*Math.cos(2.227*u*6.283));
 return [travel*u,w*Math.cos(p),w*Math.sin(p)];
}
export const rushTime=s=>s.frame==='bastion'?7:10;
export const contactHorizon=s=>Math.max(s.length*.537,impactDepth(s)+.55);
export const angleOfBite=.698;
