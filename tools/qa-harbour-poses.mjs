// Included only in the in-memory WebGL harness.
import {Vector3} from 'three';
import {vessel,stats} from '../src/game/hulls.js';
import {DeckWork} from '../src/view/launchWork.js';
import {cargoRaft} from '../src/view/archipelago.js';
import {caches,alongside} from '../src/game/pilotage.js';
import {globalPoint,shores,islands} from '../src/game/archipelago.js';

const jobs={pull:'kite',oars:'kite',whaler:'winch',kedge:'swift',claw:'dock',tender:'diver',wingman:'winch',
 lines:'kite',release:'kite',anchor:'kite',bitts:'kite'};
export const isWork=key=>Object.hasOwn(jobs,key);
export function deckSetup(view,id,key,type,sun,reverse){
 const k=jobs[key],berthing=['anchor','release','lines','bitts'].includes(key);
 const land=shores[id],cache=caches[id],worker=key==='wingman'?1:0;
 const group=worker?[vessel('kite',6),vessel(k,17)]:[vessel(berthing?type:k,17)];
 if(k==='swift')group[worker].mount=1;
 const si=group.map(stats);
 const n={anchor:'down',lines:false,fleet:[]};
 view.clearAll();view.landscape(false,id,islands,true);
 view.quayShip=null;view.dockedPort=null;
 view.setWeather(sun);view.wind=-2.74;
 let raft;
 if(!berthing){
  raft=cargoRaft(view.material,cache);view.islands.add(raft);
  const total=key==='oars'||key==='pull'?18.2:key==='kedge'?8.04:4.514;
  n.job={kind:'lift',worker,id,total,elapsed:0};
  if(worker)n.fleet.push({x:cache.x-38,z:cache.z+59,h:0});
  n.fleet.push({x:cache.x-46,z:cache.z-(key==='claw'?54:47),h:0});
 }else{
  n.fleet.push(alongside(id,si[0]));
  if(reverse)n.fleet[0].h+=Math.PI;
  if(key==='lines'||key==='bitts')n.job={kind:'lines',total:4.5,id,elapsed:0};
  if(key==='release'){n.lines=true;n.anchor='weigh'}
  if(key==='anchor')n.anchor='drop';
 }
 for(let i=0;i<n.fleet.length;i++){
  const state=Object.assign(n.fleet[i],{speed:0,id:group[i].id,canvas:0,telegraph:0,rudder:0});
  view.setShip({...group[i],...state},i?2:1);
 }
 const deck=new DeckWork(view);
 return {
  dispose(){deck.dispose()},
  draw(t){deck.update(n,si,t);view.render(t,1/60)},
  pose(p){
   if(p>1||p<0)throw Error('Work views require --times=0.06,0.3,0.53,0.81,0.97');
   const duration=n.job?.total??(n.lines?4.6:2.4),t=duration*p;
   if(n.job)n.job.elapsed=t;
   else n.chain=duration-t;
   if(raft){
    raft.position.y=.61*Math.sin(1.22*t+id);
    raft.rotation.set(0,Math.sin(.45*t+id)*.24,Math.sin(1.79*t+id)*.045);
   }
   deck.update(n,si,t);
   let c={x:cache.x-18,z:cache.z-26},y=5.6,yaw=1.364,pitch=.692,d=101;
   if(berthing){
    const w=si[0];
    c=globalPoint(land,key==='anchor'?.318*w.length:key==='bitts'?.341*w.length:0,land.r+(key==='anchor'?56+w.beam*.44:43));
    y=key==='anchor'?3.4:5.887;
    yaw=land.yaw+(key==='anchor'?1.116:1.979);
    pitch=key==='anchor'?.322:key==='bitts'?.959:1.26;
    d=key==='anchor'?33:key==='bitts'?41:w.length*1.58;
   }else if(worker){c={x:cache.x-31,z:cache.z+4};d=181;pitch=1.077}
   else if(key==='oars'){
    c=deck.parts.skiff.getWorldPosition(new Vector3());y=2.43;d=29.8;pitch=.574;
   }
   return {...c,y,yaw,pitch,d,time:t,mode:deck.mode,worker,
    active:deck.root.children.filter(o=>o.visible).map(o=>o.name),
    tether:!!view.ships.get(n.fleet[worker].id)?.deckTether};
  }
 };
}
