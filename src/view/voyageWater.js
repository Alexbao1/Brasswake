import {smooth} from '../math.js';

// UV cycles per game second, paired with the local origin to keep float
// precision even far from the chart centre. The noise map repeats.
const layers=[
 [.0059,.0021,-.008],[.019,-.0114,.00589],[.049,.05684,-.03528],
 [.17,-.0731,-.1275],[.365,.05475,-.12045],[.00096,.00096,-.00096]
];
export function waterOffsets(out,x,z,time){
 for(let i=0;i<layers.length;i++){
  const [size,u,v]=layers[i],swap=i===1||i===3;
  out[i*2]=((swap?z:x)*size+u*time)%1;
  out[i*2+1]=((swap?x:z)*size+v*time)%1;
 }
 return out;
}

export class VoyageWater{
 constructor(){this.owner=null;this.elapsed=this.blur=this.delta=this.distance=this.span=0}
 sync(n,t,dt,from,metres){
  const same=n&&n===this.owner&&t>=this.stamp&&n.time>=this.last;
  const live=n&&Number.isFinite(from);
  const step=live?n.time-from:same?n.time-this.last:0;
  // A render-only caller may seek a saved watch. Never emit an entire
  // journey's effects on that frame. Live sailing supplies both endpoints.
  const valid=step>0&&(live||dt>0&&step<=Math.min(.25,dt)*32+.0001);
  if(!same){
   this.elapsed=n?t:0;
   this.distance=this.blur=0;
  }
  if(live)this.elapsed=n.time;
  this.owner=n??null;this.stamp=t;this.last=n?.time;
  this.span=0;
  this.delta=valid?step:0;
  if(!valid)return;
  if(!live)this.elapsed+=step;
  const lead=n.fleet?.[0];
  // Exclude chart-only translation. Long exposures soften the streaks
  // instead of slowing them down relative to hull and water.
  const travel=Number.isFinite(metres)?metres:Math.abs(lead?.speed||0)*step;
  this.distance=(this.distance+travel)%65536;
  this.span=travel;
  const target=smooth((step-.083)/.8);
  this.blur+=(target-this.blur)*(-Math.expm1(-dt*9));
 }
}
