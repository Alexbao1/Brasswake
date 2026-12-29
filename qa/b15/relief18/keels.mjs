import {update,site,view,align,stats,aimPoint} from './sample.mjs';
import {HULLS} from '../../../src/game/hulls.js';
import {deckRise} from '../../../src/view/seaState.js';
import {clearCrest} from '../../../src/ui/seaCamera.js';

const rad=180/Math.PI;
// Follow an actual moving focus over a 60-degree course change. The
// camera looks forward; the hull never sits at the patch origin.
export function transit(mesh,locate,storm,kind='mid',steps=240){
 const {length:L,beam:B}=HULLS.kite,ship={...site,speed:13.1},s=new mesh.State();
 const pitch=stats(),values=[stats(),stats(),stats()],pose={},water={},dt=.125;
 let errRate=0,last=null;
 for(let i=0;i<steps;i++){
  const h=ship.h=Math.PI/4+Math.PI/3*Math.max(0,Math.min(1,(i-40)/160));
  const c=Math.cos(h),b=Math.sin(h),a=h+Math.PI;
  ship.x+=ship.speed*c*dt;ship.z+=ship.speed*b*dt;
  const focus=aimPoint(ship,h,ship.speed,a,kind==='mid'?560:119);
  update(s,750+i*dt,storm,focus);
  const where=align(mesh,s,view(s,kind,a));
  s.hull(pose,ship,L,B);
  const y=[.37*L,0,-.37*L].map((f,j)=>{
   const x=ship.x+c*f,z=ship.z+b*f;
   const at=locate(x,z,where).at(s,water).y,exact=s.height(x,z);
   values[j].add(exact,at);
   if(j===1){
    if(last!=null)errRate=Math.max(errRate,Math.abs(at-exact-last));
    last=at-exact;
   }
   return at;
  });
  pitch.add(Math.atan((y[0]-y[2])/(.74*L)),pose.pitch);
 }
 return {pitch:pitch.get(),jump:errRate,station:values.map(e=>e.get())};
}
export function keel(mesh,locate,key,storm,distance=0,steps=180){
 const {length:L,beam:B}=HULLS[key],ship={x:site.x+distance,z:site.z,h:Math.PI/4,speed:8};
 const s=update(new mesh.State(),750,storm),where=align(mesh,s,view(s,'mid'));
 const c=Math.cos(ship.h),b=Math.sin(ship.h);
 const points=[[.37*L,0],[0,0],[-.37*L,0],[0,-.38*B],[0,.38*B]];
 const hull=points.map(([f,r])=>locate(ship.x+c*f-b*r,ship.z+b*f+c*r,where));
 const wet=points.map(stats),gaps=points.map(stats),level=stats(),pitch=stats(),roll=stats();
 const pose={},pr={};
 for(let j=0;j<steps;j++){
  update(s,750+j*.31,storm);
  s.hull(pose,ship,L,B,false);
  const [bow,mid,aft,port,star]=hull.map((sample,i)=>{
   const y=sample.at(s,pr).y;
   gaps[i].add(s.height(sample.cx,sample.cz),y);
   wet[i].add(y,deckRise(pose,...points[i]));
   return y;
  });
  level.add(.2*(bow+aft)+.4*mid+.1*(port+star),pose.y);
  pitch.add(Math.atan((bow-aft)/(.74*L))*rad,pose.pitch*rad);
  roll.add(Math.atan((port-star)/(.76*B))*rad,pose.roll*rad);
 }
 return {level:level.get(),pitch:pitch.get(),roll:roll.get(),stations:wet.slice(0,3).map(a=>a.get()),
  waterErrors:gaps.slice(0,3).map(a=>a.get().rmse)};
}

// Project a grazing ray onto the y plane of each near-side waterline
// station. A positive excess covers real hull, a negative one exposes
// wood below the painted line. Reject the first few metres at the ship
// separately, to distinguish a crossing crest from the local immersion.
export function occultation(mesh,locate,storm,key='kite',steps=220){
 const s=update(new mesh.State(),750,storm),pose=view(s,'low');
 const {length:L,beam:B}=HULLS[key],ship={...site,h:Math.PI/4,speed:10};
 const c=Math.cos(ship.h),b=Math.sin(ship.h);
 const where=align(mesh,s,pose),lens=pose.lens,eye=lens.position;
 const {x:X,z:Z}=eye;
 const arm=Math.hypot(X-site.x,Z-site.z);
 const clear={distance:Math.hypot(arm,eye.y-pose.center.y),pitch:-.055,center:pose.center,
   yaw:ship.h+Math.PI/2,ocean:{surface:s}};
 const track=[.36,0,-.36].map(f=>{
  const station=f*L,beam=B*(f?.31:.49),x=site.x+c*station-b*beam,z=site.z+b*station+c*beam;
  const path=[],length=Math.hypot(X-x,Z-z);
  for(let j=0;j<=120;j++){
   const u=j/120;
   path.push({face:locate(x+(X-x)*u,z+(Z-z)*u,where),u,d:u*length});
  }
  return {path,station,beam,hits:0,blocking:0,clear:0,values:[],time:0,most:-Infinity};
 });
 const pos={},pr={};
 let safety=Infinity,least=Infinity,openTime=0,full=0;
 for(let j=0;j<steps;j++){
  const time=750+j*.16;
  update(s,time,storm);
  clearCrest(clear,1,.16);
  const y=clear.center.y+clear.distance*Math.sin(clear.pitch);
  s.hull(pos,ship,L,B,false);
  let cover=-Infinity;
  for(const k of track){
   const line=deckRise(pos,k.station,k.beam);
   let ahead=-Infinity,under=-Infinity,all=-Infinity;
   for(const {face,u,d} of k.path){
    const water=face.at(s,pr).y;
    if(u===1){safety=Math.min(safety,y-water);continue}
    const height=(water-y*u)/(1-u)-line;
    all=Math.max(all,height);
    if(!d)under=height;
    else if(d>=8)ahead=Math.max(height,ahead);
   }
   if(ahead>.15)k.hits++;
   if(ahead>Math.max(under,0)+.15)k.blocking++;
   if(all<.05)k.clear++;
   cover=Math.max(cover,all);
   if(ahead>k.most){k.most=ahead;k.time=time}
   k.values.push(ahead);
  }
  if(cover<.05)full++;
  if(cover<least){least=cover;openTime=time}
 }
 return {safety,steps,least,openTime,full,track:track.map(k=>({hits:k.hits,crossing:k.blocking,clear:k.clear,max:k.most,peakTime:k.time,
  p95:k.values.sort((a,b)=>a-b)[Math.floor(steps*.95)]}))};
}
