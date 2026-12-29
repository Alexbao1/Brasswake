import {angle,clamp,coords,direction,dist,ease,xy} from '../math.js';
import {airborneStep,flightDeckError} from '../game/airspace.js';
import {hiveDeck} from '../game/flightDeck.js';
import {projectile} from './guns.js';

// The hive has a narrow centre catapult between its four elevator pads.
// Use the existing fixed-wing rail and recovery sweeps at this deck's
// elevation. Never convert the carrier or any of the lift aircraft.
export function strikeDeck(s){
 return {length:s.length,beam:s.beam,frame:'osprey',deck:hiveDeck(s)-3.216+.23};
}
export const strikeCarrier=u=>({id:u.id,team:u.team,x:u.x,z:u.z,h:u.h,disabled:u.disabled,s:strikeDeck(u.s)});
export function deckInUse(w,u,strike){
 return w.flights.some(q=>q.owner===u.id&&(!!q.strike===strike||q.flightPhase!=='away'));
}
export function hiveClearance(w,u,strike){
 if(deckInUse(w,u,strike))return '起降甲板正忙，等机群离架或落稳';
 // flightDeckError normally reserves every airborne sortie until it lands.
 // Only the other *airborne* group can be excluded by the test above.
 return flightDeckError({rules:w.rules,reefs:w.reefs},strike?strikeCarrier(u):u);
}

const spacing=34,cruise=69;
export function strikeLine(u,t){
 // Estimate one climb and pass from the observed velocity. Neither the
 // pilots nor the ordnance can read a new enemy position after launch.
 const seconds=clamp(4.3+dist(u,t)/cruise,5,14);
 const center={x:t.x+(t.vx||0)*seconds,z:t.z+(t.vz||0)*seconds};
 const bow=xy(u,u.s.length*.563);
 const release={x:bow.x+3*(u.vx||0),z:bow.z+3*(u.vz||0)};
 const h=dist(release,center)>45?direction(release,center):direction(u,t),half=2.5*spacing;
 return {a:xy(center,-half,0,h),b:xy(center,half,0,h),radius:32,h};
}
export function strikeLoadout(q,line){
 q.strike=true;q.line=line;q.dropped=0;q.passed=0;
 q.delay=1.08+q.i*.95;q.speed=cruise;
}
function release(w,q,u,range,speed){
 // A retarding tail trades horizontal velocity for a steep descent.
 // y = y0 - (y0 - 1.34) * t² under the normal artillery integrator.
 projectile(w,u,q,q.y,q.h,range,speed,'mortar',59,{
  strike:true,carrierPlane:q.id,startX:q.x,startZ:q.z,height:(q.y-1.34)/4,blastRadius:q.line.radius
 });
 q.dropped++;u.score.shots++;
}
export function flyStrike(w,q,u,dt){
 const {a,b,h,radius}=q.line;
 const lane=(q.i-1)*6;
 // Intercept the corridor at a shallow angle. A late turn or a climb
 // over a cliff can spoil a drop. Never snap back onto the nominal line.
 const {f:progress,r:across}=coords(a,q,h);
 // If the bow is already inside the release gate, circle out and come
 // through it on the next pass. Flying straight on would waste the load.
 if(q.entry===undefined)q.entry=progress>-100+q.i*spacing||Math.abs(across)>88;
 if(q.entry&&progress<-130&&Math.abs(across)<63)q.entry=false;
 const aim=q.entry?xy(a,-155,lane,h):xy(a,progress+42,lane,h);
 let speed=airborneStep(w,q,u,b,aim,q.speed,dt);
 const turn=angle(direction(q,aim)-q.h);
 q.h=angle(q.h+clamp(turn,-dt*2.83,dt*2.83));
 if(Math.abs(turn)>1.318)speed*=.411;
 q.bank=ease(q.bank||0,clamp(-turn*.72,-.467,.467),6.12,dt);
 q.x+=speed*dt*Math.cos(q.h);q.z+=speed*dt*Math.sin(q.h);
 if(!q.entry&&q.passed<2&&speed>20){
  const dropSpeed=speed/3;
  const range=dropSpeed*Math.sqrt(2*Math.max(0,q.y-1.34)/9.81);
  const impact=coords(a,xy(q,range),h);
  const slot=spacing*(q.i+3*q.passed);
  if(impact.f>=slot){
   if(!q.flightBlocked&&Math.abs(angle(h-q.h))<.41&&
      Math.abs(impact.r)<radius*.75&&impact.f-slot<radius*.65){
    release(w,q,u,range,dropSpeed);q.passed++;
   }else if(impact.f-slot>=radius*.65)q.passed++;
  }
 }
 if(!q.entry&&progress>=dist(a,b)+62||q.life>32){
  q.home=true;q.phase='home';
 }
 return true;
}
