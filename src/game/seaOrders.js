// Grid columns increase to starboard. Rows run from the bow to the stern.
// A station belongs to a hull serial, never to the index of a roster card.
import {dist,xy,clamp} from '../math.js';
import {berths,shores,localPoint,globalPoint} from './archipelago.js';
import {captainOf,watchAt} from './captains.js';
import {replyTime} from './deckCrew.js';

export const formations={screen:'环护',wake:'纵列',wedge:'前哨',abreast:'横列',custom:'自定'};
export const formationUse={
 screen:'前出瞭望，后卫压阵。给中间的旗舰留出转向水域。',
 wake:'沿旗舰航迹单列跟进。过窄水道前，提前发令。',
 wedge:'两翼前出，换取较早的敌情。急转时外翼可能掉队。',
 abreast:'展开搜索。遇岛、会船前先收拢。',
 custom:'按港内阵位图各就各位。旗号只能传令，转向和追赶仍需时间。'
};
export const SPACING=116,GRID=9,CENTER=40;
// The two largest keels must fit even in adjacent fore-and-aft cells.
// Formation edits still change only a target, never the current position.
export function stationPitch(info){
 if(info.length<2)return SPACING;
 const lengths=info.map(s=>s.length).sort((a,b)=>b-a);
 return Math.max(SPACING,Math.ceil((lengths[0]+lengths[1])*.5+42));
}
const layout={
 screen:[[1,-1],[-1,1],[1,1],[-1,-1],[2,0],[-2,0],[0,-2],[0,2],[2,-2],[-2,2],[2,2]],
 wedge:[[1,-1],[1,1],[2,-2],[2,2],[3,-3],[3,3],[-1,-1],[-1,1],[-2,-2],[-2,2],[-2,0]],
 abreast:[[0,-1],[0,1],[0,-2],[0,2],[0,-3],[0,3],[0,-4],[0,4],[-1,-1],[-1,1],[-1,0]]
};
const toCell=([forward,right])=>CENTER+right-GRID*forward;
export const validCell=i=>Number.isInteger(i)&&i>=0&&i<GRID*GRID&&i!==CENTER;
const fromCell=i=>[4-Math.floor(i/GRID),i%GRID-4];
export function board(c,preset='custom'){
 const n=c.cruise||{},result={},used=new Set([CENTER]);
 const ids=c.fleet.slice(1);
 if(preset==='custom')for(const id of ids){
  const k=n.custom?.[id];
  if(validCell(k)&&!used.has(k)){used.add(k);result[id]=k}
 }
 const cells=(layout[preset]||layout.screen).map(toCell);
 if(preset==='wake')cells.splice(0,cells.length,...[49,58,67,76,48,57,66,75,50,59,68]);
 for(const id of ids)if(result[id]==null){
  const k=cells.find(j=>!used.has(j));
  used.add(k);result[id]=k;
 }
 return result;
}
export function setStation(c,id,cell){
 const n=c.cruise;
 if(!n||n.underway||!validCell(cell)||!c.fleet.slice(1).includes(id))return false;
 const map=board(c,n.form);
 const other=c.fleet.slice(1).find(v=>map[v]===cell);
 if(other)map[other]=map[id];
 map[id]=cell;n.form='custom';n.custom=map;
 return true;
}
export function offset(n,i){
 if(i===0)return [0,0];
 let pair;
 if(n.form==='wake')pair=[-i,0];
 else if(n.form==='custom')pair=fromCell(n.custom[n.fleet[i].id]);
 else pair=layout[n.form][i-1];
 const pitch=n.pitch||SPACING;
 return [pair[0]*pitch,pair[1]*pitch];
}
export function stationAt(n,i,front=n.fleet[0]){
 let [f,r]=offset(n,i);
 if(i&&n.detail?.kind==='retire'&&n.detail.go!=null){
  const d=n.pitch||SPACING;
  f=-Math.ceil(i/2)*d;r=(i%2?-.68:.68)*d;
 }
 // During an agreed pilotage run the inner wing must not chase an
 // impossible station through the quay. Let both files trail in the pool.
 if(i&&n.approach&&n.path.length<=2&&dist(front,berths[n.approach.port])<1110){
  const {port,side}=n.approach,land=shores[port];
  const q=localPoint(land,front),row=Math.floor((i-1)/2);
  const inner=(i%2===0)===(side>0);
  const x=q.x+side*(row*(n.pitch||SPACING)+(inner?120:35));
  const z=land.r+(inner?179:303);
  return {...globalPoint(land,x,z),h:land.yaw+(side>0?Math.PI:0)};
 }
 let p=front;
 // A following ship rounds the same bend later. Screen vessels hold a
 // bearing on the guide, so the flank has to cover more water on a turn.
 if(n.form==='wake'&&i){
  for(const q of n.wake||[]){
   const d=dist(p,q);
   if(d>-f)break;
   f+=d;p=q;
  }
 }
 return {...xy(p,f,r),h:p.h};
}
export function hoist(c,form,fog=false){
 const n=c.cruise;
 if(!n?.underway||!Object.hasOwn(formations,form)||n.fleet.length<2||c.battle)return '现在不能挂旗';
 if(n.detail)return '先收回正在用的信号旗。';
 if(n.form===form)return '已在执行这套阵位';
 const lead=c.ships.find(s=>s.id===c.fleet[0]);
 const replies=n.fleet.slice(1).map(p=>{
  const officer=captainOf(watchAt(c,p.id).captain);
  const d=dist(n.fleet[0],p);
  return Math.round((1.4+officer.reply+d/156+(fog?1.8:0)+Math.max(0,d-480)/120)*replyTime(lead,c.ships.find(s=>s.id===p.id))*10)/10;
 });
 n.signal={form,at:n.time,replies};return '';
}
export function flagState(n){
 const f=n.signal;
 if(!f)return null;
 const elapsed=n.time-f.at,left=Math.max(...f.replies)-elapsed;
 const ready=f.replies.filter(t=>t<=elapsed).length;
 return {form:f.form,left:Math.max(0,left),ready,total:f.replies.length,execute:left<=0};
}
export function lowerFlag(n){
 const state=flagState(n);
 if(!state)return '尚未挂旗';
 if(!state.execute)return '等各舰回旗后再落旗';
 n.form=state.form;n.signal=null;return '';
}
export const cancelFlag=n=>{n.signal=null};
export function formationReport(n){
 let worst=0,out=0,laggard=0;
 for(let i=1;i<n.fleet.length;i++){
  const d=dist(stationAt(n,i),n.fleet[i]);
  if(d>(n.pitch||SPACING)*.72)out++;
  if(d>worst){worst=d;laggard=n.fleet[i].id}
 }
 return {worst,out,laggard,cohesion:1-clamp((worst-24)/180)};
}
