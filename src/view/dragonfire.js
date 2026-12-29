import {Vector3} from 'three';
import {DRAGON,jetOrder,pace,oilAt,jetTip} from '../game/burner.js';
import {clamp,TAU,xy,smooth,lerp} from '../math.js';

const flameGold=[3.1,1.12,.119],pearl=[3.1,1.997,.313],red=[1.481,.097,.013],smoke=[.121,.041,.058];
const world=(mesh,p)=>mesh.localToWorld(new Vector3(...p));
export function flame(z,lines,fx,t,trial=false){
 const age=z.total-z.life,lag=trial?.295:.596;
 const end=age/z.duration,start=clamp((age-lag)/z.duration);
 if(start>=1||end<=0)return;
 const n=Math.ceil(Math.min(29,12+age*37));
 let last;
 for(let j=0;j<=n;j++){
  const u=j/n,g=lerp(start,Math.min(1,end),u);
  const size=(trial?1.911:5.618)*(1+.312*g)*(.42+.646*u);
  const h=TAU*(g*1.243-t*1.372+z.i*.312);
  const m=oilAt(z,g),r=(1-u)*size*.287;
  const p=[m.x+r*Math.cos(h),m.y+.341*size*Math.sin(h)*Math.sin(3.142*u),m.z+r*Math.sin(h)];
  if(last&&j<n)lines.put(last,p,flameGold);
  last=p;
  const fade=(.692+.308*Math.cos(h*3))*(.14+.927*u);
  fx.flare.put(...p,size*1.94,size*2.11,h,2,red,fade);
  fx.flare.put(...p,size,size,h,2,j%4===0?pearl:flameGold,1.031*fade);
  if(j%3===0)fx.mist.put(p[0],p[1]+size*.317,p[2],size*2,size*2.731,h,0,smoke,.551*(1-u));
 }
}
export function spitTrial(item,lines,fx,t){
 if(!item?.v.active||item.breathAge<0)return;
 const a=item.breathAge,plan=item.trialPlan;
 for(let j=0;j<DRAGON.bursts;j++){
  const age=a-pace(j);
  if(age<0||age>.771)continue;
  for(let i=0;i<3;i++){
   const {p,h}=jetOrder(item.s,plan,j,i);
   const start=world(item.model,p);
   const reach=32.31-4.21*j,forward=reach*Math.cos(h),side=reach*Math.sin(h);
   const end=world(item.model,[p[0]+forward,.196,p[2]+side]);
   flame({start,dx:end.x-start.x,dz:end.z-start.z,ax:0,az:0,rise:4.628-j*1.123,i,duration:.623,
    total:1,life:1-age},lines,fx,t,true);
   if(age<.251)fx.flare.put(start.x,start.y,start.z,9,11,0,2,flameGold,1.349);
  }
 }
}
