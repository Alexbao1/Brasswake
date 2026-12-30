import {fitDrive} from './propulsion.js';
import {fitTool} from './instruments.js';
import {installReel} from './auxiliary.js';
import {applyKeel} from './keel.js';
import {applyOrigin} from './shipOrigins.js';
import {installBatteries} from './battery.js';
import { EXTRA, TRAITS } from './registry.js';
import {indexSource} from './origins.js';
import {installPack} from './shipbook.js';
import {fleetPacks} from './packs/manifest.js';
import { clamp, lerp } from '../math.js';

// Length and beam are in metres. Each broadside has its own crew and reload.
// angles are measured either side of the broadside normal.
const designs = [
 // key, class, role, first hull, length, beam, freeboard, hull, armour, speed, rudder °/s,
 // guns, bore, arc, range, reload, cargo, upkeep/day, price, ingots, cores, prestige, description
 ['swift','雨燕','高速通报舰','追风',47,8.2,3.6,290,23,16.6,9.8,4,9,39,330,6.3,28,14,2400,3,0,0,'装有折叠明轮的浅吃水小舰。能钻入敌舰首尾盲区，凭宽炮门边转向边开火。'],
 ['freight','驮鲸','远洋货轮','满仓',66,13.9,4.8,460,27,9.8,4.3,3,10,30,285,8,132,17,3200,5,0,0,'两座低篷护住舱口，货物收在舱里。吃水深，转向慢，护航时应留在战列背面。'],
 ['kite','鸢尾','巡航舰','青鸟',64,11.5,4.7,510,36,13.5,6.3,7,13,34,415,8.1,49,22,4600,8,1,0,'一列速射炮，两套可独立工作的帆汽机。适合率领分队绕至敌阵下风一侧。'],
 ['bastion','石楠','装甲护卫舰','磐石',68,15.8,4.1,680,59,9.7,4.9,6,19,26,348,10,35,28,6500,12,1,2,'低干舷和厚水线带能撑过密集炮火。铸铁冲角可以在船首正对敌舷时撞开一道缺口。'],
 ['heron','苍鹭','长炮巡洋舰','长夜',75,11.6,5.2,545,34,13.1,5.8,6,17,22,605,10.9,37,29,7900,12,2,3,'细长船体承托线膛长炮。最远的平射距离，射界狭窄，需提前将舰身横过来。'],
 ['clipper','信风','武装快帆船','南归',71,11.8,4.9,420,26,15.3,6.8,5,12,32,367,7.5,97,19,7300,10,2,3,'三桅大帆与小型蒸汽机，顺风时能甩掉绝大多数军舰。适合运载时令货和抢先交付。'],
 ['crown','王冠','二等战列舰','破晓',84,16.4,6.4,880,52,10.4,4.1,12,18,29,448,10.6,56,39,11600,18,3,5,'两层舷炮甲板，独立装填。穿过纵列时可先后向左右两舷倾泻炮火。'],
 ['manta','蝠鲼','浅水重炮舰','荒雷',60,16.5,3.7,650,55,10.8,5.2,4,34,18,485,13.7,27,34,10200,16,3,6,'四门短身重炮和一对限位舰艏炮。以船首切入、再压舵送出第二轮重击。'],
 ['ark','迁城','工坊母舰','流萤',88,18.2,6,835,44,9.7,3.9,6,15,35,370,9,195,32,13500,19,3,7,'移动的船台与起重机。随队时为整支舰队提供海上抢修工位，每场可多抢修一次。'],
 ['dawn','白昼','领航战列舰','白昼',90,16,6.6,940,55,11.8,4.7,14,18,30,474,10.8,68,46,16800,23,4,9,'失踪多年的领航舰。装有特制的发条信号机和两排炮窗，能以航速跟上巡洋舰。'],
 ['regent','执政官','一等战列舰','海门',104,20.2,7.8,1290,69,8.9,3.1,18,22,25,493,13.6,50,65,22500,34,6,12,'三层装甲炮廊，三座锅炉，转向极慢。需要僚舰封住脆弱的舰尾。'],
 ['vigil','守夜人','隐航巡洋舰','无眠',72,12.5,4.6,625,42,15.7,7.4,8,16,33,437,8.3,38,33,14900,19,4,8,'烟道藏在船尾，置有快开烟幕阀。烟幕弹储量是普通军舰的两倍。']
];
export const HULLS=Object.fromEntries(designs.concat(EXTRA).map(([key,name,role,first,length,beam,deck,hp,armor,speed,turn,guns,bore,arc,range,reload,cargo,wage,price,steel,core,rank,info],index)=>
[key,{key,frame:key,volume:'tide',name,role,first,length,beam,deck,hp,armor,speed,turn,guns,bore,arc,range,reload,cargo,wage,price,steel,core,rank,info:info||TRAITS[key].combat,index,trait:TRAITS[key],
   rows:['regent','citadel'].includes(key)?3:['dawn','crown','clock','leviathan'].includes(key)?2:1,
   bow:key==='manta'?2:0, ram:['bastion','auger','leviathan','tug'].includes(key), sail:({swift:.35,freight:.26,kite:.41,bastion:.13,heron:.38,clipper:.70,crown:.33,manta:.12,ark:.16,dawn:.42,regent:.29,vigil:.38,cyclone:.65,weaver:.47,ray:.62,revel:.49})[key]??.19
}]));
export const TYPES=Object.keys(HULLS);
for(const k of TYPES)indexSource(k);
export const registerFleetPack=pack=>installPack(pack,HULLS,TYPES);
for(const pack of fleetPacks)registerFleetPack(pack);
export const PAINTS=[
  {name:'夜海金线',hull:0x233c4c,trim:0x246778,stripe:0xe6cb92,canvas:0xf1e0b8,flag:0x09888c,accent:0xdba459},
  {name:'朱砂黑铁',hull:0x302f36,trim:0x923529,stripe:0xe6b777,canvas:0xdab189,flag:0xbb3d30,accent:0xd0934a},
  {name:'象牙与蓝',hull:0xdcd6b7,trim:0x34567d,stripe:0x314d6d,canvas:0xfff6db,flag:0x233d96,accent:0xc68532},
  {name:'深林铜绿',hull:0x21473d,trim:0x508273,stripe:0xdbb979,canvas:0xb4d1c1,flag:0x41926b,accent:0xd4933d},
  {name:'暮光玫瑰',hull:0x392c48,trim:0x873753,stripe:0xe8ad90,canvas:0xd99a84,flag:0xbb405c,accent:0xffb767},
  {name:'不熄之金',hull:0x181f29,trim:0x895120,stripe:0xffd889,canvas:0x43505a,flag:0xf1992c,accent:0xffc45c}
];
export const SLOTS=['battery','engine','hull','special'];
export const SLOT_NAMES=['炮组','动力','船体','舾装'];
// Alternatives are installed once and may be swapped at no charge while in port.
export const FITS={
 battery:[
 ['银杏 · 制式舷炮','铰盖与橡木滑床，射程与装填均衡。',0,0,0],
 ['白鹤 · 长管线膛炮','射程 +28% · 初速更快 · 射界收窄 7° · 装填慢 14%',1300,3,1],
 ['红莲 · 短膛重炮','单发威力 +32% · 射界拓宽 8° · 射程 −26%',1200,3,0],
 ['潮汐 · 液压速射炮','装填用时 −24% · 轻弹威力 −12% · 每舷占 4 箱',2000,4,1]],
 engine:[
 ['往复式汽机','标准锅炉与帆装。',0,0,0],
 ['双胀蒸汽机','航速 +18% · 耗煤与养护费增加 · 货舱 −10 箱',1450,3,1],
 ['分轴舵机','回转率 +34% · 低速可转向 · 航速 −6%',1100,2,1],
 ['高桅省煤帆','航行养护费 −32% · 更依赖风向 · 逆风吃亏',920,2,0]],
 hull:[
 ['铆接复合板','标准装甲与舱壁。',0,0,0],
 ['夹层铁甲带','舷甲 +18 点 · 航速 −11% · 转向慢 9%',1250,5,0],
 ['加长货舱','货舱 +42%（至少多 25 箱）· 舷甲 −8 点',1000,3,0],
 ['水密横舱壁','耐久 +22% · 纵向贯穿受阻 · 货舱 −12 箱',1520,4,1]],
 special:[
 ['标准艇架','配备一组抢修艇和烟幕罐。',0,0,0],
 ['工兵舱','战时额外一次抢修 · 港内修理费 −35%',1050,2,1],
 ['浓烟发生器','烟幕储量 +2 · 可遮断双方瞄准线',880,2,0],
 ['装甲撞角','安装破甲撞角 · 撞击时保护舰首 · 航速 −4%',1320,4,0]]
};
export function stats(v){
 const s={...HULLS[v.type]}, [gun,motor,body,tool]=v.fit||[];
 applyOrigin(s,v.faction);
 applyKeel(s,v);
 installBatteries(s,gun,v.starFit);
 if(motor===1){s.speed*=1.18;s.wage*=1.34;s.cargo-=10}
 if(motor===2){s.turn*=1.34;s.speed*=.94;s.split=true}
 if(motor===3){s.wage*=.68;s.sail=clamp(s.sail+.25,0,.85)}
 if(body===1){s.armor+=18;s.speed*=.89;s.turn*=.91}
 if(body===2){s.cargo+=Math.max(25,s.cargo*.42);s.armor-=8}
 if(body===3){s.hp*=1.22;s.bulkhead=true;s.cargo-=12}
 if(tool===3){s.ram=true;s.reinforced=true;s.speed*=.96}
 s.smokes=(s.trait.device==='vigil'?2:1)+(tool===2?2:0);
 s.kits=tool===1?2:1;
 fitDrive(s,v);fitTool(s,v);installReel(s,v);
 // Apply the physical fittings in a stable order. Moving one along the rail
 // must not change the result, or let the external floats house a deck reel.
 const r=v.relics;
 if(Array.isArray(r)&&r.length){
  if(r.includes('echo'))s.sail+=Math.min(.12,Math.max(0,.94-s.sail));
  if(r.includes('wheel')){s.split=true;s.turn+=.35;s.speed*=.93}
  if(r.includes('locker')){s.cargo=Math.max(6,s.cargo)+10;s.turn*=.88}
  if(r.includes('launch')){s.kits++;s.armor-=5}
  if(r.includes('still')){s.wage*=.78;s.speed*=.94}
  if(r.includes('lamp')){s.smokes++;s.wage+=3}
  if(r.includes('scale')){s.bulkhead=true;s.armor+=5;s.turn*=.91}
  if(r.includes('dial')){
   for(const bank of s.starboard?[s,s.starboard]:[s]){bank.arc+=5;bank.reload*=1.09}
  }
 }
 s.cargo=Math.max(6,Math.round(s.cargo));s.wage=Math.round(s.wage);
 s.range=Math.round(s.range);s.hp=Math.round(s.hp);
 return s;
}
export function vessel(type,id,name,paint=TRAITS[type].paint){
 return {id,type,name:name||HULLS[type].first,paint,skin:0,mount:0,mounts:1,work:'',tools:[],plans:[null,null,null],fit:[0,0,0,0],owned:[1,1,1,1],health:1,days:0,commission:1,
    division:1,battles:0,kills:0,dmg:0,profit:0,miles:0,awards:[],history:[]};
}

export {gunMounts as gunLayout} from './structure.js';
