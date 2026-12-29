import {startCareer} from '../../../src/game/campaign.js';
import {Convoy,changeTack} from '../../../src/game/voyage.js';
import {seaWind} from '../../../src/game/weather.js';
import {windAngle} from '../../../src/game/propulsion.js';
import {angle,D,dist} from '../../../src/math.js';
export function afloat(lead='freight',storm=false,gear=1,offset=0){
 const c=startCareer({lead,seed:72}),v=new Convoy(c),{n,lead:u}=v;
 Object.assign(n,{time:60,legMiles:2000,cleared:true,anchor:'up',gear});
 Object.assign(u,{speed:0,x:-15000,z:-80000,anchored:false,h:0,gear,canvas:0,shaft:0});
 if(storm)n.exerciseFront={x:u.x,z:u.z,kind:'wind',r:10000,id:0};
 v.weather=storm?'wind':'';v.cloud=null;
 n.wind=v.wind=seaWind(c.day,n.time,storm?1:0);u.h=angle(v.wind+Math.PI+offset*D);
 return v;
}
export function run(lead,storm,helm,gear=1,offset=0){
 const v=afloat(lead,storm,gear,offset),u=v.lead,from={...u};
 let max=0,way=0,started=null,escaped=null,pressed=0,wayOn=null,full=null,speed=0;
 if(helm==='K')changeTack(v);
 for(let i=1;i<=2400;i++){
  const k=helm==='K'?0:helm;
  v.step(.05,k);
  if(v.lastOrder.foreBack)pressed++;
  const h=angle(u.h-from.h)/D;
  max=Math.max(max,Math.abs(h));way=Math.max(way,dist(u,from));
  if(Math.abs(h)>1&&!started)started=i/20;
  if(Math.abs(windAngle(u.h,v.wind))>33*D&&!escaped)escaped=i/20;
  if(!wayOn&&u.speed>=1)wayOn=i/20;
  if(Math.abs(windAngle(u.h,v.wind))>51*D&&u.speed>1.4){full=i/20;speed=u.speed;break}
 }
 const round=n=>Math.round(n*100)/100;
 return {lead,storm,helm,gear,offset,started,escaped,wayOn,full,pressed,way:round(way),max:round(max),speed:round(speed),tow:u.towing,contact:v.n.impacts};
}
if(process.argv[1]?.endsWith('probe.mjs')){
 const results=[];
 for(const t of ['freight','winch','kite','swift'])for(const weather of [true,false])for(const h of [-1,1,'K',0])results.push(run(t,weather,h));
 console.log(JSON.stringify(results,null,1));
}
