import {installStarterDeck} from './starterDeck.js';
import {WHALE,pivot,bar as barrelPoint,extension} from '../game/whaler.js';
import {dredge} from './digger.js';
import {floatingDock} from './slip.js';
import {PI,TAU,lerp,clamp,smooth} from '../math.js';
import {Forge,add,sub,unit,mix,cross,shade,blend,GOLD,WOOD,LAMP,GLASS,IRON,CORD,CLOTH,IVORY,LACQUER,BIOLUM,VELLUM,PLANK,SMOKED,CABIN} from './forge.js';
import {path,bezier,surface,vec,bone,night,tea,sun} from './sculpt.js';
import {band,welt,thread,blade} from './scrollwork.js';
import {FOLIO} from './inlay.js';
import {prepare,wave,sides,plating,ends,scallop} from './yard.js';
import {lantern,grate,capstan,deckRail,porthole,deckhouse,crownGallery,stack} from './deckwork.js';
import {stay,stepMast,pennon,pennantStaff} from './sailmaker.js';
import {wheel,drum,goose} from './hoists.js';
import {foreAndAft} from './windRig.js';
import { doghouse,spareStores,cleats } from './workingFinish.js';
const schemes={
 winch:[0x082d62,0x048eaa,0xfff2c5,0x75efe8],
 dock:[0xffedbd,0x2ea987,0xfff4d7,0x55ffe8,0xbce4db,0xe03724,0xd78a31],
 dredge:[0x212848,0xbf3620,0xffdc9c,0xff7431,0xffb76d,0xc02913,0xdd8d39],
 tug:[0x184645,0x137e6f,0xf9ab25,0xffa02a,0xe4b04e,0xe63612,0xef9c27]
};
export function salvageShip(v,mat,lod){
 const k=prepare(v,mat,lod,schemes[v.frame]);
 if(v.frame==='dock')floatingDock(k);
 if(v.frame==='winch')winch(k.sailOnly&&!k.C.working?{...k,C:{...k.C,working:true}}:k);
 if(v.frame==='dredge')dredge(k);
 if(v.frame==='tug')tug(k);
 const model=k.finish();
 if(v.frame==='winch'&&k.sailOnly)installStarterDeck(model,k);
 return model;
}

function winch(k){
 const {b,L,B,A,near,mid,paint,gold,glow,dark,pale,light,trim,deck,skin,rim,section,outfit,joint,moving,motif}=k;
 ends(k);
 for(const f of sides){
  plating(k,f,{walk:[.238,.632],edge:k.C.working?trim:pale,shaft:-.291,boat:-.377});
  if(k.C.working){cleats(k,f);continue}
  const cheek=scallop(k,f,{end:.187,sink:.011,rake:1.791,stamp:FOLIO.branch});
  scallop(k,f,{start:-.492,end:-.262,sink:.03,stamp:FOLIO.storm,flare:.713});
  // A continuous chine leads the eye from the cable fairing to the foot of the bow.
  const edge=[skin(-.383,f,2.261),skin(-.164,f,.728,.431),skin(.269,f,1.87,.311),cheek(.173,.386,.087)];
  blade(b,edge,.141*A,gold,GOLD,31,6,.293*A);
 }
 const p=deck(.012,0,.049*L),r=L*.054,half=B*.291;
 drum(k,p,r,half,{turns:26,rope:0xa37242,speed:.451,lantern:true});
 // The flying buttress is wrapped almost to the keel. The pitch wheel protrudes
 // from a half-open circular bearing, with a lip shielding the top of the rope.
 const tread=(t,d)=>add(p,[Math.cos(t)*r,Math.sin(t)*r,d*half]);
 const loop=(v,t)=>{
  const a=lerp(.112*PI,.998*PI,v);
  const radius=r*(1.239+.121*wave(t));
  return add(p,[radius*Math.cos(a),radius*Math.sin(a),half*(2*t-1)*1.139]);
 };
 surface(b,mid?42:17,mid?17:8,loop,(v,t)=>blend(trim,paint,.137+.491*wave(v)+.213*wave(t)),LACQUER,{stamp:motif||FOLIO.wings});
 for(let j=0;j<=7;j++)if(mid||j%2===0)welt(b,mid?17:8,t=>loop(j/7,t),.142*A,gold,GOLD,6);
 for(const f of sides){
  // The side skein shell has a deliberate cut-out in the wheel's stress ring.
  const after=deck(-.32,.894*f);
  const hip=loop(.641,f>0?1:0);
  const top=[after,add(after,[.018*L,r*1.16,0]),add(hip,[-.108*L,r*.146,0]),hip];
  const floor=[after,deck(-.138,.882*f),add(hip,[-1.614,-.181*r,.442*f]),hip];
  const flight=(u,v)=>add(mix(bezier(top,u),bezier(floor,u),v),[0,0,A*.856*wave(u)*wave(v)*f]);
  surface(b,mid?26:14,12,flight,(u,t)=>blend(trim,paint,t*.661),LACQUER,{stamp:motif||FOLIO.storm});
  for(const v of [0,1])welt(b,26,t=>flight(t,v),t=>A*(.055+.171*wave(t)),gold,GOLD,6);
  welt(b,mid?42:17,t=>loop(t,f<0?0:1),t=>A*(.286-.059*wave(t)),gold,GOLD,7);
  const pin=add(p,[0,0,1.229*half*f]),base=deck(-.014,f*.91);
  const spokes=[pin,add(base,[-L*.031,L*.034,.023*B*f]),deck(-.097,f*.946)];
  const bar=[pin,add(base,[.042*L,.017*L,.021*B*f]),deck(.112,f*.894)];
  const stand=(u,t)=>{
   const q=mix(bezier(spokes,u),bezier(bar,u),t);
   return add(q,[0,-.44*A*wave(t)*u*u,.63*A*f*wave(t)*wave(u)]);
  };
  surface(b,19,9,stand,(u,t)=>blend(paint,dark,.36*wave(t)),LACQUER,{stamp:FOLIO.ginkgo,remap:(u,t)=>[t,u]});
  for(const x of [spokes,bar])blade(b,x,.348*A,gold,GOLD,15,8,.173*A);
  const well=(u,t)=>{
   const x=lerp(-.118,.158,u);
   return add(deck(x,(.849+.101*t)*f),[0,wave(u)**.33*A*1.12*(1-.156*t),0]);
  };
  const rail=(u,t)=>mix(well(u,1),deck(lerp(-.118,.158,u),f),t);
  surface(b,23,4,well,trim,LACQUER);surface(b,23,4,rail,paint,LACQUER);
  for(const t of [0,1])welt(b,22,u=>well(u,t),.126*A,gold,GOLD,6);
  for(const t of [.04,.962])lantern(b,well(t,.516),.284*A,gold,glow,near);
  if(mid)capstan(b,deck(.164,f*.624),.579*A,near,gold);
  b.tube(add(p,[0,0,half*f*.996]),pin,.926*A,gold,GOLD,13,.763*A);
  b.oval(...pin,.517*A,.512*A,.319*A,light,BIOLUM,11,7);
  // Fairings are above the hoisting line, with no transverse deck in its path.
  const shieldA=loop(.036,f<0?0:1);
  const shieldB=deck(.251,.846*f);
  const main=[shieldA,add(shieldA,[.074*L,.034*L,.067*B*f]),shieldB];
  const end=[shieldA,add(shieldB,[-.049*L,.031*L,.059*B*f]),shieldB];
  const guard=(u,v)=>add(mix(bezier(main,u),bezier(end,u),v),[0,0,f*.367*A*wave(v)]);
  surface(b,18,6,guard,trim,LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,16,u=>guard(u,t),A*.161,gold,GOLD,6);
 }
 const roof=k.C.working?doghouse(k,-.368,.091,.346,.059):crownGallery(k,deck(-.363,0,.017*L),.118*L,.394*B,.045*L,2);
 const pilot=k.C.working?roof:deckhouse(k,add(roof,[0,-.511*A,0]),.052*L,.241*B,L*.045,{cap:.456,windows:12});
 const pin=add(pilot,[-.017*L,.067*L,0]);
 pennantStaff(k,pilot,pin,.211,.254);
 for(const f of sides){
  const side=deck(-.314,f*.677);
  if(k.C.working)spareStores(k,-.396,f*.724,.859);
  else deckhouse(k,side,L*.082,.154*B,L*.047,{cap:.89,windows:10,glassRoof:true,roof:0xfe9a46});
  stay(k,pin,deck(-.447,f*.778),.044,.21);
 }
 if(k.sailOnly)foreAndAft(k,true);
 else{
  const blower=deck(-.186);
  deckhouse(k,blower,L*.102,B*.278,L*.049,{cap:.284,windows:12,skirt:.784,roof:paint});
  for(let j=0;j<3;j++){
   const foot=deck(-.237+.056*j,0,.039*L);
   const funnel=stack(k,foot,L*(.138-.016*j),L*.0196,.342,{color:blend(pale,trim,.22)});
   if(mid){
    const gib=add(funnel,[-.047*L,-.084*L,0]);
    thread(b,[foot,gib,add(funnel,[0,-.046*L,0])],.184*A,gold,GOLD);
   }
  }
 }
 if(mid)grate(b,deck(.173),.068*L,.399*B,gold,near);
 const plinth=deck(.303,0,.002*L);
 const socket=k.C.working?add(plinth,[0,.041*L,0]):deckhouse(k,plinth,L*.082,B*.307,L*.044,{cap:.319,windows:14,roof:trim,lanterns:false});
 if(k.C.working)b.tube(plinth,socket,L*.068,dark,IRON,mid?16:9,L*.059);
 const grip=pivot(k.s);
 b.tube(add(socket,[0,-.012*L,0]),grip,L*.042,paint,LACQUER,mid?23:12,L*.031);
 for(const r of [.021,.034])b.cyl(...add(grip,[0,-r*L,0]),.038*L,.006*L,gold,GOLD,mid?23:12);
 for(const f of sides){
  const p0=add(grip,[.013*L,-.025*L,.166*B*f]);
  const a=[deck(.233,.683*f),add(p0,[-.074*L,.024*L,0]),p0];
  const d=[deck(.378,.641*f),add(p0,[-.05*L,-.019*L,0]),p0];
  goose(k,null,a,d,{depth:A*.287,stamp:FOLIO.ginkgo});
 }
 const first=tread(PI*.114,0);
 const fairlead=add(grip,[-.033*L,-.043*L,0]);
 b.tube(first,fairlead,.271*A,0x623821,CORD,9);
 b.tube(add(first,[0,.269*A,0]),add(fairlead,[0,.269*A,0]),.124*A,gold,CORD,7);
 b.oval(...fairlead,A*.736,A*.692,A*.811,gold,GOLD,11,7);
 harpoon(k,grip);
}


function harpoon(k,grip){
 const {A,L,gold,paint,pale,trim,dark,light,near,mid,joint}=k;
 const bar=t=>barrelPoint(k.s,t);
 // The tube pivots clear of the coaming. The line, bolt and the exposed hook
 // leave by the same channel, so there is a visible fairlead after the shot.
 joint(k,grip,{type:'aim',s:k.s,stroke:extension(k.s,1),limit:WHALE.swing,fairlead:bar(.812),order:'cable'},q=>{
  const {b}=q,n=near?18:mid?12:7;
  const foot=d=>[0,d*L,0];
  b.tube(foot(-.113),foot(-.012),L*.0221,dark,IRON,n,L*.024);
  for(const u of [-.094,-.078,-.066,-.05,-.036,-.017])b.tube(foot(u),foot(u+.005),L*.0247,gold,GOLD,n);
  for(const f of sides){
   const band=(u,t)=>{
    const a=(u-.56)*PI,r=(.019+.014*t)*L;
    return [r*Math.sin(a),r*Math.cos(a)-.035*L,f*L*(.016+.006*wave(u)*wave(t))];
   };
   surface(b,16,6,band,(u,t)=>blend(trim,paint,t),LACQUER,{stamp:FOLIO.feather});
   for(const v of [0,1])welt(b,16,u=>band(u,v),.131*A,gold,GOLD,6);
  }
  b.tube(bar(-.286),bar(.816),1.229*A,dark,IRON,n,.849*A);
  for(const t of [-.263,-.149,.079,.143,.37,.59,.741,.782]){
   const r=A*(1.36-t*.409);
   b.tube(bar(t),bar(t+.037),r,gold,GOLD,n,r*1.03);
  }
  b.oval(...bar(-.27),.39*A,.982*A,.974*A,paint,LACQUER,12,7);
  for(const f of sides){
   const barrel=[add(bar(-.216),[0,0,1.011*f*A]),add(bar(.111),[0,-.78*A,.931*f*A]),add(bar(.802),[0,0,.623*f*A])];
   blade(b,barrel,.119*A,gold,GOLD,18,6,.069*A);
   wheel(b,[0,0,f*1.216*A],1.469*A,q,near,mid,{sectors:8,geared:true,broad:.074,tyre:.172});
  }
  b.tube(bar(.805),bar(.821),.69*A,0x1f1523,IRON,n);
  const bolt=new Forge('bolt',q.lod);
  bolt.tube(bar(.695),bar(1.222),.338*A,0xb4dad8,IVORY,10,.221*A);
  const point=bar(1.36);
  bolt.tube(bar(1.127),point,A*.722,gold,GOLD,9,.021*A);
  for(let i=0;i<3;i++){
   const a=TAU*i/3+.314,t=[0,Math.cos(a),Math.sin(a)];
   const tip=add(bar(.991),t,1.981*A);
   const needle=[tip,add(bar(1.136),t,1.17*A),bar(1.241),point];
   const line=[tip,add(bar(1.073),t,.13*A),bar(1.13),point];
   surface(bolt,14,5,(u,v)=>mix(bezier(needle,u),bezier(line,u),v),pale,IVORY);
   blade(bolt,needle,.168*A,gold,GOLD,13,7,.034*A);
   blade(bolt,line,.131*A,trim,LACQUER,13,7,.058*A);
  }
  q.moving(bolt,[0,0,0],{type:'bolt',s:k.s,tip:point});
 });
}


function tug(k){
 const {b,A,L,B,near,mid,paint,trim,pale,light,gold,canvas,dark,glow,deck,skin,rim,section,sheer,outfit,joint}=k;
 ends(k,{seal:FOLIO.scales});
 for(const f of sides){
  plating(k,f,{walk:[.236,.831],main:paint,edge:pale,under:dark,rail:.681,gunmetal:gold,boat:-.313});
  scallop(k,f,{start:-.497,end:-.353,ht:.973,base:paint,accent:0x153042,stamp:FOLIO.branch});
  // The three recurved shelves of the bow are the ends of one ram keel. Gaps
  // between them reveal the darker sacrificial lining behind the bright scales.
  const crest=(u,t)=>{
   const x=lerp(.238,.5,u),a=u**2.391;
   const y=1-(1-t)*(.237+.731*u**1.029);
   const off=A*(.138+.349*wave(t)+.314*wave(u));
   const p=section(x,f,y,off);
   // A swept back plate ends at a nearly vertical strike face. By deriving
   // every lip from that face the three cap plates meet, including head-on.
   const nose=.532+.038*t+.014*t*t;
   return [lerp(p[0],L*nose,a),p[1]+L*(.0187*a*t+.026*wave(u)*t),p[2]*(1-.61*a)];
  };
  const stem=(u,t)=>{
   const p=crest(1,t),h=wave(u)*wave(t);
   return [p[0]+A*(.676*u+.117*h),p[1],p[2]*(1-u)];
  };
  surface(b,8,21,stem,(u,t)=>blend(0x683723,gold,u*.742),GOLD);
  const rimCap=(u,v)=>{
   const p=crest(u,1);
   return mix(p,deck(lerp(.238,.5,u),f),v);
  };
  surface(b,27,6,rimCap,trim,LACQUER);
  const cap=(u,t)=>mix(stem(u,1),deck(.5,f*(1-u)),t);
  surface(b,7,7,cap,gold,GOLD);
  const boot=(u,t)=>mix(crest(u,0),section(lerp(.238,.5,u),f,0),t);
  surface(b,21,5,boot,dark,IRON);
  for(let i=0;i<3;i++){
   const lip=(u,t,delta=0)=>{
    const s=(i+t)/3;
    const p=crest(u,s);
    const swell=wave(t)*(.54+.291*u)+.116*wave(u)+delta;
    return [p[0]+A*swell*u**3,p[1]+A*wave(u)*wave(t)*.261,p[2]+f*A*swell*wave(u)**.533];
   };
   const painted=i===2?pale:i===1?0xe5e3c7:blend(0x427272,trim,.33);
   surface(b,mid?31:16,mid?13:7,lip,(u,t)=>shade(painted,.323+.477*t+.398*wave(t)),i===1?IVORY:LACQUER,
    {stamp:i===2?k.motif||FOLIO.branch:0});
   const fin=(u,t)=>{
    const p=lip(1,t);
    return [p[0]+A*.67*u,p[1],p[2]*(1-u)];
   };
   surface(b,7,12,fin,(u,t)=>blend(dark,gold,.223+.666*u),GOLD);
   for(const z of [0,.846,1]){
    if(z!==0||i===0)welt(b,mid?31:14,t=>lip(t,z,.036),t=>A*(z===.846?.069:.107+.14*t),gold,GOLD,6);
   }
   welt(b,14,t=>fin(1,t),A*.223,gold,GOLD,6);
   if(mid)welt(b,22,t=>lip(t,.159,.022),t=>A*.074*wave(t),gold,GOLD,5);
  }
  // The turtle-back casing narrows into a shoulder around the towing gantry.
  const back=(u,t,off=0)=>{
   const x=lerp(-.331,.268,u),r=wave(u)**.617;
   const a=PI*.5*t,disc=wave(u)**.378;
   const p=deck(x,f*.977*disc*Math.cos(a));
   return add(p,[-L*.017*wave(t)*r,L*.156*r*Math.sin(a)**.813+off*Math.sin(a),f*off*Math.cos(a)]);
  };
  surface(b,mid?43:23,mid?18:9,back,(u,t)=>shade(blend(trim,paint,.389+.156*Math.cos(26*u)),.611+.534*wave(t)+.137*wave(u)),LACQUER);
  for(const t of [0,.417])welt(b,32,u=>back(u,t),.196*A,gold,GOLD,6);
  for(let j=1;j<8;j++){
   const a=j/8;
   const rib=(t,v)=>back(a+.026*wave(t)+.047*v,t);
   welt(b,mid?19:11,t=>rib(t,0),t=>A*(.119+.157*wave(t)),gold,GOLD,6);
   if(mid){
    const glass=(u,t)=>back(a-.091+.073*u,.069+.129*t*wave(u)**.716,A*.131);
    surface(b,14,6,glass,(u,t)=>blend(dark,glow,.193+.367*wave(u)),CABIN);
    for(const z of [0,1])welt(b,16,t=>glass(t,z),.116*A,gold,GOLD,5);
    for(let j=1;j<5;j++)welt(b,7,t=>glass(j/5,t),.064*A,gold,GOLD,5);
   }
  }
 }
 const foot=deck(.241,0,.027*L);
 const glass=(u,t,q=0)=>{
  const a=u*TAU,r=1+.136*Math.cos(2*a);
  const h=1-.117*t+q;
  return add(foot,[.139*L*h*r*Math.cos(a)-L*.026*t,.029*L*Math.cos(a)+t*L*.087,B*.424*h*r*Math.sin(a)]);
 };
 const casing=(u,v)=>mix(glass(u,.087,.076),glass(u,-.791,-.216),v);
 surface(b,mid?54:21,9,casing,(u,t)=>blend(paint,trim,t*.626),LACQUER,{wrapU:true,stamp:FOLIO.branch});
 surface(b,mid?63:28,8,glass,(u,t)=>shade(blend(0xb56528,0xed861b,.676*wave(t)),.682+.244*Math.cos(111*u)),CABIN,{wrapU:true});
 for(const t of [.116,.209,.789,.918,1])welt(b,mid?54:26,u=>glass(u,t,.021),A*(t===1?.268:.129),gold,GOLD,6);
 for(let j=0;j<20;j++){
  const t=j/20;
  b.tube(glass(t,0,.046),glass(t,.957,.046),.141*A,dark,IRON,7,.119*A);
  if(mid)welt(b,12,u=>glass(t+.05*u,.428+.336*wave(u),.024),.074*A,gold,GOLD,6);
  if(near)b.line(glass(t+.025,.167,.031),glass(t+.025,.733,.031),.049*A,dark,IRON);
 }
 const center=add(foot,[-L*.039,L*.137,0]);
 const roof=(u,t)=>{
  const p=mix(glass(u,.997,.113),center,t);
  return add(p,[0,L*.026*wave(t),0]);
 };
 surface(b,mid?51:24,mid?12:7,roof,(u,t)=>blend(trim,paint,t*.79),LACQUER,{wrapU:true});
 welt(b,mid?52:24,u=>roof(u,0),.263*A,gold,GOLD,6);
 for(let i=0;i<8;i++)welt(b,mid?14:8,t=>roof(i/8,t),.108*A,gold,GOLD,6);
 const pilot=deckhouse(k,add(center,[0,-.277*A,0]),L*.067,B*.199,L*.041,{windows:12,roof:trim,cap:.354,lanterns:false});
 const beacon=add(pilot,[.013*L,.083*L,0]);
 pennantStaff(k,pilot,beacon,.133,.216);
 for(const f of sides){
  const a=deck(.017,.83*f);
  const q=glass(f*.181,.866,.046);
  const s=add(a,[.124*L,.143*L,.041*B*f]);
  const m=[a,add(s,[-.041*L,0,.047*B*f]),q];
  const n=[a,deck(.153,.842*f),q];
  const arch=(u,v)=>add(mix(bezier(m,u),bezier(n,u),v),[0,.04*A,f*.372*A*wave(u)*wave(v)]);
  surface(b,21,8,arch,(u,t)=>blend(trim,paint,.67*t),LACQUER,{stamp:FOLIO.branch});
  for(const t of [0,1])welt(b,19,u=>arch(u,t),.196*A,gold,GOLD,6);
  const shackle=glass(f*.103,.981,.061);
  stay(k,beacon,shackle,.049,.183);
  lantern(b,shackle,.347*A,gold,glow,near);
  capstan(b,deck(.389,f*.42),.521*A,near,gold);
 }
 for(const x of [-.109,.039]){
  const p=deck(x,0,(x<0?.103:.125)*L);
  const r=L*.0398;
  const vent=stack(k,p,L*.177,r,.481,{color:trim});
  const base=[-.413,.997,0];
  b.tube(add(vent,base,-1.063*A),add(vent,base,.314*A),r*1.111,gold,GOLD,mid?18:10,r*1.343);
  b.tube(add(vent,base,.314*A),add(vent,base,.394*A),r*1.11,dark,IRON,mid?18:10,r*1.097);
  for(const f of sides){
   const back=deck(x+.054,f*.517,.087*L);
   const front=add(vent,[0,-.021*L,r*f*.731]);
   const guard=[back,add(back,[-.083*L,.014*L,.002*B*f]),front];
   blade(b,guard,.446*A,gold,GOLD,14,6,.137*A);
  }
 }
 towingArch(k);
}


function towingArch(k){
 const {b,L,B,A,mid,near,deck,paint,trim,gold,pale,dark,light,moving}=k;
 const p=deck(-.386,0,.054*L),height=.147*L;
 const width=B*.312,r=L*.046,w=B*.159;
 const read=(t,v,z=0)=>{
  const a=t*PI;
  const q=deck(-.429,.786*Math.cos(a));
  const d=1-.196*v;
  return add(q,[-.026*L*wave(t)-L*.061*z,height*wave(t)**.689*d,-.059*v*B*Math.cos(a)]);
 };
 // A built-up steel arch. Its cable shoe slides along the crest leaving the
 // pulling point below the funnel line and well behind the transom.
 for(const z of [-.5,.5]){
  const surfaceRail=(u,t)=>read(u,t,z);
  surface(b,mid?38:18,7,surfaceRail,(u,t)=>blend(0x172340,paint,.31*wave(t)),LACQUER);
  for(const t of [0,1])welt(b,mid?38:18,u=>surfaceRail(u,t),.216*A,gold,GOLD,6);
 }
 for(const t of [0,1]){
  const upper=(u,v)=>read(u,t,v-.5);
  surface(b,mid?38:18,5,upper,(u,v)=>blend(paint,dark,.171+.611*wave(v)),IRON);
  for(const v of [.163,.837])welt(b,33,u=>upper(u,v),.131*A,gold,GOLD,6);
 }
 for(let i=1;i<8;i++){
  const t=i/8;
  for(const z of [-.5,.5])b.tube(read(t,0,z),read(t,1,z),.218*A,gold,GOLD,7);
  b.tube(read(t,0,-.5),read(t,0,.5),.214*A,gold,GOLD,7);
 }
 drum(k,p,r,w,{turns:16,rope:0x9f6f38,lantern:true});
 for(const f of sides){
  const bearing=add(p,[0,0,1.23*w*f]);
  const foot=deck(-.38,f*.481);b.tube(add(foot,[0,-.57*A,0]),bearing,.679*A,dark,IRON,9,.464*A);
  const aft=deck(-.466,.816*f),front=deck(-.268,.689*f);
  const lip=read(f<0?.794:.206,.364,-.466);
  for(const strut of [[front,add(front,[-L*.026,.128*L,.021*B*f]),lip],[front,add(front,[-L*.067,.063*L,0]),bearing],[aft,add(aft,[.026*L,.051*L,0]),bearing]])blade(b,strut,.413*A,gold,GOLD,11,7,.261*A);
  const y=add(bearing,[0,0,-.301*w*f]);
  b.tube(bearing,y,A*.614,dark,IRON,10);
 }
 const cap=read(.5,1,.178);
 const fairlead=add(cap,[-1.127*A,-.593*A,0]);
 const line=add(p,[r*.711,.083,0]);
 b.tube(line,fairlead,.183*A,0x9e6e35,CORD,8);
 const runner=new Forge(166,k.lod);
 wheel(runner,[0,0,0],.961*A,k,near,mid,{sectors:7});
 moving(runner,fairlead,{type:'winch',speed:1.91,fairlead:[0,0,0]});
 b.tube(read(.5,0,0),add(read(.5,0,0),[0,.016*L,0]),.192*A,gold,GOLD,8);
 lantern(b,add(read(.5,0,0),[0,.018*L,0]),.319*A,gold,light,near);
}
