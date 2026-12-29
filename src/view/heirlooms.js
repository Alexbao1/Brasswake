import * as T from 'three';
import {clamp,PI,TAU} from '../math.js';
import {frameOf,marineFrame} from '../game/structure.js';
import {loft} from '../game/lofts.js';
import {stations} from '../game/stations.js';
import {Forge,add,mix,blend,GOLD,IVORY,IRON,GLASS,LAMP,LACQUER,BIOLUM,FIN,WOOD,PLANK,BRUSHED,PEARL,CORD} from './forge.js';
import {surface,bezier} from './sculpt.js';
import {welt,blade,band} from './scrollwork.js';
import {regalia} from './regalia.js';
import {FOLIO} from './inlay.js';

// Each fitting is a matched pair, connected to a single mechanism in the hold.
// Model along +Z once and mirror the vertices into the vessel's own material.
// Separate batches only when the hull itself separates or an axle has to spin.
const sides=[-1,1],wave=t=>Math.max(0,Math.sin(PI*t));
const ivory=0xffedc2,reef=0x18d7c2,ember=0xe0562e,night=0x10233c,ink=0x110f1b;
const rail={
 // Keep the deck reel's socket, catapults, sweeps and centre wheel clear.
 swift:[-.065,.257],freight:[-.241,.208],kite:[-.264,.206],bastion:[-.223,.152],
 regent:[-.211,.217],gyro:[-.206,.318],organ:[-.306,.21],osprey:[-.226,.209],
 dock:[-.287,.251],skiff:[-.299,.221],gull:[-.204,.249],dredge:[-.319,.18],
 dawn:[-.179,.18],leviathan:[-.144,.166],crab:[-.207,.182],nautilus:[-.24,.219],
 ray:[.374,.201],choir:[-.184,.211],manta:[-.212,.153],citadel:[-.061,.198],
 hive:[-.155,.2],garden:[-.244,.21],revel:[-.231,.208]
};
// The shell profiles end at the skin. Some vessels carry launch galleries,
// bronze instrument cases or chitin outside that skin. Coamings are surveyed
// on that outer structure, in fractions of length (height) and beam (width).
const coaming={
 hive:[.186,.845],crab:[.19,.752],leviathan:[.169,.89],nautilus:[.172,.754],
 gyro:[.175,.835],ray:[.12,.518],revel:[.129,.647],choir:[.142,.575],diver:[.133,.579]
};
function shoe(s,model,side,index){
 const family=frameOf(s.frame),u=(rail[s.frame]||[-.251,.209])[index];
 const unit=clamp(s.length/68,.763,1.49);
 let p,parent=model;
 if(coaming[s.frame]){
  const [h,b]=coaming[s.frame];p=[u*s.length,h*s.length,b*s.beam];
 }else if(s.frame==='garden'){
  p=[u*s.length,.17*s.length,s.beam*(index?.818:.751)];
 }else if(s.frame==='swift'&&!index&&!model.userData.sailOnly){
  // Root of the split foil, where the wheel cover rises into a buttress.
  p=[u*s.length,.176*s.length,.782*s.beam];
 }else if(family==='living'){
  // A shoulder harness rests on the skin, above the moving gun membrane.
  p=marineFrame(s).skin(u,.879,.11*unit);
 }else if(family==='classic'){
  const profile=stations(s);
  p=[u*s.length,profile.sheer(u),.908*profile.beam(u)];
 }else{
  const profile=loft(s);
  if(profile.extension){
   const moving=s.frame==='skiff'?'railHull':'spread';
   const half=model.userData.mechanics.find(part=>part.action.type===moving&&Math.sign(part.p[2])===side);
   if(half)parent=half.mesh;
  }
  p=profile.rim(u,1,parent===model?profile.base:0);
 }
 return {p,parent,side,unit,living:family==='living'};
}
const drawing={echo:resonator,lamp:beacon,wheel:paddles,locker:cargo,launch:rescue,still:condenser,scale:lamella,dial:sextant};
export function mountHeirlooms(model,v,s,material,lod){
 const C=regalia(v),data=model.userData,batches=new Map(),seats={};
 const gold=blend(C.accent,0xfcb04c,.45),trim=blend(C.trim,0x185764,.28),dark=blend(C.hull,night,.69),pale=blend(C.stripe,ivory,.61);
 const k={model,material,gold,trim,dark,pale,lod,near:lod===0,mid:lod<2,n:lod===0?16:lod===1?9:5};
 const keys=v.relics.slice(0,2).filter(key=>Object.hasOwn(drawing,key));
 for(const [i,key] of keys.entries())for(const side of sides){
  const socket=shoe(s,model,side,i),{parent,p,unit}=socket;
  if(!batches.has(parent))batches.set(parent,new Forge('rail',lod));
  const b=batches.get(parent),start=b.p.length;
  const local={...k,...socket,b};
  const render=data.sailOnly&&key==='wheel'?handReel:data.sailOnly&&key==='still'?dewCollector:drawing[key];
  saddle(local);render(local);
  const box=new T.Box3(),point=new T.Vector3();
  for(let j=start;j<b.p.length;j+=3){
   b.p[j]=p[0]+b.p[j]*unit;
   b.p[j+1]=p[1]+b.p[j+1]*unit;
   b.p[j+2]=side*(p[2]+b.p[j+2]*unit);
   if(side===1)box.expandByPoint(point.fromArray(b.p,j));
  }
  if(side===1){
   const size=box.getSize(point);
   const widest=Math.max(size.x,size.y,size.z),extent=size.toArray();
   seats[key]={point:box.getCenter(point).toArray(),extent,size:Math.max(widest,5*unit),parent};
  }
 }
 for(const [parent,b] of batches){
  const mesh=b.mesh(material);mesh.name='珍藏舷装';parent.add(mesh);
 }
 data.relics=keys;data.relicSeats=seats;
 const box=new T.Box3().setFromObject(model);
 data.highest=box.max.y;data.extent=box.getSize(new T.Vector3()).toArray();
}
function saddle({b,gold,trim,dark,near,mid,living,pale}){
 // The load is carried by two triangular knees and a continuous rub rail.
 const inset=living?1.57:.91;
 const chine=t=>[-2.09+4.18*t,.22+.09*wave(t),.95+.38*wave(t)];
 b.tube([-1.81,.3,.74],[1.81,.3,.74],.27,dark,IRON,7);
 b.tube([0,-.58,-inset],[0,.312,1.119],.278,dark,IRON,7,.194);
 for(const f of sides){
  const a=[1.49*f,-.23,-inset],c=chine(.5+.374*f);
  b.tube(a,c,.24,living?pale:trim,living?IVORY:LACQUER,6,.187);
  b.tube([1.2*f,-.76,-.29],c,.166,gold,GOLD,6,.105);
  if(mid){
   b.tube([1.5*f,.37,-inset],c,.11,gold,GOLD,6);
   b.cyl(...c,.231,.355,gold,GOLD,7,.154);
  }
  if(near)b.oval(c[0],c[1]+.212,c[2],.11,.1,.11,reef,GLASS,8,4);
 }
 welt(b,mid?9:4,chine,t=>.084+.131*wave(t),gold,GOLD,5);
 if(living)welt(b,mid?11:5,t=>[3.226*(2*t-1),-.24+.52*wave(t),-.619+1.479*wave(t)],t=>.016+.375*wave(t),pale,IVORY,6,.59);
}

// Pearl ribs carry silk soundboards. Different tip heights leave a scalloped
// trailing edge, so the three hollow spars can be read even at battle distance.
function resonator({b,gold,pale,trim,dark,n,near,mid,living}){
 const roots=[[-2.52,.46,1.11],[-1.11,.54,1.3],[.43,.49,1.22],[2.34,.39,.9]];
 const tips=[[-5.94,3.046,3.12],[-4.91,4.28,3.7],[-3.67,5.96,4.07],[-1.46,7.21,4.39]];
 const ribs=roots.map((q,i)=>[q,add(q,[.75+i*.21,1.655,.34]),add(tips[i],[2.75,0,-.78]),tips[i]]);
 const line=(i,t)=>bezier(ribs[i],t);
 const wing=(i,t,v)=>{
  const roll=wave(v),u=t-.121*roll*t**3;
  return add(mix(line(i,u),line(i+1,u),v),[-.094,.024,.32],roll*wave(u));
 };
 for(let i=0;i<3;i++){
  const page=(t,v)=>wing(i,t,v);
  const cloth=(t,v)=>blend(blend(dark,trim,.79),blend(0x0d9eab,0x7dffda,t*t),.14+.74*t+.11*wave(v));
  surface(b,n,near?7:mid?4:2,page,cloth,FIN,{stamp:FOLIO.feather});
  if(mid)band(b,8,t=>page(1,t),.043,reef,BIOLUM);
  if(near){
   band(b,13,t=>page(t,.47),.023,0x9effdf,BIOLUM);
   for(const h of [.29,.745])band(b,8,t=>page(h,t),.023,gold,GOLD);
  }
 }
 for(let i=0;i<4;i++){
  const q=roots[i];
  welt(b,n,t=>line(i,t),t=>.018+(.147+.037*(i===3))*(1-t)**.83,t=>blend(gold,pale,t),living?IVORY:GOLD,near?7:5);
  if(mid){
   const lip=line(i,.142);
   b.tube(q,lip,.223,trim,LACQUER,8,.183);
   b.tube(lip,line(i,.182),.211,pale,IVORY,8,.17);
   if(near)welt(b,n,t=>add(line(i,t),[.026,.05,.077]),t=>.007+.041*(1-t),reef,BIOLUM,4);
  }
 }
 b.tube([-2.49,.454,1.075],[2.48,.45,1.075],.218,gold,GOLD,8);
 b.oval(.17,.693,1.288,.724,.384,.44,dark,IRON,10,6);
 b.oval(.17,.733,1.628,.59,.276,.212,reef,BIOLUM,10,6);
}

// A suspended Fresnel lens, counterweighted with the lamp oil reservoir below.
function beacon({b,trim,gold,dark,pale,near,mid,n}){
 const z=1.861,m=mid?12:6;
 const arm=(f,t)=>bezier([[1.67*f,.231,.64],[2.39*f,2.52,2.69],[.92*f,4.929,z],[0,5.637,z]],t);
 for(const f of sides){
  welt(b,n,t=>arm(f,t),t=>.093+.208*(1-t)**1.68,trim,LACQUER,7);
  if(mid)welt(b,n,t=>add(arm(f,t),[.105*f,0,.152]),t=>.051+.068*(1-t),gold,GOLD,5);
  if(near)for(const t of [.147,.25,.77])b.tube(arm(f,t-.021),arm(f,t+.021),.111+.253*(1-t)**1.55,pale,IVORY,10);
 }
 b.oval(0,.744,1.401,1.194,.68,.66,dark,IRON,m,6);
 b.cyl(0,.981,1.421,.71,.253,gold,GOLD,m,.58);
 b.tube([0,.905,1.47],[0,1.894,z],.294,gold,GOLD,m,.166);
 b.cyl(0,1.824,z,.576,.517,trim,LACQUER,m,1);
 b.cyl(0,2.12,z,1.088,.19,gold,GOLD,m);
 b.oval(0,3.041,z,.867,1.374,.866,0xffda75,LAMP,near?18:9,9);
 if(mid){
  for(let i=0;i<6;i++){
   const a=i*TAU/6+.5,x=.884*Math.cos(a),d=.884*Math.sin(a);
   b.tube([x,2.106,z+d],[x,4.107,z+d],.066,gold,GOLD,6);
  }
  for(let i=0;i<5;i++)b.cyl(0,2.453+.294*i,z,.893-.034*(i-2)**2,.094,0xffaa34,LAMP,m);
 }
 b.cyl(0,4.135,z,1.186,.149,gold,GOLD,m);
 b.cyl(0,4.501,z,1.159,.639,trim,LACQUER,m,.346);
 b.cyl(0,4.882,z,.443,.181,pale,IVORY,m,.311);
 b.cyl(0,5.478,z,.178,1.169,gold,GOLD,m,.069);
 b.oval(0,5.992,z,.276,.412,.276,0x99fffa,BIOLUM,m,5);
 if(near){
  for(let i=0;i<8;i++){
   const a=i*PI/4;
   b.tube([Math.cos(a)*1.147,4.239,z+Math.sin(a)*1.147],[Math.cos(a)*.301,4.835,z+Math.sin(a)*.301],.041,gold,GOLD,5);
  }
  for(const f of sides)blade(b,[[0,.78,1.043],[2.288*f,1.114,2.413],[1.958*f,3.11,2.317],[.987*f,3.217,z+.13]],.117,pale,IVORY,13,6,.016);
 }
}

// A flywheel drives a second shaft. At long range the rotor is baked into
// the shared rail mesh. At closer distances it uses the ship's wheel clock.
function paddles({b,gold,dark,trim,pale,near,mid,n,lod,model,parent,material,p,side,unit}){
 const axle=[0,2.628,1.979];
 for(const f of sides){
  const base=[f*1.853,.303,.804];
  b.tube(base,[0,2.628,1.567],.235,trim,LACQUER,7,.158);
  if(mid){
   blade(b,[base,[3.637*f,2.412,1.482],[1.99*f,4.62,1.319],[f*.475,4.903,1.411]],.224,gold,GOLD,n,6,.086);
   b.tube([.739*f,.238,1.49],[0,2.628,1.583],.1,gold,GOLD,6,.196);
  }
 }
 b.tube([0,2.628,-.3],axle,.365,dark,IRON,8,.472);
 const r=mid?new Forge('tide wheel',lod):b;
 const pos=(a,r,d=0)=>add(mid?[0,0,0]:axle,[r*Math.cos(a),r*Math.sin(a),d]);
 const m=near?30:mid?19:10;
 welt(r,m,t=>pos(t*TAU,1.981),.164,gold,GOLD,near?7:4);
 if(mid)welt(r,m,t=>pos(t*TAU,1.645,.142),.063,pale,IVORY,5);
 for(let i=0;i<8;i++){
  const angle=i*PI/4;
  const vane=(t,f)=>pos(angle+(.186+t*.432)*(f-.5)+.4*t,.291+t*1.539,.135*Math.sin(f*PI)+.31*f*t);
  surface(r,near?7:mid?4:2,near?4:2,vane,(t,f)=>blend(0x721935,0xeb5634,.3+.56*t+.1*f),LACQUER);
  if(mid)band(r,6,t=>vane(t,1),.058,gold,GOLD);
  if(near)r.oval(...pos(angle,1.959,.141),.106,.106,.098,ivory,IVORY,7,4);
 }
 r.tube(pos(0,0,-.376),pos(0,0,.318),.619,trim,LACQUER,12,.427);
 r.tube(pos(0,0,.284),pos(0,0,.443),.437,gold,GOLD,12,.369);
 r.oval(...pos(0,0,.407),.282,.282,.155,0xff9e4e,LAMP,10,5);
 if(mid){
  const wheel=r.mesh(material);wheel.name='逆潮副轮';
  wheel.position.set(p[0],p[1]+axle[1]*unit,side*(p[2]+axle[2]*unit));
  wheel.scale.set(unit,unit,unit*side);
  parent.add(wheel);model.userData.wheels.push(wheel);
 }
}
// The same heirloom sockets on a sailing hull carry a manual winding drum
// and a rain condenser. Neither drives a paddle or vents into the air.
function handReel({b,gold,dark,trim,pale,mid,n}){
 const at=x=>[x,1.82,1.53];
 for(const f of sides){
  const p=at(1.546*f);
  for(const s of sides)b.tube([1.54*f,.256,1.37+s*.719],p,.168,trim,LACQUER,7);
  b.tube(p,at(1.173*f),1.173,gold,GOLD,n);
  b.tube(at(1.567*f),at(1.819*f),.499,dark,IRON,n);
  b.tube(at(1.82*f),[1.82*f,3.39,1.53],.117,gold,GOLD,6);
  b.tube([1.82*f,3.39,1.53],[2.423*f,3.39,1.53],.142,ember,LACQUER,7);
 }
 b.tube(at(-1.221),at(1.221),.799,0x6e331e,WOOD,n);
 if(mid)for(let i=0;i<10;i++){
  const x=-1.052+i*.232;
  b.tube(at(x-.103),at(x+.103),.921,i%3?0xb07742:pale,CORD,n);
 }
 b.pipe([[0,2.526,1.652],[.741,2.014,2.512],[1.43,.321,2.443]],.113,pale,CORD,5);
}
function dewCollector({b,gold,trim,near,mid,n}){
 const point=(u,t)=>[4.37*(u-.5),1.929+1.58*t+.317*wave(u),1.967+1.09*(1-t)-.542*wave(u)*wave(t)];
 surface(b,mid?16:8,6,point,(u,t)=>blend(0x198377,ivory,.133+.639*t),IVORY,{stamp:FOLIO.wave});
 for(const u of [0,.5,1]){
  b.tube([(u-.5)*4.2,.237,1.44],point(u,1),.113,trim,LACQUER,7);
  welt(b,n,t=>point(u,t),.087,gold,GOLD,6);
 }
 for(const t of [0,1])welt(b,n,u=>point(u,t),.117,gold,GOLD,6);
 b.cyl(0,.91,2.81,.964,1.21,0x6e3414,WOOD,n,1.15);
 b.cyl(0,1.496,2.81,1.191,.175,gold,GOLD,n);
 b.cyl(0,1.587,2.81,1.017,.029,reef,BIOLUM,n);
 if(near)for(const x of [-.5,-.23,.23,.5])b.oval(x,1.787,2.941,.062,.127,.062,reef,GLASS,7,4);
}

function cargo({b,gold,dark,trim,pale,near,mid,n}){
 const z=1.644,y=1.234;
 // A caulked hold is faired at both ends. The lifting straps join the knees.
 const shell=(u,v,off=0)=>{
  const a=v*TAU,shape=Math.min(1,.354+(wave(u)*1.468)**.5),r=shape+off;
  return [(u-.5)*7.25,y+Math.cos(a)*r+.521*(2*u-1)**4,z+1.057*Math.sin(a)*r];
 };
 surface(b,near?28:mid?16:10,n,(u,v)=>shell(u,v),(u,v)=>blend(0x743721,0xf7a14b,.266+.441*Math.cos(TAU*v)+.235*wave(u)),WOOD,{wrapV:true});
 // Dovetailed strakes taper into capped pressure doors. The turquoise
 // seals face away from the hull so an open hatch is obvious from a tender.
 for(const f of sides){
  const end=d=>[f*(3.617+d),y+.521,z];
  b.tube(end(-.115),end(0),.574,trim,LACQUER,n,.437);
  b.tube(end(-.014),end(.052),.414,gold,GOLD,n,.343);
  if(mid)b.tube(end(.049),end(.088),.28,dark,IRON,n,.236);
 }
 if(near)for(let j=0;j<5;j++){
  const theta=(j+.531)*PI/5,h=y+Math.cos(theta)*1.008,q=z+1.059*Math.sin(theta);
  b.tube([-2.56,h+.105,q],[0,h,q],.023,dark,WOOD,4);
  b.tube([0,h,q],[2.56,h+.105,q],.023,dark,WOOD,4);
 }
 for(const u of [.129,.331,.677,.871]){
  welt(b,n,v=>shell(u,v,.041),.106,trim,LACQUER,mid?6:4);
  if(near)for(const f of sides)welt(b,n,v=>shell(u+.017*f,v,.052),.041,gold,GOLD,5);
 }
 for(const f of sides){
  b.tube([-2.849,y+.077,z+f*1.016],[2.849,y+.077,z+f*1.016],.089,gold,GOLD,6);
  const a=shell(.5+.171*f,.25,.053);
  b.tube([1.42*f,.291,.112],a,.147,dark,IRON,6,.113);
  if(mid)b.tube(a,add(a,[0,0,.159]),.198,gold,GOLD,8);
 }
 b.box(0,y+.986,z,3.912,.178,1.059,dark,IRON);
 b.box(0,y+1.121,z,3.437,.211,.916,trim,LACQUER);
 if(mid){
  const pad=d=>[0,y+.116,z+d];
  b.tube(pad(.86),pad(1.154),.542,dark,IRON,8,.479);
  b.tube(pad(1.133),pad(1.219),.451,gold,GOLD,n,.406);
  b.tube(pad(1.216),pad(1.244),.346,trim,LACQUER,n);
  b.tube(pad(1.243),pad(1.308),.231,pale,IVORY,4,.154);
  b.tube(pad(1.3),pad(1.334),.113,reef,LAMP,8,.084);
 }
 if(near)for(let i=-3;i<=3;i++)b.box(.218*i,y+1.249,z,.089,.063,.744,gold,GOLD);
 if(near)for(const f of sides){
  b.box(1.167*f,y+1.252,z,.221,.111,1.014,gold,GOLD);
  b.arc([1.181*f,y+1.189,z],[0,0,.31],[0,.406,0],0,PI,.079,trim,LACQUER,10);
 }
}
function rescue({b,gold,dark,trim,pale,near,mid,n}){
 const z=2.117,h=1.859;
 const rim=(u,f)=>[(u-.5)*8.101,h+.737*(2*u-1)**4,z+1.091*f*(wave(u)**.616)];
 for(const f of sides){
  const wall=(u,t)=>{
   const edge=rim(u,f);
   return [edge[0]*(.876+.124*t),edge[1]-1.27*(1-t),z+(edge[2]-z)*(.159+.874*t**.568)];
  };
  surface(b,n,mid?6:3,wall,(u,t)=>t<.29?ember:pale,IVORY);
  welt(b,n,u=>rim(u,f),.091,ember,LACQUER,6);
  if(mid){
   band(b,n,u=>wall(u,.424),.057,trim,LACQUER);
   band(b,n,u=>wall(u,.791),.041,gold,GOLD);
  }
  const beam=u=>bezier([[2*f,.166,.161],[2*f,5.024,.486],[2*f,3.782,z]],u);
  welt(b,n,beam,u=>.175-.071*u,trim,LACQUER,6);
  if(mid)b.line([2*f,2.219,.575],beam(.789),.074,gold,GOLD);
  for(const sign of sides)b.line(beam(1),rim(.5+.248*f,sign),.041,ivory,CORD);
  if(near)b.oval(...beam(1),.167,.207,.157,gold,GOLD,7,4);
 }
 surface(b,n,3,(u,t)=>add(rim(u,2*t-1),[0,-.134*wave(t),0]),dark,PLANK);
 if(mid)for(const u of [.192,.293,.711,.801]){
  const a=rim(u,1);b.box(a[0],a[1]-.072,z,.264,.133,(a[2]-z)*1.743,0xac6941,WOOD);
 }
 b.box(0,h+.234,z,1.817,.517,1.637,ember,LACQUER);
 b.box(0,h+.505,z,1.037,.051,.279,ivory,IVORY);b.box(0,h+.506,z,.279,.051,1.078,ivory,IVORY);
 if(near)for(const f of sides){
  b.arc([.288,h-.421,z+1.074*f],[.373,0,0],[0,.373,0],0,TAU,.097,ember,LACQUER,14);
  b.line([-2.632,h+.023,z+.471*f],[2.821,h+.177,z+.843*f],.076,gold,GOLD);
 }
}

function condenser({b,gold,trim,dark,pale,near,mid,n}){
 // A pair of forward and return pipes feed a copper heat exchanger.
 const copper=0xc15b2e,water=0x37ecd4;
 const axis=(i,t)=>[i*1.154-.91*t,.34+t*(i<0?3.716:4.481),1.541-.19*t];
 for(const i of sides){
  const a=t=>axis(i,t);
  b.tube(a(0),a(.893),.987,trim,LACQUER,n,.641);
  for(const v of [.132,.764,.843])b.tube(a(v),a(v+.042),1.012-.321*v,gold,GOLD,n);
  b.tube(a(.89),a(1),.78,dark,IRON,n,.98);
  b.tube(a(.982),a(1.018),1.046,pale,IVORY,n);
  b.tube(a(1.019),a(1.023),.807,ink,IRON,n);
  if(mid){
   const p=t=>add(a(.181+.544*t),[.811*Math.cos(TAU*4*t),.01,.817*Math.sin(TAU*4*t)]);
   welt(b,near?66:31,p,.124,copper,BRUSHED,6);
   const edge=t=>add(a(t),[.02,0,.955]);
   b.tube(edge(.241),edge(.642),.099,water,BIOLUM,8);
   for(const v of [.243,.639])b.oval(...edge(v),.169,.18,.153,gold,GOLD,7,5);
  }
 }
 for(const v of [.282,.634])welt(b,n,t=>bezier([axis(-1,v),[-.319,2.378*v,3.802],axis(1,v)],t),.221,copper,BRUSHED,7);
 b.tube([-2.52,.634,1.977],[2.618,.634,1.977],.269,gold,GOLD,8);
 if(near)for(const t of [-1,0,1]){
  b.tube([-.339+t*.264,.731,2.671],[-.347+t*.284,1.496,2.664],.083,gold,GOLD,8);
 }
}
function lamella({b,gold,trim,pale,dark,near,mid,n}){
 // Staggered nacre leaves overlap in the direction of travel. The lower rim
 // stays above the original gun ports even on a shallow-draft cutter.
 for(let i=0;i<5;i++){
  const q=i-2,a=1.253*q,h=2.77-.206*q*q;
  const leaf=(t,v)=>{
   const width=(.181+.791*wave(t)**.634)*(1-.243*t);
   return [a+(2*v-1)*1.736*width-1.408*t,.156+h*t+.144*wave(v),1.587+.139*i+.462*wave(t)-.621*v+.604*t*t];
  };
  const body=(t,v)=>blend(blend(dark,0x133483,.33),i%2?0x86a5ea:0xb2ffff,.263+.61*t+.084*wave(v));
  surface(b,near?11:mid?7:4,near?7:mid?4:2,leaf,body,i%2?LACQUER:PEARL,{stamp:FOLIO.scales});
  b.tube([a*.613,.274,.647],leaf(.36,.52),.19,trim,LACQUER,6);
  for(const v of [0,1])welt(b,mid?10:4,t=>leaf(t,v),t=>.048+.055*wave(t),gold,GOLD,mid?5:3);
  if(mid)welt(b,near?10:6,t=>leaf(t,.447),t=>.131*wave(t)+.013,pale,IVORY,5);
  if(near)b.oval(...leaf(.423,.189),.168,.184,.161,reef,BIOLUM,9,5);
 }
 b.tube([-3.183,.423,1.444],[3.164,.423,1.986],.189,gold,GOLD,n);
}
function sextant({b,trim,gold,dark,pale,near,mid,n}){
 const z=1.913;
 const arc=(t,r,d=0)=>[r*Math.sin(t*1.011),4.852-r*Math.cos(t*1.011),z+d];
 const top=[0,4.852,z];
 for(const f of sides){
  b.tube([f*1.5,.297,.83],arc(.473*f,3.849),.271,dark,IRON,n,.186);
  b.tube(top,arc(f,4.102),.176,gold,GOLD,7);
  if(mid)b.line([0,1.347,z-.168],arc(.868*f,3.401),.079,pale,IVORY);
 }
 surface(b,near?29:mid?18:9,3,(u,t)=>arc(2*u-1,3.344+t*.73),()=>trim,LACQUER);
 for(const r of [3.327,4.106])welt(b,near?30:mid?17:9,t=>arc(t*2-1,r),.097,gold,GOLD,5);
 if(mid){
  const steps=near?24:12;
  for(let i=0;i<=steps;i++){
   const a=2*i/steps-1;
   b.line(arc(a,3.381,.073),arc(a,i%3?3.68:3.986,.073),.042,pale,IVORY);
  }
 }
 b.tube(arc(-.334,4.411,.205),add(top,[0,0,.251]),.142,pale,IVORY,n,.104);
 b.oval(...arc(-.334,3.663,.26),.233,.259,.181,ember,LACQUER,n,6);
 b.tube([0,4.852,z-.367],[0,4.852,z+.476],.531,trim,LACQUER,n);
 b.oval(0,4.852,z+.492,.447,.447,.271,0x80efff,GLASS,n,6);
 const tube=t=>[-1.728+3.782*t,3.487+1.242*t,z+.57];
 b.tube(tube(0),tube(1),.181,dark,IRON,n,.327);
 for(const t of [0,.273,.792,1])b.tube(tube(t-.03),tube(t+.029),.267+.143*t,gold,GOLD,n);
 b.tube(tube(1.03),tube(1.046),.327,reef,LAMP,n);
 if(near){
  welt(b,27,t=>[.933*Math.cos(TAU*t),4.858+.933*Math.sin(TAU*t),z],.069,gold,GOLD,6);
  b.line([.141,5.536,z],tube(.753),.06,gold,GOLD);
 }
}
