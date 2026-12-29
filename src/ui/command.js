import {D,PI,angle,clamp,ease,lerp,pickBy,sqdist,dist,direction} from '../math.js';
import {STEP,FORMS,active,unit,live,spotted} from '../sim/world.js';
import {createBattle,order,tick} from '../sim/battle.js';
import {tacticalSky} from '../sim/seaWeather.js';
import {skyPosition} from '../game/reckoning.js';
import {currentGear} from '../sim/navalHelm.js';
import {lowestGear} from '../sim/navalSail.js';
import {warHUD,updateHUD,minimap} from './helmUI.js';
import {bridgeHUD,bridgePlan,bridgeUpdate} from './bridge.js';
import {HelmConsole} from '../view/helmConsole.js';
import {BattleFrames} from '../view/battleFrames.js';
import {BattleEnding,aftermathLength} from './battleEnding.js';
import {BattleTools} from './battleTools.js';
import {onDeck,observing,nextSeat,nextRate,battleSeat,updateSeat,releaseSeat,destroySeats,dollyBattle,orbitBattle,resetBearing,
 takeBattleWatch,leaveBattleWatch,followBattleWatch} from './battleCamera.js';
import {printBoats} from './portraits.js';
import {bridgeCaptain} from './bridgeOrders.js';
import {HELM_PITCH,openingView,closeFraming,frameShift} from './bridgeFraming.js';
import {sternYaw,followYaw,onGlass,onWater,chartOrder,watchPlot,overview} from './battleFrame.js';
import {OceanHUD} from './oceanHUD.js';
import {atGuns,pressAim,releaseAim,keyedShot,reserveCard,reserveId} from './battleAim.js';
import {pointing,togglePointAim,sightOnWater,releasePoint} from './pointGuns.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {publicMessage,contactPoint} from './battleIntel.js';

const hot={Space:'play',KeyQ:'fire',KeyZ:'auto',KeyE:'attack',KeyR:'sail',KeyB:'board',KeyT:'repair',
 KeyG:'skill',KeyU:'aux',KeyH:'hold',KeyV:'arcs',KeyM:'m',KeyF:'follow',KeyX:'smoke',KeyC:'toggle',F9:'photo',
 Comma:'turn:-30',Period:'turn:30',BracketLeft:'faster:-1',BracketRight:'faster:1',Backquote:'all',Tab:'cycle'};
const telegraphKeys={...hot,KeyX:'stop',KeyY:'auto',KeyN:'smoke',KeyZ:null,KeyJ:'ultimate'};
const steerKeys=['KeyA','KeyD','ArrowLeft','ArrowRight'];
const steerSign=k=>+(k.has('KeyD')||k.has('ArrowRight'))-+(k.has('KeyA')||k.has('ArrowLeft'));
// These are fleet selection / formation commands. In a commissioned
// patrol only the signal board may issue orders outside the flagship.
const fleetKeys=new Set(['select','all','group','cycle','forms','form','space','division']);
const motion=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
const immediate=new Set(['sail','hold','turn','attack','ram','board','fire','skill','ultimate','auto','aux','smoke','repair','course']);

export class Command{
 constructor(a,spec,w=createBattle(spec)){
  this.a=a;this.spec=spec;this.w=w;this.view=a.view;
  this.selection=[w.flag];this.follow=0;this.targetId=0;this.hover=0;
  this.acc=0;this.refresh=0;this.lastEffect=0;this.lastClick=0;
  this.rate=a.options.slow?.25:w.rules>=6?.5:1;this.paused=true;this.photo=false;
  this.form=FORMS[spec.form]?spec.form:unit(w,w.flag)?.form||'wake';this.spacing=1;
  this.forms=false;this.arcs=a.options.arc;this.showTip=a.options.tips;this.advice=w.tip?0:1;this.inspectSkill=false;
  this.lessonDismissed=!!a.c?.battle?.record;
  this.pointer={x:-1,y:-1};this.drag=null;this.pressed=new Set();
  this.pointAim=false;this.pointOwner=0;
  this.hud=new OceanHUD(this);this.hud.resize();
  this.leaveWater=this.leaveWater.bind(this);
  this.view.canvas.addEventListener('pointerleave',this.leaveWater);
  this.view.battle(w);
  this.frames=this.view.battleFrame=new BattleFrames(w,this.view);
  const wide=w.setup==='trafalgar',simple=w.setup==='cross';
  this.view.center.set(wide?-113:simple?-92:-120,3,wide?105:simple?75:65);
  this.view.distance=wide?2440:simple?1150:w.ships.length>12?1680:1490;
  const flag=bridgeCaptain(w);
  this.view.pitch=wide?1.32:.916;
  if(flag)this.view.yaw=sternYaw(flag.h);
  this.resumeView=a.c?.battle?.record?.view;
  this.lookHold=0;
  this.distance=this.view.distance;this.wide=null;this.shake=0;
  this.bridge=!!w.officers||(a.c?.battle?.record?.bridge??(!!spec.cruise||spec.id==='training'||spec.id==='trial'));
  this.ordersOpen=false;
  this.mode='chart';this.look=0;this.tilt=-.093;this.sweep=0;this.toolMenu=false;
  this.tools=new BattleTools(this);
  if(this.bridge)this.setBridgeCamera();
  else if(flag){
   const scene=overview(watchPlot(w).marks,this.view.yaw,a.W/a.H);
   this.view.center.set(scene.x,4,scene.z);
   this.distance=this.view.distance=Math.max(this.distance,scene.distance);
  }
  this.layout();
  this.view.setCamera();this.updatePanel();this.hud.draw(w.time);
 }
 get consoleTarget(){
  if(this.bridge&&this.w.rules>=6&&!this.w.outcome&&!this.finished)
   return this.view?.ships?.get(this.leader?.id);
 }
 dropConsole(){
  if(!this.console)return;
  this.console.dispose();this.view.helmConsole=false;
  this.console=this.consoleShip=undefined;
 }
 syncConsole(){
  // Resolve transfers before the next render, including resumed battles.
  // The last frame is left behind the report and must be clear of controls.
  if(this.w.outcome||this.finished)return this.dropConsole();
  if(this.consoleShip!==this.consoleTarget)this.layout();
  const physical=this.mode==='pilot'&&this.consoleShip?.model?.userData?.helmSeat?.walk?.tools?.length;
  this.console?.update(this.a.W,this.a.H,physical?0:this.view.cameraPhase||0,this.photo||!!this.a.modal||observing(this),this.w.time);
 }
 layout(){
  this.hud.watch?.hide();
  this.key=null;this.brief=null;this.refresh=0;this.ordersOpen=false;
  if(this.w.officers)this.bridge=true;
  const ship=this.consoleTarget;
  if(ship!==this.consoleShip){
   this.dropConsole();
   if(ship){
    this.console=new HelmConsole(this.view,ship,bridgePlan(this.w,ship.v));
    this.consoleShip=ship;this.view.helmConsole=true;
   }
  }
  this.a.screen.innerHTML=this.bridge?bridgeHUD(this,this.console?.layout):warHUD(this);
  this.tools?.layout?.();
  if(!this.bridge&&this.paused&&this.view?.material&&this.a.screen.querySelector('[data-print]'))printBoats(this.view);
  if(this.bridge&&this.w.rules>=6)this.bindWheel();
 }
 bindWheel(){
  for(const button of this.a.screen.querySelectorAll('[data-act^="b:rudder:"]')){
   const release=e=>{
    if(this.wheelHold?.id!==e.pointerId)return;
    this.wheelHold=null;
    this.syncWheel();
   };
   button.addEventListener('pointerdown',e=>{
    if(e.button!==0||this.a.modal||this.wheelHold)return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    this.wheelHold={id:e.pointerId,value:Number(button.dataset.act.split(':')[2])};
    this.syncWheel(true);
   });
   for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,release);
   // The accessible keyboard click remains a brief helm order. A pointer
   // has already been handled for its entire down/up interval.
   button.addEventListener('click',e=>{if(e.detail)e.stopPropagation()});
  }
 }
 syncWheel(start=false,reset=false){
  const w=this.w;
  if(w.rules<6||!this.bridge||this.photo||w.outcome)return;
  const u=this.leader;
  if(!u||w.officers&&u.id!==w.officers.flag)return;
  const value=reset?0:this.wheelHold?.value??steerSign(this.pressed);
  if(value===(u.helm||0)&&!(start&&value&&u.centerAt)||!value&&u.centerAt&&!reset)return;
  // A tap shorter than a rendered step must still let the wheel travel.
  // Resetting input, changing ships or pausing never synthesises a tap.
  const pulse=!reset&&!value&&this.wheelStart!=null&&w.tick-this.wheelStart<4;
  const args=pulse?{value:u.helm,pulse:true}:{value};
  const error=order(w,[u.id],'helm',args);
  if(error){if(start)this.a.say(error,true);return}
  if(value&&start){this.paused=false;this.a.audio.play('order')}
  this.wheelStart=value?w.tick:null;
  this.refresh=0;
 }
 setBridgeCamera(){
  this.watchFrame=null;
  const u=bridgeCaptain(this.w);
  if(!u)return;
  if(this.view.helmCamera?.ship?.v?.id!==u.id&&this.view.helmCamera)releaseSeat(this);
  this.sweep=0;this.look=0;
  this.select([u.id]);this.follow=u.id;this.wide=null;this.lookHold=0;
  if(!Number.isFinite(this.view.yaw))this.view.yaw=sternYaw(u.h);
  this.view.pitch=HELM_PITCH;
  const base=this.w.setup==='cross'?921:1260;
  this.opening=null;
  const trial=this.spec?.id==='trial'&&this.w.rules>=6&&!this.w.officers&&!this.w.contact&&!this.a.c?.battle?.record;
  if((trial||this.w.officers||this.w.rules>=6&&this.w.contact)&&this.w.time<8){
   const seen=active(this.w,1).filter(t=>located(intelLevel(this.w,t)));
   // A trial starts abreast. Reserve the action rail and the long tail fins
   // without letting an escort's offset shrink the selected ship.
   const group=trial?[u]:active(this.w,0),bottom=trial?Math.min(.675,1-308/(this.a.H||876)):undefined;
   this.opening=openingView(u,group,pickBy(seen,t=>sqdist(u,t)),base,this.a.W/this.a.H||16/9,seen,this.view.yaw,bottom);
  }
  this.distance=this.view.distance=this.opening?.distance||base;
  this.centerOn(u,true);this.trackLead(0,true);
 }
 // A saved selection, held key or an old camera may outlive a change of
 // flagship. Discard those inputs before dispatching anything to a new ship.
 alignCaptain(){
  if(!this.w.officers)return;
  const u=bridgeCaptain(this.w);
  if(u&&this.selection.length===1&&this.selection[0]===u.id)return;
  this.resetInput();
  if(!u){this.selection=[];this.targetId=0;this.follow=0;return}
  this.setBridgeCamera();
  this.a.say('转移指挥至「'+u.name+'」');
 }
 showSignals(ship){
  if(!this.w.officers)return;
  // An unsolicited visit is always a normal signal board. The first
  // guided visit highlights one existing order and never issues it.
  this.flagLesson=!ship&&this.lessonAction==='bridge'&&!this.flagVisited&&!this.lessonDismissed;
  if(this.lessonAction==='bridge')this.flagVisited=true;
  this.resetInput();this.forms=false;
  if(this.photo){this.photo=false;this.updatePanel()}
  if(ship)this.a.show('signals',ship.id);
  else this.a.show('signals');
 }
 closeMap(){
  const old=this.wide;
  if(!old)return;
  this.wide=null;this.view.pitch=old.pitch;this.distance=old.d;
  this.view.center.set(old.c.x,old.c.y,old.c.z);this.follow=old.follow;
 }
 switchView(){
  if(this.w.officers)return this.showSignals();
  this.resetInput();this.closeMap();this.forms=false;this.photo=false;
  if(!this.bridge){
   this.tacticalIds=[...this.selection];
   this.bridge=true;this.setBridgeCamera();
  }else{
   this.bridge=false;this.follow=0;this.wide=null;this.paused=true;this.toolMenu=false;
   this.changeView('chart');releaseSeat(this);
   const ids=this.tacticalIds?.filter(id=>live(this.w,id));
   if(ids?.length)this.select(ids);
   if(this.leader)this.centerOn(this.leader);
  }
  this.layout();this.updatePanel();
 }
 updatePanel(){
  this.syncConsole();
  if(this.bridge){bridgeUpdate(this);this.hud.panels=null;if(!this.photo)minimap(this)}
  else updateHUD(this);
 }
 trackLead(dt,now=false,restore=false){
  const u=this.frames?.pose(this.leader)??this.leader,v=this.view;if(!u)return;
  if(this.watchFrame&&followBattleWatch(this,u,dt))return;
  const contact=this.target||this.nearest;
  const level=contact&&intelLevel(this.w,contact);
  const t=contact&&(located(level)?this.frames?.pose(contact)??contact:contactPoint(contact,level));
  // Screen space, not a fixed world axis, determines how much room to
  // leave for a bow chase and how much for a side-on firing solution.
  const relative=onGlass(t||u,v.yaw,u),dz=relative.z;
  const fit=this.bridge&&!onDeck(this)&&!this.opening&&closeFraming(u,v,relative,this.distance,this.a?.W,this.a?.H);
  // Keep the requested scroll stop distinct from the rendered distance.
  // A restored close shot should be composed before the first paused frame.
  const distance=fit?.distance??this.distance??v.distance;
  v.distance=restore&&fit?distance:ease(v.distance,distance,13,dt);
  const lead=(this.w.officers||this.w.rules>=6)&&dz<0?.09+.31*clamp((Math.abs(dz)/v.distance-.26)/.21):.4;
  const {x,z}=onWater({x:clamp(relative.x*.34,-v.distance*.18,v.distance*.18),
   z:clamp(dz*lead,-v.distance*.14,v.distance*.14)},v.yaw,u);
  const start=this.opening,amount=start?clamp((8-(this.frames?.time??this.w.time))/6):0;
  if(!amount)this.opening=null;
  const cx=amount?lerp(x,u.x+start.x,amount):x,cz=amount?lerp(z,u.z+start.z,amount):z;
  v.center.x=now?cx:ease(v.center.x,cx,4.85,dt);
  v.center.z=now?cz:ease(v.center.z,cz,4.85,dt);
  v.center.y=4;
  if(fit){
   // Constrain the eased position as well, including during a rapid zoom.
   const at=onGlass(v.center,v.yaw,u);
   const shift=onWater(frameShift(fit,v.distance,at),v.yaw);
   v.center.x+=shift.x;v.center.z+=shift.z;
  }
 }
 destroy(){
  this.tools?.destroy();destroySeats(this);
  this.ending?.dispose();this.frames?.dispose();
  this.dropConsole();
  this.view.canvas.removeEventListener('pointerleave',this.leaveWater);
  this.leaveWater();
  this.a.audio.machinery?.(null,null,false,true);
  this.pressed.clear();this.hud.clear();this.view.clearAll();this.view.picture.clear();
  this.view.canvas.style.cursor='';
 }
 get leader(){return live(this.w,this.selection[0])}
 get lead(){return this.leader}
 changeView(mode){return battleSeat(this,mode)}
 takeWatch(snapshot){return takeBattleWatch(this,snapshot)}
 leaveWatch(){return leaveBattleWatch(this)}
 get target(){
  const t=live(this.w,this.targetId);
  return t&&spotted(this.w,t)?t:null;
 }
 select(ids,extra=false,remove=false){
  if(this.pointAim)this.cancelPointAim();
  if(this.w.officers){
   const captain=bridgeCaptain(this.w);
   ids=captain?[captain.id]:[];extra=remove=false;
  }
  let picks=extra?this.selection.slice():[];
  for(const id of ids){
   const u=live(this.w,id);if(!u||u.team)continue;
   if(!picks.includes(id))picks.push(id);
   else if(extra&&remove)picks.splice(picks.indexOf(id),1);
  }
  this.selection=picks;
  const u=this.leader;
  this.targetId=u?.focus||0;
  this.form=u?.form||'wake';this.spacing=u?.spacing||1;this.forms=false;
  if(this.follow)this.follow=u?.id||0;
  this.refresh=0;
 }
 centerOn(u,follow=false){
  if(!u)return;
  this.closeMap();this.follow=follow?u.id:0;
  this.view.center.set(u.x,4,u.z);
 }
 get nearest(){
  const u=this.leader;
  return u&&pickBy(active(this.w,1).filter(t=>spotted(this.w,t)),v=>sqdist(u,v));
 }
 send(kind,args={},feedback=true){
  if(this.w.officers){
   if(fleetKeys.has(kind))return false;
   this.alignCaptain();
  }
  const err=order(this.w,this.selection,kind,args);
  if(err){this.a.say(publicMessage(this.w,err),true);return false}
  if(this.bridge&&(immediate.has(kind)||kind==='gear'||kind==='helm')||
   this.w.rules>=6&&kind==='retreat'&&!args.cancel)this.paused=false;
  if(this.w.rules>=6&&['course','hold','sail','attack','ram','board','turn','auto','retreat'].includes(kind)){
   for(const k of steerKeys)this.pressed.delete(k);
   this.wheelHold=null;this.wheelStart=null;
  }
  if(['sail','hold','attack','ram','board','course','auto'].includes(kind))this.turning=false;
  if(feedback)this.a.audio.play('order');
  this.refresh=0;return true;
 }
 cancelPointAim(){
  if(!this.pointAim)return false;
  this.pointAim=false;this.pointOwner=0;this.drag=null;this.refresh=0;
  if(this.view?.canvas)this.view.canvas.style.cursor='';
  return true;
 }
 aim(target){
  if(target){
   const t=live(this.w,target);
   if(!t?.team||!spotted(this.w,t))return;
  }
  this.opening=null;
  this.targetId=target||0;
  if(this.selection.length)this.send('focus',{target:this.targetId},false);
 }
 wingOrder(action){
  const w=this.w;
  if(!this.bridge||!w.officers||w.rules<11||w.outcome||!this.leader||
     this.tools?.active||this.toolMenu||this.photo||this.a.modal)return;
  if(action==='form'){
   this.wingForms=!this.wingForms;
   return;
  }
  this.wingForms=false;
  // A delayed second click on an obsolete button must not reverse a retreat.
  if(action==='retreat'||action==='cancel'){
   if((action==='cancel')!==!!w.withdrawal)return;
   this.command(['retreat']);
   return;
  }
  // This signal goes through the simulated channel and the normal replay
  // log. In particular do not re-select the lead, clear its target or rudder.
  const form=['wake','abreast','wedge'].includes(action);
  if(!form&&!['strike','guard','resume'].includes(action))return;
  const sent=form?this.send('fleetForm',{form:action}):this.send('pennant',{tactic:action});
  if(sent&&this.paused)this.a.say('旗挂好了，按空格继续。');
 }
 command([key,param],e={}){
  if(key==='skipLesson'){
   this.lessonDismissed=true;this.refresh=0;
   return;
  }
  if(this.w.officers){
   if(fleetKeys.has(key))return;
   this.alignCaptain();
  }
  const u=this.leader,w=this.w,v=this.view,id=+param;
  const aim=this.target;
  if(this.pointAim&&['toggle','attack','auto','board','ram','skill','ultimate','aux','menu','help','tool','toolMenu','bridge','photo','view','retreat'].includes(key))
   this.cancelPointAim();
  if(key==='bridge')return this.switchView();
  this.refresh=0;
  if(key!=='wing')this.wingForms=false;
  switch(key){
   case 'wing':this.wingOrder(param);break;
   case 'toolMenu':
    this.toolMenu=!this.toolMenu;this.ordersOpen=false;break;
   case 'tool':
    this.toolMenu=false;this.tools?.action?.(param);break;
   case 'view':this.changeView(nextSeat(this.mode,this));break;
   case 'faster':this.rate=nextRate(this.rate,id);break;
   case 'orders':
    if(!this.bridge||this.photo||this.a.options.fullHUD)return;
    this.toolMenu=false;
    this.ordersOpen=!this.ordersOpen;break;
   case 'select':
    this.select([id],e.shiftKey,true);
    if(e.detail>1)this.centerOn(this.leader,true);
    break;
   case 'all':this.select(active(w,0).map(t=>t.id));break;
   case 'cycle':{
    const list=active(w,0),q=list[(list.indexOf(u)+1)%list.length];
    if(q){this.select([q.id]);this.centerOn(q)}break;
   }
   case 'group':{
    if(e.ctrlKey||e.metaKey){
     if(!u)return this.a.say('请选择要编组的舰船',true);
     this.send('division',{n:id});this.a.say('已编入第 '+id+' 分队');break;
    }
    const ids=active(w,0).filter(t=>t.division===id).map(t=>t.id);
    if(!ids.length)return this.a.say('第 '+id+' 分队为空，选舰后按 Ctrl + '+id+' 编入',true);
    this.select(ids,e.shiftKey);if(e.detail>1)this.centerOn(this.leader);break;
   }
   case 'play':this.paused=!this.paused;break;
   case 'rate':this.rate=+param;this.paused=false;break;
   case 'menu':this.a.show('menu');break;
   case 'help':this.a.show('guide','battle');break;
   case 'photo':
    if(w.rules>=6)this.resetInput();
    this.closeMap();this.photo=!this.photo;this.forms=false;this.drag=null;this.ordersOpen=false;this.toolMenu=false;
    if(!this.photo&&this.bridge){this.opening=null;this.lookHold=0;v.pitch=HELM_PITCH}
    if(this.photo)this.a.say('镜头模式　·　拖动旋转，空格暂停，F9 或 Esc 返回');
    break;
   case 'tip':this.showTip=!this.showTip;if(this.showTip&&this.target)this.aim(0);break;
   case 'advice':this.advice=id;break;
   case 'arcs':this.arcs=!this.arcs;break;
   case 'follow':
    this.closeMap();this.lookHold=0;
    if(this.bridge&&!this.photo&&u){
     resetBearing(this);this.centerOn(u,true);
     this.a.say('镜头跟随舰首');
    }else if(this.follow){this.follow=0;this.a.say('自由镜头')}
    else if(u){this.centerOn(u,true);this.a.say('正在跟随「'+u.name+'」')}
    break;
   case 'm':
    if(this.wide)this.closeMap();
    else{
     const marks=watchPlot(w).marks;
     if(!marks.length)break;
     this.wide={pitch:v.pitch,d:this.distance,c:{x:v.center.x,y:v.center.y,z:v.center.z},follow:this.follow};
     const scene=overview(marks,v.yaw,this.a.W/this.a.H||16/9);
     v.pitch=1.549;v.center.set(scene.x,4,scene.z);
     this.distance=scene.distance;this.follow=0;
    }
    break;
   case 'clear':this.aim(0);break;
   case 'space':this.spacing=id;if(this.selection.length>1)this.send('form',{form:this.form,spacing:id});break;
   case 'forms':this.forms=!this.forms;break;
   case 'form':
    this.form=param;this.forms=false;
    if(this.selection.length===1)this.a.say('选中两艘以上的友舰来结阵');
    this.send('form',{form:param,spacing:this.spacing});break;
   case 'speed':this.send('throttle',{value:id});break;
   case 'gear':case 'stop':
    if(u&&w.rules>=6){
     const value=key==='stop'?0:clamp(currentGear(w,u)+id,lowestGear(w,u),3);
     this.send('gear',{value});
    }
    break;
   case 'rudder':this.send('helm',{value:id,pulse:true});break;
   case 'officer':this.send('abilities',{value:!u?.autoOrders});break;
   case 'auto':this.send('auto',{value:!u?.auto});break;
   case 'ammo':this.send('ammo',{ammo:param});break;
   case 'toggle':
    if(this.send('toggle',{value:!u?.fireAtWill})&&this.bridge&&!this.a.options.fullHUD&&!this.ordersOpen){
     this.a.say(u.fireAtWill?'舷炮已交由炮手自动开火':w.rules>=13?'已交回手动，按 Q 瞄准':'舷炮已切换为手动，按 Q 齐射');
    }
    break;
   case 'turn':this.send('turn',{amount:id});break;
   case 'fire':
    if(w.rules>=13)togglePointAim(this);
    else this.send(key,keyedShot(this,aim));
    break;
   case 'ultimate':{
    const card=reserveCard(w,u);
    if(!card||this.drag||this.photo||observing(this)||this.a.modal||w.outcome)return;
    this.send(key,{target:reserveId(card,aim)});
    break;
   }
   case 'skill':
    if(w.rules>=12&&u?.device==='hive'&&this.targetId&&!aim){
     this.a.say(w.rules>=13?'已失去目击，请重新点选敌舰。':'已失去目击，右键重新选舰。',true);break;
    }
    this.send(key,{target:aim?.id||0,right:!!e.shiftKey});break;
   case 'aux':this.send(key,{target:aim?.id||0,right:!!e.shiftKey});break;
   case 'ram':
    // An explicit charge must never fall back to an unselected ship.
    if(this.send('ram',{target:aim?.id||0}))this.ordersOpen=false;
    break;
   case 'attack':case 'board':{
    const t=aim||this.nearest;
    const leavesRoute=this.selection.some(id=>live(w,id)?.path.length);
    if(this.send(key,{target:t?.id||0})){
     this.targetId=t.id;
     if(leavesRoute)this.a.say('已转为追击，所选舰原航点已取消');
    }
    break;
   }
   case 'retreat':{
    const cancel=!!w.withdrawal;
    if(this.send('retreat',cancel?{cancel:true}:{})&&w.rules>=6){
     this.a.say(cancel?'已取消撤离':'已发撤离令，自动领航。操舵可接管，菜单可撤销。');
    }
    break;
   }
   default:this.send(key);
  }
  if(!this.a.modal)this.updatePanel();
 }
 worldPoint(p){
  const v=this.view.ground(p.x*this.a.scale,p.y*this.a.scale);
  return v&&{x:v.x,z:v.z};
 }
 dragging(){
  return this.drag&&Math.hypot(this.pointer.x-this.drag.start.x,this.pointer.y-this.drag.start.y)>6;
 }
 mini(e){
  if(this.tools?.active)return;
  if(this.pointAim){if(e.button===2)this.cancelPointAim();return}
  const r=document.getElementById('miniSea')?.getBoundingClientRect();
  if(!r||!this.mapBounds)return;
  const p=chartOrder(this.mapBounds,((e.clientX-r.left)/r.width-.5)*220,((e.clientY-r.top)/r.height-.5)*189);
  if(this.bridge){this.send('course',{p,form:this.form,spacing:this.spacing});return}
  if(e.button===2)this.send('course',{p,form:this.form,append:e.shiftKey,spacing:this.spacing});
  else this.centerOn(p);
 }
 down(e,p){
  if(this.tools?.active){this.tools.down?.(e,p);return}
  if(this.pointAim&&e.button===2){this.cancelPointAim();return}
  if(this.drag)return;
  if(this.wingForms){this.wingForms=false;this.refresh=0}
  if(this.toolMenu){this.toolMenu=false;this.refresh=0;return}
  this.hud.watch?.hide();
  this.pointer=p;this.forms=false;
  const v=this.view;
  if(this.pointAim){
   if(!pointing(this))return;
   // Capture a water ray, never a hit-tested hull, before a possible drag.
   // A turn, a modifier or a camera gesture cannot become an aimed click.
   const shot=e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
   this.pointerOnWater=true;
   this.drag={start:p,button:shot?'helm':1,area:false,owner:this.pointOwner,ammo:this.leader.ammo,
    sight:shot?sightOnWater(this,p):null,yaw:v.yaw,pitch:v.pitch,look:this.look||0,tilt:this.tilt||0,pointer:e.pointerId};
   return;
  }
  const t=this.hud.hit(p),hit=t?.id||0;
  this.drag={start:p,world:onDeck(this)||v.cameraMoving?null:this.worldPoint(p),button:e.button,area:!this.photo&&!e.altKey,hit,
   yaw:v.yaw,pitch:v.pitch,look:this.look||0,tilt:this.tilt||0,pointer:e.pointerId};
  if(t?.team&&this.drag.area&&this.w.rules===12&&atGuns(this)){
   this.drag.aim=pressAim(this,t,p);
   this.drag.selectOnly=e.button!==0||e.shiftKey||e.ctrlKey||e.metaKey;
  }
  // Bridge left-drags cannot box-select. In officer mode suppress the
  // tactical marquee in OceanHUD too, keeping clicks and rotations distinct.
  if(this.bridge&&e.button===0&&this.drag.area)this.drag.button='helm';
 }
 move(e,p){
  if(this.tools?.active){this.tools.move?.(e,p);return}
  this.pointerOnWater=true;
  this.pointer=p;
  const d=this.drag,v=this.view;
  if(d&&e.pointerId!=null&&d.pointer!=null&&e.pointerId!==d.pointer)return;
  if(d)orbitBattle(this,p);
  if(!d){
   this.hover=this.pointAim?0:this.hud.hit(p)?.id||0;
   v.canvas.style.cursor=this.photo?'grab':this.hover?'pointer':'crosshair';
  }else if(d.moved||!d.area||d.button===1)v.canvas.style.cursor='grabbing';
 }
 up(e,p){
  if(this.tools?.active){this.tools.up?.(e,p);return}
  this.pointer=p;const d=this.drag;
  if(!d)return;
  if(e.pointerId!=null&&d.pointer!=null&&e.pointerId!==d.pointer)return;
  orbitBattle(this,p);
  const dragging=this.dragging();this.drag=null;
  if(d.moved)return;
  if(this.pointAim){
   if(!dragging&&!e.shiftKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey)releasePoint(this,d,e);
   return;
  }
  if(!d.area||d.button===1){if(dragging&&!this.photo)this.lookHold=1.25;return}
  const t=live(this.w,d.hit);
  if(d.hit&&!dragging&&(!t||t.team&&!spotted(this.w,t)))return;
  if(this.bridge){
   if(this.w.officers&&dragging)return;
   if(t?.team){
    if(this.w.rules>=13){
     if(!dragging&&this.hud.hit(p)===t){this.aim(t.id);this.a.audio.play('order')}
     return;
    }
    if(this.w.rules>=12){
     if(!dragging)releaseAim(this,d.aim,t,p,d.selectOnly||e.shiftKey||e.ctrlKey||e.metaKey);
     return;
    }
    this.aim(t.id);
    if(d.button===2)this.command(['attack']);
    else this.a.audio.play('order');
   }else if(d.world&&!t){
    this.send('course',{p:d.world,form:this.form,spacing:this.spacing});
   }else if(t){
    if(this.w.officers){if(t.id===this.w.officers.flag)this.centerOn(t);else this.showSignals(t)}
    else this.a.say('战术指挥 · 按 Tab 选中单舰或编队');
   }
   return;
  }
  if(d.button===0){
   if(dragging){
    const start=d.start;
    const ids=this.hud.contact.filter(({q,u})=>!u.team&&(q.x-start.x)*(q.x-p.x)<=0&&(q.y-start.y)*(q.y-p.y)<=0).map(v=>v.u.id);
    if(ids.length)this.select(ids,e.shiftKey);
   }else if(t){
    if(!t.team){
     this.select([t.id],e.shiftKey,true);
     const now=performance.now();
     if(this.lastShip===t.id&&now-this.lastClick<350)this.centerOn(t,true);
     this.lastShip=t.id;this.lastClick=now;
    }else this.aim(t.id);
   }else if(this.target)this.aim(0);
   else this.select([]);
  }else if(d.button===2){
   if(t?.team&&!dragging){
    this.aim(t.id);this.a.audio.play('order');return;
   }
   const to=d.world,end=this.worldPoint(p);
   if(!to)return this.a.say('请将镜头转向海面',true);
   if(dragging&&end)to.h=direction(to,end);
   if(this.leader?.path.length>=24&&e.shiftKey)return this.a.say('最多设置 24 个航点',true);
   this.send('course',{p:to,form:this.form,spacing:this.spacing,append:!!e.shiftKey});
  }
 }
 wheel(delta){
  if(this.tools?.active){this.tools.wheel?.(delta);return}
  if(this.pointAim&&this.drag)this.drag.sight=null;
  dollyBattle(this,delta);
 }
 keydown(e){
  if(this.tools?.key(e))return;
  if(this.tools?.active)return;
  const {code}=e;
  if(code==='Escape'&&this.pointAim){e.preventDefault();this.cancelPointAim();return}
  if(code==='KeyJ'&&(!reserveCard(this.w,this.leader)||e.altKey||e.shiftKey||e.ctrlKey||e.metaKey))return;
  const marine=this.w.rules>=6;
  const shortcuts=marine?telegraphKeys:hot;
  if(this.w.officers){
   // The normal photo controls can select the next ship or a division.
   // Catch these before hotkey dispatch, including the Ctrl+A path.
   if((e.ctrlKey||e.metaKey)&&(code==='KeyA'||/^Digit[1-4]$/.test(code))||
      code==='Backquote'||(this.photo&&/^Digit[1-4]$/.test(code))){
    e.preventDefault();return;
   }
   if(e.ctrlKey||e.metaKey)return;
  }
  if(code==='Tab'&&(!this.photo||this.w.officers)){
   e.preventDefault();if(!e.repeat)this.command(['bridge']);return;
  }
  if(code==='KeyE'&&this.w.rules>=10&&e.shiftKey&&!this.photo&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.preventDefault();if(!e.repeat)this.command(['ram']);return;
  }
  if(marine&&code==='Digit0'&&!this.photo&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.preventDefault();if(!e.repeat)this.command(['rate',.5]);return;
  }
  if(this.bridge&&!this.photo){
   if(marine&&(e.ctrlKey||e.metaKey))return;
   // In a standalone drill there is no voyage to write in or measure.
   // Asking for either instrument must never spend smoke or change course.
   if(this.w.rules>=10&&!e.shiftKey&&!e.altKey&&(code==='KeyN'||code==='KeyR')){
    e.preventDefault();
    if(!e.repeat)this.a.say(code==='KeyN'?'生涯航行时可记笔记。Shift + N 放烟。':'生涯航行时可测位。Shift + R 直航。');
    return;
   }
   if(code==='KeyV'&&!e.shiftKey&&!e.altKey){
    e.preventDefault();if(!e.repeat)this.command(['view']);return;
   }
   if(code==='KeyO'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!this.a.options.fullHUD){
    e.preventDefault();if(!e.repeat)this.command(['orders']);return;
   }
   if(motion.includes(code)){
    e.preventDefault();if(e.repeat)return;
    if(marine){
     if(steerKeys.includes(code)){
      this.pressed.add(code);this.syncWheel(true);this.updatePanel();
     }else this.command(['gear',code==='KeyW'||code==='ArrowUp'?1:-1]);
     return;
    }
    if(code==='KeyW'||code==='ArrowUp')this.command(['sail']);
    else if(code==='KeyS'||code==='ArrowDown')this.command(['hold']);
    else {
     this.pressed.add(code);
     this.command(['turn',code==='KeyA'||code==='ArrowLeft'?-25:25]);
     this.nextTurn=this.w.tick+5;
    }
    return;
   }
   if(/^Digit[124]$/.test(code)){e.preventDefault();if(!e.repeat)this.command(['rate',code.slice(-1)]);return}
   if(!shortcuts[code]||code==='Backquote')return;
  }
  if((e.ctrlKey||e.metaKey)&&code==='KeyA'){e.preventDefault();this.command(['all']);return}
  if(/^Digit[1-4]$/.test(code)){e.preventDefault();if(!e.repeat)this.command(['group',code.slice(-1)],e);return}
  if(e.ctrlKey||e.metaKey)return;
  if(motion.includes(code)){e.preventDefault();this.pressed.add(code);return}
  if(shortcuts[code]){
   e.preventDefault();
   if(!e.repeat&&(!this.photo||['play','photo','follow','m','cycle'].includes(shortcuts[code])))this.command(shortcuts[code].split(':'),e);
  }
 }
 leaveWater(){
  if(this.pointAim&&this.drag)this.drag.sight=null;
  this.pointerOnWater=false;this.hover=0;this.hud?.watch?.hide();
 }
 resetInput(){
  if(this.pointAim)this.cancelPointAim();
  this.leaveWater();
  this.wingForms=false;
  this.wheelHold=null;this.wheelStart=null;
  if(this.w.rules>=6)this.syncWheel(false,true);
  this.pressed.clear();this.drag=null;this.inspectSkill=false;this.inspectAux=false;this.inspectUltimate=false;this.turning=false;this.toolMenu=false;
  if(this.ordersOpen){this.ordersOpen=false;this.refresh=0}
 }
 camera(dt){
  const v=this.view,k=this.pressed;
  const x=+(k.has('KeyD')||k.has('ArrowRight'))-+(k.has('KeyA')||k.has('ArrowLeft'));
  const z=+(k.has('KeyS')||k.has('ArrowDown'))-+(k.has('KeyW')||k.has('ArrowUp'));
  // The archive's pose is restored by the host after construction. Older
  // builds always saved a camera looking due north, even under a turn.
  const restore=!!this.resumeView;
  if(this.resumeView){
   const flag=bridgeCaptain(this.w);
   if(flag&&this.resumeView[2]===PI/2&&v.yaw===PI/2){
    v.yaw=sternYaw(flag.h);this.opening=null;
    if(this.bridge)this.trackLead(0,true);
   }
   this.resumeView=null;
  }
  // Hold the sea projection steady while the cursor sets a rectangle or
  // gives a course a final bearing. Ship movement and the clock continue.
  if(this.drag?.area&&this.drag.button!==1&&!this.bridge)return;
  if(!this.bridge||this.photo||this.wide||!this.leader)v.distance=ease(v.distance,this.distance,13,dt);
  if(!this.photo&&!this.wide&&!this.drag){
   this.lookHold=Math.max(0,(this.lookHold||0)-dt);
   const helm=this.bridge?this.leader:live(this.w,this.follow);
   if(helm&&!this.lookHold)v.yaw=followYaw(v.yaw,(this.frames?.pose(helm).h??helm.h)+(this.bridge?this.sweep||0:0),dt);
  }
  if(onDeck(this)&&this.leader)v.yaw=sternYaw((this.frames?.pose(this.leader)?.h??this.leader.h)+this.look);
  if(this.bridge&&!this.photo){if(!this.wide)this.trackLead(dt,false,restore);return}
  if(x||z){
   this.follow=0;
   const len=dt*(v.distance*.468+32)/Math.hypot(x,z)*this.a.options.sensitivity;
   v.center.x+=(x*Math.sin(v.yaw)+z*Math.cos(v.yaw))*len;
   v.center.z+=(-x*Math.cos(v.yaw)+z*Math.sin(v.yaw))*len;
   const bound=this.w.bound*1.12;
   v.center.x=clamp(v.center.x,-bound,bound);v.center.z=clamp(v.center.z,-bound,bound);
  }
  const followed=live(this.w,this.follow),t=this.frames?.pose(followed)??followed;
  if(t){v.center.x=t.x;v.center.z=t.z;v.center.y=clamp(t.s.length*.12,3,11)}
  else this.follow=0;
 }
 events(){
  const w=this.w,v=this.view;
  const due=this.frames?.arrived;
  if(due?!due.length:w.event===this.lastEffect)return;
  for(const e of due??w.events){
   if(!due&&e.id<=this.lastEffect)continue;
   const sound=this.a.audio.battleEvent?.(e,v,v.eye?.ship?.v?.id??w.flag);
   if(!sound)continue;
   const amp=clamp(240/(dist(v.center,e)+v.distance*.29),.13,.91);

   if(this.a.options.shake&&!this.a.options.reduced&&(['shot','big'].includes(sound)||e.kind==='crash'))this.shake=Math.min(.6,this.shake+.44*amp);
  }
  this.lastEffect=w.event;
 }
 afterImpact(show){
  if(this.ending)return;
  const length=this.a.options.reduced?0:aftermathLength(this.w,this.view);
  if(!length){show();return}
  this.frames.shots.length=0;
  if(this.frames.arrived)this.frames.arrived.length=0;
  this.ending=new BattleEnding(this,length,show);
 }
 frame(dt){
  if(this.ending?.show&&!this.a.modal){this.ending.advance(dt);return}
  if(this.a.modal||this.finished){
   this.console?.update(this.a.W,this.a.H,0,true,this.w.time);
   this.hud.watch?.hide();
   this.a.audio.machinery?.(null,null,false,true);
   return;
  }
  const w=this.w,v=this.view,prev=w.time;
  if(w.rules>=6&&this.bridge&&!this.photo)this.syncWheel();
  if(!this.paused){
   this.acc+=dt*this.rate;
   while(this.acc>=STEP&&!w.outcome){
    if(w.rules<6&&this.bridge&&!this.photo&&this.leader){
     const k=this.pressed,dir=+(k.has('KeyD')||k.has('ArrowRight'))-+(k.has('KeyA')||k.has('ArrowLeft'));
     if(dir&&w.tick>=this.nextTurn){
      this.send('turn',{amount:dir*25},false);this.nextTurn=w.tick+5;this.turning=true;
     }else if(!dir&&this.turning){
      this.send('sail',{},false);this.turning=false;
     }
    }
    // Store only the pair that will be shown, including at 4× speed.
    if(this.acc<2*STEP)this.frames?.beforeTick();
    tick(w);this.acc-=STEP;
   }
  }
  const presentation=this.frames?.sample(this.acc)??w.time;
  if(this.frames)this.frames.reduced=!!this.a.options.reduced;
  if(this.frames)this.frames.shake=!!this.a.options.shake;
  this.selection=this.selection.filter(id=>live(w,id));
  if(w.officers&&!w.outcome)this.alignCaptain();
  else if(this.bridge&&!this.leader&&!w.outcome&&active(w,0).length){
   if(w.rules>=6)this.resetInput();
   this.setBridgeCamera();this.a.say('旗舰失去动力，转移指挥至「'+this.leader.name+'」');
  }
  if(!live(w,this.targetId))this.targetId=0;
  if(this.pointAim&&!pointing(this))this.cancelPointAim();
  this.camera(dt);updateSeat(this);this.events();
  const ear=this.leader;
  if(w.skyOrigin&&this.skyTick!==w.tick){
   this.skyTick=w.tick;
   const air=this.actionAir=tacticalSky(w.skyOrigin,w.time,unit(w,w.flag),w.atSea);
   v.wind=w.wind;v.windSpeed=7+11*air.pressure;
   v.sailingSky(skyPosition(air,air.p,air.bank),air.front,air.bank);
  }
  this.a.audio.machinery?.(ear,ear?.s,!!this.bridge,this.paused,{weather:w.weather,bank:this.actionAir?.bank,listenerHeading:v.eye?ear.h+this.look:v.yaw-PI});
  const y=v.center.y;
  if(this.shake>.003&&!this.paused){v.center.y+=Math.sin(presentation*41)*this.shake;this.shake*=Math.exp(-dt*8)}
  this.syncConsole();
  v.render(presentation,this.frames?.dt??w.time-prev);v.center.y=y;
  this.hud.draw(presentation);
  this.tools?.update(dt);
  this.refresh-=dt;
  if(this.refresh<=0){this.updatePanel();this.refresh=.142}
  else if(!this.photo&&this.mapBounds&&Math.abs(angle(v.yaw-this.mapBounds.yaw))>.014){
   // Keep fast turns in register without rebuilding the whole command deck.
   minimap(this,this.hud.levels);
   if(this.bridge){
    const rose=this.a.screen.querySelector('.windRose');
    if(rose&&ear){
     rose.style.setProperty('--course',ear.h+PI/2+'rad');
     rose.firstElementChild.style.transform='rotate('+(PI/2-v.yaw)+'rad)';
    }
   }else{
    const wind=this.a.screen.querySelector('#weather>span');
    if(wind)wind.style.transform='rotate('+(w.wind+PI-v.yaw)+'rad)';
   }
  }
  if(w.outcome){
   this.a.audio.machinery?.(null,null,false,true);
   this.finished=true;this.hud.clear();this.resetInput();
   this.a.battleEnd(w.outcome);
  }
 }
}
