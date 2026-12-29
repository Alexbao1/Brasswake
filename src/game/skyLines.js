// Bright entries copied from the game's own J2000 atlas (row → RA, Dec).
// Their working names are those of pilots in the Porcelain Sea. Unlike
// the old single-sight solver, this ephemeris never recovers the ship.
import {D,angle} from '../math.js';
import {watchSky,horizontal,seaTime} from './almanac.js';
import {skyDepth} from './cloudField.js';
import {skyPosition} from './reckoning.js';
import {bounds} from './archipelago.js';

export const catalogue=Object.freeze({
 0:[1.7677953696021995,-0.291751258517685,'灯鱼'],
 2:[3.7335290285420872,0.33479621805862125,'金穗'],
 4:[4.873563095509031,0.6769031163973025,'织网'],
 5:[1.381816412648801,0.8028163926341112,'提灯'],
 6:[1.3724303693276385,-0.143145630755865,'围猎'],
 7:[2.004083041242831,0.09119333187796,'船钟'],
 9:[1.5497291183713153,0.12927763169419373,'猎火'],
 11:[5.195772105546999,0.15478141706831,'渡鸥'],
 13:[1.2039308112027507,0.2881416661221312,'蟹眼'],
 15:[3.5133172180991257,-0.194801818024575,'白塔'],
 16:[4.317105466000638,-0.4613254705959812,'潮心'],
 17:[2.0303268874812184,0.4891494417459975,'右舵'],
 18:[6.011133383906492,-0.5170055514089774,'南鱼'],
 20:[5.416768542177067,0.790290982752855,'雁尾'],
 22:[2.654523172153456,0.20886716528807125,'旗角'],
 24:[1.983558270234413,0.5565554130270287,'左舵'],
 27:[1.418651833814526,0.11082320964651,'云梭'],
 28:[1.4237168085654672,0.4992941923790525,'牛角'],
 30:[1.4670083872075836,-0.02097745796646875,'腰带'],
 47:[0.6622870748653336,1.5579526129751475,'北辰'],
});
const lights=Object.keys(catalogue).map(i=>'s'+i);
export const bodyName=k=>k==='sun'?'太阳':k==='moon'?'月亮':typeof k==='string'&&/^s\d+$/.test(k)?catalogue[k.slice(1)]?.[2]:undefined;
function position(sky,key){
 if(key==='sun'||key==='moon'){
  const reverse=(key==='moon')!==sky.night;
  return {altitude:reverse?-sky.altitude:sky.altitude,bearing:reverse?angle(sky.bearing+Math.PI):sky.bearing};
 }
 const [ra,dec]=catalogue[key.slice(1)];
 return horizontal(sky.lat,sky.sidereal,ra,dec);
}
const gap=(a,b)=>Math.abs(Math.sin(a.bearing-b.bearing));
function observed(sky,key){
 const p=position(sky,key),star=/^s\d+$/.test(key);
 if(p.altitude<8*D||p.altitude>68*D)return null;
 if(star){
  // The ash plate cuts out glare, not clouds. Match the catalogue shader.
  const dot=Math.sin(sky.altitude)*Math.sin(p.altitude)+Math.cos(sky.altitude)*Math.cos(p.altitude)*Math.cos(sky.bearing-p.bearing);
  if(dot>Math.cos(16*D)||skyDepth(sky.air,p)>1.02)return null;
 }else if(sky.masked)return null;
 return {...p,kind:key,name:bodyName(key),clock:sky.clock,polar:star};
}
export function starMenu(n,weather,cloud,first=null){
 if(weather==='fog'||weather==='wind')return [];
 const sky=skyPosition(n,n.fleet[0],cloud),main=sky.night?'moon':'sun';
 const list=[main,...lights].map(k=>observed(sky,k)).filter(Boolean);
 // Restrict the choice to usable pairs. A narrow crossing magnifies a
 // tiny error on the graduated arc into miles of error on the chart.
 const score=q=>Math.sin(q.altitude)*.22+(q.polar?.06:.6)+(q.kind==='s47'?.24:0);
 const partners=q=>list.filter(b=>gap(q,b)>.65).sort((x,y)=>
  (gap(q,y)-gap(q,x))*4+score(y)-score(x));
 if(first)return partners(first);
 return list.filter(a=>partners(a).length).sort((a,b)=>score(b)-score(a));
}
export function starLine(n,weather,cloud,body){
 if(weather==='fog'||weather==='wind'||!bodyName(body))return null;
 return observed(skyPosition(n,n.fleet[0],cloud),body);
}
export function readAngle(deg){
 if(!Number.isFinite(deg))return '—';
 const t=Math.round(3600*Math.abs(deg)),two=n=>String(n).padStart(2,'0');
 return (deg<0?'−':'')+Math.floor(t/3600)+'°'+two(Math.floor(t/60)%60)+'′'+two(t%60)+'″';
}
export function reading(line,index){
 if(!line||!bodyName(line.kind)||!Number.isFinite(index))return null;
 const raw=line.altitude/D,d=index-raw;
 if(Math.abs(d)>.280000001)return null;
 // Fine optics preserve the player's residual. 1 arcsecond ≈ 31 m.
 const alt=Math.round((raw+.009*d)*3600)/3600;
 return {body:line.kind,name:bodyName(line.kind),alt};
}
export function doublePrint(n,first,second){
 if(!first||!second||!bodyName(first.body)||!bodyName(second.body))return null;
 const sky=watchSky(seaTime(n),n.fleet[0]);
 if(gap(position(sky,first.body),position(sky,second.body))<=.65)return null;
 return {at:n.time,t:seaTime(n),pair:[first,second]};
}

// A navigator may inspect a candidate chart point at any time. Evaluating
// a single circle of equal altitude needs no second sight, fix or hull.
function altitude(print,i,p){
 return position(watchSky(print.t,p),print.pair[i].body).altitude/D;
}
function line(print,i,deg){
 if(!Number.isFinite(deg)||Math.abs(deg)>89)return [];
 const {left,right,top,bottom}=bounds,mx=(left+right)/2,mz=(top+bottom)/2;
 const da=(x,z)=>altitude(print,i,{x,z})-deg;
 const across=Math.abs(da(mx+500,mz)-da(mx-500,mz))>Math.abs(da(mx,mz+500)-da(mx,mz-500));
 const cross=(u,v)=>across?{x:v,z:u}:{x:u,z:v};
 const start=(across?top:left)-3000,end=(across?bottom:right)+3000;
 const read=(u,v)=>altitude(print,i,cross(u,v));
 // Follow the curved line, not a tangent frozen at the departure buoy.
 // The small world and observation limits keep the gradient well-behaved.
 let v=across?mx:mz;
 const out=[];
 for(let j=0;j<=80;j++){
  const u=start+(end-start)*j/80;
  for(let pass=0;pass<(j?3:5);pass++){
   const diff=read(u,v)-deg;
   if(Math.abs(diff)<1e-9)break;
   const slope=(read(u,v+100)-read(u,v-100))/200;
   if(Math.abs(slope)<1e-7)return [];
   v-=diff/slope;
   if(Math.abs(v)>800000)return [];
  }
  out.push(cross(u,v));
 }
 return out;
}
export const skyRule=Object.freeze({altitude,line,read:readAngle});
