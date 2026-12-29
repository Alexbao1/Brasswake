// Composition root for the campaign. Only the battle *request* and the final report
// cross the boundary. No combat actors, rendering handles or asset paths are kept here.
import {createBattle} from '../sim/battle.js';
import {contactAir,validAir,tacticalSky} from '../sim/seaWeather.js';
import {typeName} from './shipNames.js';
import {hasOrigin,patrolOrigin} from './shipOrigins.js';
import {validRig} from './propulsion.js';
import {checkHands,logBattleHands,trainingOf} from './deckCrew.js';
import {BATTLE_RULES,contactSnapshot,firstLesson} from './battleRules.js';
import {defaultWatch,checkWatch,watchSnapshot,checkWatchSnapshot,checkSignals,rivalAt,captainOf} from './captains.js';
import {checkShipmates,logService} from './shipmates.js';
import {checkReceipt} from './journey.js';
import {checkRelics} from './heirlooms.js';
import {validateGear} from './loadout.js';
import {weatherField} from './weather.js';
import {stowDeck,restoreDeck,validDeck,validWingDeck,validWatchDeck,matchingDeck,batteryBlock,directContact,needsDeckTarget,checkOpening} from './watchDeck.js';
import {validPatch} from './fieldRepair.js';
import {checkCruise,berths,targetOf,radius,brake} from './voyage.js';
import {forcedContact} from './lookout.js';
import {validObservation} from './battleNavigation.js';
import {afterActionPlot} from './afterActionPlot.js';
import {mooringError,landingSummary,payLanding} from './roadstead.js';
import {PATROLS,freezePatrol,validEnemySails} from './patrols.js';
import {dropSpoils} from './flotsam.js';
import {bayReward} from './bayPatrol.js';
import {startTide,landTide,validTide,bayRun,logSkirmish} from './firstTide.js';
import {returnWake} from './returnWake.js';
import {openContact} from './battleHorizon.js';
export {PATROLS};
import {migrateKeel} from './shipyard.js';
import {serviceWear,checkCertificate,single,edition} from './keel.js';
import {dist,random,clamp,choose,sum,comma,hash,dict} from '../math.js';
import {HULLS,TYPES,stats,PAINTS} from './hulls.js';
import {PORTS,ITEMS,WORKS,GOODS,skyAt,windAt,routeId} from './atlas.js';
import {TRAITS} from './registry.js';
import {entry,earn,deposit,qty,take,ship,group,has,upkeep,free,assigned,lading,capacity,knows,renown,stamp,medals,addShip,roster,service,commission,materials,moveCargo,unloadAll,repaint,equip} from './company.js';
import {trade,newMarket,updateMarkets,scheduleRequests,newsFor,prices,deliver,sign,fill} from './market.js';
import {make,invest,upgrade,setAuto} from './industry.js';
import {scheduleRoute,pauseRoute,recall,redirect} from './routes.js';
import {updateAuction,lotPaper,NESTS,PRIZE_PORTS,POOLS,huntSpec,inquire,bid,claim,trackHull,adopt} from './collection.js';
import {advanceDay,layover,lighter,sail,evade,explore,skillSale} from './calendar.js';
import {createReader,chapter,read,chooseLine,readVerdict,validatePack} from './story.js';

import {createFounders,foundersLog} from './founder.js';
import {freshWatch,checkFirstRun,harbourWelcome} from './firstRun.js';
import {checkGalley} from './tradeCargo.js';

export const SAVE_VERSION=3;
export const OPENING=['kite','garden','lantern','mortar','winch','clipper'];
export const STORY_EFFECTS=['ship','permit','credits','steel','cores','renown','lore','charter','supply','patrol','port'];
export const DEFAULT_RULES={sailing:'normal',loss:.242,contractLimit:4};
// All playable new games enter here. The lower-level campaign factory is also
// used for historical battle fixtures, two-ship handling trials and loans.
export function startCareer(opts={}){
 const c=newCampaign({...opts,lead:opts.pack?.id==='meridian-v1'?'freight':opts.lead,founder:opts.founder||{},openingLetter:true,firstSail:true});
 startTide(c,opts.bell);
 // Physical kit on both playable paths. Historical rules and archived
 // crossings keep their original instruments until a new departure.
 if(opts.emberKit===true||c.tide||(!opts.pack&&opts.bonus))c.emberKit=true;
 return c;
}
export function newCampaign({company='潮汐商会',lead='kite',name,pack=null,seed=8723945,bonus=false,founder=null,openingLetter=false,firstSail=false}={}){
 if(!founder&&!OPENING.includes(lead))lead='kite';
 const c={version:SAVE_VERSION,company:String(company).trim().slice(0,14)||'潮汐商会',day:1,at:0,birthSeed:seed>>>0,seed:seed>>>0,
  credits:bonus?25500:10800,steel:bonus?40:14,cores:bonus?9:3,renown:bonus?6:1,lore:2,reserve:1000,
  nextShip:1,nextTask:1,nextRoute:1,ships:[],fleet:[],collection:[],catalog:{},cargo:{},ports:PORTS.map(p=>newMarket(p.id,seed)),
  routes:[],requests:[],contracts:[],permits:[],made:[],benefits:{},lanes:{},scans:{},seen:{},track:'',round:-1,sales:[],auctions:[],auctionEnd:6,
  visited:[0],log:[],ledger:[],report:{},tradeProfit:0,tradeRemainder:0,totalIncome:0,transactions:0,batches:0,trips:0,miles:0,ordersDone:0,autoTrips:0,bidsWon:0,
  expeditions:0,victories:0,lastHunt:{},lastPatrol:0,autoForge:true,encounter:null,battle:null,reportBattle:null,voyage:null,
  story:pack?createReader(pack):null,memories:[],bonus:!!bonus};
 // Legacy presets are also inputs to historical drills and economy comparisons.
 // New careers from either game entry supply the player's founder choices.
 if(openingLetter)c.openingLetter=true;
 if(firstSail&&founder)c.firstRun=freshWatch();
 if(founder)createFounders(c,{...founder,lead,name});
 else{
  addShip(c,lead,'创始旗舰',{channel:'founder',name:name?.trim().slice(0,14)});
  addShip(c,'swift','湾岸委托',{channel:'partner'});
  addShip(c,'freight','商团旧船',{channel:'retired',join:false});
  addShip(c,lead==='kite'?'winch':'kite','白湾合伙人',{channel:'partner',division:2});
 }
 c.watch=defaultWatch(c);
 if(c.firstRun)c.watch.names=['yan'];
 for(const rec of c.ports){
  rec.news=newsFor(c,rec.id);
  for(const k of ITEMS)rec.rates[k].push(prices(c,rec.id,k,rec.stock[k],[]).bid);
 }
 scheduleRequests(c);updateAuction(c);
 if(founder)foundersLog(c);
 else entry(c,'商会成立 · '+c.company,'主队已整备。预备队的「满仓」可以编入主队或开设一条商路。','航行');
 return c;
}
function effect(c,e){
 const type=e.type;
 const n=Math.max(0,Math.floor(e.n||0));
 switch(e.kind){
  case 'ship':
   if(!knows(c,type)){const v=addShip(c,type,e.title||'旧约馈赠',{channel:'story',name:e.name,join:e.join!==false});stamp(c,v,e.text||'旧约履行')}
   else {c.cores+=2;c.steel+=7;entry(c,'同型舰已入籍','折为 2 只机芯与 7 份钢材。','典藏')}
   break;
  case 'permit':if(!c.permits.includes(type))c.permits.push(type);break;
  case 'credits':earn(c,n,e.title||'旧约','旧约');break;
  case 'renown':case 'lore':case 'steel':case 'cores':c[e.kind]+=n;break;
  case 'charter':c.benefits[e.key]=true;break;
  case 'patrol':c.lanes[routeId(e.from,e.to)]=c.day+n;break;
  case 'supply':deposit(c.ports[e.at??c.at].hold,e.item,n);break;
  case 'port':c.ports[e.at].prosperity=clamp(c.ports[e.at].prosperity+n,10,100);break;
  default:throw new Error('剧本奖励不存在');
 }
 if(e.text&&e.kind!=='ship')entry(c,e.title||'旧约',e.text,'旧约');
}
export const aboard=c=>group(c).flatMap(v=>TRAITS[v.type].jobs);
export function currentScene(c,pack){return chapter(pack,c.story,c.at,aboard(c))}
export function actStory(c,pack,index){
 if(!c.story||!pack||c.encounter||c.battle)return '暂时无法推进';
 const scene=currentScene(c,pack),q=chooseLine(pack,c.story,c.at,index,c.day,aboard(c));
 if(!q)return '选择条件没有满足';
 entry(c,scene.title,c.story.history.at(-1).answer,'旧约');
 for(const e of q.effects)effect(c,e);
 if(q.battle)requestBattle(c,q.battle,{kind:'story',node:scene.id,win:q.battle.win,loss:q.battle.loss,flag:q.battle.flag});
 if(q.ending)entry(c,'落幕 · '+pack.endings[q.ending].title,'旅程还在继续。人物的来信可在航海记中重读。','旧约');
 return '';
}
function requestBattle(c,b,context){
 const ships=group(c).map(({id,type,name,health,paint,skin,mount,work,starFit,keel,strain,fit,division,relics,drivetrain,faction})=>
  ({id,type,name,health,paint,skin,mount,work,starFit,keel,strain,fit:[...fit],division,...(faction?{faction}:{}),...(drivetrain?{drivetrain}:{}),...(relics?.length?{relics:[...relics]}:{})}));
 const friends=structuredClone(ships),carried=lading(c);
 if(BATTLE_RULES>=10)for(const boat of friends)boat.training=trainingOf(ship(c,boat.id));
 if(carried)for(const boat of friends)boat.lading=carried;
 if(b.ally)friends.push({id:-1,type:b.ally,name:b.allyName||HULLS[b.ally].first,division:3,health:1});
 const spec={id:b.id||context.kind,name:b.name||b.title,tip:b.tip||'',setup:b.setup||'meeting',goal:b.goal||'rout',
  ai:b.ai||'normal',limit:b.limit||420,seed:Math.floor(random(c,1,2147483646)),map:b.map??c.at,weather:b.weather||skyAt(c.day,c.at),
  wind:b.wind??windAt(c.day),strength:b.strength??1,friends,enemies:[...b.enemies],form:b.form||'wake'};
 c.battleSerial=(c.battleSerial||0)+1;
 spec.rules=BATTLE_RULES;
 // Freeze the same assignments at every career entrance, including a
 // contract, a blockade or a chapter battle started from the harbour.
 const crew=watchSnapshot(c);
 if(crew&&spec.friends.length===c.fleet.length)spec.officers=crew;
 spec.battleId=[c.birthSeed,c.battleSerial,c.day,spec.seed,context.kind].join('-');
 c.battle={context,spec};return '';
}
export function sortie(c,key,arg){
 if(c.encounter&&key!=='intercept'||c.battle)return '还有未解决的事件';
 if(key==='hunt'){
  const s=huntSpec(c,arg);if(!s)return '到线索标注的港口再截击';
  if((c.lastHunt[arg]??-9)+3>c.day)return '对方三天一班，请稍候';
  return requestBattle(c,s,{kind:'hunt',type:arg});
 }
 if(key==='intercept'&&c.encounter?.kind==='intercept'){
  const e=c.encounter;
  const req=requestBattle(c,{enemies:e.enemy,name:e.title,tip:'击溃黑旗可以解除本航段一段时间内的威胁。',weather:e.r.weather,wind:e.r.wind,ai:'raider'},{kind:'intercept',lane:e.r.key});
  c.encounter=null;return req;
 }
 if(key==='patrol'){
  const option=PATROLS[arg];if(!option)return '海域不可用';
  return requestBattle(c,option,{kind:'patrol',index:arg});
 }
 return '未识别的行动';
}
// These operations are intentionally only available near a live contact.
// The last port stays the source of all costs until the moor order succeeds.
export function moor(c,id){
 const n=c.cruise,p=berths[id];
 const problem=mooringError(c,id);
 if(problem)return problem;
 const grade=landingSummary(c,id);
 if(id!==c.at){
  // The live lookout already decided interception en route. Do not roll
  // a second surprise patrol after the player is safely on the quay.
  const error=sail(c,id,n.style,{cleared:n.v===2||n.cleared===true});
  if(error)return error;
  payLanding(c,grade);
 }
 n.tiedAt=grade.tied?id:null;
 if(n.mess?.packed)n.mess.packed=false;
 n.day=c.day;
 brake(n);stowDeck(n);n.underway=false;n.report=null;n.signal=null;delete n.detail;
 // Keep optional guidance until a real sale, or until the player closes it.
 if(id===1)n.route='';
 landTide(c,id);
 if(!bayRun(c))harbourWelcome(c);
 return '';
}
// The skiff can be approached before the salvage. Cargo cannot change in a
// battle, so an older 1.9 save can recover the same objective from the voyage.
function skiffObjective(c,spec){
 if(c.tide.lifted){
  delete spec.beforeHaul;
  spec.tip='这艘快艇盯着箱子。打退它，或甩开它回家。';
 }else{
  spec.beforeHaul=true;
  spec.tip='白布箱还在海上。击退快艇或甩开它，再去找箱子。';
 }
}
export function engagePatrol(c,id,teach=firstLesson(c,id),opening=null,offset=null){
 const n=c.cruise,p=n?.underway&&targetOf(c,'e'+id);
 if(!p||c.encounter||c.battle)return '目标已超出接战范围';
 let target;
 if(opening){
  const s=stats(group(c)[0]);
  if(n.job||n.patch)return '先等甲板腾出来。';
  if(opening==='skill'&&!needsDeckTarget(s,n))return '这项舰技不需要选敌船。';
  target=directContact(n.fleet[0],p,s,weatherField(c).zone?.kind,opening==='skill');
  if(!['fire','skill'].includes(opening)||!target)return '目标已离开视野或射程。';
  if(opening==='skill'&&n.deck?.skill>.01)return '舰技还没准备好。';
  const blocked=opening==='fire'&&batteryBlock({n,info:[s]});
  if(blocked)return blocked;
  if(opening==='fire'&&n.deck?.[target.side>0?'star':'port']>.022)return '这边还在装填。';
  if(opening==='fire'&&!offset&&!target.canBear)return '炮口够不着这个角度，先转一下船。';
 }else if(dist(n.fleet[0],p)>radius(p)&&!forcedContact(c,p))return '目标已超出接战范围';
 // Stage a voluntary opening on a copy of the three fields advanced by
 // requestBattle. A failed shot leaves the course, seed and sea log intact.
 const skiff=p.local&&id===0;
 const approach=contactSnapshot(c,p,!opening&&teach&&!skiff);
 const pending=opening?{...c}:c;
 const err=sortie(pending,'patrol',p.mission);
 if(err)return err;
 const {spec,context}=pending.battle;
 context.patrolId=id;
 // Freeze the builder with the encounter. Older battle records remain neutral.
 spec.enemyFaction=patrolOrigin(id);freezePatrol(spec,p);
 if(p.local){
  spec.tip=p.role;spec.goal='rout';
  if(skiff){spec.bayRun=true;skiffObjective(c,spec)}
 }
 spec.name=p.name;spec.cruise=true;spec.form=n.form;spec.approach=approach;
 if(n.v===2)spec.seaTrack=true;
 if(spec.rules>=7&&Number.isFinite(n.wind))spec.wind=n.wind;
 const rival=rivalAt(c,id);
 if(rival){
  spec.elite=rival.key;
  spec.tip='精英 · '+rival.name+'　'+spec.tip;
 }
 if(spec.seaTrack){
  const at=spec.skyOrigin=contactAir(n);
  spec.weather=tacticalSky(at,0,at,at,false).weather;
  // Freeze the absence of reefs too. Replays lacking this field keep their own scenario.
  if(c.firstRun&&openContact(spec))spec.reefs=[];
 }else if(approach.lesson)spec.weather='fair';
 if(opening){
  if(offset&&(opening!=='fire'||spec.rules<13||!Number.isFinite(offset.dx)||!Number.isFinite(offset.dz)))return '请选择海面。';
  const reason=checkOpening(spec,offset?{...target,dx:offset.dx,dz:offset.dz}:target,opening);
  if(reason)return reason;
  c.seed=pending.seed;c.battleSerial=pending.battleSerial;c.battle=pending.battle;
  if(opening==='fire'&&n.deck?.active&&spec.friends[0].type==='vigil'){
   n.deck.active=approach.deck.active=0;
  }
 }
 brake(n);
 n.report=null;n.signal=null;n.job=null;delete n.detail;delete n.patch;delete n.decoy;delete n.studding;
 if(n.route===p.key||n.route==='tip'+id)n.route='';
 n.lessonUsed=true;
 return '';
}
export function settle(c,result,liveWorld=null){
 const b=c.battle;if(!b||!result)return '没有待结算的海战';
 if(b.spec.battleId!==result.battleId)return '战报和当前交战不匹配，已保留本次接战';
 if(!Array.isArray(result.log)||!Array.isArray(result.prizes))return '海战记录不完整';
 const {context:q,spec}=b,won=!!result.won,before={money:c.credits,steel:c.steel,cores:c.cores};
 const engaged=c.fleet.slice();
 const allys=result.log.filter(a=>!a.team&&a.serial>0),opposition=result.log.filter(a=>a.team);
 logBattleHands(c,result);
 const damages=[];let restored=0;
 const rescue=has(c,'airRescue');
 for(const a of allys){
  const v=ship(c,a.serial);if(!v)continue;
  serviceWear(v,HULLS[v.type],0,1+clamp(1-a.end/Math.max(1,a.max)));
  v.battles++;v.kills+=a.kills;v.dmg+=Math.round(a.damage);
  const bottom=rescue&&!won?.45:.23,raw=clamp(a.end/a.max);
  v.health=Math.max(bottom,raw);
  if(raw<bottom){restored++;damages.push(v.name)}
  if(TRAITS[v.type].jobs.includes('insurance')&&raw<.339&&spec.friends.find(f=>f.id===v.id)?.health>=.339)earn(c,1180,'装甲保险返款','海战');
  const duty=logService(v,spec.officers?.posts.find(p=>p.serial===v.id),a.officer,c.day,won);
  stamp(c,v,spec.name+' · '+(won?'胜利':'撤回')+' · '+Math.round(a.damage)+' 伤害'+(a.status==='safe'?'':'，已拖回')+duty);
  medals(c,v);
 }
 const defeated=opposition.filter(a=>a.status!=='safe').length;
 let credits=0,steel=0,cores=0;
 const reinstate=[];
 if(won){
  const mission=spec.bayRun?{reward:c.tide?.bounty?0:180,steel:0,cores:0}:bayReward(q.patrolId)??PATROLS[q.index];
  c.victories++;renown(c,q.kind==='patrol'?q.index+1:2);c.lore++;
  credits=mission?.reward??(1120+452*defeated);
  steel=mission?.steel??(1+defeated);
  cores=mission?.cores??(defeated>2||q.kind==='story'?1:0);
  if(!spec.bayRun&&c.ports[4].built)credits+=700;
  if(!spec.bayRun&&has(c,'salvageGuns'))steel+=2;
  if(!spec.bayRun&&has(c,'powder'))skillSale(c,'arms',5);
  if(q.lane)c.lanes[q.lane]=c.day+31;
 }else{
  if(q.kind==='intercept'){
   const loss=Math.min(c.credits,Math.round(367+Math.min(1400,c.credits*.056)));
   earn(c,-loss,'被迫缴纳通行金','海战');
  }
  if(q.kind==='story')c.lore++;
 }
 if(spec.bayRun&&won)c.tide.bounty=true;
 if(!spec.bayRun&&(won||defeated)&&has(c,'salvage')){steel+=2;credits+=387}
 if(!spec.bayRun&&has(c,'scrap')&&defeated)credits+=defeated*334;
 if(credits)earn(c,credits,'海事结算 · '+spec.name,'海战');
 c.steel+=steel;c.cores+=cores;
 const prizes=won&&!spec.bayRun?result.prizes:[];
 for(const type of prizes){
  if(!TYPES.includes(type)||!spec.enemies.includes(type))continue;
  const s=HULLS[type],licensed=q.kind==='hunt'&&q.type===type&&s.trait.source==='prize';
  // One standard prize per previously uncollected build. Capital and
  // unique hulls still require their ordinary licences and stock rules.
  const variant=spec.enemyFaction&&edition(s)==='line'&&!c.ships.some(v=>v.type===type&&v.faction===spec.enemyFaction);
  if((knows(c,type)&&!variant)||(!licensed&&edition(s)!=='line')){c.steel+=3;earn(c,901,'交还俘舰 · '+typeName(type),'海战');reinstate.push(typeName(type)+' · 赎金与钢材')}
  else {const v=addShip(c,type,'登舰俘获',{channel:'prize',health:.423,join:false,faction:spec.enemyFaction});
   if(spec.enemySails?.some(i=>spec.enemies[i]===type))v.drivetrain='sail';
   reinstate.push(v.name+' · 入籍')}
 }
 if(q.kind==='hunt')c.lastHunt[q.type]=c.day;
 if(q.kind==='story')readVerdict(c.story,q,won);
 c.battle=null;
 const income=c.credits-before.money;
 const report={battleId:spec.battleId,day:c.day,name:spec.name,won,reason:result.reason,time:result.time,log:result.log,kind:q.kind,income,steel:c.steel-before.steel,cores:c.cores-before.cores,reinstate,damages};
 if(result.debrief)report.debrief=result.debrief;
 if(result.links?.length)report.links=result.links;
 c.reportBattle=report;
 c.memories.unshift(report);if(c.memories.length>16)c.memories.pop();
 entry(c,(won?'凯旋 · ':'撤回 · ')+spec.name,'净收入 '+comma(income)+'，钢材 +'+report.steel+'，机芯 +'+report.cores+(restored?'。拖回 '+restored+' 艘。':''),'海战');
 const atSea=q.patrolId!=null&&c.cruise?.underway;
 if(atSea)afterActionPlot(c,spec,result,b.observation);
 advanceDay(c,won?1:2);
 if(atSea){
  const n=c.cruise;
  n.day=c.day;
  if(q.patrolId===0&&bayRun(c)){
   if(c.tide.lifted)logSkirmish(c,won?'beat':result.retreated||result.retreat?'evaded':'lost');
   else delete c.tide.sawChaser;
  }
  restoreDeck(c,result);
  n.respite[q.patrolId]=c.day+(won?7:1);
  if(n.survey?.reports)delete n.survey.reports[q.patrolId];
  if(won){
   n.cleared=true;
   if(!spec.bayRun&&n.v===2&&dropSpoils(c,q.patrolId,result))report.spoils=true;
   if(!n.won.includes(q.patrolId))n.won.push(q.patrolId);
   if(spec.elite&&!c.watch?.names.includes(spec.elite)){
    report.meeting=spec.elite;
    const p=captainOf(spec.elite);
    entry(c,'靠港相见 · '+p.name,'在港内的船长名册读「'+p.story.title+'」，听听对方的去意。','航行');
   }
  }
  n.fleet.forEach(v=>Object.assign(v,{speed:0,vx:0,vz:0,shaft:0,rudder:0,wheel:0,gear:0,canvas:0,sway:0,leeway:0,trim:0,towing:false,transverse:0,pivot:0,warp:0,warpSpeed:0,haulX:0,haulZ:0}));
  delete n.fleet[0].portShaft;delete n.fleet[0].starboardShaft;
  delete n.navigation;n.wind=null;
  if(n.v===2){
   n.anchor='up';n.chain=0;n.lines=false;n.seen={};n.job=null;
   delete n.pursuit[q.patrolId];
   if(liveWorld)returnWake(c,spec,result,liveWorld);
  }
  if(n.guide&&!n.route&&!n.passage)n.route='p1';
  report.atSea=true;
 }
 return '';
}
export function validateState(c,pack){
 if(!c||c.version!==SAVE_VERSION||!Number.isSafeInteger(c.day)||c.day<1||!PORTS[c.at])throw new Error('存档版本或航期不正确');
 if(c.story&&(!pack||pack.id!==c.story.pack||!pack.nodes[c.story.at]))throw new Error('此档案需要相应的剧本包');
 if(!validTide(c))throw Error('白鲸湾日志记录异常');
 if(c.story?.presented!==undefined&&c.story.presented!==c.story.at)throw new Error('当前剧情页不符');
 const valid=k=>Number.isSafeInteger(k)&&k>=0;
 if(![c.credits,c.renown,c.lore,c.steel,c.cores,c.reserve].every(valid))throw new Error('账户数据异常');
 if(!Array.isArray(c.ships)||c.ships.length>2048||!c.ships.every(v=>TYPES.includes(v.type)&&validRig(v)&&valid(v.id)&&v.id>0&&(v.starFit==null||valid(v.starFit)&&v.starFit<=3)&&v.fit?.length===4&&v.fit.every(n=>valid(n)&&n<=3)&&v.health>0&&v.health<=1&&typeof v.name==='string'&&v.name.length<=32&&PAINTS[v.paint]&&v.skin>=0&&v.skin<=6))throw new Error('舰籍数据不正确');
 if(!checkHands(c))throw new Error('船员履历或交战训练记录异常');
 const certificates=new Set();
 for(const v of c.ships){
  v.mount??=0;v.mounts??=1;v.work??='';v.tools??=[];v.plans??=[null,null,null];
  if(!validateGear(v))throw new Error('随舰部件或配装方案无效');
  migrateKeel(c,v);
  const identity=[v.type,v.keel.source,v.keel.batch,v.keel.serial].join('.');
  if(!checkCertificate(v)||certificates.has(identity))throw new Error('船契缺失或与其他舰船重复');
  certificates.add(identity);
 }
 c.sales??=[];
 if(c.purse&&(!valid(c.purse.amount)||!TYPES.includes(c.purse.type)||![c.round,c.round+1].includes(c.purse.round)))throw new Error('竞拍专款不正确');
 if(!Array.isArray(c.auctions)||!c.auctions.length||!Array.isArray(c.sales)||c.sales.some(v=>!TYPES.includes(v.type)||!valid(v.value)||typeof v.who!=='string'||!valid(v.day)))throw new Error('拍场记录异常');
 for(const [i,a] of c.auctions.entries()){
  if(!TYPES.includes(a.type)||i!==a.index||!valid(a.current)||!valid(a.step)||!a.step||!Array.isArray(a.bidders)||!a.bidders.every(b=>valid(b.limit)&&typeof b.name==='string')||!Array.isArray(a.turns))throw new Error('无效拍品');
  a.paper??=lotPaper(c,a.type,c.round);
  if(!checkCertificate({keel:a.paper,strain:0}))throw new Error('拍品缺少船契');
  if(!a.sold&&single(HULLS[a.type])&&knows(c,a.type)){a.sold=true;a.leader=c.company}
  if(a.sold&&!a.ship)a.ship=c.ships.find(v=>v.type===a.type)?.id;
 }
 const boats=c.ships.map(v=>v.id);
 if(new Set(boats).size!==boats.length||!valid(c.nextShip)||Math.max(...boats)>=c.nextShip)throw new Error('舷号冲突');
 if(!c.fleet?.length||c.fleet.length>12||c.ports?.length!==8||!Array.isArray(c.routes))throw new Error('航运数据异常');
 if(!valid(c.autoTrips)||c.freightTrips!=null&&(!valid(c.freightTrips)||c.freightTrips>c.autoTrips)||
  c.routes.some(q=>q.deliveries!=null&&(!valid(q.deliveries)||q.deliveries>q.completed)||q.outbound!=null&&(!valid(q.outbound)||!q.reverse&&q.outbound>0)))throw new Error('商队交付记录异常');
 if(!checkRelics(c))throw new Error('珍藏配件的归属或安装位置无效');
 if(!checkCruise(c)||!validWatchDeck(c)||!validPatch(c)||!checkReceipt(c))throw new Error('海上位置或编队记录异常');
 if(!checkWatch(c))throw new Error('船长名册、相遇记录或随舰分工异常');
 c.watch??=defaultWatch(c);
 if(!checkShipmates(c))throw new Error('随舰船长的履历无效');
 const ids=[...c.fleet,...c.routes.flatMap(q=>[q.boat,q.guard].filter(Boolean))];
 if(!ids.every(i=>boats.includes(i))||new Set(ids).size!==ids.length)throw new Error('编队分工重复');
 for(const p of c.ports)if(!PORTS[p.id]||!ITEMS.every(k=>valid(p.stock[k])))throw new Error('港口库存异常');
 for(const store of [c.cargo,...c.ports.map(p=>p.hold)]){
  if(!Object.keys(store).every(k=>ITEMS.includes(k)&&valid(store[k].q)&&valid(store[k].cost)))throw new Error('装载异常');
 }
 if(!checkFirstRun(c))throw new Error('首航记录或随船手记无效');
 if(!checkGalley(c))throw new Error('船上伙食标记无效');
 if(free(c)<0)throw new Error('船舱超载');
 if(!c.collection.every(k=>TYPES.includes(k)&&c.ships.some(v=>v.type===k)))throw new Error('舰谱异常');
 if(c.battleSerial!=null&&!valid(c.battleSerial))throw new Error('交战编号异常');
 if(c.battle){
  const s=c.battle.spec;
  if(!s||!Array.isArray(s.enemies)||!s.enemies.every(k=>TYPES.includes(k)))throw new Error('战场记录异常');
  if(!validObservation(c))throw new Error('战时观测记录异常');
  if(!checkWatchSnapshot(s,c))throw new Error('交战委任或旗令记录异常');
  s.rules??=1;
  if(!s.seaTrack)delete s.skyOrigin;
  if(s.skyOrigin!=null&&(!s.cruise||!validAir(s.skyOrigin)))throw new Error('接战海域记录异常');
  if(s.rules>=7&&s.wind!==undefined&&(!Number.isFinite(s.wind)||Math.abs(s.wind)>2*Math.PI))throw new Error('交战风向记录异常');
  if(!Number.isInteger(s.rules)||s.rules<1||s.rules>BATTLE_RULES)throw new Error('此战斗需要相应的规则版本');
  if(s.rules>=2&&(!s.battleId||typeof s.battleId!=='string'))throw new Error('缺少交战编号');
  if(s.bayRun!==undefined&&(!bayRun(c)||s.bayRun!==true||s.rules<12||c.battle.context?.patrolId!==0||s.enemies.length!==1||s.enemies[0]!=='swift'||s.enemySails?.[0]!==0))throw Error('湾口遇敌记录异常');
  if(s.bayRun)skiffObjective(c,s);
  if(!validEnemySails(s))throw Error('巡逻帆装异常');
  if(s.enemyFaction!==undefined&&(!hasOrigin(s.enemyFaction)||s.enemyFaction!==patrolOrigin(c.battle.context?.patrolId)))throw new Error('敌舰装造记录异常');
  if(s.friends?.some(q=>q.faction!==c.ships.find(v=>v.id===q.id)?.faction||q.faction!==q.keel?.faction))throw new Error('交战舰与船契来历不符');
  if(s.friends?.some(q=>!validRig(q)||s.rules<7&&q.drivetrain))throw new Error('交战动力记录异常');
  if(s.friends?.some(q=>q.lading!=null&&(!Number.isFinite(q.lading)||q.lading<0||q.lading>1)))throw new Error('交战载货率异常');
  const p=s.approach;
  if(p?.deck!=null||p?.wingDeck!=null){
   if(s.rules<10||!p.marine||!s.cruise||!c.cruise?.underway||
      p.deck!=null&&!validDeck(p.deck,c.fleet[0])||p.wingDeck!=null&&!validWingDeck(p.wingDeck,c.fleet))throw new Error('交战中的装填或帆令异常');
  }
  if(s.rules>=10&&s.cruise&&c.cruise?.underway&&!matchingDeck(c.cruise,p))throw new Error('交战时的装填或帆令与航海记录不符');
  if(p?.trainingRange!=null&&(!p.lesson||!Number.isFinite(p.trainingRange)||p.trainingRange<136||p.trainingRange>500))throw new Error('教学距离异常');
  if(p&&(![p.dx,p.dz,p.heading,p.enemyHeading,p.speed].every(Number.isFinite)||(p.marine?Math.abs(p.speed)>60:p.speed<0)||Math.hypot(p.dx,p.dz)>(p.marine?820:295)))throw new Error('接战方位异常');
  if(p?.marine&&(!Array.isArray(p.stations)||p.stations.length!==s.friends.length||
    !p.stations.every((q,i)=>q&&q.serial===s.friends[i].id&&[q.dx,q.dz,q.h,q.speed].every(Number.isFinite)&&Math.abs(q.speed)<=60&&Math.hypot(q.dx,q.dz)<=300000)||
    p.gear!=null&&![-1,0,1,2,3].includes(p.gear)))throw new Error('交战阵位记录异常');
  if(p?.marine&&p.engines!=null&&(!Array.isArray(p.engines)||p.engines.length!==s.friends.length||
    p.engines.some((q,i)=>!q||!['shaft','wheel','rudder','canvas','trim','pivot','leeway','transverse'].every(k=>q[k]==null||Number.isFinite(q[k]))||
      (q.sheet!==undefined||q.sheetSet!==undefined)&&(s.rules<7||!Number.isFinite(q.sheet)||q.sheet< -1||q.sheet>2||
       !Number.isInteger(q.sheetSet)||q.sheetSet< -1||q.sheetSet>2||stats(s.friends[i]).drive!=='sail')||
      Math.abs(q.shaft??0)>65||Math.abs(q.wheel??0)>1.01||Math.abs(q.rudder??0)>1||
      (q.canvas??0)<0||(q.canvas??0)>1||Math.abs(q.trim??0)>1||Math.abs(q.pivot??0)>1||
      Math.abs(q.transverse??0)>1||Math.abs(q.leeway??0)>10)))throw new Error('交战车钟或舵角记录异常');
  if(p?.marine&&p.patrol!=null&&(!Array.isArray(p.patrol)||p.patrol.length!==s.enemies.length||
    p.patrol.some((q,i)=>!q||q.type!==(s.enemies[i].type??s.enemies[i])||![q.dx,q.dz,q.h,q.speed].every(Number.isFinite)||
      Math.abs(q.speed)>60||Math.hypot(q.dx,q.dz)>3600)))throw new Error('敌舰接触记录异常');
  if(!checkSignals(c.battle,q=>createBattle(q).bound))throw new Error('交战委任或旗令记录异常');
 }
 return true;
}
