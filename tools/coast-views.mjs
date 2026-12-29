// Build ordinary, checksummed career saves for the isolated Windows diagnostic.
// No insertions in the renderer or public console. Each approach uses real water.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {newCampaign,engagePatrol,startCareer,moor,sortie} from '../src/game/campaign.js';
import {reconcileWatch} from '../src/game/captains.js';
import {range as paceRange} from './pace-study.mjs';
import {addShip} from '../src/game/company.js';
import {Convoy,drive,berths,sailTo,launchFleet} from '../src/game/voyage.js';
import {globalPoint,shores,islets} from '../src/game/archipelago.js';
import {open,targetOf,radius,raiders,patrolPose} from '../src/game/pilotage.js';
import {acknowledge} from '../src/game/lookout.js';
import {mealSite} from '../src/game/mealSite.js';
import {headmarks} from '../src/game/world/cliffRelief.js';
import {liftBeaconVisible,visibleMark} from '../src/game/world/story.js';
import {recordBargeTip} from '../src/game/coastJournal.js';
import {keepDepartureTip} from '../src/game/bargeRumour.js';
import {beginSight,fixShip} from '../src/game/reckoning.js';
import {serialized,parseArchive} from '../src/ui/archive.js';
import {D,angle,xy,dist} from '../src/math.js';
import {weatherField,movingFront,fronts} from '../src/game/weather.js';

const cases=[];
const filter=process.argv.slice(3);
function view(name,at,x,z,h,mode='bow',time=750,type=null){
 const c=newCampaign({lead:'swift',founder:{},openingLetter:true});
 if(type||name==='port-tower'){
  addShip(c,type||'citadel','操船实测',{join:false});
  c.fleet[0]=c.ships.at(-1).id;
 }
 if(at!==0){c.at=at;c.visited.push(at)}
 const convoy=new Convoy(c),{n,lead}=convoy;
 Object.assign(n,{time,guide:false,anchor:'down',gear:0,lines:false});
 if(mode==='port'){
  n.underway=false;
 }else{
  n.viewMode=mode;
  Object.assign(lead,{x,z,h:angle(h)});
  if(!open(lead,14))throw Error('船底净空不足 '+name);
  const wing=n.fleet[1];
  const q=[-112,-140,120,146,166,92,-92,70,-70,180].map(a=>xy(lead,135,0,h+a*D)).find(p=>open(p,27));
  if(!q)throw Error('僚舰无安全位置 '+name);
  Object.assign(wing,q,{h:lead.h});
  if(weatherField(c).zone&&!name.startsWith('squall-'))throw Error('复拍点此刻有雨雾 '+name);
  if(name.startsWith('squall-')&&weatherField(c).pressure<.9)throw Error('未进入暴雨中心');
 }
 if(['flying-fish','dolphins','whale-blow','whale-tail'].includes(name)){
  n.respite=Object.fromEntries(raiders.map(p=>[p.id,c.day+1]));
 }
 fixShip(n);
 if(name==='squall-run'){
  Object.assign(n,{anchor:'up',gear:3,cleared:true});
  for(const u of n.fleet)Object.assign(u,{speed:13,gear:3,canvas:1,anchored:false,shaft:13,vx:13*Math.cos(h),vz:13*Math.sin(h)});
 }
 if(name==='logbook'){
  Object.assign(n,{anchor:'up',gear:3,hold:h});
  for(const ship of n.fleet)Object.assign(ship,{speed:6,canvas:1,anchored:false,gear:3,shaft:6});
 }
 if(name.startsWith('berth-')){
  const side=name==='berth-left'?-1:1;
  Object.assign(n,{anchor:'up',gear:1,route:'p0',approach:{port:0,side,stage:'helm',time:time-5}});
  Object.assign(n.fleet[1],convoy.station(1));
  for(const u of n.fleet)Object.assign(u,{speed:4,canvas:.35,gear:1,shaft:4,anchored:false});
 }
 if(type&&name!=='squall-run'){
  const moving=lead.drive==='living';
  const speed=moving?convoy.info[0].speed*.68:0;
  Object.assign(n,{anchor:'up',gear:moving?2:0});
  Object.assign(lead,{speed,shaft:speed,gear:n.gear,anchored:false});
  Object.assign(n.fleet[1],convoy.station(1),{anchored:false,speed,shaft:speed});
 }
 if(name==='barge-tip'){
  Object.assign(n,{anchor:'up',gear:1,legMiles:420});
  for(const ship of n.fleet)Object.assign(ship,{speed:3,gear:1,canvas:.3,anchored:false});
 }
 if(name==='barge-approach'){
  Object.assign(n,{anchor:'up',legMiles:42000,gear:2,hold:h});
  for(const ship of n.fleet)Object.assign(ship,{speed:6,gear:2,canvas:.68,anchored:false});
  (n.mess??={}).tip=true;
  if(!recordBargeTip(c))throw Error('没有上岸时听到的西口口信');
 }
 if(name.startsWith('lift-')){
  const view={bearing:h,weather:weatherField(c).zone?.kind||'',cloud:weatherField(c).bank};
  if(visibleMark(c,'cut',view)||!liftBeaconVisible(c,view))throw Error('复拍点应只辨得出灯，不能看清旧梯 '+name);
 }
 if(name==='offing'){
  // A sample of an older unclosed log for the manual ruler diagnostic.
  Object.assign(n.plot,{x:x+535,z:z-365,fixX:x-8200,fixZ:z+7000,afloat:1140,miles:12300,at:time-1140});
  n.lastFix={at:n.plot.at,kind:'sun',precision:90,error:165,bearing:1.25};
  n.hold=h;
 }
 const data=serialized(c);
 parseArchive(data);
 cases.push({name,data});
}
if(filter.includes('flying-fish'))view('flying-fish',0,535,237,0,'bow',74.5);
if(filter.includes('dolphins'))view('dolphins',0,1864,93,0,'bow',313.73);
if(filter.includes('whale-blow'))view('whale-blow',0,5186,-2117,0,'bow',854.0);
if(filter.includes('whale-tail'))view('whale-tail',0,5271,-2105,1.45,'bow',867.4);
for(const name of filter.filter(k=>['squall-dawn','seat-dawn','squall-kite','squall-run'].includes(k))){
 const time=780,front=movingFront(name==='squall-run'?fronts[11]:fronts.find(q=>q.outer),1,time),storm=name.startsWith('squall-');
 view(name,0,storm?front.x:-57000,storm?front.z:-77555,.06,'chart',time,name.endsWith('dawn')?'dawn':'kite');
}
for(const [d,x,z] of [[2650,52552,-33643],[1720,53335,-34145],[1370,53630,-34333],[980,53959,-34544]])
 if(filter.includes('light-'+d))view('light-'+d,0,x,z,-.56945,'bow',425);
view('chart',0,0,0,2*D,'chart',0);
view('outbound',0,0,0,2*D,'bow',0);
view('offing',0,-57000,-77555,13*D,'chart',1850);
view('logbook',0,-57000,-77555,.06,'bow',440);
for(const side of [-1,1]){
 const land=shores[0],p=globalPoint(land,side*62,land.r+61);
 view('berth-'+(side<0?'left':'right'),0,p.x,p.z,land.yaw+(side<0?-5:185)*D,'chart',750);
}
for(const [plant,type] of Object.entries({living:'ray',screw:'freight',twin:'kite',paddle:'swift',vector:'gyro'})){
 view('drive-'+plant,0,-57000,-77555,.06,'pilot',440,type);
}
for(const [id,x,z,bearing] of [
 ['west',21440,-12459,162],['far-west',23620,-14900,210],['east',97107,-6280,248],
 ['near-west',21520,-12008,162],['near-east',96650,-6170,248],
 ['south',51556,25162,7],['foundry',54580,-35300,86]
])view(id,id==='foundry'?1:0,x,z,(bearing-90)*D);
for(const [id,i,x,z,a] of [['wharf',0,-24,144,7],['crane',0,91,102,-17],['hillside',0,-268,209,4],['far-wharf',5,51,214,-16]]){
 const l=shores[i],p=globalPoint(l,x,l.r+z);
 view(id,i,p.x,p.z,l.yaw+(a-90)*D);
}
const rock=islets[3];
view('reef',0,rock.x-68,rock.z+rock.r+115,-71*D);
for(const land of shores)view('port-'+land.port,land.port,0,0,0,'port',1125);
view('port-crew',0,0,0,0,'port',1125);
view('port-turn',0,0,0,0,'port',1125);
view('port-tower',0,0,0,0,'port',1125);
// Fixed controls for the final east-bank profile and the first view
// of the cut from the return passage, before starting the moving trial.
if(filter.includes('ridge-east'))view('ridge-east',0,96650,-6170,166*D);
if(filter.includes('ridge-barge')){
 const h=-104*D,q=xy(mealSite,-1690,0,h);
 view('ridge-barge',1,q.x,q.z,h,'bow',1125);
}
for(const [id,d,t]of [['lift-dusk',2200,3755],['lift-night',1800,5300],['lift-far',4500,8100]]){
 if(!filter.includes(id))continue;
 const h=45*D,q=xy(headmarks.find(p=>p.id==='lift'),-d,0,h);
 view(id,1,q.x,q.z,h,'bow',t);
}
if(filter.includes('barge-approach')){
 // Start out of sight. Let the fleet sail into range in the desktop build.
 const h=-104*D,q=xy(mealSite,-1690,0,h);
 view('barge-approach',1,q.x,q.z,h,'bow',1125);
}
if(filter.includes('barge-local')){
  const {priorSight}=await import('../qa/Windows-1.5/sea-session.mjs');
 // Carry an actual surveyed passage and a rounded officer's fix into the
 // chart. A fresh empty page at the gate cannot reveal overlap with ink.
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 Object.assign(c,{day:4,at:1,visited:[0,1]});
 const v=new Convoy(c),{n}=v;
 n.viewMode='chart';n.guide=false;
 if(!sailTo(n,berths[0]))throw Error('回湾路线无效');
 n.route='p0';
 let asked=false;
 while(n.time<3645){
  if(n.report||v.forced!=null||n.impacts)throw Error('回湾途中遇险');
  v.advance(.25,1);
  v.foundRoad=v.observed=false;v.hail=v.forecast=v.discovery=v.weatherNotice=null;
  keepDepartureTip(c);
  if(n.time>1700&&n.time<3300&&(n.sights?.count||0)<3&&n.time-(n.sights?.at||0)>=45)priorSight(v);
  if(!asked&&n.time>3340){
   const why=beginSight(v);
   if(why)throw Error('饭驳回程观测未开始 '+why);
   asked=true;
  }
 }
 if(!n.coastBook?.bargeTip||!(n.lastFix?.at>3340)||v.contact||v.threat)throw Error('回湾途中未记下草图、未完成测位或遭遇敌船');
 const data=serialized(c);parseArchive(data);
 cases.push({name:'barge-local',data});
}
if(filter.includes('barge')){
 const x=18700,z=-21600;
 view('barge',1,x,z,Math.atan2(mealSite.z-z,mealSite.x-x),'chart',1125);
}
if(filter.includes('barge-side')){
 const {x,z}=xy(mealSite,0,59,mealSite.h);
 view('barge-side',1,x,z,mealSite.h,'chart',1125);
}
if(filter.includes('barge-tip')){
 const h=147*D,p=xy(berths[1],420,0,h);
 view('barge-tip',1,p.x,p.z,h,'chart',1125);
}
if(filter.includes('watch-fire')){
 const c=startCareer({lead:'kite',seed:47}),v=new Convoy(c),n=v.n;
 // Outside compulsory contact, near enough for a real starboard order.
 const p=patrolPose(targetOf(c,'e0'),1);
 Object.assign(v.lead,{x:p.x-280,z:p.z,h:-Math.PI/2,anchored:false});
 Object.assign(n,{gear:0,anchor:'up',chain:0,guide:false,viewMode:'pilot'});
 n.seen[0]=n.time;c.firstRun.lesson='skip';fixShip(n);
 const data=serialized(c);parseArchive(data);
 cases.push({name:'watch-fire',data});
}
for(const name of filter.filter(s=>/^impact-(adrift|keel|roll|victory|defeat)$/.test(s))){
 const {impactSample}=await import('../qa/b15/impact-sample.mjs');
 const data=serialized(impactSample(name.slice(7)));parseArchive(data);
 cases.push({name,data});
}
if(filter.includes('impact-crash')){
 const {crashSample}=await import('../qa/b15/crash-sample.mjs');
 const data=serialized(crashSample());parseArchive(data);
 cases.push({name:'impact-crash',data});
}
for(const name of filter.filter(s=>/^guns-(fire|hit|burn|splash|strike)$/.test(s))){
 const {gunnerySample}=await import('../qa/b15/gunnery-sample.mjs');
 const data=serialized(gunnerySample(name.slice(5)));parseArchive(data);
 cases.push({name,data});
}
if(filter.includes('battle-navigation')){
 const {crashSample}=await import('../qa/b15/crash-sample.mjs');
 const data=serialized(crashSample(175));parseArchive(data);
 cases.push({name:'battle-navigation',data});
}
if(filter.includes('battle-repair')){
 const {repairSample}=await import('../qa/b15/repair-sample.mjs');
 const data=serialized(repairSample());parseArchive(data);
 cases.push({name:'battle-repair',data});
}
if(filter.includes('battle-cadence')){
 // The same untouched career battle is reloaded for each trial. Never
 // borrow a user save or change the simulation to force a quick result.
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 const v=new Convoy(c),{n,lead}=v;
 const target=targetOf(c,'e0');
 if(!sailTo(n,target))throw Error('无法准备战斗样本');
 while(n.time<640&&v.forced==null&&dist(lead,targetOf(c,'e0'))>radius(target)){
  v.step(.45);
  if(n.report)acknowledge(n);
 }
 const err=engagePatrol(c,0,true);
 if(err)throw Error(err);
 const data=serialized(c);parseArchive(data);
 cases.push({name:'battle-cadence',data});
}
// Use real settlement and story state at each berth. Only the sea passage
// between anchorages is omitted in these UI fixtures.
for(const [name,legs] of [['port-memory',0],['port-sail',1],['port-steam',2],['port-offshore',3]]){
 if(!filter.includes(name))continue;
 const pack=legs<=1?JSON.parse(await readFile(new URL('../src/story/lowtide.json',import.meta.url),'utf8')):null;
 const c=startCareer({seed:6,pack});
 for(const id of legs?[1,2,1].slice(0,legs):[0]){
  const n=launchFleet(c),{x,z}=berths[id];
  Object.assign(n.fleet[0],{x,z});
  const error=moor(c,id);
  if(error||c.encounter)throw Error(error||'码头复拍点意外遇敌');
 }
 if(c.trips!==legs||legs!==0&&!c.seen.gyro)throw Error('靠港数或目击不符');
 const data=serialized(c);parseArchive(data,pack||undefined);
 cases.push({name,data});
}
for(const name of ['port-local','port-legacy'])if(filter.includes(name)){
 // Same boat, day, port and cash. The second character knew the old
 // shipping directory before paper-chart discovery was introduced.
 const make=name==='port-local'?startCareer:newCampaign;
 const c=make({lead:'kite',seed:42,founder:{}});
 new Convoy(c);
 const error=moor(c,0);
 if(error||c.cruise.underway||c.trips||c.ships.length!==2)throw Error(error||'锚地返港失败');
 const data=serialized(c);parseArchive(data);
 cases.push({name,data});
}
if(filter.includes('port-gallery')){
 // Two Swifts with distinct origins. Neither is for sale.
 // The new contract will be signed in the forge's home port.
 const c=newCampaign({lead:'kite',founder:{},seed:42});
 Object.assign(c,{at:1,visited:[0,1,2],trips:4,renown:7,credits:50000,steel:180,cores:23});
 addShip(c,'swift','登舰俘获',{name:'夜渡',join:false,channel:'prize',faction:'blackflag'});
 // A registered pair for size checks. The other 44 hulls are silhouettes.
 addShip(c,'citadel','船台交付',{name:'承安',join:false});
 addShip(c,'manta','远洋勘探',{name:'墨海',join:false});
 const {n}=new Convoy(c);
 Object.assign(n,{time:1125,guide:false,underway:false});
 fixShip(n);
 const data=serialized(c);parseArchive(data);
 cases.push({name:'port-gallery',data});
}
// Optional mixed convoy. Start on station in open water. The ordinary
// lookouts and helm create the separation and any resulting messages.
for(const name of ['pace','pace-skip'])if(filter.includes(name)){
 const v=paceRange('swift'),{c,n}=v;
 n.viewMode='chart';drive(n,3);
 const data=serialized(c);parseArchive(data);
 cases.push({name,data});
}
for(const name of filter.filter(s=>/^trial-(pair|fleet|first|hit|touch|patch|wind|rifle|shallow|buoy|salvo|relay|almanac)$/.test(s))){
 const {sessionSample}=await import('../qa/Windows-1.5/sea-session.mjs');
 const data=serialized(sessionSample(name.slice(6)));parseArchive(data);
 cases.push({name,data});
}
for(const name of filter.filter(s=>s==='trial-orders'||s==='trial-solo')){
 const solo=name==='trial-solo',c=solo?startCareer({lead:'kite',seed:32}):newCampaign({lead:'kite',founder:{},seed:42});
 const v=new Convoy(c),{n}=v,p=targetOf(c,'c0');
 if(solo)c.firstRun.lesson='lift';
 Object.assign(n,{viewMode:'chart',gear:0,anchor:'down',lines:false,guide:solo,route:'c0'});
 if(!n.survey.finds.includes(0))n.survey.finds.push(0);
 for(const [i,u] of n.fleet.entries())Object.assign(u,{x:p.x-16,z:p.z+(i?-48:45),h:0,anchored:true,speed:0,vx:0,vz:0,gear:0});
 fixShip(n);
 const data=serialized(c);parseArchive(data);cases.push({name,data});
}
for(const name of filter.filter(k=>/^walk-18-(kite|freight|winch|swift)$/.test(k))){
 const c=newCampaign({seed:42,founder:{},lead:name.slice(8)});
 const v=new Convoy(c);
 if(v.n.anchor!=='down'||!v.n.underway||c.ships[0].type!==name.slice(8)||c.ships[0].drivetrain!=='sail')throw Error('实船步行起点错误');
 v.n.viewMode='chart';
 const data=serialized(c);parseArchive(data);cases.push({name,data});
}
for(const name of filter.filter(k=>['fleet-18','solo-18','drill-18','sea-18'].includes(k))){
 let c=newCampaign({seed:724,founder:{},lead:'kite'});
 if(name==='sea-18'){
  const {sessionSample}=await import('../qa/Windows-1.5/sea-session.mjs');
  c=sessionSample('wind');
 }else if(name!=='drill-18'){
  if(name==='fleet-18'){
   for(const type of ['swift','winch','bastion','crown','gull','heron','lantern','regent','dock','hive','clock'])
    addShip(c,type,'海试');
   if(c.fleet.length!==12)throw Error('编队缺船');
  }else c.fleet.length=1;
  reconcileWatch(c,c.fleet[0]);
  const e=sortie(c,'patrol',0);if(e)throw Error(e);
 }
 const data=serialized(c);parseArchive(data);cases.push({name,data});
}
const selected=filter.length?cases.filter(({name})=>filter.includes(name)):cases;
if(!selected.length||filter.some(name=>!selected.some(c=>c.name===name)))throw Error('找不到指定的复拍点');
if(process.argv[2]){
 const dir=resolve(process.argv[2]),workspace=resolve(dirname(fileURLToPath(import.meta.url)),'../qa/desktop');
 if(!/^[0-9a-f]{32}$/.test(basename(dir))||basename(dirname(dir))!=='QA'||resolve(dir,'../../..')!==workspace)
  throw Error('仅可写入独立桌面测试存档');
 await mkdir(join(dir,'Saves'),{recursive:true});
 const write=(key,value)=>writeFile(join(dir,key),value,{flag:'wx'});
 await write('Saves/slot.0.json',selected[0].data);
 for(const {name,data} of selected)await write(name+'.json',data);
 await write('coasts.txt',selected.map(c=>c.name).join('\n'));
 await write('test.txt','Coastal views\n');
}
console.log('海岸复拍点已校验',selected.map(c=>c.name).join(' '));
