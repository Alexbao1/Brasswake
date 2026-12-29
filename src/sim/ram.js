import {clamp,sqdist,coords,xy,direction} from '../math.js';
import {beak,angleOfBite} from '../game/breacher.js';
import {footprints} from './cradle.js';
import {compartment,engaged,harm,loose,signal,journal} from './world.js';

// The ordinary waterline capsule tapers to 96% of the deck width. At a
// floating dock even a few missing centimetres on both hulls let an
// oversize broadside through. Use the same clear width as the dockkeeper.
export function hullContact(w,u,v,left){
 const a=u.device==='dock',b=v.device==='dock';
 if(w.rules<7||!a&&!b)return contact(u,v,left||footprints(u),footprints(v));
 const us=footprints(u,true),vs=footprints(v,true);
 const first=contact(u,v,us,vs);
 if(!first||a&&b)return first;
 // A broad shoulder can wedge between the rounded ends of both floats.
 // A single contact normal would push it alternately into either float.
 // At the centre of the opening the two circular clearances intersect
 // at x² + halfSpan² = (shoulderRadius + floatRadius)². Resolve the
 // closing component there, keeping ordinary off-centre glances intact.
 const dock=a?u:v,lip=coords(dock,a?first.p:first.q);
 const shoulder=coords(dock,a?first.q:first.p);
 const halfSpan=Math.abs(lip.r),radius=first.h.r+first.k.r;
 if(radius<=halfSpan||Math.abs(shoulder.r)>=halfSpan)return first;
 const end=Math.sign(lip.f),along=(shoulder.f-lip.f)*end;
 const depth=Math.sqrt(radius*radius-halfSpan*halfSpan)-along;
 if(!end||along<=0||depth<=0)return first;
 const point=xy(dock,lip.f,shoulder.r);
 return {...first,a:dock.h+((a?end:-end)>0?Math.PI:0),point,over:depth};
}
// Stations are short capsules. The narrow bow and the broad shoulder must
// compete on actual penetration depth, not centreline separation.
export function nearest(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1));
 return {x:a.x+t*dx,z:a.z+t*dz};
}
export function contact(u,v,left,right){
 let best=null;
 for(const h of left)for(const k of right){
  const radii=h.r+k.r;
  const test=(p,q)=>{
   const d2=sqdist(p,q);
   if(d2>=radii*radii)return;
   const distance=Math.sqrt(d2),over=radii-distance;
   if(best&&best.over>=over)return;
   const a=distance<.03?direction(v,u):direction(q,p);
   const point=xy(p,-h.r+over*.5,0,a);
   best={h,k,p,q,point,over,a};
  };
  test(h.a,nearest(h.a,k.a,k.b));test(h.b,nearest(h.b,k.a,k.b));
  test(nearest(k.a,h.a,h.b),k.a);test(nearest(k.b,h.a,h.b),k.b);
  if(best)continue;
  // Deep overlap can also occur when resuming a paused encounter in an
  // experimental formation. An ordinary movement step never needs this.
  const ax=h.b.x-h.a.x,az=h.b.z-h.a.z,bx=k.b.x-k.a.x,bz=k.b.z-k.a.z;
  const cross=ax*bz-az*bx,dx=k.a.x-h.a.x,dz=k.a.z-h.a.z;
  if(Math.abs(cross)<1e-6)continue;
  const s=(dx*bz-dz*bx)/cross,t=(dx*az-dz*ax)/cross;
  if(s>0&&s<1&&t>0&&t<1){
   const c={x:h.a.x+s*ax,z:h.a.z+s*az};
   test(c,c);
  }
 }
 return best;
}
function face(s,part,p,normal){
 const region=coords(s,p),bow=clamp(Math.cos(normal-s.h));
 const prow=!!part.beak&&region.f>=.469*s.s.length;
 const forward=(s.vx*Math.cos(s.h)+s.vz*Math.sin(s.h));
 const drive=prow&&forward>4.1&&bow>=Math.cos(angleOfBite);
 const protectedBow=s.s.ram&&bow>.653&&region.f>.36*s.s.length;
 const impact=s.s.ram&&bow>.65&&(!beak(s.s)||prow);
 return {s,region,bow,protectedBow,drive,impact,normal};
}
// A yawing bow and stern move in opposite directions even when the centre
// of mass is stationary. Use the waterline contact's normal component so
// a moving aft quarter can strike something while a retreating bow clears.
export function normalSpeed(u,p,nx,nz){
 const yaw=(u.rudder||0)+(u.spin||0);
 return (u.vx-(p.z-u.z)*yaw)*nx+(u.vz+(p.x-u.x)*yaw)*nz;
}
// A collision does not require a hostile target. The shared normal is
// measured at the closest waterline stations, including separate floats.
// Tangential velocity is deliberately excluded. A scraping pass or a
// boarding approach at walking speed must not count as a ram.
export function hullImpact(w,u,v,c,closing){
 if(closing<=4.49)return;
 if(w.rules>=10)return crashPair(w,u,v,c,closing);
 if(u.team!==v.team&&!u.disabled&&!v.disabled){
  if(u.ramWait<=0&&v.ramWait<=0)strikeBow(w,u,v,c,closing);
  return;
 }
 // One hit per pair and contact, not per overlapping station or tick.
 // Independent of ramWait so brushing an escort cannot grant immunity
 // against the next ship or interrupt a ram order.
 const impacts=w.hullImpacts??={},pair=Math.min(u.id,v.id)+':'+Math.max(u.id,v.id);
 if(w.time<(impacts[pair]??0))return;
 impacts[pair]=w.time+3.2;
 const a=face(u,c.h,c.point,c.a+Math.PI),b=face(v,c.k,c.point,c.a);
 const loss=({s,protectedBow,region},other)=>{
  if(s.disabled)return 0;
  const share=other.s.hp/(s.s.hp+other.s.hp);
  // Specific kinetic energy beyond fender speed. The light ship takes
  // the larger velocity change. A reinforced nose still carries the load.
  const fraction=clamp((closing*closing-3.6**2)*share*.00094,0,.32);
  const amount=s.s.hp*fraction*(protectedBow?.52:1);
  return harm(w,null,s,amount,{part:compartment(s,region.f),panic:fraction*.29});
 };
 const hitA=loss(a,v),hitB=loss(b,u);
 if(hitA+hitB<.01)return;
 const friendly=!u.team&&!v.team;
 if(friendly){
  const item=(p,n)=>'「'+p.name+'」'+(n>=.5?' −'+Math.round(n):'');
  journal(w,'友舰相撞 · '+item(u,hitA)+' / '+item(v,hitB),0,u.id);
 }
 signal(w,'crash',c.point,{a:u.id,b:v.id,normal:c.a,closing,friendly,hitA,hitB});
}
// A physical hit is independent of which side fired first or who ordered it.
// The mass proxy is the same displacement used when separating these hulls.
// Shares are computed before damage, including a possible mutual disable.
function crashPair(w,u,v,c,closing){
 const pairs=w.hullImpacts??={},key=Math.min(u.id,v.id)+':'+Math.max(u.id,v.id);
 if(w.time<(pairs[key]??0))return;
 pairs[key]=w.time+3.2;
 const a=face(u,c.h,c.point,c.a+Math.PI),b=face(v,c.k,c.point,c.a);
 const both=!u.disabled&&!v.disabled,hostile=both&&u.team!==v.team;
 const energy=(closing**2-4.49**2)*.00265;
 const blow=(victim,other)=>{
  const {s,region,protectedBow}=victim;
  if(s.disabled)return null;
  const striker=other.s;
  const share=striker.s.hp/(s.s.hp+striker.s.hp);
  // A reinforced bow distributes the load, a driven point concentrates
  // it. A beak standing still cannot deal the damage of a charging ram.
  const nose=Math.cos(victim.normal-s.h);
  const faced=protectedBow?.46:nose>.68?.91:nose<-.68?1.09:1.16;
  const charging=both&&other.drive;
  const reinforced=both&&other.impact&&striker.speed>4.1;
  const breach=charging&&!protectedBow;
  const fraction=clamp(energy*share*faced*(breach?1.9:reinforced?1.19:1),0,breach?1.06:.84);
  return {s,from:hostile?striker:null,part:compartment(s,region.f),fraction,breach};
 };
 const first=blow(a,b),second=blow(b,a);
 const apply=p=>{
  if(!p)return 0;
  const {s,from,part,fraction}=p;
  return harm(w,from,s,s.s.hp*fraction,{part,panic:.22*fraction});
 };
 const hitA=apply(first),hitB=apply(second);
 if(hitA+hitB<.01)return;
 // The timer is still useful to the helmsman. Only the pair lock above
 // suppresses damage. A third hull is a fresh collision, even on this tick.
 u.ramWait=v.ramWait=3.2;
 const effect=(p,other,victim)=>{
  if(!p?.breach)return '';
  const action=!p.s.disabled&&bite(w,other,victim,p.part,closing);
  return action||(other.s.device==='auger'?'钻艏撞击':'冲角撞击');
 };
 const actionA=effect(second,a,b),actionB=effect(first,b,a);
 const friendly=!u.team&&!v.team;
 if(friendly){
  const item=(p,n)=>'「'+p.name+'」'+(n>=.5?' −'+Math.round(n):'');
  journal(w,'友舰相撞 · '+item(u,hitA)+' / '+item(v,hitB),0,u.id);
 }else if(!u.team||!v.team){
  const boat=u.team?v:u,loss=u.team?hitB:hitA,action=u.team?actionB:actionA;
  journal(w,'「'+boat.name+'」'+(action||(both?'船体相撞':'撞上残骸'))+' · 本舰 −'+Math.round(loss),0,boat.id);
 }
 signal(w,'crash',c.point,{a:u.id,b:v.id,normal:c.a,closing,friendly,hitA,hitB,
  pointA:!!second?.breach,pointB:!!first?.breach,actionA,actionB});
}
function bite(w,{s,normal},{s:t,region},part,closing){
 const lateral=Math.sin(normal-t.h);
 const torque=clamp(2.24*region.f/t.s.length,-1,1)*lateral;
 const energy=clamp(closing/19,.13,1.27);
 if(engaged(s,'bastion')){
  // Midship strikes reach the engine. A blow away from the centre of
  // mass instead turns the victim, opening a gap in a close line.
  if(part===2)t.parts[2]*=.241;
  t.spin=(t.spin||0)+torque*energy*.681;
  loose(w,t,normal,energy*6.799);
  return part===2?'撞穿轮机舱':'撞偏航向';
 }
 if(engaged(s,'auger')){
  t.coiled=6;t.coilSource=w.rules>=10&&s.team===t.team?0:s.id;t.breach=part;
  return '钻破'+['尾舵舱','后炮舱','轮机舱','前炮舱','首尖舱'][part];
 }
 return '';
}
// Resolve both sides from the same contact before separating the hulls.
// A sideways scrape, a stern hit or a stationary drill cannot bore a hole.
export function strikeBow(w,u,v,c,closing){
 const a=face(u,c.h,c.point,c.a+Math.PI),b=face(v,c.k,c.point,c.a);
 const resolve=(attacker,defender)=>{
  const {s,bow,drive,impact,normal}=attacker,{s:t,protectedBow,region}=defender;
  const power=(impact?1.98:1)*(.214+bow*bow)*clamp(s.s.hp/t.s.hp,.628,2.11);
  const damage=(closing-2)*5.211*power*(protectedBow?.43:1);
  const part=compartment(t,region.f);
  const hit=harm(w,s,t,damage,{part,panic:.087});
  const action=drive&&!protectedBow&&bite(w,attacker,defender,part,closing)||'撞击';
  if(hit>51||action!=='撞击')journal(w,'「'+s.name+'」'+action+' · 「'+t.name+'」 −'+Math.round(hit),s.team,s.id);
 };
 if(!u.disabled&&!v.disabled){
  resolve(a,b);resolve(b,a);
  u.ramWait=v.ramWait=4.436;
  signal(w,'crash',c.point,w.rules>=9?{a:u.id,b:v.id,normal:c.a,closing}:undefined);
 }
}
