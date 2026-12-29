// The paper chart is a copy of the navigator's book. No hull, true
// heading, GPS track or helmsman's private waypoints enter this module.
import {clamp,dist,direction} from '../math.js';
import {bounds,berths} from './archipelago.js';
import {plotRadius} from './chartPosition.js';
const nm=1852;
function onGrid(point,step){
 const snap=v=>Math.round(v/step)*step;
 return {x:clamp(snap(point.x),bounds.left,bounds.right),z:clamp(snap(point.z),bounds.top,bounds.bottom)};
}
// A shore reference and a navigator's estimate answer different questions.
// Never use the moving hull, even when the log has no reliable fix.
export const departureBuoy=n=>berths[n.home]||berths[0];
// Both axes have the same zero, even at a port whose world coordinates
// are not multiples of the cell size. Zoom changes the spacing of the
// printed numerals, never the units on an instrument slip.
export const plotCell=nm/20;
export function gridOffset(n,p){
 const base=departureBuoy(n);
 // Subtracting a six-digit east coordinate can put a half-cell a few
 // ulps either side of the boundary. Break exact ties away from zero.
 const count=d=>Math.sign(d)*Math.round(Math.abs(d)/plotCell+1e-10)||0;
 return {east:count(p.x-base.x),north:count(base.z-p.z)};
}
export function gridCross(n,p){
 const base=departureBuoy(n),{east,north}=gridOffset(n,p);
 return {x:clamp(base.x+east*plotCell,bounds.left,bounds.right),
  z:clamp(base.z-north*plotCell,bounds.top,bounds.bottom)};
}
export function gridWords({east,north}){
 const axis=(v,a,b)=>v?(v>0?a:b)+Math.abs(v)+' 格':a+b+' 0 格';
 return axis(east,'东','西')+'　'+axis(north,'北','南');
}
export function sightReceipt(n,fix=n.lastFix){
 if(n.ember)return null;
 const p=fix?.paper;
 if(n.plotByHand!==true||!Number.isFinite(p?.x)||!Number.isFinite(p?.z)||
    p.x<bounds.left||p.x>bounds.right||p.z<bounds.top||p.z>bounds.bottom)return null;
 // Budget the half-diagonal rather than exposing the distance from the
 // rounded cross to the actual fix or to the hidden hull.
 const residual=Number.isFinite(fix.precision)&&fix.precision>=0?fix.precision:100;
 return {base:departureBuoy(n).name,...gridOffset(n,p),
  precision:Math.ceil((residual+Math.SQRT1_2*plotCell)/10)*10,combat:fix.combat===true};
}
export function sightReceiptText(n,fix=n.lastFix){
 const r=sightReceipt(n,fix);
 return r?r.base+'外锚地　'+gridWords(r)+'　误差约 '+r.precision+' 米':'';
}
// A mark on the paper cannot travel with the hull. In particular the
// shore correction rewrites plot.fixX every tick. Only legacy records
// need a matching timestamp to recover the observation from the plot.
const marks=new WeakMap();
// resetPassage creates a fresh log of crossed weather fronts on each
// departure. Only its identity is used. The old formation board is also
// replaced when a captain changes station or the convoy resumes a battle.
export const handChart=n=>!!n.ember||n.plotByHand===true;
export const paperSession=n=>handChart(n)?(n.fronts??n.custom):n.custom;
function sheetRecord(n){
 const base=departureBuoy(n),byHand=handChart(n);
 const fix=byHand?null:n.lastFix,leg=paperSession(n);
 let m=marks.get(n);
 if(!m||m.home!==base||m.leg!==leg||m.fix!==fix||m.byHand!==byHand){
  m={home:base,leg,fix,byHand};
  if(n.ember?.pencil)m.manual={...n.ember.pencil};
  marks.set(n,m);
 }
 if(fix&&!m.sight){
  const paper=fix.paper,plot=n.plot;
  if(Number.isFinite(paper?.x)&&Number.isFinite(paper?.z)){
   m.sight=onGrid(paper,.05*nm);
  }else if(!paper&&plot&&Math.abs(fix.at-plot.at)<.001&&
           Number.isFinite(plot.fixX)&&Number.isFinite(plot.fixZ)){
   m.sight=onGrid({x:plot.fixX,z:plot.fixZ},.05*nm);
  }
 }
 return m;
}
export function sheetOrigin(n){
 const m=sheetRecord(n);
 return m.manual||m.sight||m.home;
}
export function sheetSource(n){
 const m=sheetRecord(n);
 return m.manual?'手标纸位':m.sight?(m.fix.combat?'战时测位记录':'上次实测'):'出发外锚地';
}
export function markOrigin(n,p){
 const m=sheetRecord(n);
 if(!p)delete m.manual;
 else if(Number.isFinite(p.x)&&Number.isFinite(p.z))m.manual=n.ember?{x:clamp(p.x,bounds.left,bounds.right),z:clamp(p.z,bounds.top,bounds.bottom)}:m.byHand?gridCross(n,p):onGrid(p,10);
 if(n.ember){
  if(m.manual)n.ember.pencil={...m.manual};else delete n.ember.pencil;
 }
 return sheetOrigin(n);
}
// A tactical map owns a disposable cruise clone. It may inherit the
// captain's existing pencil cross, but never writes back to the voyage.
export function copyPaperOrigin(n,copy){
 if(!copy||n===copy||!handChart(n)||!handChart(copy)||copy.home!==n.home)return;
 markOrigin(copy,sheetRecord(n).manual);
}
export function paperLog(n){
 const p=n.plot;
 if(handChart(n)){
  const {x,z}=sheetOrigin(n);
  return {center:{x,z},radius:sightReceipt(n)?.precision??0,
   run:(n.legMiles||0)/nm,source:sheetSource(n),uncertain:!!p&&(p.battleAt!=null||plotRadius(n)>540)};
 }
 const base=departureBuoy(n);
 if(!p)return {center:onGrid(base,.2*nm),radius:500,run:0,source:'离港记录',uncertain:false};
 const last=n.lastFix&&(n.lastFix.combat===true||Math.abs(n.lastFix.at-p.at)<.1)?n.lastFix:null;
 const residual=last?.precision??(last?100:135);
 const drift=plotRadius(n);
 // Round the pencil copy independently of zoom. All tools see exactly
 // this copy, even when the helmsman is steering or a port is in sight.
 const cell=(drift>2600?1:drift>1150?.5:drift>420?.25:residual>=210?.2:residual<80?.05:.1)*nm;
 const center=onGrid(p,cell);
 const radius=50*Math.ceil((Math.hypot(drift,residual)+cell*.71)/50);
 const source=last?.combat===true?'战时测位记录':p.battleAt!=null?'接战前的记录':last?last.light!=null?'灯塔测位':
  last.kind==='star'?'北辰测位':last.kind==='moon'?'月亮测位':last.kind==='sun'?'太阳测位':'航海士代测':
  dist({x:p.fixX,z:p.fixZ},base)<560?'离港记录':'岸标记录';
 return {center,radius,run:p.miles/nm,source,uncertain:p.battleAt!=null||drift>540};
}
export function paperPointOf(n){
 if(!handChart(n))return paperLog(n).center;
 const {x,z}=sheetOrigin(n);
 return {x,z};
}
export function paperLeg(n,pin){
 const from=sheetOrigin(n),range=dist(from,pin);
 // The paper pin is ruled to tenths of a mile. Rounding the estimate
 // to the world grid can put a harbour up to half a square away in
 // either axis, even when the captain has not left its buoy.
 if(handChart(n)?range<.1:Math.abs(from.x-pin.x)<nm*.05&&Math.abs(from.z-pin.z)<nm*.05)return null;
 return {pin,course:direction(from,pin),range};
}
export function approximateRange(p,q){
 const r=dist(p,q);
 return r>=nm?'约 '+(r/nm).toFixed(1)+' 海里':r<50?'不足 50 米':'约 '+(Math.round(r/50)*50)+' 米';
}
export function logRange(r){
 return r<1000?r+' 米':(r/1000).toFixed(1)+' 千米';
}
// Same rectangular axes as the old merchant's letter, in tenths of a mile.
export function traverseReading(n){
 if(handChart(n))return '';
 const p=n.plot,origin={x:p.fixX,z:p.fixZ};
 const offset=(delta,positive,negative)=>Math.abs(delta)<.05*nm?'':(delta<0?negative:positive)+(Math.abs(delta)/nm).toFixed(1);
 return [offset(p.x-origin.x,'东','西'),offset(origin.z-p.z,'北','南')].filter(Boolean).join('　');
}
export function canDelegate(n,visual){
 if(visual||!n.plot)return true;
 const p=paperLog(n);
 return !p.uncertain;
}
