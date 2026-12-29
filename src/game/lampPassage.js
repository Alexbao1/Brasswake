// A margin note on a paper chart. Its only target is the centre of the
// PUBLIC rumour sector. No tower coordinates or enemy data may enter here.
import {D,angle,coords,direction,dist,heading,xy} from '../math.js';
import {berths,shores} from './archipelago.js';
import {windAt} from './atlas.js';
import {CLOSE_HAUL,windAngle} from './propulsion.js';
import {tackHeading} from './sailing.js';
import {lights} from './lights.js';

const rounded=h=>Math.round(h/(5*D))*5*D;
export const offing=1800;
// The first turn should leave a wide berth for the last ship. Only the
// departure port (already charted) is used, never uncharted land.
function offTheCape(home,from,h){
 const d=dist(home,from),a=angle(direction(from,home)-h);
 return Math.abs(a)>=Math.PI*.5||d*Math.abs(Math.sin(a))>1150;
}
const km=d=>(d/1000).toFixed(1)+' 千米';
export function readRumour(n,{origin,bearing,km:reach},estimated=false,foot=null){
 const from=foot||(estimated?n.plot:n.fleet[0]),wind=n.wind??windAt(n.day);
 const sails=n.fleet.some(p=>p.drive==='sail');
 const pinched=h=>sails&&Math.abs(windAngle(h,wind))<CLOSE_HAUL;
 const center=xy(berths[origin],reach*1000,0,bearing);
 const home=berths[n.home],port=shores[n.home],run=dist(home,from);
 const h=direction(from,center),range=dist(from,center);
 const info={center,range,course:h};
 // A reference bearing measured at the town may point straight across
 // the island behind it. Leave room to turn a convoy before coming around.
 const relative=angle(direction(home,center)-port.yaw)/D;
 const lead=n.fleet[0],bow=lead.h;
 const out=relative< -56||relative>120||pinched(direction(home,center))||n.lines||n.tiedAt===n.home;
 if(run<offing&&out){
  const options=[20,5,35,-10,50,-25,65,80,95,110].map(d=>rounded(port.yaw+d*D));
  const fair=options.filter(t=>!pinched(t));
  const exit=fair.find(t=>Math.abs(angle(t-direction(home,center)))<125*D)??fair[0]??options[0];
  const tow=lead.drive==='sail'&&(pinched(exit)||pinched(bow));
  return {...info,stage:'out',course:exit,pinched:tow,
   meter:'先出港　'+heading(exit)+'　离港 '+(Math.floor(run/100)/10).toFixed(1)+' 千米',
   note:(tow?'逆风 · 一档帆曳引':'离港')+' · 1.8 千米'};
 }
 const inside=range<Math.hypot(4350,reach*111);
 const meter=(estimated?'图上估计':'往标记处')+'　'+heading(h)+'　约 '+km(range);
 if(inside&&!pinched(h))return {...info,stage:'search',meter,note:'已到传闻海域'};
 if(pinched(h)){
  // K invariably changes side, so it can send a skipper back through
  // the harbour. Distinguish sailing on this tack from changing to it.
  const next=tackHeading(lead,wind);
  const cross=coords(berths[origin],from,bearing).r;
  const side=inside?Math.sign(windAngle(h,wind))||1:
   Math.abs(cross)>3200?-Math.sign(cross):Math.sign(windAngle(n.hold??bow,wind))||1;
  const legs=[side,-side].map(s=>tackHeading(lead,wind,s));
  const course=legs.find(t=>offTheCape(home,from,t));
  if(course!=null){
   const change=Math.abs(angle(next-course))<D&&
    (n.hold==null||Math.abs(angle(n.hold-course))>=D);
   const action=change?'换舷 ':'航向 ';
   return {...info,stage:'tack',course,change,meter,inside,
    note:(inside?'传闻海域':'顶风')+' · '+action+heading(course)};
  }
 }
 if(run>=1150&&!offTheCape(home,from,h)){
  const radial=direction(home,from),side=Math.sign(angle(h-radial))||1;
  const turns=[75,-75,40,-40,100,-100].map(t=>rounded(radial+side*t*D));
  const course=turns.find(t=>!pinched(t))??radial;
  return {...info,stage:'cape',course,meter,note:'绕岬 · '+heading(course)};
 }
 return {...info,stage:'run',meter,note:estimated?'洋流偏航风险':'传闻海域'};
}
export function lampPassage(n,index,estimated=false,foot=null){
 if(!Number.isInteger(index)||!lights[index]||n.survey?.lights?.[index])return null;
 return readRumour(n,lights[index],estimated,foot);
}
export function followingClue(v){
 const i=v.lampHint,n=v.n;
 return !!(v.lightBook&&Number.isInteger(i)&&lights[i]&&!n.survey?.lights?.[i]&&
  n.hold!=null&&!n.path.length&&!n.approach&&!v.drill);
}

// Change the clock once when a decision comes up. T is allowed to speed
// up again immediately. The player still has the helm, even on this watch.
export function passageWatch(n,cue,index,previous){
 const inside=!!cue.inside||cue.stage==='search';
 const turn=Math.abs(angle(n.hold-cue.course))>=26*D;
 const state={index,inside,turn,out:cue.stage==='out'};
 if(previous?.index!==index)return {state};
 const prompt=inside&&!previous.inside?'已到传闻海域':
  previous.out&&!state.out?'已出港':
  turn&&!previous.turn?'转向点':'';
 return {state,prompt};
}
