export const PI = Math.PI, TAU = PI * 2, D = PI / 180;
export const clamp = (x,a=0,b=1) => Math.max(a, Math.min(x,b));
export const lerp = (a,b,t) => a+(b-a)*t;
export const mod = (a,b) => ((a%b)+b)%b;
export const angle = a => mod(a+PI,TAU)-PI;
export const direction = (a,b) => Math.atan2(b.z-a.z,b.x-a.x);
export const dist = (a, b) => Math.hypot(a.x-b.x,a.z-b.z);
export const sqdist = (a,b) => (a.x-b.x)**2+(a.z-b.z)**2;
export const xy = (o,f=0,r=0,h=o.h) => ({x:o.x+Math.cos(h)*f-Math.sin(h)*r,z:o.z+Math.sin(h)*f+Math.cos(h)*r});
export const coords = (o,p,h=o.h) => ({f:(p.x-o.x)*Math.cos(h)+(p.z-o.z)*Math.sin(h),r:(p.z-o.z)*Math.cos(h)-(p.x-o.x)*Math.sin(h)});
export const normalized = (x,z) => { const n=Math.hypot(x,z)||1; return {x:x/n,z:z/n} };
export const approach = (x, y, d) => x+clamp(y-x,-d,d);
export const ease = (x,y,d,dt) => lerp(x,y,1-Math.exp(-d*dt));
export const smooth = t => {t=clamp(t);return t*t*(3-2*t)};
export const sum = (arr,fn=x=>x) => arr.reduce((a,b)=>a+fn(b),0);
export const hash = str => {let b=2166136261; for (const c of str) b=Math.imul(b^c.charCodeAt(0),16777619);return b>>>0};
export function rng(seed=100){
  let s=typeof seed==='string'?hash(seed):seed;
  return (a=0,b=1)=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return a+(b-a)*s/4294967296};
}
export function random(state,a=0,b=1){
  state.seed=(Math.imul(state.seed,1664525)+1013904223)>>>0;
  return a+(b-a)*state.seed/4294967296;
}
export const choose=(arr,i)=>arr[Math.floor(i*arr.length)%arr.length];
export const roman=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI'];
export const comma = x => Math.round(x).toLocaleString('en-US');
export const pad = v => String(Math.floor(v)).padStart(2,'0');
export const timer = s => pad(s/60)+':'+pad(s%60);
export const heading = h => pad(mod(Math.round(h/D+90),360)).padStart(3,'0')+'°';
export const cardinal = h => ['东','东南','南','西南','西','西北','北','东北'][mod(Math.round(h*4/PI),8)];
export const percent = f => Math.round(f*100)+'%';
export const esc = s => String(s??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
export const pickBy = (arr,fn) => {let best,score=Infinity;for(const b of arr){const d=fn(b);if(d<score){score=d;best=b}}return best};
export const dict = (keys,fn) => Object.fromEntries(keys.map((k,i)=>[k,fn(k,i)]));
