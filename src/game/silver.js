import {PI,clamp,smooth,lerp,xy} from '../math.js';

export const GHOST={wait:.551,step:.444,ramp:.623,slip:.781,life:22,open:5.126,length:7.16};
export const delay=i=>GHOST.wait+GHOST.step*i;
export function cradle(s,i,f){
 const L=s.length;
 return [L*(.219-i*.188),s.deck+2.173,f*(s.beam*(.464+.013*i)+.571)];
}
export function launch(s,age,i,f){
 const start=cradle(s,i,f),progress=clamp((age-delay(i))/GHOST.ramp);
 const end=[start[0]+2.743,1.232,start[2]+f*13.267];
 const p=start.map((n,j)=>lerp(n,end[j],progress));
 p[1]+=Math.sin(progress*PI)*2.147;
 const yaw=f*(.466+i*.753)*smooth(progress);
 return {p,yaw,tilt:Math.sin(progress*PI)*-.32,progress};
}
export function fork(age,i,f){
 const y0=f*(.466+i*.753),y1=f*(.06+i*.221);
 const t=smooth(age/4.386);
 return {yaw:lerp(y0,y1,t),speed:lerp(19.816-i*1.618,12.38-i*2.776,t)};
}
export const loom=(i,t)=>smooth((t-i*.097)/.731)*smooth((GHOST.open-t-(6-i)*.143)/1.136);
export function silverSpar(i,age,f){
 const s=(i-3)*.056;
 return s+loom(i,age)*f*(1.161-.034*i);
}
