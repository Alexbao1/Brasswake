// World X,Z are horizontal. Wind points DOWNWIND. Helm and leeway are
// positive to starboard. These are game polars shared by both simulators.
import {D,PI,angle,clamp,lerp} from '../math.js';

export const NO_GO=33*D;
export const CLOSE_HAUL=51*D;
export const windAngle=(h,wind)=>angle(h-wind-PI);
export function sailFactor(h,wind){
 const a=Math.abs(windAngle(h,wind))/D;
 if(a<=33)return 0;
 if(a<51)return .69*(a-33)/18;
 if(a<85)return lerp(.69,1,(a-51)/34);
 if(a<112)return 1;
 return lerp(1,.78,(a-112)/68);
}
export function sailingAim(desired,wind,side=0){
 const a=windAngle(desired,wind);
 return Math.abs(a)>=CLOSE_HAUL?desired:angle(wind+PI+(side||Math.sign(a)||1)*CLOSE_HAUL);
}
export const driveNames={sail:'纯帆',paddle:'独立明轮',twin:'双轴',screw:'单桨',living:'鳍尾',vector:'全向'};
export const canPivot=drive=>drive==='twin'||drive==='paddle'||drive==='vector';
export const canRigSails=type=>['kite','swift','freight','winch'].includes(type);
export const validRig=v=>v.drivetrain==null||v.drivetrain==='sail'&&canRigSails(v.type);
export function driveOf(v,s={}){
 const fit=v.fit?.[1]||0;
 if(v.drivetrain==='sail'&&canRigSails(v.type)&&(fit===0||fit===3))return 'sail';
 const type=s.frame||v.type;
 if(['dawn','diver','choir','ray','leviathan'].includes(type))return 'living';
 if(['gyro','crab'].includes(type))return 'vector';
 if(type==='swift')return 'paddle';
 if(fit===2||['kite','dock','tug','ark','dredge','skiff'].includes(type))return 'twin';
 return 'screw';
}
const sailBoats={
 swift:['调帆过风','船头与来风夹角小于 51° 时，前帆反推 9 秒。打舵让船头转出迎风区。','轻快的小帆船，转得快。迎着风转弯前，先攒点速度。'],
 kite:['张侧帆','斜风、横风都能用，侧风越足越快。航行中再按 G 收帆，战斗中持续 9 秒，帆力最多提高 24%。','双桅巡航帆船。横风时善于追击，进港前要给收帆留出余地。']
};
export function fitDrive(s,v){
 s.drive=driveOf(v,s);
 if(s.drive!=='sail')return;
 const note=sailBoats[v.type];
 if(note){
  const [action,combat,info]=note;
  s.trait={...s.trait,action,combat};s.info=info;
 }
 if(v.type==='freight')s.role='远洋货帆船';
 if(v.type==='kite')s.role='巡航帆船';
 if(v.type==='winch')s.role='捕鲸帆船';
 if(v.type==='swift')s.role=v.mount===1?'打捞小帆船':'通报帆船';
}
// Slot numbers, costs and the hull's history survive an engine conversion.
// The same ship can return to her original spars in port.
export function driveOption(v,id,base){
 if(v?.drivetrain!=='sail')return base;
 const main=driveNames[driveOf({...v,fit:[0,id]})];
 const pair=[
  ['海港标准帆','纯帆 · 风从正前方来时需要换舷。收尽帆靠余速操舵。'],
  ['双胀蒸汽机','改装'+main+' · 可倒船'+(main==='单桨'?'，停车无舵效':'与差动转向')+' · 航速 +18% · 养护 +34% · 货舱 −10 箱'],
  ['分轴舵机','改装'+main+' · 可倒船与低速差动回转 · 回转率 +34% · 航速 −6%'],
  ['高桅轻帆','纯帆 · 养护费 −32% · 迎风仍须换舷']
 ][id];
 return pair?[...pair,...base.slice(2)]:base;
}
const standard=['倒车','停车','微速','半速','全速'];
export const driveOrders={
 sail:['全收帆','全收帆','一档帆','半帆','满帆'],
 paddle:['反转','停轮','慢转','半速','全速'],
 screw:standard,twin:standard,
 living:['后游','停游','慢游','巡游','疾游'],
 vector:['反推','零推力','微推','半推','全推']
};
export const commandName=(drive,gear)=>(driveOrders[drive]||standard)[clamp(gear+1,0,4)];
// The two keys always change the order one notch. The ship's mechanism
// decides how that request becomes thrust and whether reverse is possible.
const shaftKeys={more:'进一挡',less:'退一挡',stop:'停车',up:'每按一次提高一挡。轮机需要时间提速。',
 down:'每按一次降低一挡。停车后再按一次就会倒车。',neutral:'轮机停车，船还要滑一段。'};
const pivotTip='停车后等船慢下来，按住 A 或 D，两侧反向发力就能原地转向。';
const driveKeys={
 sail:{more:'展帆',less:'收帆',stop:'全收帆',up:'多展一档帆。看好风向，正顶着风，帆再大也没用。',
  down:'收一档帆，船会慢慢滑行。帆船不能倒车。',neutral:'收起所有船帆，留出滑行距离。',rudder:'按住 A 或 D 打舵，松手回正。先让帆吃到风，船动起来才好转向。'},
 paddle:{...shaftKeys,more:'加轮速',less:'减轮速',stop:'停轮',up:'加快明轮转速，两边轮子一起推船。',down:'减慢明轮。停轮后再按一次，轮子反转，船向后退。',neutral:'停下明轮，船还会滑一段。',rudder:'明轮可以分开转。'+pivotTip.replace('停车','停轮')},
 screw:{...shaftKeys,rudder:'按住 A 或 D 打舵，松手回正。单桨船停稳后，先前进或倒车才能转向。'},
 twin:{...shaftKeys,rudder:'左右各有一根桨轴。'+pivotTip},
 living:{more:'加力',less:'收力',stop:'停游',up:'让它更有力地摆尾，一档一档加快。',down:'放慢摆尾。停游后再按一次，胸鳍向后划。',neutral:'让它停下摆尾，靠水流滑行。',rudder:'慢游时也能靠鳍调整方向，停稳了要先游起来。'},
 vector:{more:'加推力',less:'减推力',stop:'停推',up:'向前加一档推力，速度会逐渐跟上。',down:'减一档推力。减到零后再按一次，改为反推。',neutral:'停止前推，仍会滑行。',rudder:'低速时可用左右推力转身。'}
};
export const helmKeys=drive=>driveKeys[drive]||driveKeys.screw;
export function pointOfSail(h,wind){
 const a=Math.abs(windAngle(h,wind))/D;
 return a<=33?'顶风失速':a<51?'帆将失风':a<74?'迎斜风':a<112?'横风':a<155?'顺斜风':'顺风';
}
