import {angle,clamp,D,direction,dist,smooth} from '../../math.js';
import {coastClearance,regionAt,passageAt,regions} from './coasts.js';
import {crossing} from './geometry.js';
import {headmarks,shorePoint,strandlines} from './cliffRelief.js';
import {caches,clear,open,safePoint,within} from '../pilotage.js';
import {fronts,movingFront,poorVisibility,waterWeather} from '../weather.js';
import {watchSky,seaTime} from '../almanac.js';

// Keep the original keys so a captain's old notes retain their dates and text.
const lines={
 sack:'你摸摸，麦袋底下缝了个袖口。谁还怕麦子冻着？',
 rim:'瞧那三道白杠。我爹说，海往下掉过三回。小时候我还信呢。',
 cut:'两面黄旗！底下那架升降梯，落到底也够不着咱。',
 forge:'夜班饭棚的柳婶把麦袋上那截袖口往钩上一挂。嘿，整袋就上去了！她说双黄旗是吊货的，那三道白杠才是旧栈桥。',
 empty:'夜班饭棚的柳婶拿勺子一刮，空桶响得满码头都听得见。下回捎点麦子吧？',
 horn:'轧机一歇，驳子就走。饭棚的柳婶说，她丢的铜管顺着东豁往西北漂了。',
 south:'从海洞里能瞧见天。白杠还绕到这儿来了，谁家栈桥有这么长？',
 east:'好大的船环！底下还挂着半截链子。那会儿，船得停多高啊？',
 copper:'管里塞了张纸！有人困在盐阶。接人的药船从白鲸湾往西北去了。',
 medicine:'药箱底下压着半张工牌。背面刻着「听盐响的认得我」。这字，跟你写的有一拼。',
 rescued:'咱刚亮出工牌，盐工就划艇接人去了。瞧，回来多了个姑娘！',
 home:'我爹说海掉过三回，饭棚的柳婶说是栈桥。咱见的船环只剩半截链子。另半截呢？'
};

// Local metres in the same frame as oldLocks. Project the actual pieces
// mentioned in the line, including each flag and the low platform. Test
// intervening land only up to the wet lip of their own survey edge.
function mark(id,range,face,parts){
 const bank=headmarks.find(s=>s.id===id);
 const samples=parts.map(([u,height,depth])=>({
  height,target:shorePoint(bank,u,-depth),water:shorePoint(bank,u,3)
 }));
 return {bank,range,face,samples};
}
const marks={
 rim:mark('lift',7200,.24,strandlines.map((y,i)=>[i===1?-102:102,y,.57*(y-4)])),
 cut:mark('lift',2850,.46,[[-37,132,11],[23,126,11],[0,47,10]]),
 east:mark('eye',3250,.49,[[-28,121,32.56],[28,121,25.84],[0,91,29.2]]),
 south:mark('window',4800,.66,[[0,95,51],[0,178,60],[-145,100,42],[142,100,42]])
};
// A matching pair on the lift's two outboard brackets. oldLocks builds the
// lanterns from these same local metres. They have no survey or journal key.
const lift=marks.cut.bank;
export const liftLanterns=[-39,39].map(x=>{
 const z=-4.5;
 return {x,height:112.5,z,target:shorePoint(lift,x,z)};
});
export const liftLightRange=5500;
const obscure=w=>poorVisibility(w)||w==='mist'||w==='squall';
const dayOf=c=>c.day??c.cruise.day??1;
const conditions=view=>typeof view==='string'?{weather:view}:view||{};

function between(a,b,q){
 const x=b.x-a.x,z=b.z-a.z;
 const t=clamp(((q.x-a.x)*x+(q.z-a.z)*z)/(x*x+z*z||1));
 return (a.x+x*t-q.x)**2+(a.z+z*t-q.z)**2<=q.r*q.r;
}
function cloudAcross(p,water,cloud){
 if(obscure(cloud?.kind)){
  const offset=Math.abs(angle(direction(p,water)-cloud.bearing));
  if(cloud.range<=0)return true;
  if(cloud.range<dist(p,water)&&offset<=cloud.spread){
   if(!(cloud.r>0))return true;
   const d=cloud.range+cloud.r;
   if(between(p,water,{x:p.x+d*Math.cos(cloud.bearing),z:p.z+d*Math.sin(cloud.bearing),r:cloud.r}))return true;
  }
 }
 return false;
}
function weatherAcross(n,day,p,water,cloud){
 // The front reported by the bridge is the nearest one, not necessarily
 // the one across this sightline. Ignore the strong-current zones.
 if(cloudAcross(p,water,cloud))return true;
 for(const front of fronts){
  const r=front.r+710;
  if(front.x+r<Math.min(p.x,water.x)||front.x-r>Math.max(p.x,water.x)||
     front.z+r<Math.min(p.z,water.z)||front.z-r>Math.max(p.z,water.z))continue;
  const q=movingFront(front,day,n.time);
  if(obscure(q.kind)&&between(p,water,q))return true;
 }
 return false;
}

function inView(p,{target,height},view){
 const heading=view.bearing??p.h;
 if(!(Math.abs(angle(direction(p,target)-heading))<=(view.halfWidth??44*D)))return false;
 if(view.inFrame)return !!view.inFrame(target,height);
 const alt=Math.atan2(height-13,dist(p,target));
 return Math.abs(alt-(view.tilt??0))<=32*D;
}

// Signed solar elevation, in radians. Light the wicks while there is still
// light on the chalk. At dawn the yellow points wash out before full day.
export function liftLightGain(p,sunHeight,weather,cloud){
 if(obscure(weather)||!Number.isFinite(sunHeight)||sunHeight>=9*D)return 0;
 const d=dist(p,lift),out=(p.x-lift.x)*lift.nx+(p.z-lift.z)*lift.nz;
 if(!(d<liftLightRange&&out>.46*d&&out>3))return 0;
 let far=0;
 for(const {target,z} of liftLanterns){
  far=Math.max(far,dist(p,target));
  // Follow the ray to just outside its own wet edge. At lamp height the
  // cliff is recessed by over 60 m, although the waterline is solid.
  const t=(out-3)/(out-z);
  const lip={x:p.x+t*(target.x-p.x),z:p.z+t*(target.z-p.z)};
  if(!clear(p,lip,1)||cloudAcross(p,target,cloud))return 0;
 }
 return smooth((9-sunHeight/D)/5)*smooth((liftLightRange-far)/700);
}
export function liftBeaconVisible(c,look){
 const n=c?.cruise,p=n?.underway&&n.fleet?.[0],view=conditions(look);
 if(!p||!Number.isFinite(n.time)||!Number.isFinite(p.h)||!within(p))return false;
 const sun=watchSky(seaTime(n),p);
 const gain=liftLightGain(p,sun.night?-sun.altitude:sun.altitude,view.weather,view.cloud);
 // A faint glimmer at the edge of the fade is not a readable pair.
 if(gain<.22)return false;
 return liftLanterns.every(lamp=>inView(p,lamp,view)&&!weatherAcross(n,dayOf(c),p,lamp.target));
}

export const coastalKey=key=>Object.hasOwn(marks,key);
export function visibleMark(c,key,look){
 const n=c?.cruise,p=n?.underway&&n.fleet?.[0];
 const mark=coastalKey(key)&&marks[key],view=conditions(look);
 if(!p||!mark||!Number.isFinite(n.time)||!Number.isFinite(p.h)||!within(p)||obscure(view.weather))return false;
 const {bank,range,face,samples}=mark,d=dist(p,bank);
 if(!(d>3&&d<=range)||((p.x-bank.x)*bank.nx+(p.z-bank.z)*bank.nz)<face*d)return false;
 const sun=watchSky(seaTime(n),p);
 if(sun.night||sun.altitude<1.5*D)return false;
 const daylight=.31+.69*smooth((sun.altitude/D-1.5)/11);
 if(!(d<=range*daylight))return false;
 for(const sample of samples){
  if(!inView(p,sample,view)||!clear(p,sample.water,1)||weatherAcross(n,dayOf(c),p,sample.water,view.cloud))return false;
 }
 return true;
}

// The player can open one hold at a time. A partly lifted cache is
// already aboard, even though the remainder is still marked as flotsam.
function event(c,view){
 const n=c.cruise,b=n.coastBook||{};
 const got=i=>n.collected?.includes(i)||n.cacheRest?.[i]>0&&n.cacheRest[i]<caches[i].n;
 const fresh=(k,yes)=>yes&&!b[k]?k:null;
 if(!n.underway)return fresh('rescued',c.at===2&&b.copper&&b.medicine)||
  fresh('forge',c.at===1&&(got(0)||n.receipt||c.cargo?.grain?.q))||
  fresh('empty',c.at===1&&!b.forge)||fresh('horn',c.at===1&&b.forge)||
  fresh('home',c.at===0&&b.forge&&b.south&&b.east);
 if(!n.fleet?.[0])return null;
 // Older crews may already have handed over the sacks at the furnace.
 // Don't wonder aloud about a sleeve after its owner showed us the hook.
 const cargo=fresh('sack',!b.forge&&got(0))||fresh('copper',got(5))||fresh('medicine',got(1));
 if(cargo)return cargo;
 return Object.keys(marks).find(k=>!b[k]&&visibleMark(c,k,view));
}
export function recordCrossing(c,view){
 const n=c?.cruise;
 if(!n||n.exerciseFront||n.practiceShift!=null)return '';
 const k=event(c,view);
 if(!k)return '';
 const book=n.coastBook??={};
 book[k]=true;book.last=k;
 if(k==='forge'&&book.empty)
  return '饭棚的柳婶笑了，这回有麦子了！她把袋上那截袖口往钩上一挂，整袋就上去了。她说双黄旗是吊货的，那三道白杠才是旧栈桥。';
 if(k==='cut'&&n.passage&&!n.passage.port&&book.sack&&!book.forge)
  return '两面黄旗！我还当到了呢。你瞧那架升降梯，落到底也够不着咱。';
 if(k==='south'&&!book.forge)return book.rim?
  '海洞那头是天！怪了，这边没屋没船的，三道白杠倒是跟过来了。':
  '嘿，海洞里漏了块天。洞口那三道白杠，你数数，最上头那道得有多高？';
 if(k==='copper'&&book.medicine)return '管里塞了张纸！有人困在盐阶。你看这签的名，跟咱捞的工牌对上了！';
 if(k==='medicine'&&book.copper)return '快把铜管里那张纸给我。药箱底下这半张工牌，刻的是同一个名字！';
 return lines[k];
}

const profileOf={盐阶:2,镜台:5,鲸梳:7,铁棘:4,根河:3,花汊:3,根须:3,鳐床:6,舟市:6,雨脚:6};
export function shoreReport(c,look){
 const n=c?.cruise;
 if(!n)return '';
 if(!n.underway){
  const r=regions[c.at];
  return r.work+'。'+r.ship+'。';
 }
 const p=n.fleet?.[0];
 if(!p)return '';
 const view=conditions(look);
 const w=view.weather||waterWeather(p,n.time,dayOf(c),n.exerciseFront).zone?.kind;
 if(obscure(w))return w==='fog'||w==='mist'?'雾咬住船头了。连浪尖都得等到跟前才看清。':'雨打得睁不开眼，听得见浪，瞧不见岸。';
 const sun=watchSky(seaTime(n),p);
 if(sun.night||sun.altitude<1.5*D)return '天色太暗，崖上那些细处都看不清了。';
 const b=n.coastBook||{},tide=passageAt(p,sun.clock,w,b.forge);
 const r=regionAt(p),detail=[r.cloud+'。'];
 // A regional description is not a sighting. Do not leak the white beds
 // into the journal merely by crossing a region boundary in poor light.
 const seen=['cut','rim','east','south'].find(k=>b[k]&&visibleMark(c,k,view));
 if(seen)detail.push(({rim:'三道白杠沿着崖腰走。',cut:'旧梯上的黄旗还在飘。',east:'断链垂在船环底下。',south:'海洞那头漏进一线天光。'})[seen]);
 else if(r.id>1){
  // A ship south of the arch is already in the water of the ray banks,
  // but the cliff ahead is still porcelain. Only describe matching land.
  const h=view.bearing??p.h;
  const q={x:p.x+4200*Math.cos(h),z:p.z+4200*Math.sin(h)};
  const bank=Number.isFinite(h)&&crossing(p,q,1);
  if(bank&&profileOf[bank.name]===r.id&&!weatherAcross(n,dayOf(c),p,q,view.cloud))detail.push(r.profile+'。');
 }
 if(tide.warning)detail.push(tide.warning==='旗尾垂向内海'&&seen!=='cut'?'白沫顺着崖脚往里走。':tide.warning+'。');
 if(tide.hint)detail.push(tide.hint);
 return detail.join('');
}

// Keep measured ink, dead-reckoning error, hull ids, appointments and cargo.
// A v1 formation is rescaled by launchFleet before these metres are meaningful.
export function restoreCrossing(c){
 const n=c?.cruise;
 if(n?.v!==2||!n.underway||!Array.isArray(n.fleet)||!n.fleet.length||!n.fleet.every(within))return false;
 const lead=n.fleet[0];
 const stranded=n.fleet.some(p=>coastClearance(p)<75);
 if(!stranded&&!n.path?.some((q,i)=>crossing(i?n.path[i-1]:lead,q,45)))return false;
 if(stranded){
  const placed=[];
  for(const p of n.fleet){
   const shift=placed.length?{x:p.x+placed[0].x-lead.x,z:p.z+placed[0].z-lead.z}:p;
   const q=safePoint(shift,125);
   const fits=v=>within(v)&&open(v,100)&&placed.every(a=>Math.hypot(a.x-v.x,a.z-v.z)>210);
   let v=q;
   for(let j=0;!fits(v)&&j<240;j++){
    const r=230*(1+Math.floor(j/20)),a=Math.PI*j/10;
    v={x:q.x+Math.cos(a)*r,z:q.z+Math.sin(a)*r};
   }
   if(!fits(v))return false;
   placed.push(v);
  }
  if(n.plot){
   n.plot.x+=placed[0].x-lead.x;n.plot.z+=placed[0].z-lead.z;
  }
  n.fleet.forEach((p,i)=>{
   Object.assign(p,placed[i],{speed:0,shaft:0,vx:0,vz:0,sway:0,gear:0,anchored:true});
   // Never resume a differential thrust, pull or reversing order issued
   // before the move. Do not add twin-shaft fields to a single-screw ship.
   for(const k of ['portShaft','starboardShaft','warp','warpSpeed','leeway','wheel','rudder',
    'canvas','trim','pivot','transverse','giveWay','backUntil'])if(p[k]!=null)p[k]=0;
  });
  Object.assign(n,{anchor:'down',chain:0,gear:0,job:null,approach:null,split:null,wake:[],lines:false,
   navigation:null,sight:0,backing:0,tack:0});
  delete n.sightingLight;delete n.cruiseMark;
 }
 Object.assign(n,{path:[],going:'',hold:null});
 return true;
}
