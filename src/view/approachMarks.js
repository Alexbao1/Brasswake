// Optional precision-berthing aids. The mast feet sit on the fender sill
// and the two floating marks straddle an unobstructed 88 m entrance.
import {Group} from 'three';
import {PI,TAU,clamp,smooth} from '../math.js';
import {shores,globalPoint,localPoint,QUAY_EDGE} from '../game/archipelago.js';
import {Forge,GOLD,IRON,CLOTH,WOOD,LAMP} from './forge.js';
import {pierDeck} from './harbourWorks.js';
import {foreZ,rearZ} from '../game/leadingLine.js';

const gold=0xffc816,black=0x182431,brass=0xcf8832,white=0xfff0c7;
const red=0xeb341f,green=0x12bf69;
function post(b,x,y,z,color,r){
 b.cyl(x,y,z,1.18*r,.21,black,IRON,9);
 b.cyl(x,y+r*.84,z,.83*r,1.49*r,color,LAMP,9);
 b.cyl(x,y+r*1.92,z,1.17*r,.72*r,black,IRON,9,.17*r);
 for(let i=0;i<4;i++){
  const a=i*PI*.5+.52;
  b.cyl(x+Math.cos(a)*r*.85,y+r*.84,z+Math.sin(a)*r*.85,.057,1.67*r,brass,GOLD,4);
 }
}
// A pennant seen end-on all but vanishes on the final approach. The
// fixed dayboard on the inshore yard reads from either end of the quay.
// Its panels share edges to avoid depth flicker in a distant bow view.
function dayboard(b,side){
 b.tube([0,14,0],[0,14,-4.87],.156,brass,GOLD,6);
 b.line([0,14.89,0],[0,14,-4.79],.071,black,IRON);
 b.box(0,11.51,-2.42,.238,1.52,1.52,black,CLOTH);
 for(const d of [-1,1]){
  b.box(0,11.51+d*2.195,-2.42,.249,.39,4.38,black,CLOTH);
  b.box(0,11.51,-2.42+d*2.01,.249,4,.36,black,CLOTH);
  b.box(0,11.51+d*1.38,-2.42,.24,1.24,3.66,gold,CLOTH);
  b.box(0,11.51,-2.42+d*1.295,.24,1.52,1.07,gold,CLOTH);
  for(const top of [-1,1]){
   const y=11.51+top*2.195,z=-2.42+d*1.99;
   b.tube([-.184,y,z],[.184,y,z],.119,brass,GOLD,5);
  }
 }
 // A pair of chevrons painted on the planks points inwards from each
 // end of the berth. They share the mast mesh and its visibility.
 for(const x of [-2.59,.34])for(const k of [-1,1]){
  const point=(offset,h)=>[side*(x+offset+h*.724),.073,-6+k*h];
  const stripe=(a,c,col)=>{
   if(side===k)[a,c]=[c,a];
   b.quad(point(a,0),point(c,0),point(c,3.85),point(a,3.85),col,CLOTH);
  };
  stripe(0,.43,black);stripe(.43,2.04,gold);stripe(2.04,2.47,black);
 }
}
function flagstaff(material,side){
 const b=new Forge('berth mark',1);
 b.box(0,.168,0,1.66,.363,1.49,black,IRON);
 b.cyl(0,.55,0,.774,.671,gold,IRON,9,.533);
 b.cyl(0,7.65,0,.236,14.63,brass,GOLD,8,.167);
 dayboard(b,side);
 for(let i=0;i<6;i++)b.cyl(0,1.327+i*.947,0,.424,.946,i%2?black:gold,CLOTH,8);
 b.cyl(0,3.946,0,.752,.221,white,IRON,8);
 // A two-sided diamond faces both pilots travelling along the quay.
 // The pennant itself is legible from a ship approaching broadside.
 for(const f of [-1,1]){
  const plate=(x,r,col)=>{
   b.quad([x,4.071,0],[x,5.694,r],[x,7.317,0],[x,5.694,-r],col,CLOTH);
  };
  plate(f*.482,1.179,black);
  const x=f*.494;
  b.quad([x,4.479,0],[x,5.694,.877],[x,6.909,0],[x,5.694,-.877],gold,CLOTH);
  b.box(x+f*.029,5.694,0,.057,.461,1.043,black,IRON);
 }
 b.cyl(0,7.545,0,.312,.167,gold,IRON,8);
 b.cyl(0,14.806,0,.457,.217,gold,IRON,8);
 post(b,0,14.998,0,0xc78219,.844);
 const pole=b.mesh(material,true);pole.name=side>0?'East berth marker':'West berth marker';
 const f=new Forge('yellow pennant',2);
 const at=(i,j)=>{
  const tail=i===8&&j===2;
  return [side*(.158+i*.771-(tail?1.09:0)),14.585-j*.931-i*.084,.14];
 };
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){
  const color=i>=1&&i<=2||i===5&&j===1||i===6&&j===2?black:gold;
  f.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),color,CLOTH);
 }
 const flag=f.mesh(material,false),a=flag.geometry.attributes.position,rest=a.array.slice();
 flag.name='Yellow berth pennant';pole.add(flag);
 let last=-Infinity;
 const fly=t=>{
  if(Math.abs(t-last)<1/24)return;
  last=t;
  for(let i=0;i<a.count;i++){
   const x=rest[3*i],w=Math.abs(x)/6;
   a.setY(i,rest[3*i+1]+w*.153*Math.sin(x*.953-t*2.45));
   a.setZ(i,-w*(.644+.577*Math.sin(x*1.29-side*t*3.58+rest[3*i+1]*.273)));
  }
  a.needsUpdate=true;flag.geometry.computeVertexNormals();
 };
 return {pole,fly};
}

function gateMark(mat,port){
 const b=new Forge('channel mark',1),col=port?red:green;
 b.cyl(0,-.627,0,1.39,1.657,black,IRON,12,2.326);
 b.cyl(0,.357,0,2.334,.671,col,IRON,12,2.219);
 b.cyl(0,.828,0,2.219,.277,white,WOOD,12,2.109);
 b.cyl(0,1.202,0,2.112,.492,col,IRON,12,1.512);
 b.cyl(0,3.463,0,.467,5.53,black,IRON,7);
 for(let i=0;i<4;i++){
  const a=TAU*i/4+.41,c=Math.cos(a),s=Math.sin(a);
  b.line([1.438*c,1.421,1.438*s],[.39*c,4.312,.39*s],.169,col,IRON);
  b.arc([1.452*c,1.45,1.452*s],[.387*s,0,-.387*c],[0,.417,0],0,PI,.093,brass,GOLD,7,4);
 }
 b.cyl(0,3.416,0,1.193,.292,white,WOOD,9);
 // Port can and starboard cone also distinguish the gate without colour.
 b.cyl(0,4.958,0,port?1.135:1.53,2.952,col,CLOTH,10,port?1.164:.128);
 b.cyl(0,6.553,0,port?1.217:.749,.239,black,IRON,8);
 post(b,0,6.799,0,port?0xc41805:0x03a556,.769);
 const m=b.mesh(mat,true);
 m.name=port?'Red can · port':'Green cone · starboard';
 return m;
}

// The float is in the harbour's local coordinates. Project onto the
// same sea as the approaching ship before transforming back to local yaw.
function ride(view,m,land,t){
 const p=globalPoint(land,m.position.x,m.position.z);
 const pose=view.surfaceAt?.(t).ride(m.userData.ride??={},p.x,p.z,land.yaw,4,4);
 if(!pose)return;
 m.position.y=pose.y;
 m.rotation.set(pose.roll*.68,0,pose.pitch*.78,'YXZ');
}
function swingClear(view,land,m,sign){
 if(!view.ships)return;
 // A small buoy can give way on its mooring. An off-centre hull should
 // not drive straight through a rigid beacon or acquire a hidden obstacle.
 let pass=null;
 for(const ship of view.ships.values()){
  if(ship.model?.visible===false||!ship.v||!ship.length||!ship.beam||!Number.isFinite(ship.v.h))continue;
  const q=localPoint(land,ship.v),h=ship.v.h-land.yaw;
  const c=Math.cos(h),s=Math.sin(h),half=Math.max(0,ship.length-ship.beam)*.5;
  const dx=m.position.x-q.x,dz=m.position.z-q.z;
  const along=Math.abs(c*dx+s*dz),across=c*dz-s*dx;
  const limit=ship.beam*.5+3.6;
  if(along>=half+2.42*limit||Math.abs(across)>=limit)continue;
  // Pick one passing side and keep it for the entire length of the ship.
  // A sign change at the midships position must never teleport the mark.
  const previous=m.userData.passing;
  const side=previous&&previous.ship===ship.v.id?previous.side:Math.abs(across)>.05?Math.sign(across):sign*(c<0?-1:1);
  const amount=(side*limit-across)*(1-smooth((along-half)/(2.42*limit)));
  m.position.x-=s*amount;
  m.position.z+=c*amount;
  pass={ship:ship.v.id,side};
  break;
 }
 m.userData.passing=pass;
}

// The aft range board is above and behind the working deck. Its yellow
// chevron and white lamp can be seen above the lower amber light in rain.
function rangePole(mat){
 const b=new Forge('aftRangeBoard',1);
 b.cyl(0,.69,0,.485,1.4,black,IRON,10);
 b.cyl(0,12.78,0,.31,25.48,brass,GOLD,10,.166);
 for(let i=0;i<6;i++){
  b.cyl(0,1.8+1.64*i,0,.318,.82,i%2?white:black,WOOD,9);
  b.cyl(0,4.1*i+2.54,0,.383,.11,black,IRON,9);
 }
 for(const d of [-1,1]){
  b.tube([0,24.4,0],[0,24.4,d*2.91],.13,black,IRON,6);
  b.line([0,20.73,0],[0,24.4,d*2.77],.078,brass,GOLD);
  b.tube([0,21.56,0],[0,24.09,d*2.57],.574,black,WOOD,6);
  for(const a of [-1,1])b.tube([a*.533,21.56,0],[a*.533,24.09,d*2.57],.271,white,CLOTH,6);
 }
 post(b,0,25.24,0,0xfffdea,1.014);
 const m=b.mesh(mat,true);
 m.name='Upper leading light';return m;
}
export class ApproachMarks{
 constructor(view){
  this.view=view;
  this.root=new Group();this.root.name='Precision approach';
  this.root.visible=false;
  view.islands.add(this.root);
 }
 update(guide,t=0){
  if(!this.view)return;
  const land=guide&&shores[guide.port];
  this.root.visible=!!land;
  if(!land)return;
  const {view,root}=this;
  if(!this.posts){
   this.posts=[-1,1].map(s=>flagstaff(view.material,s));
   this.gate=[gateMark(view.material,true),gateMark(view.material,false)];
   this.upper=rangePole(view.material);
   root.add(...this.posts.map(o=>o.pole),...this.gate,this.upper);
  }
  root.position.set(land.x,0,land.z);
  root.rotation.y=-land.yaw;
  const side=guide.side<0?-1:1;
  this.upper.position.set(-side*40,pierDeck,land.r+rearZ);
  for(let i=0;i<2;i++){
   const sign=i?1:-1,bank=-sign*side;
   const {pole,fly}=this.posts[i];
   pole.position.set(sign*40,pierDeck,land.r+foreZ);
   fly(t);
   const m=this.gate[i];
   m.position.set(420*side,0,land.r+82+bank*44);
   swingClear(view,land,m,bank);
   ride(view,m,land,t);
  }
 }
 dispose(){
  if(!this.view)return;
  this.root.removeFromParent();
  this.root.traverse(o=>o.geometry?.dispose());
  this.root.clear();this.upper=this.posts=this.gate=this.view=null;
 }
}
