import {GUST,blastRadius} from '../game/gust.js';
import {PI,TAU,clamp,smooth} from '../math.js';

const sky=[.771,.916,1.104],cream=[.953,.887,.711];
export function downdraft(fx,lines,x,z,age,scale=1){
 const r=blastRadius(age);
 if(r<=0||age>=GUST.seconds)return;
 const radius=r*scale,t=(age-GUST.start)/(GUST.seconds-GUST.start),fade=1-smooth((t-.716)/.284);
 for(let j=0;j<18;j++){
  let last;
  const k=TAU*(j/18+age*.034);
  const s=Math.sin(j*11.467+t*4.661);
  const d=radius*(.967+.022*s),crest=Math.cos(j*1.971+t*7.431);
  for(let i=0;i<14;i++){
   const u=i/13,theta=k+u*.381;
   const distance=d*(.971+.047*u*u);
   const p=[x+distance*Math.sin(theta),.714+Math.sin(u*PI)**1.116*scale*(3.46+.536*s),z+distance*Math.cos(theta)];
   const v=fade*Math.sin(u*PI);
   if(last)lines.put(last,p,sky.map(c=>c*v));
   if(i%2&&t<.976){
    const w=(10+17*t+6*crest)*scale;
    fx.mist.put(...p,w,w*.771,u*PI+age,1,sky,v*.418);
   }
   last=p;
  }
 }
}
