import {createBattle,step,order,SCENARIOS} from '../src/sim/battle.js';
import {SeaView} from '../src/view/sea.js';
import {certificate,issue} from '../src/game/keel.js';
import {HULLS,vessel} from '../src/game/hulls.js';
const U=new URLSearchParams(location.search);
const v=new SeaView(document.querySelector('canvas'),Number(U.get('q')||2));
v.landscape(!U.has('battle'),+(U.get('port')||0));
const type=U.get('type')||'crown';
const boat=vessel(type,1,undefined,U.has('color')?Number(U.get('color')):undefined);
if(U.has('paper')){
 const q=certificate(+(U.get('seed')||8723945),HULLS[type],U.get('paper'),0);
 if(U.has('scuff'))q.wear=Math.round(1e6*Number(U.get('scuff')));
 issue(boat,q);boat.strain=+U.get('strain')||0;
 if(U.has('color'))boat.paint=+U.get('color');
}
if(U.has('fit'))boat.fit=U.get('fit').split('').map(Number);
if(U.has('work'))boat.work=U.get('work');
if(U.has('mount'))boat.mount=+U.get('mount');
if(U.has('reel'))boat.reelDemo={t:+U.get('reel'),side:1};
if(U.has('star'))boat.starFit=+U.get('star');
if(U.has('skin'))boat.skin=Number(U.get('skin'));
if(U.has('active'))boat.active=1;
if(U.has('deploy'))boat.deployment=+U.get('deploy');
let s=v.setShip(boat,Number(U.get('lod')||0));
v.center.x=+(U.get('x')||0);v.center.z=+(U.get('z')||0);
if(U.has('turret')){
 s.v.x=0;s.v.siege={yaw:+U.get('turret'),pitch:+U.get('angle')||1.12,kick:+U.get('kick')||0};
}
if(U.has('full'))for(const p of s.model.userData.mechanics)p.k=1;
if(U.has('phase'))for(const p of s.model.userData.mechanics)p.start=3-(+U.get('phase'));
if(U.has('berth')){
 const visitor=vessel(U.get('berth'),2);
 visitor.x=+U.get('along')||0;
 v.setShip(visitor,+(U.get('lod')||0));
}
v.setWeather(U.get('weather')||'sunset');
v.distance=+(U.get('d')||HULLS[type].length*1.53);v.pitch=+(U.get('p')||.16);v.yaw=+(U.get('a')||1.08);
v.center.y=+(U.get('y')||HULLS[type].length*.166);
if(U.has('scene')){
 const c=SCENARIOS[parseInt(U.get('scene'))];
 const w=createBattle(c);window.sim=w;
 v.battle(w);
 if(U.has('auto'))order(w,w.ships.filter(u=>!u.team).map(u=>u.id),'auto',{value:true});
 step(w,Math.round(+U.get('time')*20||0));
 v.picture.event=w.events.findLast(e=>e.t<w.time-.31)?.id||0;
 v.center.x=+(U.get('x')||0);v.center.z=+(U.get('z')||0);
 if(U.has('on')){const t=w.ships[+U.get('on')-1];v.center.x=t.x;v.center.z=t.z;}
 const i=w.ships.map(u=>[u.id,u.x|0,u.z|0,u.h.toFixed(1)]);
 console.log(JSON.stringify(i))
}
window.v=v;let frame=0;let prev=performance.now();
function loop(now){
 let dt=Math.max(0,Math.min((now-prev)/1000,.1));prev=now;v.render(3+frame/45,dt);
 window.frame=++frame;
 requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
