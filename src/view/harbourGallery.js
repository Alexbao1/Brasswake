// Model inspection takes place in the original ship gallery, whose origin
// is the keel. This small service wharf reuses the district's cargo, workers
// and steam launch while leaving the central turntable unobstructed.
import {Group} from 'three';
import {TAU} from '../math.js';
import {Forge,IRON,GOLD,LAMP} from './forge.js';
import {plankedDeck,pierPost,rubbingStrake} from './wharfTimber.js';
import {bollard,warehouse,pierDeck,packingCase,cask} from './harbourWorks.js';
import {harborFerry} from './workingCraft.js';
import {quayShift,workerPose,stevedores} from './stevedores.js';

export function galleryWharf(islands,material,id){
 const gallery=new Group();gallery.name='Gallery service quay';
 const b=new Forge('warehouse'+id,2);
 const floor=pierDeck,x=-6;
 plankedDeck(b,x,floor,-111.5,70.41,34.39,true);
 warehouse(b,x,floor,-117.1,id);
 for(let i=-5;i<=5;i++){
  const X=x+6*i;
  pierPost(b,X,-94.237,floor-.029);
  rubbingStrake(b,X,-93.12,i===5?11:i);
  if(i%2===0)bollard(b,X,-95.47,floor);
 }
 for(const sign of [-1,1]){
  const X=x+sign*31;
  for(const j of [-1,0,1])cask(b,X+j*1.52,floor,-102.7,2.01);
  for(let i=0;i<3;i++)for(let j=0;j<3-i;j++)packingCase(b,x+(14+2.68*j+1.34*i)*sign,floor+i*2.52,-103.22,2.51,0xbb7a43,!i);
  b.cyl(X,8,-101.6,.174,10,0x283946,IRON,6);
  b.line([X,12.9,-101.6],[X+3.7*sign,11.9,-101.6],.16,0xda9e45,GOLD);
  b.cyl(X+3.7*sign,11.77,-101.6,.72,.62,0x283946,IRON,7,.17);
  b.cyl(X+3.7*sign,10.98,-101.6,.455,1.06,0xffb84f,LAMP,6,.57);
  b.cyl(X+3.7*sign,10.44,-101.6,.568,.262,0xda9e45,GOLD,6);
 }
 gallery.add(b.mesh(material,true));
 const district={port:id,r:-136};
 const staff=quayShift(district).filter((a,i)=>a.kind==='wharf'&&!(i%2));
 for(const a of staff){
  const old=a.loop;
  a.x=x;a.length=56;a.loop=112+TAU*a.radius;
  a.offset*=a.loop/old;
 }
 for(const j of [-1,1])staff.push({kind:'signal',x:x+j*24,z:33.5,h:1.45+j*.37,y:floor});
 const shift=stevedores(gallery,district,material,staff);
 const launch=harborFerry(material,id);
 launch.name='Harbour ferry';gallery.add(launch);
 const channel={x,z:-73.5,turn:false,length:48,radius:12.8,speed:2.39,offset:14+id*6,loop:96+TAU*12.8,y:.07};
 const p={};
 islands.add(gallery);
 islands.userData.stream=(at,distance,aspect,t=0,context={})=>{
  // A gun inspection may lean right through the backdrop. Hide the prop
  // when the gallery camera orbits behind it to expose the other battery.
  gallery.visible=Math.sin(context.yaw??1.116)>-.06;
  if(!gallery.visible)return;
  shift(t,distance<420,context.quality);
  workerPose(channel,t,p);
  launch.position.set(p.x,p.y+.121*Math.cos(t*1.57),p.z);
  launch.rotation.set(.018*Math.cos(t*1.27),-p.h,.015*Math.sin(t*1.58),'YXZ');
 };
}
