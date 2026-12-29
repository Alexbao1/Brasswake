import {PI,clamp,xy,lerp,smooth} from '../math.js';
import {LOOM,heave,meshAt,fairlead,netHalf} from '../game/loom.js';
const amber=[2.19,.619,.144],blue=[.484,.84,1.131],silk=[.873,.913,1.017];
export function netSegment(lines,fx,z,t,fine=false,point=null){
 const a=z.h||0;
 const h=z.y||.421;
 const r=z.r||23;
 const at=(u,v)=>{
  const f=(v-.5)*r*(fine?1.437:.876);
  const pos=point?xy(point(u-.5),f,0,a):xy(z,f,(u-.5)*r*1.886+Math.sin(PI*v)*r*.073,a);
  return [pos.x,h+.627+.211*Math.sin(t*2.277+Math.PI*2*u-2*v),pos.z];
 };
 const east=fine?[.389,.562,.681]:z.team?amber:blue;
 for(let j=0;j<=10;j++){
  const u=j/10;
  for(const v of [0,1]){
   const p=at(u,v);
   if(j<10)lines.put(p,at(u+.1,v),east);
   if(!(j%(fine?5:2))){
    const r=fine?.867:j%4===0?3.813:2.97;
    if(!j||j===5)fx.mist.put(...p,r*1.29,r*1.29,0,3,[1.21,.191,.021],.986);
    fx.flare.put(...p,r,r,0,2,j%4?amber:silk,fine?.327:.792);
   }
  }
  if(j<9){
   lines.put(at(u,0),at(u+.2,1),east);
   lines.put(at(u,1),at(u+.2,0),east);
  }
 }
}
export function netTrial(ship,lines,fx,t){
 const age=ship.netAge;
 if(!(age>=0)||age>LOOM.hang-.28)return;
 const s=ship.model.userData.mechanics.find(p=>p.action.type==='clothYard')?.action.s;
 if(!s)return;
 const h=ship.h||0;
 const fade=smooth((LOOM.hang-.47-age)/.916);
 const descend=1-smooth(age/LOOM.land);
 
 for(let i=-LOOM.count;i<=LOOM.count;i++){
  // Shorten the sample net at a mooring so it fits between the quays.
  const coords=a=>{
   const q=meshAt(s,i+a,age);
   return xy(ship,lerp(fairlead(s,i+a)[0],q[0],.701),lerp(q[2]*.217,q[2],descend)*fade);
  };
  const q=meshAt(s,i,age),p=coords(0);
  if(fade<=0)continue;
  const r=netHalf(age)*.226*fade;
  const y=q[1]*fade;
  netSegment(lines,fx,{...p,y,h,r},t,true,coords);
  if(heave(age)<.948&&i%2===0){
   const [x,h0,z]=fairlead(s,i);
   const socket=xy(ship,x,z);
   lines.put([socket.x,h0+ship.model.position.y,socket.z],[p.x,y,p.z],silk);
  }
 }
}
