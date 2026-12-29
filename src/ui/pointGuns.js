// Shared by the battle bridge, tactical chart and practice deck. The world
// plane in both simulations is y=0. Use the actual camera ray (with pitch,
// roll and field of view), not a ship marker or a nearest-contact query.
import {clamp,TAU,xy} from '../math.js';
import {pointWindow,pointRim,validPoint} from '../sim/pointGunnery.js';
import {waterLayer} from './worldOverlay.js';

export function waterPoint(view,p,scale=1){
 if(!view?.ground||view.cameraMoving||!Number.isFinite(scale)||scale<=0||
    !Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.x<0||p.y<0)return null;
 const x=p.x*scale,y=p.y*scale;
 if(x>view.width||y>view.height)return null;
 const hit=view.ground(x,y);
 return validPoint(hit)?{x:hit.x,z:hit.z}:null;
}

// Daily practice and a battle share this canvas. A failed aim displays
// only its cause, without changing the rejection used by the simulation.
const reasons={
 '请把准星移到海面':'海面外','请瞄准左舷的海面':'限左舷','请瞄准右舷的海面':'限右舷',
 '先等甲板腾出来。':'甲板占用中','请选择炮舷':'未选炮舷','护壳还没打开，舷炮封住了。':'护壳封炮',
 '水翼挡住炮口，按 G 收翼。':'水翼挡炮 · G 收翼','水翼正在收回，等炮口露出来。':'水翼收回中',
 '船身移动中，落点将离开射界':'落点将离开射界','这边没有炮':'本舷无炮',
 '看不清这片海面':'视线受阻','炮口无法转到此处':'炮口限位'
};
const reason=s=>Object.hasOwn(reasons,s)?reasons[s]:s;
export function pointLabel(plan){
 if(!plan?.point)return '海面外';
 if(plan.error)return reason(plan.error);
 const side=plan.side<0?'左舷':'右舷';
 const note=plan.opening?'预令 '+plan.opening.toFixed(1)+' 秒':plan.ready+' 门';
 return side+note+' · '+Math.round(plan.distance)+' 米 · '+plan.flight.toFixed(1)+' 秒';
}

const ink='#041720';
function stroke(g,color,size){
 g.lineWidth=size+2.5;g.strokeStyle=ink+'bf';g.stroke();
 g.lineWidth=size;g.strokeStyle=color;g.stroke();
}
function caption(g,p,W,H,str,color){
 g.font='600 14px "Microsoft YaHei UI", sans-serif';
 const width=Math.min(W-8,g.measureText(str).width+22);
 const x=clamp(p.x,width/2+3,W-width/2-3);
 const y=clamp(p.y+(p.y>H*.64?-40:40),16,H-16);
 g.beginPath();g.roundRect(x-width/2,y-13,width,26,[8,3,8,3]);
 g.fillStyle=ink+'e8';g.fill();g.lineWidth=1;g.strokeStyle=color+'aa';g.stroke();
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;
 g.fillText(str,x,y,width-10);
}
export function drawPointGuns(g,view,W,H,p,plan){
 if(!p||!(p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H)||view.cameraMoving)return;
 const layer=waterLayer(view.camera,W,H,0);
 const centre=plan?.point&&layer?.point(plan.point)||p;
 const ready=!!plan?.ready&&!plan.error;
 const color=!ready?'#ff9d82':plan.opening?'#ffdb93':'#a1ffdf';
 g.save();g.setLineDash([]);g.lineJoin='round';g.lineCap='round';
 // Keep the real footprint, even if it is a sliver viewed from the deck.
 // The screen-space pips identify the centre, never enlarge the dispersion.
 if(layer&&plan?.spread&&plan.distance<=plan.range*1.12&&plan.distance>3){
  const rim=pointRim(plan);
  layer.draw(g,rim,color+(ready?'ff':'ba'),1.6,color+(ready?'26':'12'),ready?[]:[4,4],true);
  const {along,across,bearing}=plan.spread;
  for(let i=0;i<4;i++){
   const a=i*TAU/4;
   const mark=k=>xy(plan.point,along*Math.cos(a)*k,across*Math.sin(a)*k,bearing);
   layer.draw(g,[mark(.8),mark(1.1)],color,1.7,'',[],true);
  }
 }
 const {x,y}=centre;
 g.beginPath();
 for(const i of [-1,1]){
  g.moveTo(x+i*6,y);g.lineTo(x+i*13,y);
  g.moveTo(x,y+i*6);g.lineTo(x,y+i*11);
 }
 if(!ready){g.moveTo(x-3,y-3);g.lineTo(x+3,y+3);g.moveTo(x-3,y+3);g.lineTo(x+3,y-3)}
 stroke(g,color,1.7);
 if(ready){
  g.beginPath();g.arc(x,y,2.2,0,TAU);g.fillStyle=color;g.fill();
  g.lineWidth=1;g.strokeStyle=ink;g.stroke();
 }
 caption(g,centre,W,H,pointLabel(plan),color);
 g.restore();
}

export const pointTip='左键 开火 · 右键 / Esc 取消';
export function pointing(d){
 return d.w.rules>=13&&d.pointAim&&d.pointOwner===d.leader?.id&&d.selection.length===1&&
  (!d.w.officers||d.pointOwner===d.w.officers.flag)&&
  !d.photo&&!d.tools?.active&&!d.scope&&!d.instrument&&!d.a.modal&&!d.w.outcome;
}
export function togglePointAim(d){
 if(d.pointAim){d.cancelPointAim();return}
 if(d.tools?.mode==='spy')d.tools.close();
 if(d.a.modal||d.w.outcome||d.photo||d.tools?.active||d.scope||d.instrument||d.drag)return;
 const u=d.leader;
 if(!u||d.selection.length!==1)return d.a.say('仅限单舰瞄准');
 // Record the manual setting through the same command as C. Cancelling
 // the sight must not unexpectedly hand live guns back to the director.
 if(u.fireAtWill&&!d.send('toggle',{value:false},false))return;
 d.pointAim=true;d.pointOwner=u.id;
 d.ordersOpen=d.toolMenu=d.forms=false;d.hover=0;d.refresh=0;
 d.hud.watch?.hide();
 if(d.view.canvas)d.view.canvas.style.cursor='crosshair';
}
export function sightOnWater(d,p){
 const at=waterPoint(d.view,p,d.a.scale);
 return pointWindow(d.w,d.leader,at);
}
export function paintPointAim(hud){
 const d=hud.p;
 if(!pointing(d)||!d.pointerOnWater||d.drag?.moved||d.drag&&!d.drag.sight)return;
 const p=d.drag?.start||d.pointer;
 const plan=d.drag?.sight||sightOnWater(d,p);
 drawPointGuns(hud.c,d.view,d.a.W,d.a.H,p,plan);
}
export function releasePoint(d,drag,e){
 const plan=drag.sight;
 if(!pointing(d)||drag.moved||e.button!==0||drag.owner!==d.leader.id||d.view.cameraMoving||
    !d.pointerOnWater||!plan||drag.ammo!==d.leader.ammo)return;
 if(!plan.ready)return d.a.say(reason(plan.error),true);
 // Preserve the exact world coordinate pressed. No retargeting if a
 // second ship crosses it between down and up, or the camera moves.
 const now=pointWindow(d.w,d.leader,plan.point);
 if(!now.ready||now.side!==plan.side)return d.a.say(reason(now.error)||'炮舷已转开',true);
 if(d.send('fire',{point:plan.point})&&now.opening)d.a.say('落点已定 · 备炮中');
}
