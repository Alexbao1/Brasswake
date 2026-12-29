// Each captain can have one entry on each keel. The dossier follows the
// original vessel, never the name, equipment, division or active appointment.
import {captainOf,watchBook} from './captains.js';
import {BONDS} from './bonds.js';

const memories={
 lin:'还记得船尾那圈绳吗？如今我一伸手，就有人把绳头递过来了。',
 kestrel:'摸摸我这镜筒。还记得这道坑吧？边儿都磨圆了。',
 ember:'我那只粮袋里，也有咱们这条船的铜钱了。喏，边上有个豁口。',
 brann:'我还没出声呢，码头那条狗就跟上来了。准是听见我的拖钩响了。',
 aziz:'上回看星星，你在船尾站的地方正好。我连星盘都不用挪。',
 zhu:'听见了吧？我只敲了两下，第三下是底下的人回我的。',
 shi:'听，船板又响了。头一晚我当是有人敲门，起了三趟。',
 indigo:'那只白鸽又回来了。给它搭了个窝，偏要睡在你那边。',
 winter:'孩子们又寄了张图来。你猜哪条是咱们的？最大那条。',
 sable:'有人问我脸上刺的是哪儿。还没等我张嘴，咱们船上已经有人替我答了。',
 kiran:'旗角那一小块红，是我拿旧渡旗补的。隔老远就认得出咱们。',
 tide:'别找印泥了。印早给你盖好了，喏，翻到船名那一页。',
 yan:'那回咱们摸黑进港，岸上的人光听水声就喊对了船名。',
 maeve:'我可摸准它的脾气了。刚打舵像没听见，过一会儿又转得比谁都起劲。',
 luis:'我教徒弟练炮，先在甲板上画道白线，叫他两只脚各踩一头。',
 sue:'这回还没等我开口，大伙儿就自个儿排好队报数了。',
 wu:'我教全船的人打过这个结。一只手就能解，试试？',
 mira:'还记得那晚吗？咱们闪了两下灯，塔上也回了两下。',
 remy:'旗手说我现在认得比他快了。你也听见了吧？',
 fan:'咱们头回交火，我还在等老船上那门炮。靠船尾那门，回回都慢半拍。'
};
export const shipmateLine=key=>memories[key]||'';
export function logService(v,post,log,day,won){
 if(!post?.captain||!captainOf(post.captain).key)return '';
 const key=post.captain;
 v.shipmates??={};
 const s=v.shipmates[key]??={first:day,last:day,trips:0,wins:0,orders:0,links:[]};
 s.last=day;s.trips++;
 if(won)s.wins++;
 if(log?.captain===key){
  s.orders+=log.orders;
  for(const k of log.links)if(!s.links.includes(k))s.links.push(k);
 }
 return ' · '+captainOf(key).name+'掌舵'+(log?.orders?'，回旗 '+log.orders+' 次':'')+(s.trips===3?'，在舰历留下手记':'');
}
export function checkShipmates(c){
 const signed=watchBook(c).names;
 return c.ships.every(v=>{
  if(v.shipmates==null)return true;
  if(typeof v.shipmates!=='object'||Array.isArray(v.shipmates))return false;
  let voyages=0;
  for(const [k,s] of Object.entries(v.shipmates)){
   if(!signed.includes(k)||!s||![s.first,s.last,s.trips,s.wins,s.orders].every(n=>Number.isSafeInteger(n)&&n>=0)||
    s.first<1||s.first<v.commission||s.first>s.last||s.last>c.day||!s.trips||s.wins>s.trips||
    !Array.isArray(s.links)||new Set(s.links).size!==s.links.length||
    !s.links.every(k=>typeof k==='string'&&Object.hasOwn(BONDS,k)))return false;
   voyages+=s.trips;
  }
  return voyages<=v.battles;
 });
}
