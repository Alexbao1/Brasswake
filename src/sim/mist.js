import {RAIN,fountain,drop,pressure,released,curtainTime} from '../game/condensers.js';
import {zone,signal,sweptCircle,journal} from './world.js';
import {lerp,smooth} from '../math.js';

export function openValves(w,u){
 u.effect=curtainTime;
 zone(w,'curtain',u,0,curtainTime,u,{next:0,jets:[],ended:false});
}
export function condense(w,z,u){
 const age=z.total-z.life;
 if(!z.ended&&u?.disabled&&z.next<RAIN.count){
  z.ended=true;
  journal(w,'「'+u.name+'」的回水管断裂，余下的冷凝片无法排雾',z.team,u.id);
 }
 while(!z.ended&&z.next<RAIN.count&&age+1e-7>=released(z.next)){
  const i=z.next++;
  for(const f of [-1,1]){
   const jet=fountain(u,u.s,i,f),dest=drop(jet,1);
   jet.start=age;
   jet.clip=1;
   for(const reef of w.reefs){
    const hit=sweptCircle(jet,dest,reef,reef.r+1.81);
    if(hit<jet.clip)jet.clip=hit;
   }
   z.jets.push(jet);
  }
 }
 for(const jet of z.jets){
  if(jet.wet||age+1e-7<jet.start+jet.flight*jet.clip)continue;
  const p=drop(jet,jet.clip);
  jet.wet=true;
  if(jet.clip<1){
   signal(w,'splash',p,{owner:u.id,team:u.team});
   continue;
  }
  zone(w,'smoke',p,6.217,RAIN.life,u,{cold:true,cap:pressure(jet.i),tank:jet.i,wing:jet.f});
  signal(w,'mist',p,{owner:u.id,team:u.team});
 }
}
export function evaporate(z,dt){
 const t=z.total-z.life;
 // A plume struck by a gust must not inflate again to its original radius.
 if(!z.flowX&&!z.flowZ&&t<RAIN.growth+.01)z.r=lerp(6.217,z.cap,smooth(t/RAIN.growth));
 else z.r+=dt*.161;
}
