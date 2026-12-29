import {D,angle,heading,xy,dist,direction} from '../math.js';
import {chartOrigin} from '../game/chartPosition.js';
import {instruments} from '../game/sextant.js';
import {cloudCourse,roundCourse,weatherField,fronts} from '../game/weather.js';

const side=a=>Math.abs(a)<10*D?'正前方':Math.abs(a)>156*D?'船尾':(a<0?'左':'右')+(Math.abs(a)>110*D?'后方':Math.abs(a)<65*D?'前方':'舷');
export const weatherTitle=b=>b.kind==='fog'?'雾墙':'雷雨云';
export const cloudWarning=(b,l)=>side(angle(b.bearing-l.h))+(b.kind==='fog'?'起雾了，留神别丢了后船。':'云底下挂着一道雨帘！要绕就得趁早。');

export function scanWeather(v){
 const {cloud:b}=v.convoy,ship=v.lead;
 if(!b||v.n.job||v.n.report||v.panel)return v.a.say('四下还看不见成片的乌云或雾墙。');
 const home=v.weatherPeek;
 if(home){
  v.weatherPeek=null;
  if(v.mode!==home.mode)v.changeView(home.mode,false);
  v.look=home.look;v.tilt=home.tilt;v.refresh=0;return;
 }
 const last={mode:v.mode,look:v.look,tilt:v.tilt,id:b.id};
 v.releaseMark();v.resetInput();
 if(v.mode==='chart')v.changeView('bow',false);
 v.weatherPeek=last;v.look=b.range>0?angle(b.bearing-ship.h):0;
 v.tilt=b.kind==='wind'?.13:.045;v.refresh=0;
}

// A lookout remembers one deliberate detour, including when the skipper
// taps Y to look ahead again. This is UI state, never a waypoint or order.
export function noteWeatherTurn(v){
 const b=v.convoy.cloud,{n,lead}=v;
 if(!b||v.weatherPeek?.id!==b.id||v.drill||n.hold==null||n.anchor!=='up')return;
 const q=cloudCourse(lead,b,n.hold);
 v.weatherPass=!q.across&&(n.mark||n.route)?{id:b.id,mark:n.mark,route:n.route}:null;
}
export function weatherReturn(v){
 const run=v.weatherPass;
 if(!run)return;
 const {n,lead,convoy}=v,b=convoy.cloud;
 if(b?.id!==run.id||b.range<=0||n.mark!==run.mark||n.route!==run.route||n.hold==null||
    n.path.length||n.anchor!=='up'||run.ready&&n.lastFix!==run.fix||cloudCourse(lead,b,n.hold).across){
  v.weatherPass=null;return;
 }
 if(run.ready||v.panel||v.instrument||v.paused||v.photo||n.sight||n.report||n.job||n.approach||
    convoy.bank||convoy.contact||convoy.obstructed||convoy.threat||convoy.forced!=null)return;
 // Do not call the turn from the bow if the tail is still in the rain.
 const aft=-Math.cos(b.bearing-lead.h)*(b.range+b.r);
 if(Math.abs(angle(b.bearing-lead.h))<=110*D||
    n.fleet.some(u=>dist(u,lead)+100>Math.min(aft,b.range)))return;
 const goal=v.goal?.()||n.mark,from=chartOrigin(n);
 if(!goal||goal.kind==='enemy'||dist(from,goal)<900||
    cloudCourse(lead,b,direction(from,goal)).across||!instruments(n,convoy.weather).length)return;
 run.ready=true;run.fix=n.lastFix;
 return (b.kind==='fog'?'雾墙':'雨脚')+'已过船尾　R 校位';
}

export function cloudReport(v){
 const {lead:l,n,convoy}=v,b=convoy.cloud;
 if(!b)return null;
 const run=v.weatherPass?.id===b.id?v.weatherPass:null;
 const watching=!!v.weatherPeek||!!run,storm=b.kind==='wind',sail=l.drive==='sail';
 const course=n.hold??(Math.abs(l.speed)>1?Math.atan2(l.vz,l.vx):l.h);
 const q=cloudCourse(l,b,course);
 if(!watching&&!q.near&&(!q.across||b.range>3890))return null;
 if(q.near){
  const pressed=sail&&l.canvas>.71;
  const risk=n.path.length&&sail?'领航减帆':pressed?'S 收一挡':sail?'半帆以下':'减速';
  return {title:storm?'暴雨过甲板':'雾中航行',kind:b.kind,
   text:storm?risk:'减速 · 留意桅灯',
   detail:storm?'低能见度 · 旗号延迟':'日月遮蔽 · 灯塔可测位'};
 }
 const title=side(q.offset)+' · '+weatherTitle(b);
 if(run?.ready&&!q.across)return {title,kind:b.kind,text:'R 校位',detail:'全队已绕过'};
 const text=!q.across?'从侧面绕过':!watching?'航路穿过'+(storm?'雨区':'雾区'):b.range<500?(storm&&sail?'收帆':'减速'):'绕行方位';
 // Angular estimates deliberately rounded. No world centre, boundary
 // or guaranteed-safe route is ever written into the chart.
 const routes=watching&&b.range>=500&&q.across?[heading(roundCourse(q.left)),heading(roundCourse(q.right))]:null;
 const detail=routes?'左绕约 '+routes[0]+'　右绕约 '+routes[1]:
  !q.across&&watching&&b.range>=500?(n.fleet.length>1?'等待后船通过':'保持间距'):
  (b.range>2900?'远处':b.range>900?'接近中':'近在眼前')+(n.path.length?' · A / D 接手':'');
 return {title,text,detail,routes,kind:b.kind};
}

// Preview only. The harbour copy is never written to a career slot.
export function setDrillWeather(v,kind){
 const {lead:l,n,convoy}=v;
 if(!['bank','rain','fog','clear'].includes(kind))return;
 if(kind==='clear')delete n.exerciseFront;
 else n.exerciseFront={...xy(l,kind==='bank'?4150:410,0,l.h+.22),id:fronts.length-1,r:1850,kind:kind==='fog'?'fog':'wind',stage:kind};
 const field=weatherField(v.c);convoy.cloud=field.bank;convoy.weather=field.zone?.kind||'';
 convoy.forecast=convoy.weatherNotice=null;
 v.paused=true;v.rate=1;v.toggle('');v.changeView('bow');
 if(kind==='bank')scanWeather(v);
 // The left watch card already gives the call. Keep the view of the clouds clear.
}
