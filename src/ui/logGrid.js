import {handChart} from '../game/paperLog.js';
// The navigator's ruled paper has its own scale and zero. Opening it
// never moves the atlas or borrows its compass foot.
import {clamp} from '../math.js';
import {bounds} from '../game/archipelago.js';
import {mile} from '../game/openingPassage.js';
import {departureBuoy,sheetOrigin,paperSession} from '../game/paperLog.js';
import {plotSpace,onSheet} from './paperScale.js';
import {pencilCross} from './plotChart.js';

const scales=[96,66,44,30,20,13,8,5,3,2,1.4];
const gridSteps=[10,5,2,1,.5,.2,.1];
const views=new WeakMap();
const gridFor=span=>gridSteps.findLast(s=>s*14*1.01>=span/mile)??.1;
const middle={x:(bounds.left+bounds.right)/2,z:(bounds.top+bounds.bottom)/2};
export function logView(canvas,n,pin,first,readOnly){
 const {width:w,height:h}=canvas;
 // A cross at the polar limit otherwise loses half its arms. Reserve
 // room for the entire pencil mark when fitting a long voyage.
 const margin=Math.min(36,w/12,h/12);
 const world=w/plotSpace({width:w-margin*2,height:h-margin*2}).k;
 const widths=[world,...scales.map(x=>x*mile).filter(x=>x<world)];
 const base=departureBuoy(n),from=sheetOrigin(n),hand=handChart(n);
 const fit=mark=>{
  const start=sheetOrigin(n),points=mark?[base,start,mark]:[base,start];
  // Keep the first merchant's original 44 mile grid, even before the
  // crew has picked a point. No destination coordinates are consulted.
  if(!hand&&first&&points.every(q=>Math.abs(q.x-base.x-18*mile)<20*mile&&
      Math.abs(q.z-base.z+11*mile)<15*mile)){
   return {x:base.x+18*mile,z:base.z-11*mile,span:44*mile};
  }
  const x=points.map(p=>p.x),z=points.map(p=>p.z);
  const left=Math.min(...x),right=Math.max(...x),top=Math.min(...z),bottom=Math.max(...z);
  const need=Math.max((hand?3:8)*mile,(right-left)*1.26,(bottom-top)*w/h*1.28);
  const span=widths.findLast(d=>d>=need)??world;
  return span===world?{...middle,span}:{x:(left+right)/2,z:(bottom+top)/2,span};
 };
 const last=views.get(n);
 const key=(hand?['hand',n.home,readOnly,from.x,from.z,w,h]:
  [n.time,n.home,n.route,n.mark?.x,n.mark?.z,first,readOnly,from.x,from.z,w,h]).join('/');
 const view={key,...(last?.key===key&&(!hand||last.leg===paperSession(n))?last:fit(pin))};
 if(hand)view.leg=paperSession(n);
 views.set(n,view);
 const apply=value=>Object.assign(view,value);
 const set=(x,z)=>apply(onSheet(x,z));
 const change=(cmd,mark,[u,v]=[w/2,h/2])=>{
  if(cmd==='fit'){apply(fit(mark));return true}
  if(cmd==='all'){apply({...middle,span:world});return true}
  if(cmd==='near'){apply({...sheetOrigin(n),span:(hand?2:5)*mile});return true}
  if(cmd!=='in'&&cmd!=='out')return false;
  const i=widths.indexOf(view.span),span=widths[i+(cmd==='in'?1:-1)];
  if(!span)return false;
  if(span===world)apply({...middle,span});
  else{
   const delta=(view.span-span)/w;
   set(view.x+(u-w/2)*delta,view.z+(v-h/2)*delta);
   view.span=span;
  }
  return true;
 };
 return {
  change,active:()=>views.get(n)===view,full:()=>view.span===world,
  center:p=>set(p.x,p.z),
  reveal(p){
   const scale=w/view.span;
   if(Math.abs(p.x-view.x)*scale<w/2-36&&Math.abs(p.z-view.z)*scale<h/2-36)return false;
   if(view.span===world)return false;
   set(p.x,p.z);return true;
  },
  sheet:()=>({letter:true,level:view.span<=8*mile?2:1,x:view.x,z:view.z,span:view.span,readOnly}),
  min:()=>view.span===widths.at(-1)
 };
}

// The annotations use signed cardinal offsets in the chart's own frame.
// A grid number belongs to the departure buoy, never the ship's hull.
export function ruleGrid(ctx,canvas,projection,base){
 const {at,k}=projection,{width:w,height:h}=canvas;
 const [x,z]=at(base),grid=gridFor(w/k),step=grid*k*mile;
 const label=(i,f,r)=>i?(i<0?r:f)+Number(Math.abs(i*grid).toFixed(1)):'0';
 ctx.save();ctx.setLineDash([]);ctx.textAlign='center';
 ctx.font='bold 24px "Microsoft YaHei"';
 const axis=(center,span,vertical)=>{
  const unit=step/5;
  for(let j=Math.ceil(-center/unit);j<=(span-center)/unit;j++){
   const pos=center+j*unit,major=j%5===0;
   ctx.beginPath();
   ctx.lineWidth=major?2:1.5;ctx.strokeStyle=!j?'#b7cabb77':major?'#d1edff51':'#d1edff69';
   if(vertical){ctx.moveTo(pos,0);ctx.lineTo(pos,major?h:9)}
   else{ctx.moveTo(w,pos);ctx.lineTo(major?0:w-9,pos)}
   ctx.stroke();
   if(!major||pos<48||pos>span-(vertical?91:30))continue;
   const s=vertical?label(j/5,'东','西'):label(-j/5,'北','南');
   const u=vertical?pos:w-49,v=vertical?39:pos+8;
   ctx.lineWidth=5;ctx.strokeStyle='#09212d';ctx.strokeText(s,u,v);
   ctx.fillStyle=j?'#f2dfb6':'#ffd079';ctx.fillText(s,u,v);
  }
 };
 axis(x,w,true);axis(z,h,false);ctx.restore();
 return grid;
}

// The buoy and estimate can be only a few pixels apart. Keep both names
// outside the line of travel and the two dimension tags. A fine leader
// points to the estimate's area, never to a dot on a real ship position.
export function referenceLabels(ctx,canvas,at,base,origin,pin,tags,byHand=false){
 const {width:w,height:h}=canvas,[a,b]=at(base),[u,v]=at(origin);
 const [x,y]=pin?at(pin):[u,v],dx=x-u,dy=y-v,len=dx*dx+dy*dy;
 const onPage=(i,j)=>i>=0&&i<w&&j>=0&&j<h;
 const used=[...tags,[u,v,26,26],[a,b,17,17],[x,y,24,24]];
 function place(cx,cy,r,offsets){
  let best=Infinity,point;
  for(const [sx,sy] of offsets){
   const i=clamp(cx+sx,r+10,w-89-r),j=clamp(cy+sy,76,h-38);
   const t=clamp(((i-u)*dx+(j-v)*dy)/(len||1));
   const clearance=(p,q)=>Math.max(Math.abs(i-p)-r,Math.abs(j-q)-24);
   let score=0;
   for(const [px,py,rx,ry] of used)
    if(Math.abs(i-px)<r+rx+10&&Math.abs(j-py)<ry+30)score+=1000;
   if(pin&&clearance(u+t*dx,v+t*dy)<18)score+=300;
   if(pin&&(Math.abs(j-b)<30&&i+r>Math.min(a,x)&&i-r<Math.max(a,x)||
     Math.abs(i-x)<r+5&&j+30>Math.min(y,b)&&j-30<Math.max(y,b)))score+=80;
   if(score<best){best=score;point=[i,j]}
   if(!score)break;
  }
  used.push([...point,r,24]);
  return point;
 }
 ctx.save();ctx.setLineDash([]);ctx.lineJoin='round';ctx.textAlign='center';
 ctx.font='bold 27px "Microsoft YaHei"';
 if(onPage(a,b)){
  const name=base.name+'外锚地',r=ctx.measureText(name).width*.5+12;
  const [i,j]=place(a,b,r,[[r+16,58],[r+16,-58],[-r-16,58],[-r-16,-58],[0,90],[0,-90]]);
  ctx.lineWidth=7;ctx.strokeStyle='#082334';ctx.strokeText(name,i,j+10);
  ctx.fillStyle='#baf2e7';ctx.fillText(name,i,j+10);
 }
 if(onPage(u,v)&&(!byHand||origin!==base)){
  const half=byHand?71:59;
  const [i,j]=place(u,v,half,[[-112,-85],[112,-85],[-112,85],[112,85],[0,-123],[0,123]]);
  const ex=i-u,ey=j-v,d=Math.hypot(ex,ey);
  if(d>64){
   ctx.beginPath();ctx.moveTo(u+ex*24/d,v+ey*24/d);ctx.lineTo(i,j);
   ctx.lineWidth=6;ctx.strokeStyle='#081e2b';ctx.stroke();
   ctx.lineWidth=2;ctx.strokeStyle='#ffe4a6';ctx.stroke();
  }
  if(byHand)pencilCross(ctx,u,v);
  ctx.fillStyle='#102c39ef';ctx.fillRect(i-half,j-23,half*2,46);
  ctx.fillStyle='#ffe6ab';ctx.fillText(byHand?'手标纸位':'纸位',i,j+9);
 }
 ctx.restore();
}

