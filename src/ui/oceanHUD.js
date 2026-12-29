import {lineAim,whaleWindow} from '../sim/whaling.js';
import {rotary,mountOrigin,mountBoundary} from '../sim/navalMounts.js';
import {bankFraction,deviceFraction,sweepEdge} from './batterySweep.js';
import {waterLayer} from './worldOverlay.js';
import {fairlead,anchorPoint,smokePoint,runner,FUMA,SWEEP} from '../game/auxiliary.js';
import {skyReach} from '../game/observer.js';
import {PI,TAU,D,angle,clamp,smooth,dist,lerp,xy,coords,direction,pad,cardinal,heading,percent,timer} from '../math.js';
import {active,live,unit,engaged,diver,locked,spotted,canSee,sideOf,deltaAim,inArc,reach,reload,arc,canBoard,rangeToHull,PARTS,danger,width,AMMO,FORMS} from '../sim/world.js';
import {device,DEVICE_REACH,abilityArc} from '../sim/devices.js';
import {fireCheck,gunSight} from '../sim/guns.js';
import {placeNameplate,placeBalloon,bridgePanels,rimPoint,closeRange} from './bridgeFraming.js';
import {NavalCalls,hailPosition} from './navalCalls.js';
import {intelLevel,located} from '../sim/battleIntel.js';
import {contactPoint,contactName,publicMessage} from './battleIntel.js';
import {BattleWatch} from './battleWatch.js';
import {shipSize} from '../game/shipSize.js';
import {station} from '../sim/helm.js';
import {onDeck,observing} from './battleCamera.js';
import {alongRuler,atGuns,decorateSight,onName,onLead} from './battleAim.js';
import {prepareMarks,paintCorridor,paintMarks} from './fireRing.js';
import {paintPointAim} from './pointGuns.js';
import {pointWindow} from '../sim/pointGunnery.js';

const gold='#ffdb91',blue='#68f8e1',red='#ff8a71',light='#f1f4e7',dark='#061624';
export class OceanHUD{
 constructor(parent){
  this.p=parent;this.canvas=document.getElementById('overlay');
  this.c=this.canvas.getContext('2d');this.contact=[];this.balloons=[];this.last=0;
  this.calls=new NavalCalls();this.voice=null;
  this.watch=new BattleWatch();this.levels=[];
 }
 resize(){
  this.panels=null;
  const c=this.canvas,r=Math.min(2,devicePixelRatio||1);
  c.width=Math.round(innerWidth*r);c.height=Math.round(innerHeight*r);
  this.scale=r;
 }
 clear(){this.c.clearRect(0,0,this.canvas.width,this.canvas.height)}
 project(p,y=1.42){
  const v=this.p.view.screen(p.x,y,p.z),s=this.p.a.scale;
  return {x:v.x/s,y:v.y/s,visible:v.visible};
 }
 // Only a visible, confirmed impact may open a gap. Use presentation time
 // so it freezes on pause and never anticipates an interpolated contact.
 impactAreas(time){
  const {w,view,a,frames}=this.p,areas=this.breakers??=[];
  areas.length=0;
  if(!frames||w.rules<9)return;
  for(let i=w.events.length-1;i>=0;i--){
   const e=w.events[i],age=time-e.t;
   if(age>=1.6)break;
   if(e.kind!=='crash'||!e.a||age<0||!frames.visibleEvent(e))continue;
   const p=this.project(e,6);
   if(!p.visible)continue;
   const edge=this.project(xy(e,29,0,view.yaw+PI/2),6);
   const k=clamp((e.closing??10)/15,.72,1.12)*(frames.reduced?.84:1);
   const r=clamp(Math.abs(edge.x-p.x)*k,18,104)*(1-smooth((age-.94)/.66));
   if(r<1||p.x<-r||p.x>a.W+r||p.y<-r||p.y>a.H+r)continue;
   areas.push({x:p.x,y:p.y,w:2*r,h:1.72*r});
  }
 }
 clipImpacts(){
  if(!this.breakers?.length)return false;
  const c=this.c,{W,H}=this.p.a;
  c.save();
  // Separate clips keep the intersection of two splashes clear as well.
  for(const {x,y,w,h} of this.breakers){
   c.beginPath();c.rect(0,0,W,H);c.moveTo(x+w/2,y);
   c.ellipse(x,y,w/2,h/2,0,0,TAU);c.clip('evenodd');
  }
  return true;
 }
 collect(){
  const w=this.p.w,view=this.p.view,sw=this.p.a.W,sh=this.p.a.H;
  this.contact=[];
  for(const u of w.ships){
   const level=u.disabled?'unknown':intelLevel(w,u);
   if(this.levels[u.id]!==level){this.levels[u.id]=level;this.p.refresh=0}
   if(level==='unknown')continue;
   if((onDeck(this.p)||view.cameraPhase>.35)&&u===this.p.leader)continue;
   if(level==='silhouette'){
    const q=this.project(contactPoint(u,level),4);
    if(!q.visible||q.x<0||q.y<0||q.x>sw||q.y>sh)continue;
    const r={'小型':12,'中型':16,'大型':21}[shipSize(u.s)];
    this.contact.push({u,level,q,a:{...q,x:q.x+r},b:{...q,x:q.x-r},r,lift:11});
    continue;
   }
   const pose=this.p.frames?.pose(u)??u;
   const q=this.project(pose,4),a=this.project(xy(pose,u.s.length*.463),3),b=this.project(xy(pose,-u.s.length*.461),3);
   if(!q.visible||q.x<-90||q.y<-73||q.x>sw+90||q.y>sh+57)continue;
   const r=Math.hypot(a.x-b.x,a.y-b.y)*.56;
   const label=this.project(pose,view.ships.get(u.id)?.model.userData.highest||21);
   this.contact.push({u,level,q,a,b,r,lift:clamp(q.y-label.y,0,151)});
  }
  prepareMarks(this);
 }
 decorateNote(note,u,item){decorateSight(this.p,note,u,item)}
 hit(p){
  let found=null,score=1e6;
  for(const item of this.contact){
   const {a,b,r,u}=item,dx=a.x-b.x,dy=a.y-b.y;
   const h=clamp(((p.x-b.x)*dx+(p.y-b.y)*dy)/(dx*dx+dy*dy||1));
   const x=b.x+h*dx,z=b.y+h*dy;
   const d=Math.hypot(p.x-x,p.y-z);
   if(onName(item,p))return u;
   if(d<clamp(18+.234*r,19,53)&&d<score){found=u;score=d}
  }
  // The active ruler can extend beyond an end-on hull. It must never
  // intercept a neighbouring ship or a nameplate.
  if(!found&&this.p?.w?.rules===12&&atGuns(this.p)){
   const hover=this.p.hover&&this.contact.find(i=>i.u.id===this.p.hover);
   if(hover&&(onLead(hover,p)||alongRuler(hover,p)!=null))return hover.u;
   const selected=this.p.targetId&&this.contact.find(i=>i.u.id===this.p.targetId);
   if(selected&&onLead(selected,p))return selected.u;
  }
  return found;
 }
 curve(arr,stroke,line=1.6,fill='',dash=[],ink=false){
  this.water?.draw(this.c,arr,stroke,line,fill,dash,ink);
 }
 ring(u,r,color,fill='',dash=[]){
  const pts=Array.from({length:73},(_,i)=>xy(u,r,0,TAU*i/72));
  this.curve(pts,color,1.4,fill,dash);
 }
 text(x,y,txt,col,size=15,align='center'){
  const c=this.c;c.font='500 '+size+'px "Microsoft YaHei UI",sans-serif';c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=col;c.shadowColor='#00101eef';c.shadowBlur=5;c.fillText(txt,x,y);c.shadowBlur=0;
 }
 callout(x,y,txt,col=gold,size=14){
  const c=this.c;
  c.save();c.font=size+'px "Microsoft YaHei UI"';const w=c.measureText(txt).width+25;
  c.fillStyle='#041520dc';c.fillRect(x-w*.5,y-13,w,26);
  c.fillStyle=col;c.fillRect(x-w*.5,y-13,2,26);this.text(x,y,txt,col,size);c.restore();
 }
 foredeck(u){
  const q=u.aux;
  if(u.mount===3){
   const t=q?q.age:SWEEP.cast+SWEEP.run;
   const a=runner(u,-1,t),b=runner(u,1,t);
   this.curve([fairlead(u,-1),a,b,fairlead(u,1)],gold,1.6,'',[5,3]);
   for(const r of [a,b])this.ring(r,3.2,blue,blue+'88');
  }else for(const f of [-1,1]){
   if(q&&q.side!==f)continue;
   const src=fairlead(u,f);
   const end=q?.at||(u.mount===1?anchorPoint(u,f):smokePoint(u,f));
   const color=f===1?gold:blue;
   this.curve([src,end],q?.load>.88?red:color,1.84,'',q?[]:[5,4]);
   this.ring(end,u.mount===1?4:FUMA.radius,color,color+'26');
   const p=this.project(end);
   if(!q&&p.visible)this.text(p.x,p.y+(f<0?-17:18),f===1?'右 · Shift U':'左 · U',color,14);
  }
 }
 arcLabel(u,distance,bearing,spread,txt,color){
  const {W,H}=this.p.a;
  // Labels are optional. Never cover a ship, a nameplate or the bridge.
  const {bridge,paused,forms}=this.p;
  const c=this.c;
  c.font='500 15px "Microsoft YaHei UI",sans-serif';
  const half=c.measureText(txt).width*.5+13;
  for(const [fraction,offset] of [[.71,-.43],[.64,.52],[.47,0],[.85,.27],[.49,-.59],[.53,.68],[.35,0]]){
   const p=this.project(xy(u,distance*fraction,0,bearing+spread*offset));
   if(!p.visible||p.y<137||p.y>H-(bridge?284:forms?312:252)||p.x<half+10||p.x>W-half-10)continue;
   if(paused&&p.y<(bridge?191:157)&&Math.abs(p.x-W/2)<half+231)continue;
   if(bridge?p.x<395+half&&p.y<436:p.x>W-304-half||p.x<266+half)continue;
   if(this.contact.some(({q,r,lift})=>Math.abs(q.x-p.x)<r+94&&Math.abs(q.y-p.y)<r+lift+48))continue;
   if(this.arcLabels.some(q=>Math.abs(p.x-q.x)<174&&Math.abs(p.y-q.y)<32))continue;
   c.save();c.beginPath();
   c.roundRect(p.x-half,p.y-13,half*2,26,[11,3,11,3]);
   c.fillStyle='#041d28bf';c.fill();c.lineWidth=1;c.strokeStyle=color+'9e';c.stroke();
   this.text(p.x,p.y,txt,color,15);c.restore();this.arcLabels.push(p);
   break;
  }
 }
 // Engrave only the selected ship's outer limit. The central notch is on
 // the weapon axis. Project each tick so it follows the camera and sea plane.
 graduations(u,distance,bearing,spread,color,at=offset=>xy(u,distance,0,bearing+offset)){
  const c=this.c,center=this.project(u);
  if(!center.visible||!(spread>0&&distance>0))return;
  const edge=this.project(at(0));
  if(!edge.visible||Math.hypot(edge.x-center.x,edge.y-center.y)*spread<54)return;
  c.beginPath();
  const mark=(offset,size)=>{
   const p=this.project(at(offset));
   const dx=p.x-center.x,dy=p.y-center.y,r=Math.hypot(dx,dy);
   if(!p.visible||r<68)return;
   c.moveTo(p.x,p.y);c.lineTo(p.x-dx*size/r,p.y-dy*size/r);
  };
  mark(0,12);mark(spread,9);mark(-spread,9);
  for(let offset=10*D;offset<spread-4*D;offset+=10*D){mark(offset,5);mark(-offset,5)}
  c.lineWidth=3.5;c.strokeStyle='#042436b3';c.stroke();
  c.lineWidth=1.65;c.strokeStyle=color;c.stroke();
 }
 sweep(left,right,edge,f,color){
  if(f<=0||f>=1)return;
  const rim=sweepEdge(left,right,edge,f);
  this.curve([left,...rim,right],'',1,color+'25');
  this.curve(rim,color+'3a',6);
  this.curve(rim,color+'ed',1.88,'',[],true);
 }
 firingArc(unit,enemy=false,lesson=null){
  const {w,target:t,frames}=this.p,u=frames?.pose(unit)??unit;
  for(const f of [-1,1]){
   const distance=reach(u,f),r=arc(u,f),a=u.h+f*PI*.5;
   const fraction=enemy?1:bankFraction(w,unit,f,u,frames?.time);
   const loaded=fraction>=1,filled=loaded&&!enemy&&t&&(w.rules>=13?
    !this.p.pointAim&&sideOf(unit,t)===f&&!!pointWindow(w,unit,t).ready:!fireCheck(w,unit,t,f));
   const teaching=lesson&&this.p.lessonAim.side===f;
   const color=enemy?red:teaching||filled?gold:loaded?blue:'#d4e9ff';
   const edge=Array.from({length:42},(_,i)=>xy(u,distance,0,a+r*(i/41*2-1)));
   const middle=xy(u,0,f*width(u)*.5);
   const origin1=xy(middle,-u.s.length*.26,0,u.h),origin2=xy(middle,u.s.length*.26,0,u.h);
   const left=f>0?origin2:origin1,right=f>0?origin1:origin2;
   this.curve([left,...edge,right],color+(enemy?'99':loaded?'d6':'91'),1.54,color+(teaching?'21':filled?'42':loaded?'21':'09'),[7,6],!enemy);
   if(!loaded)this.sweep(left,right,edge,fraction,teaching?gold:blue);
   this.curve(edge,color+(filled?'ef':loaded?'ba':'66'),1.68,'',[],!enemy);
   if(teaching){
    // A bearing on the water, not a forecast of shell impact. Leave both
    // ships unobscured and keep the line behind the existing nameplates.
    this.curve([origin1,origin2],gold,3,'',[],true);
    const h=direction(middle,lesson),gap=Math.max(16,lesson.s.length*.52);
    if(dist(middle,lesson)>gap+24)
     this.curve([xy(middle,10,0,h),xy(lesson,-gap,0,h)],gold+'ea',1.8,'',[7,7],true);
   }
   if(!onDeck(this.p)&&this.p.view.pitch>.56&&this.p.view.distance>371&&!enemy){
    this.graduations(u,distance,a,r,color);
    this.arcLabel(u,distance,a,r,'Q '+(f<0?'左':'右')+'舷　'+Math.round(distance)+' m',color);
   }
  }
  const sector=abilityArc(u,w);
  if(sector<180){
   const radius=DEVICE_REACH[u.device],turns=rotary(w,u);
   const origin=turns?mountOrigin(u):u;
   const at=yaw=>mountBoundary(u,origin,radius,yaw);
   const edge=Array.from({length:43},(_,i)=>at(sector*D*(i/21-1)));
   const color=enemy?red:gold;
   const fraction=!enemy&&(turns||u.device==='lance'||u.device==='manta')?deviceFraction(unit,u):1;
   this.curve([origin,...edge,origin],color+(enemy?'ae':fraction<1?'92':'f2'),1.6,color+(fraction<1?'08':'14'),[5,6],!enemy);
   if(fraction<1)this.sweep(origin,origin,edge,fraction,color);
   if(!enemy&&turns){
    const mount=u.device==='mortar'?u.siege:w.cables.find(c=>c.owner===u.id&&c.phase==='aim');
    if(mount&&mount.kick==null)this.curve([origin,at(mount.yaw)],mount.blocked?red:light,1.8,'',[8,5]);
   }
   if(!enemy&&!onDeck(this.p)&&this.p.view.pitch>.56&&this.p.view.distance>371){
    this.curve(edge,color+'df',1.65,'',[],true);
    this.graduations(origin,radius,u.h,sector*D,color,at);
    this.arcLabel(u,radius,u.h,sector*D,'G '+u.s.trait.action+' ±'+sector+'°',color);
   }
  }
 }
 // Only show the projected bearing of a battery that can actually train.
 // The small open mark leaves the hull visible. It is not a hit marker.
 sightMark(u,t){
  const {w,a}=this.p;
  if(!t||this.levels[t.id]!=='identified'||w.rules<10||w.rules>=13)return;
  const aim=gunSight(w,u,t);
  if(!aim)return;
  const q=this.project(aim.lead,2);
  if(!q.visible||q.x<12||q.x>a.W-12||q.y<12||q.y>a.H-12)return;
  const ends=[-1,1].map(side=>xy(aim.lead,0,side*aim.deviation,aim.bearing));
  this.curve(ends,light,1.4,'',[3,3],true);
  const c=this.c;
  c.beginPath();c.moveTo(q.x,q.y-6);c.lineTo(q.x+6,q.y);
  c.lineTo(q.x,q.y+6);c.lineTo(q.x-6,q.y);c.closePath();
  c.strokeStyle=dark;c.lineWidth=3.4;c.stroke();
  c.strokeStyle=light;c.lineWidth=1.6;c.stroke();
 }
 route(u){
  const w=this.p.w,guide=live(w,u.guide);
  if(u.path.length){
   const arr=[u,...u.path];this.curve(arr,'#062536bb',4.2);this.curve(arr,gold,1.8,'',[10,5]);
   for(const [index,p] of u.path.entries()){
    this.ring(p,11.6,gold,gold+'2b');
    const q=this.project(p);if(q.visible)this.text(q.x,q.y-16,String(index+1),gold);
    if(p.h!=null)this.curve([p,xy(p,72)],gold,2.1);
   }
  }else if(guide){
   const ghost=station(w,u);
   if(!ghost)return;
   this.curve([u,ghost],blue+'8f',1.2,'',[5,6]);if(dist(ghost,u)>25)this.halo(ghost,u.s.length,blue+'77',true);
  }else if(u.attack){
   const t=live(w,u.attack);
   const fix=t&&contactPoint(t,this.levels[t.id]);
   if(fix)this.curve([u,fix],red+'b8',1.3,'',[4,7]);
  }
 }
 // A world-sized filled triangle can cover the entire forecastle when
 // zoomed in. At arm's length draw an open bearing mark beyond the rim
 // and the raised bow. Only labelled, located ships reach this method.
 closeBow(unit){
  const {view,frames,bridge}=this.p,{length,deck}=unit.s;
  if(!bridge||view.distance>=closeRange(length)||onDeck(this.p)||view.cameraPhase>.01)return null;
  const u=frames?.pose(unit)??unit,r=Math.max(19,length*.64);
  const o=this.project(u),rim=this.project(xy(u,r)),bow=this.project(xy(u,.71*length),deck+4.5);
  if(!o.visible||!rim.visible||!bow.visible)return null;
  const d=Math.hypot(rim.x-o.x,rim.y-o.y);
  if(d<1)return null;
  const dx=(rim.x-o.x)/d,dy=(rim.y-o.y)/d;
  const ahead=Math.max(d,(bow.x-o.x)*dx+(bow.y-o.y)*dy)+10;
  return {x:o.x+ahead*dx,y:o.y+ahead*dy,dx,dy,w:24,h:24};
 }
 halo(u,length,color,ghost=false,mark=null){
  if(!ghost)u=this.p.frames?.pose(u)??u;
  const r=Math.max(19,length*.64),b=(ghost?length*.268:width(u)*.987+5.2);
  const shape=Array.from({length:35},(_,i)=>xy(u,Math.cos(i*TAU/34)*r,Math.sin(i*TAU/34)*b));
  this.curve(shape,color,ghost?1.04:1.91,'',ghost?[7,4]:[]);
  if(!mark)return this.curve([xy(u,r*.908,b*.39),xy(u,r*1.24),xy(u,r*.908,-b*.39)],color,1.6,color);
  const {x,y,dx,dy}=mark,c=this.c;
  c.beginPath();c.moveTo(x-dx*5-dy*9,y-dy*5+dx*9);
  c.lineTo(x+dx*6,y+dy*6);c.lineTo(x-dx*5+dy*9,y-dy*5-dx*9);
  c.strokeStyle='#041725b0';c.lineWidth=4;c.stroke();
  c.strokeStyle=color;c.lineWidth=2;c.stroke();
 }
 entities(now){
  const {w}=this.p,c=this.c;
  if(w.gate){
   const g=w.gate,box=[{x:g.x,z:g.z-g.r},{x:g.x,z:g.z+g.r}];
   this.curve(box,gold,4,'',[15,4]);
   const p=this.project(g);if(p.visible)this.callout(p.x,p.y,'突破线');
  }
  for(const z of w.zones){
   if(z.team&&z.kind!=='smoke'&&!located(intelLevel(w,z)))continue;
   if(z.kind==='festival')for(const f of z.shower){
    if(!f.start||f.dud||z.total-z.life-f.crack>.257)continue;
    const color=z.team?red:gold;
    this.ring(f,f.r,color+(f.i?'6c':'cc'),'',f.open?[]:[5,9]);
   }
   if(z.kind==='smoke')this.ring(z,z.r,'#cdd9df47','',[7,11]);
   if(z.kind==='oil')this.ring(z,z.r,red+'6a',red+'24');
   if(z.kind==='mine'||z.kind==='net'||z.kind==='decoy'){
    const col=z.team?red:blue;this.ring(z,z.r,col+'d9',col+'19',[4,4]);
    const p=this.project(z,4);
    if(p.visible&&z.kind!=='net')this.text(p.x,p.y-17,z.kind==='mine'?'◆ 雷':'◇ 诱饵',col,13);
   }
  }
  for(const v of w.flights){
   if(v.delay>0)continue;
   if(v.team&&intelLevel(w,v)==='unknown')continue;
   const p=this.project(v,v.y);if(!p.visible)continue;
   const col=v.team?red:blue;
   c.strokeStyle=col;c.lineWidth=1.52;c.beginPath();c.arc(p.x,p.y,6,0,TAU);c.stroke();
  }
  for(const u of w.ships){
   if(u.team||u.disabled)continue;
   if(engaged(u,'dock')||engaged(u,'lantern'))this.ring(u,u.device==='lantern'?skyReach(u):DEVICE_REACH[u.device],blue+'a8',blue+'0b',[4,6]);
   if(u.board&&live(w,u.board)&&rangeToHull(u,live(w,u.board))<42){
    const t=live(w,u.board),p=this.project(t,12);
    if(p.visible&&this.levels[t.id]==='identified')this.callout(p.x,p.y+36,'接舷 '+percent(clamp(t.surrender/(.44+.28*t.spirit+.21*t.crew+.34*danger(t)))),gold);
   }
  }
  for(const sh of this.p.frames?.shots??w.shots){
   if(this.p.frames&&this.p.view.distance<1380)continue;
   const p=this.project(sh,sh.y),m=this.project(xy(sh,-Math.min(sh.travel,22)),sh.y-1.46);
   if(!p.visible||!m.visible)continue;
   c.strokeStyle=sh.kind==='torpedo'?'#c8fdffb8':'#ffcf83dd';c.lineWidth=1.56;
   c.beginPath();c.moveTo(m.x,m.y);c.lineTo(p.x,p.y);c.stroke();
   c.fillStyle='#fff6d8';c.beginPath();c.arc(p.x,p.y,1.91,0,TAU);c.fill();
  }
 }
 silhouette({q,r},aim){
  // A distant contact is a symmetric ink blot at a coarse fix. It has
  // neither the heading nor the dimensions of a targetable hull model.
  const c=this.c;c.save();c.translate(q.x,q.y);
  c.strokeStyle=aim?gold:'#ffc595';c.lineWidth=1.5;c.setLineDash([4,4]);
  c.beginPath();c.ellipse(0,1,r+7,14,0,0,TAU);c.stroke();c.setLineDash([]);
  c.fillStyle='#10232dd9';c.beginPath();c.moveTo(-r,-2);c.lineTo(-r*.35,-2);
  c.lineTo(-r*.26,-6);c.lineTo(r*.26,-6);c.lineTo(r*.35,-2);c.lineTo(r,-2);
  c.lineTo(r*.63,4);c.lineTo(-r*.63,4);c.closePath();c.fill();c.stroke();c.restore();
 }
 labels(time,lesson=null){
  const {w,selection,a,hover,view}=this.p,c=this.c;
  const target=this.p.target||lesson;
  const bridge=this.p.bridge,rects=this.breakers?.slice()??[];
  const rank=({u,level})=>selection.includes(u.id)?4:u===target?3:located(level)&&(u.protected||u.id===w.priority)?2:!u.team?1:0;
  const ordered=this.contact.slice().sort((x,y)=>bridge?rank(y)-rank(x)||x.u.id-y.u.id:Number(selection.includes(y.u.id))-Number(selection.includes(x.u.id))||x.q.y-y.q.y);
  if(bridge){
   this.panels??=bridgePanels(a.scale);
   rects.push(...this.panels);
   for(const item of this.contact){
    const {a,b,q}=item;
    rects.push({x:q.x,y:q.y,w:Math.abs(a.x-b.x)+18,h:Math.abs(a.y-b.y)+15});
   }
   if(this.p.arcs)for(const point of this.arcLabels||[])rects.push({x:point.x,y:point.y,w:164,h:26});
  }
  for(const item of ordered){
   const {u,q,a:start,b:end,r,lift,level}=item;
   const pick=selection.includes(u.id),aim=u===target,h=hover===u.id;
   const col=aim?gold:u.team?red:blue;
   const dim=level==='silhouette';
   if(dim)this.silhouette(item,aim||h);
   const marked=!dim&&(u.protected||u.id===w.priority&&['flag','capture'].includes(w.goal));
   const show=(a.options.showNames&&view.distance<1451)||marked||aim||pick||h;
   if(u.team&&!show&&!dim&&view.distance<=1031&&!aim&&!h){
    c.fillStyle=red;c.beginPath();c.arc(q.x,q.y-clamp(lift+9,20,145),3,0,TAU);c.fill();continue;
   }
   if(dim&&!show)continue;
   const detail=level==='identified'?(diver(u)?' · 潜行':u.fire>1?' · 起火':u.snare>0?' · 缠网':!u.team&&u.repair>0?' · 抢修':u.mark>0?' · 标定':''):'';
   const side=w.rules>=12&&!dim?(u.team?'敌 · ':u===this.p.leader?'':'友 · '):'';
   const text=(marked?'✦ ':'')+side+contactName(w,u,level)+detail;
   c.font='14px "Microsoft YaHei UI"';const nw=show?Math.max(58,c.measureText(text).width+20):45;
   const height=show?25:7;
   let x=q.x,y=Math.min(start.y,end.y,q.y)-clamp(lift+9,20,145);
   const mark=!dim&&(pick||aim||h)?this.closeBow(u):null;
   if(mark)rects.push(mark);
   if(bridge){
    const pos=placeNameplate(item,nw,height,rects,a.W,a.H,pick||aim||marked||h);
    if(!pos)continue;
    x=pos.x;y=pos.y;
   }else{
    if(y<96)y=Math.max(start.y,end.y,q.y)+28;
    if(y>a.H-141)y=q.y-32;
    for(let k=0;k<4&&rects.some(f=>Math.abs(f.x-x)<(f.w+nw)*.51&&Math.abs(f.y-y)<(height+f.h)*.55+1);k++)y-=height+5;
   }
   if(y<0||y>a.H)continue;
   item.label={x,y,h:height,w:nw};rects.push(item.label);
   // Avoid a full canvas clip per distant nameplate during a fleet action.
   const clip=this.breakers?.length&&this.breakers.some(b=>
    Math.abs(b.x-q.x)<b.w/2+Math.max(Math.abs(x-q.x),r*1.65,16)&&
    Math.abs(b.y-q.y)<b.h/2+Math.max(Math.abs(y-q.y),r*1.65,16))&&this.clipImpacts();
   c.strokeStyle=col+'8f';c.lineWidth=1;
   c.beginPath();c.moveTo(q.x,q.y-(y<q.y?7:-7));c.lineTo(x,y);c.stroke();
   if(pick)this.halo(u,u.s.length,selection[0]===u.id?'#ffe3a2':blue,false,mark);
   if((aim||h)&&!dim)this.halo(u,u.s.length,col,false,mark);
   if(!dim&&view.distance>1031&&r<15){
    const v=Math.atan2(start.y-end.y,start.x-end.x);
    c.save();c.translate(q.x,q.y);c.rotate(v);c.beginPath();c.moveTo(10,0);c.lineTo(-6,5);c.lineTo(-4,0);c.lineTo(-6,-5);c.closePath();c.fillStyle=col;c.fill();c.restore();
   }
   if(clip)c.restore();
   if(!show&&u.team)continue;
   c.beginPath();c.roundRect(x-nw*.5,y-height*.5,nw,height+1,show?[9,3,1,1]:3);
   c.fillStyle=pick?'#042530eb':aim?'#391d1bee':'#031822d9';c.fill();
   c.strokeStyle=selection[0]===u.id||aim?gold:col+(pick?'ca':'70');c.lineWidth=pick||aim?1.5:1;c.stroke();
   if(show)this.text(x,y-2,text,pick?gold:light,14);
   if(u.team)continue;
   c.fillStyle='#39505f';c.fillRect(x-nw*.5+2,y+height*.5-4,nw-4,3);c.fillStyle=col;
   c.fillRect(x-nw*.5+2,y+height*.5-4,(nw-4)*danger(u),3);
  }
  this.reserved=bridge?rects:null;
 }
 bubbles(){
  const {w,a}=this.p;
  const due=this.p.frames?.arrived;
  for(const e of due??w.events){
   if(!due&&e.id<=this.last)continue;
   if(e.kind==='crash'&&(e.friendly||e.reef&&!unit(w,e.a)?.team||w.rules>=10)){
    for(const [id,n,action] of [[e.a,e.hitA,e.actionA],[e.b,e.hitB,e.actionB]]){
     const v=unit(w,id);
     if(!v||v.team||!n)continue;
     const loss=Math.round(n);
     const kind=e.reef?'触礁':e.friendly?'友舰相撞':action||'船体相撞';
     this.balloons.push({...e,x:v.x,z:v.z,target:id,label:kind+(loss?(action?' · 本舰 −':' −')+loss:'')});
    }
   }else if(e.kind==='hit'||e.kind==='amount'||e.kind==='device'||e.kind==='prize'){
    const source=unit(w,e.kind==='device'?e.owner||e.target:e.target);
    if(source?.team&&this.levels[source.id]!=='identified')continue;
    let b=this.balloons.find(b=>e.kind!=='device'&&e.kind!=='prize'&&b.target===e.target&&b.amount!=null&&e.t-b.t<.722);
    if(b){b.amount+=e.amount||0;b.through=Math.max(b.through||0,e.through||0)}
    else this.balloons.push({...e});
   }
  }
  this.last=w.event;this.balloons=this.balloons.filter(e=>w.time-e.t<2.22);
  for(const b of this.balloons){
   const source=unit(w,b.kind==='device'?b.owner||b.target:b.target);
   if(source?.team&&this.levels[source.id]!=='identified')continue;
   const p=this.project(b,2);if(!p.visible)continue;
   const age=Math.max(0,(this.p.frames?.time??w.time)-(this.p.frames?.eventTime(b)??b.t));
   const text=publicMessage(w,b.label)||(b.kind==='prize'?'降旗接管':(b.through>=3?'贯穿 '+b.through+' 舱  ':'')+'−'+Math.round(b.amount));
   const size=b.through>=3?18:16;
   if(this.reserved){
    this.c.font=size+'px "Microsoft YaHei UI"';
    const q=placeBalloon(p,this.c.measureText(text).width+12,size+5,this.reserved,a.W,a.H);
    if(!q)continue;
    this.reserved.push(q);
    p.x=q.x;p.y=q.y-23;
   }
   this.c.globalAlpha=clamp((2.24-age)*1.22);
   this.text(p.x,p.y+44-age*19,text,b.kind==='device'?gold:b.team||b.kind==='crash'?red:'#fff3aa',size);
  }
  this.c.globalAlpha=1;
 }
 hail(){
  const {w,a,leader,bridge,rate,drag,inspectSkill,inspectAux,target}=this.p;
  const call=bridge&&leader?this.calls.sample(w,leader,rate):null;
  const previous=this.voice;this.voice=null;
  if(call&&!drag&&!inspectSkill&&!inspectAux&&!w.cables.some(q=>q.phase==='aim'&&q.owner===leader.id)){
   const item=this.contact.find(q=>q.u.id===call.id),ship=live(w,call.id);
   const c=this.c,areas=this.reserved.slice();
   if(target&&spotted(w,target)){
    const fix=contactPoint(target,this.levels[target.id]);
    const t=this.project(fix||leader),p=this.project(leader);
    const n=clamp(Math.ceil(Math.hypot(p.x-t.x,p.y-t.y)/19),1,160);
    for(let i=0;i<=n;i++)areas.push({x:lerp(p.x,t.x,i/n),y:lerp(p.y,t.y,i/n),w:24,h:24});
   }
   c.save();c.font='500 16px "Microsoft YaHei UI",sans-serif';
   const pos=ship&&hailPosition(call,leader,ship,item,areas,a.W,a.H,c.measureText(call.text).width);
   if(pos)this.voice={id:call.id,kind:call.kind,text:call.text,...pos};
   if(pos?.box){
    const {x,y,w:width,tip,below}=pos.box;
    const edge=below?-1:1,color=call.kind==='crossing'?'#ffb188':blue;
    c.translate(x,y);c.beginPath();c.roundRect(-width/2,-16,width,32,9);
    c.fillStyle=call.kind==='crossing'?'#371e1af5':'#052832f5';c.fill();
    c.lineWidth=1.4;c.strokeStyle=color;c.stroke();
    c.beginPath();c.moveTo(tip-6,edge*15);c.lineTo(tip,edge*22);c.lineTo(tip+6,edge*15);
    c.fill();c.stroke();this.text(0,0,call.text,color,16);
   }
   c.restore();
  }
  if(this.voice?.brief?.text!==previous?.brief?.text)this.p.refresh=0;
 }
 edgeWatch(){
  const {a:{W,H},view,w,target,leader:u,bridge,drag}=this.p;
  if(!u||drag)return;
  const blocked=bridge?this.panels:[
   {x:W/2,y:49,w:W,h:98},{x:125,y:H/2,w:250,h:H},
   {x:W-143,y:H/2,w:286,h:H},{x:W/2,y:H-120,w:W,h:240}
  ];
  const seen=q=>q.visible&&q.x>0&&q.y>0&&q.x<W&&q.y<H&&
   !blocked.some(r=>Math.abs(r.x-q.x)<r.w/2&&Math.abs(r.y-q.y)<r.h/2);
  const route=w.withdrawal?.auto?w.withdrawal.destination:null;
  const marks=[];
  if(route)marks.push([route,'撤离',blue]);
  else if(w.gate)marks.push([w.gate,'出口',gold]);
  // A lost contact has no marker. A distant flash has only the same
  // coarse point already on the plot, never its hidden bow or position.
  const lock=target&&contactPoint(target,this.levels[target.id]);
  if(lock)marks.push([lock,'目标',gold]);
  else if(!this.contact.some(it=>it.u.team&&seen(it.q))){
   let near=null,gap=Infinity,word;
   for(const t of w.ships){
    if(!t.team||t.disabled)continue;
    const level=this.levels[t.id],fix=contactPoint(t,level);
    if(!fix)continue;
    const d=dist(u,fix);
    if(d<gap){gap=d;near=fix;word=level==='silhouette'?'舰影':'敌舰'}
   }
   if(near)marks.push([near,word,red]);
  }
  for(const [p,text,color] of marks){
   const q=this.project(p,4);
   if(seen(q))continue;
   if(!this.water)continue;
   const {dx,dy}=this.water.bearing(p,4);
   const point=rimPoint(dx,dy,W,H,[...(this.reserved||blocked),...(this.voice?.box?[{...this.voice.box,h:32}]:[])]);
   if(!point)continue;
   const c=this.c,sign=dx>=0?1:-1;
   c.save();c.translate(point.x,point.y);c.beginPath();c.roundRect(-42,-15,84,30,14);
   c.fillStyle='#061624ec';c.fill();c.strokeStyle=color;c.lineWidth=1.3;c.stroke();
   this.text(-sign*11,0,text,color,15);c.translate(sign*25,0);c.rotate(point.angle);
   c.beginPath();c.moveTo(10,0);c.lineTo(-7,-6);c.lineTo(-3,0);c.lineTo(-7,6);c.closePath();
   c.fillStyle=color;c.fill();c.restore();
   (this.reserved||blocked).push(point);
  }
 }
 draw(time){
  this.clear();
  const p=this.p,{a,w,hover,selection,view,drag,pointer}=p,c=this.c;
  this.collect();if(p.photo||w.outcome||observing(p)){this.watch.hide();return}
  c.save();c.scale(this.scale*a.scale,this.scale*a.scale);c.lineJoin='round';c.lineCap='round';
  const u=p.leader;
  this.arcLabels=[];
  // The paused preview borrows the target halo without setting a lock.
  // Recheck the current frame's sighting independently of the slower HUD.
  const aboard=onDeck(p)||view.cameraPhase>.01||view.cameraMoving;
  this.water=waterLayer(view.camera,a.W,a.H,1.42,aboard&&u?u.s.length:0);
  const aim=!aboard&&p.paused&&p.bridge&&p.arcs&&!p.ordersOpen&&p.lessonAim;
  const lesson=aim&&aim.from===u?.id&&(!p.targetId||p.targetId===aim.to)&&this.levels[aim.to]==='identified'
   ?this.contact.find(({u:v,q})=>v.id===aim.to&&q.x>=0&&q.y>=0&&q.x<=a.W&&q.y<=a.H)?.u:null;
  this.impactAreas(time);
  if(!aboard&&u&&p.arcs){
   const clip=this.clipImpacts();
   const t=p.target;
   if(t&&this.levels[t.id]==='identified')this.firingArc(t,true);
   this.firingArc(u,false,lesson);
   if(!atGuns(p))this.sightMark(u,t||lesson||(p.bridge?live(w,p.sighting):null));
   if(p.inspectSkill&&abilityArc(u,w)===180&&DEVICE_REACH[u.device])this.ring(u,DEVICE_REACH[u.device],gold+'ac',gold+'14',[6,7]);
   if(clip)c.restore();
  }
  // Looking out over the rail, retain the ship's own sectors beyond the
  // foredeck without painting the nearby water plane across our rig.
  if(aboard&&u&&p.arcs&&!view.cameraMoving){
   const clip=this.clipImpacts();
   this.firingArc(u);
   if(!atGuns(p))this.sightMark(u,p.target||(p.bridge?live(w,p.sighting):null));
   if(clip)c.restore();
  }
  if(!aboard&&u?.device==='winch'){
   const q=w.cables.find(q=>q.owner===u.id);
   const t=q?live(w,q.target):p.target;
   if(q?.phase==='bound'){
    this.curve([u,q],gold+'be',1.9,'',[6,5]);
    this.ring(q,5.41,gold,gold+'64');
   }else if(q?.phase==='cast')this.ring(q,5.21,blue,blue+'52');
   else if(t&&this.levels[t.id]==='identified'&&(p.inspectSkill||q?.phase==='aim')){
    for(const side of q?[q.side]:[-1,1]){
     const {origin,lead,error}=rotary(w,u)?whaleWindow(w,u,t,side):lineAim(u,t,side);
     if(!lead)continue;
     const color=error||rotary(w,u)&&dist(u,t)>DEVICE_REACH.winch?red:side===1?blue:gold;
     this.curve([origin,lead],color,1.21,'',[3,6]);
     this.ring(lead,4.7,color,color+'4a');
    }
   }
  }
  if(!aboard)this.entities(time);
  if(!aboard&&u?.mount&&(u.aux||p.inspectAux))this.foredeck(u);
  const clip=this.clipImpacts();
  if(!aboard)for(const id of selection){const v=live(w,id);if(v)this.route(v)}
  paintCorridor(this);
  if(clip)c.restore();
  this.labels(time,lesson);
  if(atGuns(p)){
   const mask=this.clipImpacts();
   paintMarks(this);
   if(mask)c.restore();
  }
  this.bubbles();this.hail();this.edgeWatch();
  if(p.pointAim){
   this.watch.hide();
   paintPointAim(this);
  }else this.watch.update(this);
  if(u&&!p.bridge&&drag?.area&&drag.button===2&&drag.world){
   this.curve([u,drag.world],gold,2,'',[6,6]);this.ring(drag.world,14,gold,gold+'34');
   const next=p.worldPoint(pointer),q=this.project(drag.world);
   const d=dist(u,drag.world);
   if(next&&p.dragging()){
    this.curve([drag.world,xy({...drag.world,h:direction(drag.world,next)},125)],gold,3.7);
    this.callout(q.x,q.y-24,heading(direction(drag.world,next))+'　'+Math.round(d)+' m');
   }else this.callout(q.x,q.y-24,Math.round(d)+' m');
  }else if(drag?.button===0&&p.dragging()&&drag.area){
   const dx=pointer.x-drag.start.x,dy=pointer.y-drag.start.y;
   c.fillStyle='#56ffd322';c.fillRect(drag.start.x,drag.start.y,dx,dy);
   c.strokeStyle=blue;c.lineWidth=1.2;c.strokeRect(drag.start.x,drag.start.y,dx,dy);
  }
  c.restore();
 }
}
