import {bounds,globalPoint,shores} from '../game/archipelago.js';
import {charted,cellSize,cols,rows} from '../game/survey.js';
import {bottomKind,cutProfile,isobath,shoalHeads} from '../game/world/shoalField.js';

// This is ink under the same survey clip as the land. No marks are put
// into the selectable list. A cross represents breaking rocks, not a fix.
const bands=[[7,'#548f83','#388889'],[4,'#94b28c','#60aca0'],[2,'#c7bf85','#95c6ad']];
export function bankColour(ctx,coast,k){
 if(k<.06)return;
 for(const [depth,sand,rock] of bands){
  ctx.strokeStyle=bottomKind(coast)==='sand'?sand:rock;
  ctx.lineWidth=2*k*isobath(coast,depth);ctx.stroke();
 }
}
function hole(ctx,land,depth,at,w,h){
 ctx.beginPath();ctx.rect(-2,-2,w+4,h+4);
 for(const [i,[u,v]] of cutProfile(land,depth).entries()){
  const point=at(globalPoint(land,u,v));
  if(i)ctx.lineTo(...point);else ctx.moveTo(...point);
 }
 ctx.closePath();ctx.clip('evenodd');
}
export function islandColour(ctx,at,k,land,w,h){
 if(k<.06||!land.length)return;
 const ports=new Set(land.filter(b=>b.port!=null).map(b=>b.port));
 const heads=shoalHeads.filter(q=>land.includes(q.source)).flatMap(q=>q.teeth);
 const bottom=[...land,...heads];
 for(const [depth,sand,rock] of bands){
  ctx.save();
  for(const id of ports)hole(ctx,shores[id],depth,at,w,h);
  for(const style of ['sand','reef']){
   ctx.beginPath();
   for(const b of bottom){
    if(bottomKind(b)!==style)continue;
    const [x,y]=at(b),r=k*(b.r+isobath(b,depth));
    ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
   }
   ctx.fillStyle=style==='sand'?sand:rock;ctx.fill();
  }
  ctx.restore();
 }
}
// A rotating watch window only covers a few survey rows. Clip those
// strips in chart axes, then return to screen axes for the lookout marks.
// Never scan a whole long-running career on a compass refresh.
export function watchInk(ctx,log,o,k,bearing,w,h){
 if(!log?.count)return false;
 const d=Math.hypot(w,h)/2/k;
 const x0=Math.max(0,Math.floor((o.x-d-bounds.left)/cellSize));
 const x1=Math.min(cols-1,Math.floor((o.x+d-bounds.left)/cellSize));
 const z0=Math.max(0,Math.floor((o.z-d-bounds.top)/cellSize));
 const z1=Math.min(rows-1,Math.floor((o.z+d-bounds.top)/cellSize));
 ctx.save();ctx.beginPath();
 ctx.translate(w*.5,h*.5);ctx.rotate(bearing);ctx.scale(k,k);
 let ink=false;
 for(let j=z0;j<=z1;j++){
  const z=bounds.top+j*cellSize;
  for(let i=x0,start=null;i<=x1+1;i++){
   const x=bounds.left+i*cellSize;
   if(i<=x1&&charted(log,{x,z})){start??=x;continue}
   if(start!=null){
    ctx.rect(start-o.x,z-o.z,Math.min(x,bounds.right)-start,Math.min(cellSize,bounds.bottom-z));
    ink=true;start=null;
   }
  }
 }
 ctx.restore();
 if(ink)ctx.clip();
 return ink;
}

export function rockCrosses(ctx,at,k,log,w,h,watch=false){
 if(k<.09||watch&&!log?.count)return;
 ctx.save();ctx.lineCap='round';
 for(const b of shoalHeads){
  if(watch&&!charted(log,b))continue;
  const [x,y]=at(b);
  if(x<0||x>w||y<0||y>h)continue;
  const r=watch?5:8;
  for(const [color,width] of [['#122b34',watch?4:6],['#ffcc89',watch?1.85:2.8]]){
   ctx.strokeStyle=color;ctx.lineWidth=width;
   ctx.beginPath();
   ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y+r);
   ctx.moveTo(x+r,y-r);ctx.lineTo(x-r,y+r);
   for(const sign of [-1,1]){
    ctx.moveTo(x,y+sign*r);ctx.lineTo(x,y+sign*(r+1));
    ctx.moveTo(x+sign*r,y);ctx.lineTo(x+sign*(r+1),y);
   }
   ctx.stroke();
  }
 }
 ctx.restore();
}
