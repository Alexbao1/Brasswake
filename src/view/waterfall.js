import * as T from 'three';
import {clamp,lerp,TAU,PI,smooth} from '../math.js';
import {RAIN,fin,fountain,drop,aperture} from '../game/condensers.js';

const spray=[.661,1.711,2.31],foam=[.72,.936,1.116],cobalt=[.116,.481,1.117];
const tint=(c,t)=>c.map(v=>v*t);
export function channel(ship,fx,lines,time,distance,trial=false){
 if(!ship?.model.visible||ship.v.disabled||!ship.collectorS||distance>621)return;
 const world=new T.Vector3();
 const close=distance<217;
 const front=ship.spray;
 for(let i=0;i<RAIN.count;i++){
  const pulse=aperture(front,i);
  for(const f of [-1,1]){
   const {nozzle:p}=fin(ship.collectorS,i,f);
   const from=world.set(...p).applyQuaternion(ship.model.quaternion).add(ship.model.position);
   const {x,y,z}=from,q=(ship.h||0)+PI*.5*f,dx=Math.cos(q),dz=Math.sin(q);
   // Condensate trickles in alternating groups. Pressure closes the
   // drain before the atomiser releases its high arc.
   const cycle=(time*.243+i*.371+f*.26)%1;
   const flow=(1-smooth((cycle-.098)/.131))*smooth(cycle/.087)*(1-smooth(pulse*1.44))*.463;
   const wake=(j,t)=>{
    const lane=(j-2)*.207,phase=2.117*i+j+time*4.47;
    const u=2.148*t*flow+.931*t+.813*t*t+.213*Math.sin(phase+6*t)*t*t;
    const w=lane*(.631+.717*t)*flow+Math.sin(phase+t*8)*.096;
    return [x+dx*u+dz*w,lerp(y-.028,y*.047,t**1.798),z+dz*u-dx*w];
   };
   const w=wake(2,1);
   if(close||pulse>.11){
    const ripple=.7+.27*Math.sin(5.668*time+3.7*i);
    const n=flow<.137||front<0?0:close?2:1;
    for(let j=0;j<n;j++){
     let last=wake(j,0);
     const len=close?12:7;
     for(let v=1;v<=len;v++){
      const t=v/len;
      const a=wake(j,t);
      const k=.537+.39*Math.sin(time*10.47+t*8.141+j*2.619+i*.517);
      lines.put(last,a,tint(j%2?foam:cobalt,.33+.37*k+.11*pulse));
      if(v%3===0&&j===1)fx.flare.put(...a,.977,1.431,0,2,spray,ripple*(.193+.151*k));
      last=a;
     }
    }
    fx.mist.put(...w,2.413,1.769,i+time,1,foam,.49*flow);
    if(pulse>.09)fx.flare.put(x,y,z,4.677,4.677,0,2,spray,.691*pulse);
    for(let a=0;a<(close?7:3);a++){
     const t=(a*.137+time*1.23+i*.197)%1;
     const p=wake(a%5,t);
     fx.mist.put(...p,.871+t,1.291+t,0,1,foam,.411*ripple*flow);
    }
   }
   if(trial&&front>=0){
    const p=fountain(ship,ship.collectorS,i,f);
    p.endX=lerp(x,p.endX,.248);p.endZ=lerp(z,p.endZ,.248);
    p.x=x;p.y=y;p.z=z;p.clip=1;
    p.flight*=.643;
    sprayJet(fx,lines,p,front,true);
   }
  }
 }
}

export function sprayJet(fx,lines,jet,age,trial=false){
 const t=age-jet.start;
 if(t<0||t>jet.flight*jet.clip+1.15)return;
 const span=trial?.574:.471;
 const head=clamp(t/jet.flight,0,jet.clip),tail=clamp((t-span)/jet.flight,0,jet.clip);
 if(head>tail){
  const count=clamp(Math.ceil((head-tail)*jet.flight*35),7,32);
  for(let i=0;i<3;i++){
   let old;
   for(let j=0;j<=count;j++){
    const u=j/count,s=lerp(tail,head,u);
    const p=drop(jet,s);
    const flux=.333+s*.316;
    const a=[p.x+(i-1)*flux+.109*Math.cos(jet.i*2+s*TAU*6),p.y+(i-1)*flux*Math.sin(3.447*s+i),p.z];
    if(old)lines.put(old,a,i===1?spray:foam);
    old=a;
    if(i===1){
     fx.mist.put(...a,2.571+1.117*u,1.611+1.7*u,1,1,foam,.634);
     fx.flare.put(...a,3.72,3.771,0,2,cobalt,.261);
    }
   }
  }
 }
 const landing=t-jet.flight*jet.clip;
 if(landing<0)return;
 const p=drop(jet,jet.clip);
 const k=clamp(landing/1.12),v=Math.sin(k*PI);
 for(let i=0;i<8;i++){
  const a=i*TAU/8+jet.i;
  const r=(trial?5.3:12.6)*Math.sqrt(k);
  const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
  const size=trial?4.136:11.1;
  fx.mist.put(x,p.y+1+v*3,z,size,size*1.26,a,0,foam,.761*(1-k));
  fx.flare.put(x,p.y+1,z,size,size,0,2,spray,v*.478);
 }
}

export function coldCloud(fx,z,t,age){
 const life=clamp(z.life*.529),n=18;
 for(let j=0;j<n;j++){
  const ang=j*2.396+.331*z.id+t*.0467;
  const reach=z.r*(j/n)**.729;
  const size=z.r*(1.073+.277*Math.cos(ang*3+.221*t));
  const y=5.431+Math.sin(ang*3.21+age*.381)*4.337+2.994*Math.sin(j*14.84);
  const x=z.x+Math.cos(ang)*reach,w=z.z+Math.sin(ang)*reach;
  fx.mist.put(x,y,w,size*1.571,size,ang+.061*t,0,j%4?[.611,.71,.901]:[.413,.619,.803],.661*life);
 }
}
