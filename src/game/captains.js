import {freightTrips} from './freight.js';
import {STORIES,ELITES} from './captainStories.js';
export {STORIES,ELITES};
// Career assignments use the vessel serial. A battle takes a separate, immutable
// copy so a ship changing station in port cannot rewrite a recorded encounter.
export const TACTICS={
 guard:{name:'贴身护卫',short:'护卫',icon:'shield',desc:'跟随旗舰，截击威胁旗舰的近敌。'},
 strike:{name:'主动截击',short:'截击',icon:'battle',desc:'离队寻找射击机会。追出警戒圈后自行归队。'},
 rear:{name:'后列掩护',short:'后卫',icon:'home',desc:'退到旗舰后方压阵，沿途自卫，不主动追击。'},
 focus:{name:'集火目标',short:'集火',icon:'target',desc:'追击指定敌舰。失去目击或目标瘫痪后恢复常令。'},
 resume:{name:'恢复常令',short:'常令',icon:'flag',desc:'按出港前为每位船长指定的战术行动。'}
};
export const STANDING=['guard','strike','rear'];
// Leash in metres, break-off at a fraction of maximum hull, and response
// in seconds. These are decisions, never bonuses to damage, speed or accuracy.
const list=[
 ['lin','林澄','守望',360,.36,.35,'screen','白鲸湾的救援船长。她总是先看旗舰的下风侧。','打捞完任意一批漂流货物',c=>c.cruise?.collected?.length>0],
 ['kestrel','柯隼','果敢',560,.23,.25,'near','追过三次潮墙的快船手。愿意用一段险航换第一轮炮。','赢得一场海战',c=>c.victories>=1],
 ['ember','阿玛拉','沉着',325,.46,.55,'weak','她从炉港带出过一支没有护航的粮队，记得每条退路。','到过赤炉港',c=>c.visited.includes(1)],
 ['brann','布兰','强袭',620,.28,.65,'near','曾驾驶拖船穿过火线，喜欢一路缠住迎头的对手。','完成一份港口货单',c=>c.ordersDone>=1],
 ['aziz','阿齐兹','测距',420,.39,.45,'arc','为测绘院画过航图，习惯用准星判断谁先露出舷侧。','到过望月台',c=>c.visited.includes(5)],
 ['zhu','朱萤','机敏',465,.41,.15,'arc','在机舱听惯了敲管信号，认旗总比别人早半拍。','工坊完成 3 批加工',c=>c.batches>=3],
 ['shi','石砚','守阵',310,.29,.6,'screen','雾灯角老舵手。只要旗舰还在，队列就不会散。','到过雾灯角并履约一次',c=>c.visited.includes(2)&&c.ordersDone>=1],
 ['indigo','靛羽','猎手',530,.33,.4,'weak','曾追踪走私舰绕过半个群岛。受创的船很难甩掉她。','击败精英 · 雾中截邮队',c=>c.cruise?.won.includes(2)],
 ['winter','伊瑟','护航',395,.43,.2,'screen','长途商路出身。她的旗手与瞭望手从小一起长大。','商队完成 4 趟实货交付',c=>freightTrips(c)>=4],
 ['sable','萨洛','破浪',655,.20,.75,'weak','他曾独自押送俘舰回港。进攻很深，回防也需要更久。','击败精英 · 围灯舰群',c=>c.cruise?.won.includes(4)],
 ['kiran','琦岚','游骑',515,.32,.2,'arc','在甲板上长大的驭帆人，能在两支舰队的缝隙间截火。','击败精英 · 王庭巡弋队',c=>c.cruise?.won.includes(5)],
 ['tide','潮婆','识潮',435,.37,.1,'near','走遍八港的老领航。只凭桅顶旗影就能读懂一封急令。','抵达全部 8 座港口',c=>new Set(c.visited).size>=8]
];
const hands=[
 ['yan','严海','沉稳',365,.37,.42,'screen','在湾里领过十年的引水艇，护航时先看内圈。',0],
 ['maeve','梅芙','乘风',535,.26,.32,'near','熟悉小船的迎风转向，看到机会就会先迎上去。',1],
 ['luis','路易','巧舵',475,.34,.35,'arc','在炮长班历练过，习惯把能立刻射击的敌人排在前面。',2],
 ['sue','苏姨','断后',300,.45,.18,'weak','从前替粮队数过归帆，打散追兵就会归队。',3],
 ['wu','武桥','直率',595,.25,.6,'weak','拖网出身，盯上掉队的目标就肯追到底。',0],
 ['mira','米拉','警戒',435,.28,.4,'screen','灯塔守夜人，熟悉护卫旗舰的船位。',1],
 ['remy','雷米','果断',385,.32,.15,'near','打旗号学徒，反应利落，喜欢近身作战。',2],
 ['fan','范青','掌炮',495,.4,.5,'arc','从老式舷炮舰转业的炮手，善用现成射界。',3]
];
const named=list.map(([key,name,trait,leash,withdraw,reply,preference,bio,need,ready],portrait)=>
 [key,{key,name,trait,leash,withdraw,reply,preference,bio,need,ready,portrait,rare:true,story:STORIES[key]}]);
const ordinary=hands.map(([key,name,trait,leash,withdraw,reply,preference,bio,model],portrait)=>
 [key,{key,name,trait,leash,withdraw,reply,preference,bio,need:'港口可签约',ready:()=>true,model,portrait,rare:false}]);
export const CAPTAINS=Object.fromEntries([...named,...ordinary]);
export const MATE={key:'',name:'随船大副',trait:'稳健',leash:390,withdraw:.37,reply:.85,preference:'near',bio:'没有任命船长时，由该舰大副照常执行任务。'};
export const PREFERENCES={screen:'先拦截靠近旗舰的船',weak:'偏好受创的敌舰',near:'优先近敌',arc:'优先本舰舷炮能指向的目标'};
export const captainOf=key=>Object.hasOwn(CAPTAINS,key)?CAPTAINS[key]:MATE;
export function defaultWatch(c){
 const posts={};
 const pair=c.fleet.length===2&&c.fleet[1]===4&&c.ships?.some(v=>v.id===4&&v.drivetrain==='sail'&&v.mount===1);
 for(const [index,id] of c.fleet.slice(1,3).entries()){
  posts[id]={captain:pair||index?'maeve':'yan',tactic:index?'strike':'guard'};
 }
 return {v:1,manual:false,names:['yan','maeve'],posts,meetings:{}};
}
export const watchBook=c=>c.watch||defaultWatch(c);
export const watchAt=(c,id)=>watchBook(c).posts[id]||{captain:'',tactic:'guard'};
export const rivalAt=(c,id)=>{
 const key=ELITES[id];
 return key&&!watchBook(c).names.includes(key)&&!c.cruise?.won?.includes(id)?captainOf(key):null;
};
export const nextCaptain=c=>Object.values(CAPTAINS).find(p=>p.rare&&!watchBook(c).names.includes(p.key)&&p.ready(c));
export const inPort=c=>!c.cruise?.underway&&!c.battle&&!c.encounter;
export function recruit(c,key,reply){
 if(!inPort(c))return '请靠港后再邀请船长';
 const profile=captainOf(key),book=watchBook(c);
 if(!profile.key||!profile.ready(c))return '尚未满足加入条件';
 if(book.names.includes(key))return '该船长已加入';
 if(profile.rare){
  if(![0,1].includes(reply))return '请在相遇故事中回应船长';
  book.meetings[key]={reply,day:c.day,at:c.at};
 }
 book.names.push(key);c.watch=book;return '';
}
export function setCommand(c,manual){
 if(!inPort(c)||typeof manual!=='boolean')return '靠港后才可更改指挥方式';
 const book=watchBook(c);book.manual=manual;c.watch=book;return '';
}
export function assignCaptain(c,id,captain,tactic,division){
 const book=watchBook(c);
 if(!inPort(c)||!c.fleet.slice(1).includes(id))return '请在港内选择主队僚舰';
 if(captain!==''&&!book.names.includes(captain))return '该船长尚未加入';
 if(!STANDING.includes(tactic)||!Number.isInteger(division)||division<1||division>4)return '请选择有效的常令与分队';
 const v=c.ships.find(q=>q.id===id);
 if(!v)return '该船不在船籍内';
 // Swapping captains preserves each ship's own orders and division.
 const old=watchAt(c,id);
 if(captain)for(const [number,p] of Object.entries(book.posts)){
  if(p.captain===captain&&Number(number)!==id)p.captain=old.captain;
 }
 book.posts[id]={captain,tactic};v.division=division;c.watch=book;
 return '';
}
export function reconcileWatch(c,oldFlag){
 if(!c.watch)return;
 const flag=c.fleet[0],posts=c.watch.posts;
 if(oldFlag!==flag&&c.fleet.includes(oldFlag)&&posts[flag]){
  posts[oldFlag]={...posts[flag]};
 }
 for(const key in posts)if(!c.fleet.slice(1).includes(Number(key)))delete posts[key];
}
export function watchSnapshot(c){
 const book=watchBook(c);
 if(book.manual)return null;
 return {v:1,posts:c.fleet.slice(1).map(serial=>({serial,...watchAt(c,serial)}))};
}
const validPost=p=>p&&typeof p.captain==='string'&&(p.captain===''||Object.hasOwn(CAPTAINS,p.captain))&&STANDING.includes(p.tactic);
const unique=items=>new Set(items).size===items.length;
export function checkWatch(c){
 const b=c.watch;
 if(b==null)return true;
 if(b.v!==1||typeof b.manual!=='boolean'||!Array.isArray(b.names)||b.names.length>list.length+hands.length||
  !b.names.every(k=>typeof k==='string'&&Object.hasOwn(CAPTAINS,k))||!unique(b.names)||
  !b.posts||typeof b.posts!=='object'||Array.isArray(b.posts))return false;
 const owners=[];
 for(const [key,p] of Object.entries(b.posts)){
  const id=Number(key);
  if(String(id)!==key||!c.fleet.slice(1).includes(id)||!validPost(p))return false;
  if(p.captain){if(!b.names.includes(p.captain))return false;owners.push(p.captain)}
 }
 if(b.meetings==null||typeof b.meetings!=='object'||Array.isArray(b.meetings))return false;
 for(const [key,record] of Object.entries(b.meetings)){
  if(!b.names.includes(key)||!captainOf(key).rare||!record||
   ![0,1].includes(record.reply)||!Number.isSafeInteger(record.day)||record.day<1||record.day>c.day||
   !Number.isInteger(record.at)||record.at<0||record.at>7)return false;
 }
 return unique(owners)&&b.names.every(key=>!captainOf(key).rare||Object.hasOwn(b.meetings,key));
}
export function checkWatchSnapshot(spec,c){
 const b=spec.officers;
 if(b==null)return true;
 if(b.v!==1||(!spec.cruise&&!(spec.rules>=11))||!Array.isArray(spec.friends)||!spec.friends.length||spec.friends.length>12||
   !Array.isArray(b.posts)||b.posts.length!==spec.friends.length-1)return false;
 if(c){
  if(watchBook(c).manual||(spec.cruise&&!c.cruise?.underway)||spec.friends.length!==c.fleet.length)return false;
  for(const [i,v] of spec.friends.entries()){
   const original=c.ships.find(x=>x.id===c.fleet[i]);
   if(!original||v?.id!==original.id||v.type!==original.type||v.division!==original.division)return false;
   if(!i)continue;
   const signed=watchAt(c,original.id),post=b.posts[i-1];
   if(post?.captain!==signed.captain||post.tactic!==signed.tactic)return false;
  }
 }
 return b.posts.every((p,i)=>validPost(p)&&p.serial===spec.friends[i+1]?.id&&Number.isSafeInteger(p.serial)&&p.serial>0)&&
  unique(b.posts.map(p=>p.serial))&&unique(b.posts.map(p=>p.captain).filter(Boolean));
}

export function validSignal(args,rule=12,count=12){
 if(args&&Object.hasOwn(args,'ships')){
  const a=args.ships;
  if(rule<12||Object.hasOwn(args,'ship')||Object.hasOwn(args,'division')||
   !Array.isArray(a)||!a.length||a.length>count||!unique(a)||!a.every(id=>Number.isSafeInteger(id)&&id>0&&id<=count))return false;
 }
 if(args?.tactic==='device'&&rule>=12){
  const {ship=0,division=0,target=0}=args;
  return [ship,division,target].every(id=>Number.isSafeInteger(id)&&id>=0)&&division<=4&&ship<=count&&!(ship&&division);
 }
 if(!args||!Object.hasOwn(TACTICS,args.tactic)||typeof args.tactic!=='string')return false;
 const {division=0,ship=0,target=0}=args;
 return [division,ship,target].every(n=>Number.isSafeInteger(n)&&n>=0)&&division<=4&&ship<=12&&!(division&&ship)&&
  (args.tactic==='focus'?target>0:target===0);
}
export function checkSignals({spec,record},battleBound){
 let limit;
 if(!record)return true;
 if(!Array.isArray(record.commands)||!Number.isSafeInteger(record.at)||record.at<0)return false;
 let previous=-1;
 for(const cmd of record.commands){
  if(!cmd||!Number.isSafeInteger(cmd.tick)||cmd.tick<0||cmd.tick<previous||cmd.tick>record.at||
   typeof cmd.key!=='string'||!Array.isArray(cmd.ids))return false;
  previous=cmd.tick;
  if(cmd.key==='ultimate'&&(!(spec.rules>=12)||!cmd.args||!Number.isSafeInteger(cmd.args.target)||
    cmd.args.target<0||cmd.args.target>spec.friends.length+spec.enemies.length||Object.keys(cmd.args).length!==1||
    cmd.ids.length!==1||!Number.isSafeInteger(cmd.ids[0])||cmd.ids[0]<1||cmd.ids[0]>spec.friends.length))return false;
  if(cmd.key==='fire'&&cmd.args&&Object.hasOwn(cmd.args,'point')){
   const p=cmd.args.point;
   if(!(spec.rules>=13)||!p||Array.isArray(p)||Object.keys(cmd.args).length!==1||Object.keys(p).length!==2||
      !Number.isFinite(p.x)||!Number.isFinite(p.z)||cmd.ids.length!==1||!Number.isSafeInteger(cmd.ids[0])||
      cmd.ids[0]<1||cmd.ids[0]>spec.friends.length)return false;
   // An actual approach can extend the boundary for an outlying escort.
   limit??=battleBound?battleBound(spec):spec.bound||Math.max(1120,Math.max(spec.friends.length,spec.enemies.length)*111+520);
   if(!Number.isFinite(limit)||Math.max(Math.abs(p.x),Math.abs(p.z))>limit)return false;
  }
  if(cmd.key==='fire'&&cmd.args&&Object.hasOwn(cmd.args,'trim')&&
   (!(spec.rules>=12)||!Number.isFinite(cmd.args.trim)||Math.abs(cmd.args.trim)>80))return false;
  if(cmd.key==='fleetForm'&&(!(spec.rules>=11)||!spec.officers||spec.friends.length<2||
    !['wake','abreast','wedge'].includes(cmd.args?.form)||Object.keys(cmd.args).length!==1))return false;
  if(spec.officers&&(cmd.key==='form'||cmd.key==='division'||cmd.key!=='retreat'&&
   (cmd.ids.length!==1||!Number.isSafeInteger(cmd.ids[0])||cmd.ids[0]<1||cmd.ids[0]>spec.friends.length)))return false;
 }
 return record.commands.every(cmd=>cmd.key!=='pennant'||!!(spec.officers&&
   Array.isArray(cmd.ids)&&cmd.ids.length===1&&Number.isSafeInteger(cmd.ids[0])&&cmd.ids[0]>0&&cmd.ids[0]<=spec.friends.length&&
   Number.isSafeInteger(cmd.tick)&&cmd.tick>=0&&cmd.tick<=record.at&&validSignal(cmd.args,spec.rules??1,spec.friends.length)&&
   (!cmd.args.ship||cmd.args.ship<=spec.friends.length)&&(!cmd.args.target||
   (cmd.args.tactic==='device'||cmd.args.target>spec.friends.length)&&cmd.args.target<=spec.friends.length+spec.enemies.length)));
}
