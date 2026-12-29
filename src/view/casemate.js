import {D,PI,lerp,clamp} from '../math.js';
import {Forge,add,mix,shade,blend,GOLD,IVORY,LACQUER,IRON,BIOLUM,GLASS} from './forge.js';
import {surface} from './sculpt.js';
import {FOLIO} from './inlay.js';
import {welt,band,thread} from './scrollwork.js';
import {casting} from './carriage.js';

const half=u=>Math.max(0,Math.sin(PI*u));
const shadow=0x180f1f;
const white=0xffe5b6;

// A sponson takes the load down through a curved bracket. A living vessel's
// harness instead closes around the same trunnion with a pair of flexible lobes.
function cheeks(k,g,f,r,root,living){
 const {b,gold,near,s}=k;
 if(!k.mid)return;
 const M=r*2.11,a=s.barrel;
 const fatigue=a===2,wing=a===1,auto=a===3;
 const pearly=living?blend(k.ivory||white,white,.31):white;
 const base=living?k.harness:k.paint,tone=wing?pearly:fatigue?blend(0xb41f22,base,.13):auto?blend(base,0x0b6287,.49):base;
 const glow=living?k.light:0x61deee;
 const p=(x,y,z)=>[root[0]+M*x,root[1]+M*y,root[2]+f*M*z];
 const spread=living?.944:1.067;
 for(const j of [-1,1]){
  const shoulder=(u,v)=>{
   const length=(wing?1.477:living?1.38:1.117)*spread;
   const bend=half(u)**.78;
   const dx=(.796+length*u)*j;
   const dy=.209-(fatigue?.738:.26)+u**1.336*(wing?.914:fatigue?.536:.411);
   const root=(.51+.207*bend)*(living?.883:1);
   const thickness=lerp(.353,wing?.127:living?.088:.297,u)+root*bend*(a?.831:.636);
   const y=dy+(v-.5)*2*thickness;
   const flank=-.91*u**2.17;
   const z=(-.099+.359*bend+.129*half(v))*clamp(1.17-.193*u)+flank;
   return p(dx,y,z);
  };
  surface(b,near?16:7,near?7:3,shoulder,(u,t)=>blend(tone,wing?0xffefd5:shadow,(.32+.32*u)*(1-half(t))),wing?IVORY:LACQUER,
    {stamp:wing?FOLIO.feather:fatigue?FOLIO.ginkgo:0,remap:(u,t)=>[j<0?u:1-u,1-t]});
  for(const u of [0,1]){
   const edge=t=>shoulder(t,u);
   const apron=(t,v)=>add(edge(t),[0,(u?-.129:.129)*v*M,-f*v*M*(.76+.14*t)]);
   surface(b,near?12:6,2,apron,(t,v)=>blend(tone,shadow,v*.84),LACQUER);
   welt(b,near?14:8,edge,u=>M*(.035+.024*half(u)),gold,GOLD,6);
  }
  const pivot=p(1.214*j,0,.129),pin=p(1.214*j,0,.259);
  b.tube(p(1.214*j,0,-.697),pivot,M*.249,shadow,IRON,near?13:8,M*.239);
  b.tube(pivot,pin,.209*M,gold,GOLD,near?15:8,.122*M);
  b.oval(...pin,.112*M,.112*M,.047*M,living?glow:base,living?BIOLUM:LACQUER,8,5);
  if(auto){
   const vial=y=>p(j*1.588,y,.332);
   b.tube(vial(-.336),vial(.537),M*.159,glow,BIOLUM,9);
   for(const y of [-.362,.54])b.cyl(...vial(y),M*.205,M*.156,gold,GOLD,10);
   b.line(vial(.54),p(j*1.28,.31,-.01),M*.092,gold,GOLD);
  }
  if(!living){
   const bracket=[p(j*1.417,-.763,-1.166),p(j*.588,-1.146,-.291),p(j*.478,-.742,.244)];
   b.pipe(bracket,M*.173,tone,LACQUER,7);
   b.pipe(bracket.map(a=>add(a,[0,-.129*M,.084*M*f])),M*.066,gold,GOLD,5);
  }else if(near){
   const tendon=[shoulder(.067,.072),p(j*1.15,-.772,.373),p(j*1.644,-.843,-.057),shoulder(.906,.137)];
   thread(b,tendon,.097*M,gold);
  }
 }
 if(!living){
  b.tube(p(-.774,-.738,.161),p(.774,-.738,.161),M*.116,gold,GOLD,8);
  if(near)for(const j of [-1,1])b.line(p(j*.718,-.723,.188),p(j*.718,-.711,-.626),M*.121,shadow,IRON);
 }
}

export function casemate(k,f,{living=false,retract=0,radius}){
 const {s,mid,guns}=k;
 const barrel=s.barrel;
 const mount=ctx=>{
  const far=new Forge(71,k.lod);
  for(const [i,g] of guns.entries()){
   const root=[g.x,g.y,(g.lateral-(g.base||0)-g.throw)*f];
   const r=radius*(barrel===2?1.042:barrel===1?.722:barrel===3?.762:.868);
   const gauge=Math.min(clamp(s.length/77,.604,1.237),g.throw*.573);
   const sleeve=mid?new Forge(121+i,k.lod):far;
   cheeks(k,g,f,radius,root,living);
   casting(k,sleeve,f,g,gauge,i,mid,r);
   if(mid)ctx.moving(sleeve,root,{type:'trunnion',side:f,index:i,barrel,arc:s.arc,length:g.throw,M:gauge,mouth:r});
  }
  if(!mid)ctx.moving(far,[0,0,0],{type:'broadside',side:f,travel:.443*s.length/77});
 };
 if(retract)k.joint(k,[0,0,0],{type:'broadside',side:f,travel:0,retract},mount);
 else mount(k);
}
