// The lookout calls visible land or a marked work site. A plotting mark
// alone confers no knowledge of the true position. No steering or braking.
import {dist,clamp} from '../math.js';
import {localLand} from './shiphandling.js';
import {berths} from './archipelago.js';
import {cacheAt,cargoReach,clear} from './pilotage.js';
import {chartOrigin} from './chartPosition.js';

export function landWatch(v){
 const {n,lead:o,info}=v;
 v.bank=null;v.inshore=256;
 if(n.path.length||n.anchor!=='up'||n.approach?.stage==='helm'||v.contact)return;
 const key=n.route||'';
 const target=key[0]==='p'?berths[+key[1]]:key[0]==='c'?cacheAt(n,+key.slice(1)):null;
 const cache=target?.kind==='cache';
 const range=target?dist(o,target):Infinity;
 const letterCargo=n.passage&&cache&&target.id===0,fog=v.weather==='fog'||v.weather==='wind';
 const visibility=letterCargo?cargoReach(n,target,fog):(cache?460:1660)*(fog?.42:1);
 const aboard=v.c.at===target?.id&&!cache&&n.legMiles<220;
 if(!target||range>visibility+530||aboard)v.called='';
 if(target&&!aboard&&range<=visibility&&(!letterCargo||clear(o,target,2))){
  if(v.called!==key){
   v.called=key;
   v.hail=(cache?'发现漂浮物 · ':'望见港灯 · ')+target.name+'，船还会滑行，早点减速';
   v.landCall={key,text:v.hail};
  }
  const slow=cache?190:320;
  v.inshore=range<slow?1:range<(cache?340:730)?4:16;
 }
 if(n.mark){
  const pos=chartOrigin(n);
  const left=dist(pos,n.mark);
  v.inshore=Math.min(v.inshore,left<160?1:left<440?4:left<1020?16:256);
 }
 const speed=Math.hypot(o.vx,o.vz);
 if(speed<2)return;
 const vx=o.vx/speed,vz=o.vz/speed;
 const horizon=clamp(speed*26,92,fog?274:550);
 let ahead=Infinity;
 for(const land of localLand(o)){
  const x=land.x-o.x,z=land.z-o.z;
  const f=x*vx+z*vz;
  if(f<=0)continue;
  const side=z*vx-x*vz;
  const r=land.r+info[0].beam*.7;
  if(Math.abs(side)>r)continue;
  const d=f-Math.sqrt(r*r-side*side)-info[0].length*.5;
  if(d>horizon||d>ahead)continue;
  ahead=d;
  const backing=o.speed<0;
  const where=Math.abs(side)<r*.12?'正':(backing?-side:side)<0?'左':'右';
  v.bank={side:where+(backing?'后方':'前方'),backing,kind:land.kind==='barge'?'饭驳':land.jetty?'码头':land.port!=null?'岸线':'礁石',metres:Math.max(0,Math.round(d))};
 }
 if(v.bank)v.inshore=1;
}
