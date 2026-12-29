import {createBattle,order,step,SCENARIOS} from '../src/sim/battle.js';
import {active,STEP,danger,traceHull} from '../src/sim/world.js';
import {strike} from '../src/sim/guns.js';
import {station} from '../src/sim/helm.js';
import {dist,PI,sum} from '../src/math.js';
import {TYPES} from '../src/game/hulls.js';
const stats=w=>w.ships.map(t=>[t.id,t.name,t.disabled?t.defeat:Math.ceil(danger(t)*100)+'%',t.score.shots,t.score.hits,Math.round(t.score.damage),t.score.crossed,t.score.casts,Math.round(t.x),Math.round(t.z)].join('/')).join(' ');
function run(c,auto=true,verbose=false){
 const w=createBattle(c);
 if(auto)order(w,active(w,0).filter(u=>!u.protected).map(u=>u.id),'auto',{value:true});
 if(c.goal==='capture')order(w,active(w,0).map(u=>u.id),'board',{target:w.priority});
 const time=Date.now();
 for(let i=0;i<700&&!w.outcome;i++){
  step(w,20);
  for(const t of w.ships)if(!Number.isFinite(t.x+t.z+t.speed+t.h+t.hull+t.parts[1]))throw new Error('Broken coordinates '+t.id+' '+w.time);
  if(verbose&&i%30===0)console.log(w.time,stats(w));
 }
 const hits=sum(w.ships,u=>u.score.hits),shots=sum(w.ships,u=>u.score.shots);
 console.log(w.name,'|',w.time.toFixed(1),'|',w.outcome?.reason,active(w,0).length,active(w,1).length,'|',hits+'/'+shots,'贯穿',sum(w.ships,u=>u.score.crossed),'|',Date.now()-time+'ms');
 if(verbose)console.log(stats(w));
 return w;
}
if(process.argv[2]==='all'){
 for(let i=0;i<48;i+=6)run({...SCENARIOS[5],friends:TYPES.slice(i,i+6),enemies:TYPES.slice((i+24)%48,(i+24)%48+6),name:'B'+i},true,!!process.argv[3]);
}else if(process.argv[2]==='helm'){
 const w=createBattle({...SCENARIOS[0],friends:['kite','kite','kite','kite'],enemies:['freight'],reefs:[],deployment:[{},{},{},{},{x:960,z:960,auto:false,hold:true,path:[]}]});
 for(const p of [{x:105,z:104},{x:105,z:-518},{x:607,z:-518}])order(w,[1,2,3,4],'course',{p,append:p.z<0});
 for(let i=0;i<15;i++){step(w,200);console.log(w.time,w.ships.slice(0,4).map(u=>Math.round(u.x)+','+Math.round(u.z)+' '+Math.round(u.h*57.3)+'º ∆'+(station(w,u)?Math.round(dist(u,station(w,u))):0)).join('    '))}
}else if(process.argv[2]==='test'){
 for(const degree of [0,30,60,77,84,90,180,270]){
  const w=createBattle({...SCENARIOS[0],friends:['crown'],enemies:['crown'],deployment:[{x:0,z:200,h:0},{x:0,z:0,h:degree*Math.PI/180}]});
  const [u,v]=w.ships;
  const trace=traceHull({x:0,z:100},{x:0,z:-100},v);
  strike(w,{owner:u.id,team:0,kind:'solid',power:18,h:-Math.PI*.5,y:3},v,trace,v);
  console.log(degree+'°',Math.round(trace.length)+'m',Math.round(v.score.taken*10)/10,v.parts.map(h=>h.toFixed(2)).join(' '));
 }
}else for(const c of SCENARIOS)if(!process.argv[2]||process.argv[2]===c.id)run(c,!process.argv.includes('off'),!!process.argv[2]);
