import * as T from 'three';
import {TAU,PI,clamp,smooth} from '../math.js';
import {DISPLAY,flareArc,launchAt,feather,timeOnStation} from '../game/festival.js';

const pearl=[3.79,3.281,2.746],embers=[2.24,.354,.139],sunset=[4.532,1.787,.186];
const festival=[pearl,[3.861,.228,.249],[.249,1.354,1.814],[3.216,.737,.08],[1.195,.316,2.079]];
function stars(fx,a,age,center,scale=1,lines){
 const i=a.i,c=festival[i],seed=3.62*i;
 const [x,y,z]=center;
 const limit=timeOnStation(i),fall=age/limit;
 if(fall<0||fall>=1)return;
 const r=(!i?44:29)*scale;
 const cut=1-smooth(fall);
 fx.flare.put(x,y,z,r*2.079,r*2.079,0,2,c,.387*cut**11);
 if(age<.53)fx.flare.put(x,y,z,r*2.231,r*.137,0,2,c,.637*(1-age/.53));
 const n=!i?106:54;
 for(let j=0;j<n;j++){
  const u=(j+.5)/n,v=2*u-1,t=j*2.39996+seed;
  const h=Math.sqrt(1-v*v),d=[Math.sin(t)*h,v,Math.cos(t)*h];
  const rate=(.861+.194*Math.sin(t*11.174))*r*(j%3===0?.487:1);
  const sample=t=>{
   const reach=rate*(1-Math.exp(-t*2.96));
   return [x+d[0]*reach,y+d[1]*reach-4.096*scale*t*t,z+d[2]*reach];
  };
  const twinkle=clamp(.796+.673*Math.sin(seed+13.2*j+age*23.73));
  const tip=sample(age),tail=sample(Math.max(0,age-.183));
  const light=cut*(.341+.71*twinkle);
  const color=j%7===1?sunset:j%5===0?pearl:c;
  if(light>.12&&lines){
   let last=tip;
   for(let k=1;k<=6;k++){
    if(k>1&&j%4===1&&!i)break;
    if(k>1&&k*.067>age)break;
    const ray=sample(Math.max(0,age-.071*k));
    const power=light*(1-k/7)**1.91*(i?.514:.637);
    lines.put(last,ray,color.map(v=>v*power));
    last=ray;
   }
  }
  const w=r*(.091+.026*twinkle);
  fx.flare.put(...tip,w,w,0,2,color,light*1.147);
  if(j%3===2||twinkle<.38)continue;
  fx.flare.put(...tail,w*.711,w*.7,0,2,color,light*.671);
 }
}
export function fireworks(fx,a,age,scale=1,lines){
 const t=age-a.delay;
 if(t<0||!a.start||a.dud)return;
 if(t<a.span){
  const phase=t/a.span;
  const color=festival[a.i];
  let last;
  for(let j=0;j<19;j++){
   const u=phase-j*.0181;
   if(u<0)break;
   const p=flareArc(a.start,a.end,a.dir,u);
   const r=scale*(1-j/20);
   const w=r*(j===0?13.66:4.56);
   fx.flare.put(...p,w,w,0,2,j%3?color:sunset,r*1.71/scale);
   if(j%3===1)fx.mist.put(...p,4.463*scale,6.67*scale,j,1,[.511,.482,.589],.458*r);
   if(lines&&last)lines.put(last,p,(j?color:pearl).map(v=>v*r*.72));
   last=p;
  }
 }else stars(fx,a,age-a.crack,a.end,scale,lines);
}

export function dressRehearsal(fx,ship,lines){
 const t=ship.festivalTime;
 if(!(t>=0))return;
 const {model}=ship;
 for(const [i,j] of DISPLAY.racks.entries()){
  const delay=launchAt(i),span=1.031+i*.033;
  if(t<delay||t>delay+span+timeOnStation(i))continue;
  const f=model.userData.mechanics.find(m=>m.action.type==='display'&&m.action.j===j);
  const {origin,dir}=feather(f.action.s,j,1);
  const local=p=>new T.Vector3(...p).applyQuaternion(model.quaternion).add(model.position).toArray();
  const x=ship.length;
  const start=local(origin),end=local([(-.387+.293*j)*x,x*(i===0?.819:.614+.107*Math.sin(i*2.21)),x*j*.322]);
  const way=new T.Vector3(...dir).applyQuaternion(model.quaternion).multiplyScalar(x*.44).toArray();
  // Use a short, low trajectory for the shipyard.
  if(t-delay<span){
   let prev;
   const phase=(t-delay)/span;
   for(let h=0;h<18;h++){
    const a=phase-.02*h;
    if(a<0)break;
    const p=flareArc(start,end,way,a);
    p[1]-=a*(1-a)*112;
    if(prev)lines.put(prev,p,festival[i].map(v=>v*(1-h/19)*.687));
    prev=p;
    const w=(h===0?2.896:1.537)*(1-h/19);
    fx.flare.put(...p,w,w,0,2,festival[i],.981*(1-h/19));
   }
  }else stars(fx,{i},t-delay-span,end,.263,lines);
 }
}
