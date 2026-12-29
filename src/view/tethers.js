import {Vector3} from 'three';
import {TAU,PI,clamp,lerp} from '../math.js';
import {socketAt,KEDGE,FUMA,SWEEP,rehearsal,payOut} from '../game/auxiliary.js';

const brass=[1,.571,.159],pearl=[.57,.88,1.32],fire=[3.44,1.59,.399];
const world=(mesh,p)=>mesh.localToWorld(new Vector3(...p)).toArray();
function chain(lines,a,b,dip,color,stripe){
 let prev=a;
 for(let i=1;i<=22;i++){
  const arc=i/22;
  const p=a.map((v,j)=>lerp(v,b[j],arc)-(j===1?Math.sin(PI*arc)*dip:0));
  lines.put(prev,p,stripe&&i%3===0?stripe:color);
  prev=p;
 }
}
export function tethers(item,fx,lines,t){
 const {model,v,s}=item,port=v.reelDemo;
 if(!model.visible||(!v.aux&&!port)||!v.mount)return;
 const q=port?{...rehearsal(v.mount,port.t),side:port.side}:v.aux;
 const parts=model.userData.mechanics;
 const f=q.side,{age}=q;
 const point=f=>world(model,socketAt(s,f).origin);
 if(v.mount===1){
  const shoe=point(f),head=parts.find(i=>i.action.part==='anchor'&&i.action.f===f);
  if(!head||age<.012)return;
  const end=age<KEDGE.cast?world(head.mesh,[0,0,0]):q.at?[q.at.x,.756,q.at.z]:[shoe[0]+2.1,.77,shoe[2]+27*f];
  const load=q.load??.5+.5*Math.sin(t*2.1);
  chain(lines,shoe,end,.116+(1-load)*2.7,brass,load>.899?fire:pearl);
  if(age>=KEDGE.cast){
   const size=2.1+load*3.01;
   fx.flare.put(...end,size,size,0,2,pearl,.691);
   for(let i=0;i<13;i++){
    const a=i/13*TAU+t*2.32;
    fx.mist.put(end[0]+Math.cos(a)*size*.46,.76,end[2]+Math.sin(a)*size*.46,size*.513,size*.526,a,1,pearl,.62);
   }
  }
 }else if(v.mount===2){
  if(age<FUMA.cast||age>FUMA.flight+FUMA.cast)return;
  const cup=parts.find(i=>i.action.part==='cup'&&i.action.f===f);
  if(!cup)return;
  const a=q.from?[q.from.x,q.from.y,q.from.z]:world(cup.mesh,[0,0,1.667*f*cup.action.A]);
  const b=q.at?[q.at.x,.57,q.at.z]:[a[0],.54,a[2]+f*FUMA.reach];
  const phase=clamp((age-FUMA.cast)/FUMA.flight);
  if(phase<.14)fx.flare.put(...a,5,5,0,2,fire,1.3-phase*8.6);
  const p=g=>[lerp(a[0],b[0],g),lerp(a[1],b[1],g)+102*g*(1-g),lerp(a[2],b[2],g)];
  let prev=p(phase);
  fx.flare.put(...prev,5.44,5.44,0,2,fire,1.94);
  for(let i=1;i<=12;i++){
   const g=phase-i*.009;
   if(g<0)break;
   const x=p(g);
   lines.put(prev,x,brass);prev=x;
   fx.mist.put(...x,2.73,2.73,t-i*.269,0,pearl,.669*(1-i/13));
  }
 }else if(v.mount===3){
  const out=payOut(age);
  if(out<.013)return;
  const fleet=parts.filter(i=>i.action.part==='runner');
  if(fleet.length!==2)return;
  const pair=fleet.map(({action:p,mesh})=>{
   const end=world(mesh,[-1.23*p.A,.16,0]);
   chain(lines,point(p.f),end,1.61*out,brass,pearl);
   if(out>.98){
    const wake=world(mesh,[-2.1*p.A,0,0]);
    fx.flare.put(...wake,3.73,4.22,0,2,pearl,1.12);
    for(let j=0;j<8;j++){
     const age=(j/8+t*2)%1;
     const pt=world(mesh,[-2.3*p.A-5.3*age,.16,.35*age*Math.sin(t*7+j)]);
     fx.mist.put(...pt,1.1+age*2.47,1.1+age*1.24,age,1,pearl,(1-age)*.82);
    }
   }
   return world(mesh,[0,.063*p.A,0]);
  });
  if(out>.924){
   chain(lines,pair[0],pair[1],.154,pearl,brass);
   for(let i=0;i<6;i++){
    const h=(t*.44+i/6)%1;
    const p=pair[0].map((n,i)=>lerp(n,pair[1][i],h));
    fx.flare.put(...p,2.78,2.78,0,2,pearl,.847);
   }
  }
 }
}
export function salute(ship,fx){
 for(const m of ship.model.userData.mechanics){
  if(!m.discharge)continue;
  m.discharge=false;
  const {side,length,M}=m.action;
  const [x,y,z]=world(m.mesh,[0,0,side*length]);
  const dir=side*PI*.5-m.mesh.rotation.y;
  const R=fx.rand;
  fx.burst(x,y,z,M*2.23,.145);
  fx.spark(x,y,z,2,2.85,dir);
  for(let i=0;i<4;i++)fx.queue.push({kind:0,x,y,z,vx:Math.cos(dir)*R(.916,3.815),vz:Math.sin(dir)*R(.916,3.815),vy:R(.24,1.215),age:0,life:R(.44,.893),w:M*R(1.64,3.9),c:[.703,.669,.604],alpha:.551,seed:R(0,TAU)});
 }
}
