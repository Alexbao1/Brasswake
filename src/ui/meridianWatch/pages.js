import {berths,bounds} from '../../game/archipelago.js';
import {markOrigin} from '../../game/paperLog.js';
import {enterCross} from '../../game/emberLens.js';
import {deckClock,ringReference,ringPrints,paperCopy} from '../../game/polarSight.js';
import {printedPort} from '../seaChart.js';
import {observedLog,fineOptics} from './mechanism.js';

// Opaque identity, not a view of the campaign. Each deployment has its
// own scratch paper, and naval combat has no setters into the cruise.
const sessions=new WeakMap();
function session(v){
 const log=observedLog(v);
 if(!sessions.has(log))sessions.set(log,{atSea:{},onDuty:{}});
 const s=sessions.get(log);
 return v.tactical?s.onDuty:s.atSea;
}
export const isDesk=key=>key==='atlas'||key==='almanac';
export const sheetReady=v=>!!v.n.ember&&!!v.a.meridian;
export const inBounds=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=bounds.left&&p.x<=bounds.right&&p.z>=bounds.top&&p.z<=bounds.bottom;
export function mountPage(v,node,which,leave,steer){
 const {a,n,c}=v,readOnly=!!v.tactical,log=observedLog(v);
 const key=session(v),items=ringPrints({ember:log});
 const state={key,readOnly};
 const opening=v.openMeridian.bind(v);
 let disposed=false;
 const active=()=>!disposed&&!a.modal&&observedLog(v)===log&&(readOnly||c.cruise===n);
 const go=(name,id)=>{if(active())opening(name,id)};
 const close=()=>{if(active())leave()};
 node.classList.add('meridianSheet');
 node.replaceChildren();
 let release;
 if(which==='atlas'){
  const chart={...state,pencil:log.pencil?{...log.pencil}:null,
   ports:berths.filter(port=>printedPort(c,port)).map(p=>p.id),
   sites:[...(c.tide?.sites??[])]};
  const actions={close,book:()=>go('almanac'),legacy:()=>go('legacy')};
  if(!readOnly){
   actions.glass=()=>go('sight');
   actions.mark=p=>{
    if(!active()||p!==null&&!inBounds(p))return false;
    // A measured line does not select a mark. Even the last spot in the
    // notebook is used only if the player has actually drawn a circle.
    const print=items.at(v.plateIndex??-1);
    if(!p||!print||!enterCross(n,p,print))markOrigin(n,p);
    a.persist();return true;
   };
   actions.steer=(end,start)=>active()&&inBounds(end)&&inBounds(start)&&steer(end,start);
  }
  release=a.meridian.chart(node,chart,actions);
 }else{
  const index=items[v.plateIndex]?v.plateIndex:items.length-1;
  release=a.meridian.book(node,{...state,index,clock:deckClock(n,fineOptics(v)),plates:items.map(paperCopy)},{
   close,chart:()=>go('atlas'),read:i=>{if(Number.isInteger(i)&&items[i])go('plate',i)},reference:ringReference
  });
 }
 return ()=>{disposed=true;release?.();node.classList.remove('meridianSheet')};
}
