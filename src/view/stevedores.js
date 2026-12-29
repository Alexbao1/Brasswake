// Shared small, articulated figures. Six instanced draws cover all shifts
// and one extra draw gives the line handlers high-visibility gauntlets.
import {Group,Matrix4,Object3D,Color} from 'three';
import {harbourBatch} from './harbourBatch.js';
import {TAU,PI,clamp,mod,smooth} from '../math.js';
import {groundSample} from '../game/archipelago.js';
import {Forge,CLOTH,WOOD,IRON} from './forge.js';
import {pierDeck,portColors,cleats} from './harbourWorks.js';
import {gangwayHeight} from './wharfTimber.js';
import {stepBack} from './quayAlarm.js';

const tar=0x30252a,blue=0x20394c,ivory=0xfaf0be,yellow=0xf4a233;
const deckhand=[0x204675,0xd6502c,0x29504b,0xffb634,0xf4e2b9,0x304568,0x257b76];
const faces=[0xc78654,0xf9bd81,0x7d4533,0xb96637,0xffc78e];

function body(b){
 b.cyl(0,.984,0,.251,.223,blue,CLOTH,6,.235,false);
 b.cyl(0,1.083,0,.236,.107,tar,WOOD,6,.242,false);
 b.quad([.246,1.045,.05],[.246,1.045,-.05],[.246,1.109,-.05],[.246,1.109,.05],yellow,IRON);
 b.cyl(0,1.634,0,.224,.116,ivory,CLOTH,6,.192,false);
 b.tri([.23,1.635,-.099],[.24,1.538,.051],[.217,1.604,.111],ivory,CLOTH);
 b.tube([-.021,1.989,0],[-.104,1.762,0],.199,tar,CLOTH,6,.145,false);
}
function coat(b){
 b.cyl(.027,1.343,0,.237,.504,0xffffff,CLOTH,7,.307,false);
 b.cyl(.032,1.99,0,.241,.127,0xffffff,CLOTH,6,.191,false);
 b.cyl(.032,2.068,0,.193,.031,0xffffff,CLOTH,6,0,false);
 b.cyl(.096,1.941,0,.271,.051,0xf2ddd7,CLOTH,6,0,false);
}
function head(b){
 b.cyl(.054,1.804,0,.147,.282,0xffffff,CLOTH,6,.195,false);
 for(const s of [-1,1]){
  b.tri([.218,1.854,.028*s],[.218,1.781,.033*s],[.274,1.79,0],0xffdab7,CLOTH);
  b.tri([.233,1.876,s*.039],[.208,1.876,s*.091],[.227,1.848,s*.049],tar,CLOTH);
 }
}
function leg(b){
 b.tube([0,.035,0],[.023,-.781,0],.148,blue,CLOTH,5,.105,false);
 b.box(.062,-.83,0,.37,.194,.214,tar,WOOD);
}
function arm(b){
 b.tube([0,.014,0],[.028,-.331,0],.118,ivory,CLOTH,5,.094,false);
 b.tube([.028,-.318,0],[.157,-.588,0],.097,0xd89862,CLOTH,5,.077,false);
 b.box(.164,-.603,0,.148,.155,.164,0x71402d,WOOD);
}
function gauntlet(b){
 b.tube([.084,-.435,0],[.148,-.573,0],.113,ivory,CLOTH,6,.106);
 b.box(.164,-.603,0,.185,.19,.197,yellow,CLOTH);
}
function packageBox(b){
 const x=.611,y=1.24;
 b.box(x,y,0,.63,.58,.581,0xa35628,WOOD);
 for(const s of [-1,1]){
  const a=.179*s-.031,z=a+.062;
  b.quad([x-.32,y+.299,a],[x-.32,y+.299,z],[x+.32,y+.299,z],[x+.32,y+.299,a],0xf5c56f,WOOD);
  b.quad([x+.32,y+.299,a],[x+.32,y+.299,z],[x+.32,y-.295,z],[x+.32,y-.295,a],0xf5c56f,WOOD);
 }
 b.quad([x+.325,y+.091,-.058],[x+.325,y+.091,.146],[x+.325,y-.091,.146],[x+.325,y-.091,-.058],ivory,WOOD);
}


export function quayShift(land){
 const gang=[];
 const {r,port}=land;
 const stone=9.5;
 // Routes share a pace within one lane. They never overtake through a load
 // or spin round on the spot. Turns follow semicircles at either end.
 const lane=(kind,x,z,turn,length,radius,speed,count,y,cases=false)=>{
  const loop=2*length+TAU*radius;
  for(let i=0;i<count;i++){
   const offset=loop*mod((i+.183*Math.sin(34*i+port+z))/count+x*.014+port*.094,1);
   const parcel=cases&&(i+(x<0?1:2))%3!==1;
   gang.push({kind,x,z,turn,length,radius,speed,offset,loop,y,parcel});
  }
 };
 // Stand on the inshore side, outside the walking lanes and the heaving
 // line. One person works both springs if they share the same post.
 for(const post of cleats){
  const dx=(post/15%2?-1:1)*(post<0?-1:1)*1.151;
  gang.push({kind:'linesman',post,x:post+dx,z:40.09,y:pierDeck,h:Math.atan2(.91,-dx)});
 }
 lane('wharf',0,37.849,false,122.2,1.122,1.521,18,pierDeck,true);
 for(const x of [-48,0,48])lane('ramp',x,.58,true,61.5,.986,1.328,6,gangwayHeight,true);
 for(const side of [-1,1]){
  lane('market',side*24,-25.31,false,31,1.115,1.022,4,stone);
  lane('market',side*93,-25.46,false,21,1.003,.925,3,stone);
 }
 lane('clerk',0,-60.1,true,40.5,1.248,1.146,4,z=>groundSample(land,0,r+z).height+2.018);
 for(const s of [-1,1]){
  for(const x of [25,87])gang.push({kind:'trader',x:x*s,z:-30.51,y:stone,h:PI*.5});
  for(const x of [6,30,64.8])gang.push({kind:'signal',x:x*s,z:33.04,y:pierDeck,h:(x===30?-1:1)*PI*.5+s*.34});
  gang.push({kind:'signal',x:s*62,z:-20.4,y:stone,h:s>0?.36:PI-.36});
 }
 return gang;
}

// Match DeckWork.moor's throw, landing and take-up. Reversing the chain
// reverses the grip, so the crew releases a line before it leaves the post.
export function linePose(a,t,lines,ship,q={}){
 const progress=ship?.handling??1;
 let reach=0,pull=0,last=Infinity;
 if(lines)for(const line of lines){
  if(line.target[0]!==a.post)continue;
  const p=progress-.006-(line.spring?.295:0)-(line.bow?0:.119);
  last=Math.min(last,p);
  reach=Math.max(reach,smooth((p-.019)/.135)*(1-smooth((p-.19)/.06)));
  const brace=smooth((p-.181)/.066)*(1-smooth((p-.426)/.13));
  // Haul twice over the interval where the catenary tightens.
  const haul=.91+.09*Math.cos(2*TAU*clamp((p-.239)/.31));
  pull=Math.max(pull,brace*haul);
 }
 const onDuty=last!==Infinity&&!ship?.releasing;
 const ready=onDuty?smooth((last-.429)/.065)*(1-smooth((last-.514)/.061)):0;
 // Once alongside, crews check the turns of rope at staggered intervals.
 const phase=mod(t+a.post*.17,12);
 if(onDuty&&last>.54){
  const secured=smooth((last-.54)/.067);
  const check=smooth((phase-.22)/.78)*(1-smooth((phase-1.9)/.8));
  pull=Math.max(pull,secured*check);
 }
 const free=1-Math.max(pull,reach);
 q.x=a.x;q.y=a.y;q.z=a.z;q.step=0;
 q.h=a.h+free*(.29*Math.sin(t*.82+a.post)+.32*Math.cos(t*.517+a.post*.78));
 q.lean=.674*pull-.107*reach*(1-pull);
 q.grip=pull;
 q.signal=(2.45*reach+2.84*ready)*(1-pull);
 return q;
}

export function workerPose(a,t,q={}){
 if(a.kind==='linesman')return linePose(a,t,null,null,q);
 if(!a.speed){
  q.x=a.x;q.z=a.z;q.y=a.y;q.h=a.h+.173*Math.cos(.832*t+a.x);q.step=0;
  q.signal=Math.max(0,Math.sin(.828*t+a.x))*(1.65+.47*Math.cos(4.45*t+a.z+a.x));
  return q;
 }
 const {length:L,radius:R,turn,offset}=a;
 const travel=t*a.speed+offset;
 const d=mod(travel,a.loop),end=PI*R;
 let x,z,h=0;
 if(d<L){x=d-.5*L;z=-R}
 else if(d<L+end){h=(d-L)/R;x=L*.5+R*Math.sin(h);z=-R*Math.cos(h)}
 else if(d<2*L+end){x=L*1.5+end-d;z=R;h=PI}
 else {h=PI+(d-2*L-end)/R;x=-L*.5+R*Math.sin(h);z=-R*Math.cos(h)}
 q.x=a.x+(turn?-z:x);
 q.z=a.z+(turn?x:z);
 q.h=h+(turn?PI*.5:0);
 q.y=typeof a.y==='number'?a.y:a.y(q.z);
 q.step=Math.sin(travel*TAU/(1.477+.065*Math.cos(offset)));
 q.signal=0;
 return q;
}

export function stevedores(root,land,mat,crew=quayShift(land)){
 const group=new Group();group.name='Quayside shift';root.add(group);
 const n=crew.length;
 const extras=(group,mat,name,model,count)=>{
  const b=new Forge(name,2);model(b);
  const m=harbourBatch(group,mat,name,b.geometry(),count,land.r-18);
  m.receiveShadow=m.castShadow=true;return m;
 };
 // Low detail keeps both work shifts, with half as many actors per route.
 const handlers=crew.filter(a=>a.kind==='linesman');
 const rest=crew.filter(a=>a.kind!=='linesman');
 crew=handlers.concat(rest.filter((a,i)=>i%2===0),rest.filter((a,i)=>i%2));
 const gloves=handlers.length?extras(group,mat,'Line gloves',gauntlet,handlers.length*2):null;
 const legs=extras(group,mat,'Gait',leg,n*2);
 const arms=extras(group,mat,'Signal',arm,n*2);
 const tops=extras(group,mat,'Hips',body,n);
 const coats=extras(group,mat,'Vests',coat,n);
 const facesSet=extras(group,mat,'Faces',head,n);
 const boxes=extras(group,mat,'Parcels',packageBox,crew.filter(a=>a.parcel).length);
 const base=new Object3D(),part=new Object3D(),joint=new Matrix4(),q={};
 const move=(mesh,index,x,y,z,tilt,raise=0,stance=1)=>{
  part.position.set(x,y,z);part.rotation.set(raise,0,tilt);part.scale.y=stance;
  part.updateMatrix();joint.multiplyMatrices(base.matrix,part.matrix);
  mesh.setMatrixAt(index,joint);
 };
 for(const [i,actor] of crew.entries()){
  const tint=actor.kind==='linesman'?[0x1d5562,0xec5221,0xf39221][(i+land.port)%3]:actor.kind==='signal'?yellow:
   actor.kind==='clerk'?portColors[land.port]:deckhand[(i+land.port)%deckhand.length];
  coats.setColorAt(i,new Color(tint));
  facesSet.setColorAt(i,new Color(faces[(i*3+land.port)%faces.length]));
 }
 let last=-Infinity,lastDetail=-1;
 return (t,visible=true,detail=1,lines=null,ship=null,alarm=null)=>{
  group.visible=visible;
  if(!visible)return;
  if(detail===lastDetail&&Math.abs(t-last)<1/(detail===0?18:detail===1?35:60))return;
  last=t;lastDetail=detail;
  const active=detail===0?Math.max(handlers.length,Math.ceil(n/2)):n;
  legs.count=arms.count=active*2;
  tops.count=coats.count=facesSet.count=active;
  let parcel=0;
  for(let i=0;i<active;i++){
   const a=crew[i],handling=i<handlers.length;
   if(handling)linePose(a,t,lines,ship,q);
   else workerPose(a,t,q);
   const retreat=alarm?stepBack(a,q,alarm,t):0;
   const scale=handling?1:.892+.052*Math.cos(i*7.52);
   const sway=Math.sin(t*.958+i);
   const bob=handling?0:a.speed?.024*(1-q.step*q.step):.015*sway;
   const lean=handling?q.lean:0;
   base.position.set(q.x,q.y+bob,land.r+q.z);
   if(lean){
    // Rotate about the belt. The legs counter-rotate to keep both boots planted.
    const shift=.944*Math.sin(lean);
    base.position.x-=shift*Math.cos(q.h);base.position.z-=shift*Math.sin(q.h);
    base.position.y+=.944*(1-Math.cos(lean));
   }
   base.rotation.set(0,-q.h,-lean,'YXZ');base.scale.setScalar(scale);
   base.updateMatrix();
   tops.setMatrixAt(i,base.matrix);coats.setMatrixAt(i,base.matrix);
   facesSet.setMatrixAt(i,base.matrix);
   for(let j=0;j<2;j++){
    const s=j?1:-1;
    // Keep the soles on the sloping cartway as the porter shifts his
    // weight. Do not scale the pelvis or let the parcel nod into a tread.
    const step=s*q.step*.407+(a.speed?0:s*.135);
    let stance=1;
    if(a.kind==='ramp'&&q.z< -3&&q.z> -14){
     const sine=Math.sin(q.h),offset=.82*Math.sin(step)+.061;
     const slope=(gangwayHeight(q.z+offset*scale*sine)-q.y)/scale;
     stance=clamp(1-slope/(.902*Math.cos(step)),.727,1.285);
    }
    move(legs,2*i+j,0,.944,s*.141,step+lean,0,stance);
    const signal=!j?q.signal:0;
    let flex=handling?q.grip*.689+q.signal*(j?.64:1):a.parcel?.693:-s*q.step*.417+.067*sway+signal;
    if(retreat&&!a.parcel)flex+=((j?1.27:2.64)+.17*sway-flex)*retreat;
    move(arms,2*i+j,.042,1.513,s*.274,flex+lean,handling?0:signal*-.42);
    if(handling)gloves.setMatrixAt(2*i+j,joint);
   }
   if(a.parcel)boxes.setMatrixAt(parcel++,base.matrix);
  }
  boxes.count=parcel;
  for(const o of group.children)o.instanceMatrix.needsUpdate=true;
 };
}
