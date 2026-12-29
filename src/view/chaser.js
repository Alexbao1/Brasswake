import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff,seasail} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {bowSeat} from '../game/bow.js';

// The two designs share a foundry. Blackened steel is jacketed in two pieces.
// Cutting the tube into rings allows a real recessed bore and rifled throat.
export function chaser(k,index){
 const {s,b,near,mid,gold,trim,dark,paint,L,A,pale,light}=k;
 const seat=bowSeat(s,index);
 const {pivot,radius:r,length:l,travel,twin}=seat;
 const parameters={seat,index};
 k.joint(k,pivot,{type:'chaser',...parameters},q=>{
  const n=near?36:mid?21:12;
  const B=q.b;
  const p=x=>[x,0,0];
  const ring=(x,w,t,c,m=GOLD)=>B.tube(p(x-w*.5),p(x+w*.5),t*r,c,m,n);
  const c=twin?2.89:6.72;
  ring(-c*.098,c,1.53,dark,IRON);
  ring(-c*.47,.237*c,1.677,trim,LACQUER);
  for(const i of [-.571,-.372,.126,.362])ring(c*i,.061*c,1.743,gold);
  for(const f of sides){
   const bearing=z=>[0,0,r*f*z];
   B.tube(p(0),bearing(1.91),r*1.358,paint,LACQUER,n);
   B.tube(bearing(1.68),bearing(1.949),r*1.167,gold,GOLD,n,r*.953);
   B.tube(bearing(1.951),bearing(1.993),r*.787,dark,IRON,n);
   B.tube(bearing(1.998),bearing(2.048),r*.332,gold,GOLD,n);
  }
  k.joint(q,[0,0,0],{type:'breech',...parameters},d=>{
   const b=d.b;
   const axial=(t,y=0,z=0)=>[t*l,y*r,z*r];
   const pt=(t,a,rad)=>axial(t,Math.cos(a*TAU)*rad,Math.sin(a*TAU)*rad);
   const flange=(t,w,R,c=gold,k=GOLD,h=R)=>{
    if(t<.511)return b.tube(axial(t),axial(t+w),R*r,c,k,n,h*r);
    const wall=(u,v)=>pt(t+w*u,v,lerp(R,h,u));
    surface(b,2,n,wall,c,k,{wrapV:true});
    if(t>.72)for(const y of [0,1])surface(b,n,2,(u,v)=>pt(t+w*y,u,lerp(.671,y?h:R,v)),c,k,{wrapU:true});
   };
   const start=twin?-.436:-.321;
   flange(start,.58-start,1.26,0x4d3931,IRON,.839);
   flange(start-.053,.063,.691,twin?gold:dark,twin?GOLD:IRON,1.299);
   const metal=twin?0x3e415d:0xaa5934;
   flange(.52,.457,.859,metal,IRON,.746);
   for(const [x,w,R] of [[start,.079,1.39],[-.189,.053,1.336],[.217,.044,1.27],[.422,.035,1.19],[.537,.022,1.084],[.844,.018,.981],[.917,.018,.993]]){
    flange(x,w,R);
    if(mid)flange(x+w*1.079,w*.23,R*.955,0xf3d98a);
   }
   if(!twin){
    flange(-.397,.027,.727,trim,LACQUER,.817);
    flange(-.409,.016,.44,gold,GOLD,.513);
    flange(-.411,.008,.314,dark,IRON);
    for(let i=0;i<8;i++){
     const p=pt(-.401,i/8,.611);
     b.tube(p,add(p,[-.13*A,0,0]),.119*A,gold,GOLD,7);
    }
    // Shrunk-on steel hoops hold the copper fins. The central band turns
    // with the tube while the bronze cheeks stay on the carriage.
    for(const x of [-.344,-.269,-.063,.086,.384,.603,.81]){
     const R=x<.2?1.479:x<.49?1.201:.961;
     flange(x,.041,R,paint,IRON);
     for(const j of [0,.036])flange(x+j,.006,R*1.068,gold,GOLD);
     if(mid)for(let i=0;i<16;i++){
      const p=pt(x+.018,i/16,R);
      const q=pt(x+.018,i/16,R+.058);
      b.tube(p,q,.046*r,gold,GOLD,6);
     }
    }
    const sheath=(u,t)=>pt(.247+.17*u,t,1.181-.05*u);
    surface(b,18,n,sheath,(u,t)=>blend(paint,dark,.319+.44*u),LACQUER,
     {stamp:FOLIO.lashed,wrapV:true});
    const radiator=new Forge(731,k.lod);
    for(let i=0;i<14;i++){
     const rail=(u,t)=>pt(-.297+u*.414,(i+t*.73)/14,1.433-.239*u);
     surface(b,5,4,rail,(u,t)=>blend(0x71282a,0xe77722,.829*wave(t)),IRON);
     if(mid)surface(radiator,4,3,(u,t)=>pt(-.29+u*.397,(i+.098+t*.493)/14,1.446-.237*u),sun,LAMP);
    }
    if(mid)d.moving(radiator,[0,0,0],{type:'heating',...parameters});
   }
   const casework=(u,t)=>pt(.559+.282*u,t,.876-.075*u);
   surface(b,near?24:9,n,casework,(u,t)=>blend(metal,dark,.103+.335*wave(t)),IRON,
    {stamp:FOLIO.branch,wrapV:true});
   if(mid)for(let i=0;i<(twin?6:10);i++){
    const j=i/(twin?6:10);
    welt(b,18,u=>casework(u,j+.161*u),u=>r*(.017+.013*wave(u)),gold,GOLD,5);
   }
   const lip=(u,t)=>pt(.926+.074*u,t,.919+.208*u**3);
   surface(b,6,n,lip,(u,t)=>blend(metal,gold,.171+.811*u*u),GOLD,{wrapV:true});
   surface(b,n,5,(u,t)=>pt(1+.002*wave(t),u,1.126-.458*t),(u,t)=>blend(gold,0xfae6b9,.566*wave(t)),GOLD,{wrapU:true});
   welt(b,n,t=>lip(1,t),r*.049,gold,GOLD,6);
   surface(b,n,5,(u,t)=>pt(1-.227*t,u,.67),(u,t)=>blend(0x5a382b,0x090713,.472+.498*t),IRON,{wrapU:true});
   b.tube(axial(.771),axial(.775),.691*r,0x090715,IRON,n);
   if(near)for(let i=0;i<14;i++)welt(b,8,v=>pt(1-.224*v,i/14+.04*v,.662),.025*r,0x42261d,IRON,4);
   if(near)for(let j=0;j<16;j++){
    const c=pt(1.006,j/16,.943);
    b.tube(c,add(c,[.034,0,0]),r*.054,0x984d30,IRON,7);
   }
  });
  if(mid){
   const blow=new Forge(1828,k.lod);
   for(let a=0;a<13;a++){
    const angle=TAU*a/13,q=[0,r*Math.cos(angle),r*Math.sin(angle)];
    const t=.333+.61*wave((a*7%13)/13),d=.517+(a%3)*.626;
    const arc=[p(-1.352*r),add(p(r*1.28),q,d),add(p(r*(2.661+3.56*t)),q,d*.811)];
    blade(blow,arc,r*.67,a%3?0xffc546:0xff860b,LAMP,9,5,.038);
   }
   const flash=q.moving(blow,[l,0,0],{type:'spit',...parameters});flash.visible=false;
  }
 });
}
