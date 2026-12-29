import {dist,heading} from '../math.js';
import {TACTICS,captainOf} from '../game/captains.js';
import {active,live} from '../sim/world.js';
import {addressees,flagshipId,secondsLeft} from '../sim/officers.js';
import {intelLevel} from '../sim/battleIntel.js';
import {station} from '../sim/helm.js';
import {contactName,contactPoint} from './battleIntel.js';
import {wingFormName} from './wingPanel.js';

export function boardState(w,arg){
 const scope=Number.isInteger(arg)?{ship:arg}:arg||{};
 const flag=live(w,flagshipId(w)),wing=addressees(w);
 const ships=wing.filter(u=>scope.ships?scope.ships.includes(u.id):scope.ship?u.id===scope.ship:!scope.division||u.division===scope.division);
 const contacts=[];
 for(const u of active(w,1)){
  const level=intelLevel(w,u),point=contactPoint(u,level);
  if(point)contacts.push({id:u.id,level,point,name:contactName(w,u,level)});
 }
 const aim=scope.aim??scope.enemy??0;
 const target=contacts.find(t=>t.id===aim)||[flag,...wing].find(u=>u?.id===aim);
 return {scope,flag,wing,ships,contacts,aim,target};
}
export function chooseSignal(w,arg,verb,id){
 const {wing,ships,aim,scope}=boardState(w,arg);
 const ids=ships.map(u=>u.id);
 if(verb==='aim'||verb==='enemy')return {...scope,aim:id};
 if(verb==='group')return {ships:wing.filter(u=>!id||u.division===id).map(u=>u.id),aim};
 if(verb==='clear')return {ships:[],aim};
 if(verb==='ship')return {ships:[id],aim};
 if(verb==='pick'&&wing.some(u=>u.id===id)){
  const next=scope.ships||scope.ship||scope.division?ids:[];
  return {ships:next.includes(id)?next.filter(k=>k!==id):[...next,id],aim};
 }
 return scope;
}
export function pendingText(w,p){
 const waiting=(q,label)=>q?label+' '+(Math.ceil(secondsLeft(w,q)*10)/10)+'秒':'';
 const to=q=>{
  if(!q?.target)return '';
  const ship=live(w,q.target);
  if(!ship||intelLevel(w,ship)==='unknown')return '→失联';
  return '→'+(ship.team?contactName(w,ship):ship.name);
 };
 return [waiting(p.pending,(TACTICS[p.pending?.tactic]?.short||'舰技')+to(p.pending)),
  waiting(p.pendingForm,wingFormName(p.pendingForm?.form)),waiting(p.pendingDevice,'舰技'+to(p.pendingDevice))].filter(Boolean).join(' · ');
}
export function course(w,u){
 if(u.team)return [];
 if(u.guide&&live(w,u.guide)?.trail){
  const point=station(w,u);
  if(point&&Number.isFinite(point.x+point.z))return [point];
 }
 return u.path||[];
}
export function signalIdentity(u){
 if(!u||u.team||u.disabled)return '';
 const name=u.watch?captainOf(u.watch.captain).name:'';
 return [u.serial>0?u.serial+' 号':'',name].filter(Boolean).join(' · ');
}
// Keep identity separate from orders. On the hover card the name and
// captain are already printed, and a ship name may itself contain " · ".
export function planFields(w,u){
 const p=u.watch,route=course(w,u),wait=p&&pendingText(w,p);
 const t=live(w,u.attack||p?.target);
 const target=t?.team&&intelLevel(w,t)!=='unknown'?contactName(w,t):'';
 const task=p?TACTICS[p.tactic]?.short:'旗舰';
 const courseText=route.length?(u.guide?'距阵位 ':'下个航点 ')+Math.round(dist(u,route[0]))+' 米':
  Number.isFinite(u.h)?'艏向 '+heading(u.h):'';
 const orders=[task,p?.station,target,p&&wingFormName(p.formation)].filter(Boolean).join(' · ');
 return {courseText,orders,task,pending:wait?'待传达 '+wait:''};
}
export function friendlyPlan(w,u){
 if(!u||u.team||u.disabled)return '';
 const {courseText,orders,pending}=planFields(w,u);
 return [signalIdentity(u),orders,courseText,pending].filter(Boolean).join(' · ');
}

// Coordinates use only plotted observations. Offset crowded hit areas, leaving
// the original position and a fine leader at the true scale of the chart.
export function plotBoard(w,state){
 const points=[state.flag,...state.wing].filter(Boolean).map(u=>({id:u.id,point:u,u}));
 points.push(...state.contacts);
 const xs=points.map(t=>t.point.x),zs=points.map(t=>t.point.z);
 const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 const scale=Math.min(.9,480/Math.max(1,x1-x0),324/Math.max(1,z1-z0));
 const project=p=>[280+(p.x-(x0+x1)/2)*scale,200+(p.z-(z0+z1)/2)*scale];
 const marks=[];
 for(const t of points){
  const [x,y]=project(t.point);
  let a=x,b=y;
  for(let i=1;i<600&&marks.some(m=>Math.hypot(a-m.a,b-m.b)<41);i++){
   const r=12*Math.sqrt(i);
   a=Math.max(21,Math.min(539,x+r*Math.cos(i*2.4)));
   b=Math.max(21,Math.min(379,y+r*Math.sin(i*2.4)));
  }
  marks.push({...t,x,y,a,b});
 }
 return {marks,project,scale};
}
