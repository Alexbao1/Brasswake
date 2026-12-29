import {dist} from '../math.js';
import {CHIME,firstBell,secondBell,silence,sweepRadius} from '../game/pendulum.js';
import {signal,zone,journal,diver,reefBetween,smokeBetween,live} from './world.js';

// The captain can extend the signal along a line by placing a relay at
// its edge. A relay is chosen from ships that actually heard the first bell.
// A double receipt can never advance a timer twice, including after a save.
export function transmit(w,u){
 u.effect=silence;
 zone(w,'timing',u,CHIME.reach,silence,u,{seen:[u.id],heard:[],relay:0});
}
function receive(w,z,p,r,repeat){
 for(const t of w.ships){
  if(t.team!==z.team||t.disabled||diver(t)||t.device==='clock'||z.seen.includes(t.id))continue;
  const d=dist(p,t);
  if(d>r||reefBetween(w,p,t)||smokeBetween(w,p,t))continue;
  z.seen.push(t.id);
  if(!repeat)z.heard.push({id:t.id,d});
  const save=Math.min(CHIME.cool,Math.max(0,t.cool-t.effect));
  if(save>0){
   t.cool=Math.max(t.effect,t.cool-save);
   signal(w,'ring',t,{owner:z.owner,target:t.id,team:z.team});
  }
 }
}
export function relay(w,z,u){
 const age=z.total-z.life;
 if(age<CHIME.delay)return;
 if(!z.flash){
  if(!u||u.disabled){z.life=0;return}
  z.x=u.x;z.z=u.z;
  z.flash=true;
  signal(w,'chime',z,{owner:u.id,team:u.team});
 }
 if(!z.selected){
  receive(w,z,z,sweepRadius(age-CHIME.delay),false);
  if(age<firstBell)return;
  z.selected=true;
  let best=-1;
  for(const q of z.heard){
   const t=live(w,q.id);
   if(!t||diver(t)||q.d<=best)continue;
   best=q.d;z.relay=t.id;
  }
 }
 if(age<secondBell||!z.relay)return;
 if(!z.second){
  const t=live(w,z.relay);
  if(!t||diver(t)){z.relay=0;return}
  z.second={x:t.x,z:t.z};
  signal(w,'chime',t,{owner:t.id,team:t.team});
  journal(w,'「'+t.name+'」代为传时，第二道灯号亮起',t.team,t.id);
 }
 receive(w,z,z.second,sweepRadius(age-secondBell),true);
}
