import {Group,Mesh,MeshBasicMaterial,BufferGeometry,Float32BufferAttribute} from 'three';
import {ADMIRALTY,stations} from '../game/stations.js';
import {loft,designed} from '../game/lofts.js';
import {HULLS} from '../game/hulls.js';
import {Forge,WOOD,PLANK,IRON,GOLD,LAMP,shade} from './forge.js';
import {lerp} from '../math.js';

// A builder's longitudinal section. Use the very same stations as the
// gun-deck and outer shell. Never cut a living hull or draw a fictitious
// centreline keel between a pair of independently moving floats.
const supported=new WeakMap();
export function hasSection(v){
 const s=HULLS[v?.type];
 if(!s)return false;
 if(!supported.has(s))supported.set(s,ADMIRALTY.includes(s.frame)||designed(s.frame)&&!loft(s).split);
 return supported.get(s);
}

function sectionPlan(v){
 const s=HULLS[v.type],classic=ADMIRALTY.includes(s.frame);
 const {length:L,beam:B}=s,profile=classic?stations(s):loft(s);
 const base=classic?-.51:-.632,draft=classic?B*.372:profile.draft;
 const tune=v.keel?.tune??0,iron=tune===4,shallow=tune===1,deep=tune===2;
 const floor=base-draft*(shallow?.66:deep?1.20:1);
 const width=(u,h)=>classic?profile.beam(u)*(.936+.127*Math.sin(Math.PI*h*.891)-.071*h**(s.frame==='freight'?2.17:4.211)):
   profile.section(u,1,h)[2];
 const side=(u,h)=>{
  // The exposed frames follow the turn of the bilge into the keel.
  if(h<0)return [L*u*(1-(classic?.03:.086)*h*h),lerp(base,floor,-h),-width(u,0)*(1-(-h)**(classic?1.37:1.451))];
  return [u*L,lerp(base,profile.sheer(u),h),-width(u,h)];
 };
 return {L,B,tune,iron,shallow,deep,profile,side,base,draft,floor};
}

const timber=0xc18a50,oak=0x7b4128,brass=0xf2bd63,steel=0x7996a5,tar=0x263746;
function framing(b,v,plan){
 const {L,B,iron,shallow,deep,profile,side,base,floor}=plan;
 const A=L/65,plate=iron||v.fit[2]===1,bulk=v.fit[2]===3;
 const keelColor=iron?steel:shallow?0xebae5c:deep?0xc97432:0xcc8241;
 const ht=A*(shallow?.56:deep?1.48:iron?1.19:.94);
 const length=L*(shallow?.64:deep?.80:.76);
 const beam=B*(iron?.127:.092),bottom=floor+ht*.35;
 const braces=shallow?12:deep?18:16;
 // Build up a laminated backbone, shoe, scarf plates and transverse floors.
 b.box(0,bottom,0,length,ht,beam,keelColor,iron?IRON:WOOD);
 b.box(0,bottom-ht*.46,0,length+.25*A,ht*.18,beam*1.08,iron?tar:oak,IRON);
 b.box(0,bottom+ht*.53,0,length,ht*.19,beam*1.08,brass,GOLD);
 for(const f of [-1,1]){
  const knee=[[length*.481*f,bottom,0],[L*.410*f,lerp(bottom,base,.31),0],[L*.433*f,base,0],[L*.464*f,profile.sheer(.438*f)*.96,0]];
  for(let j=1;j<knee.length;j++)b.tube(knee[j-1],knee[j],beam*.44,keelColor,iron?IRON:WOOD,6);
  const end=side(f*.419,.88);
  b.quad(knee[1],knee[2],knee[3],end,oak,PLANK);
  b.tube(knee[1],end,.155*A,timber,WOOD,6);
  b.tube(end,knee[3],.153*A,timber,WOOD,6);
 }
 for(let i=0;i<=braces;i++){
  const u=lerp(-.414,.414,i/braces);
  const step=[-.97,-.82,-.62,-.39,-.17,0,.19,.44,.7,.94];
  const rib=step.map(h=>{
   const p=side(u,h);p[2]*=.91;return p;
  });
  b.pipe(rib,A*(iron?.23:.16),plate?steel:timber,plate?IRON:WOOD,6);
  if(i%2===0){
   const p=rib[6];
   b.tube([p[0],p[1],0],p,.16*A,oak,WOOD,6);
   b.tube([p[0],bottom+.4*A,0],[p[0],p[1],p[2]*.63],.125*A,brass,GOLD,5);
  }
  if(Math.abs(u*L)<length*.47){
   b.box(u*L,bottom,0,.32*A,ht*1.16,beam*1.14,iron?brass:tar,IRON);
   b.tube([u*L,bottom,beam*.52],[u*L,bottom,beam*.64],.105*A,brass,GOLD,6);
  }
  if((bulk&&i%3===1)||i===2||i===braces-2){
   for(let j=1;j<rib.length;j++){
    const a=rib[j-1],q=rib[j];
    b.quad(a,q,[q[0],q[1],0],[a[0],a[1],0],bulk?steel:oak,bulk?IRON:PLANK);
   }
   b.box(u*L,(profile.sheer(u)+floor)*.5,0,.21*A,(profile.sheer(u)-floor)*.90,.24*A,brass,GOLD);
  }
 }
 // Retain the actual cargo configuration. The boxes mark hold bays,
 // independent of the live cargo manifest, and are never real inventory.
 const bays=v.fit[2]===2?8:deep?6:shallow?4:5;
 const size=Math.min(B*.181,L*.049),deckY=base+1.01*A;
 b.box(0,deckY,-.172*B,.72*L,.32*A,.344*B,timber,PLANK);
 b.box(0,deckY,0,.73*L,.47*A,.22*A,brass,GOLD);
 for(let i=0;i<bays;i++){
  const x=(i-(bays-1)/2)*size*1.18,z=-size*.70;
  const h=size*(i%3===0?.77:1),y=deckY+.21*A+h*.5;
  b.box(x,y,z,size,h,size,shade(timber,i%2?.82:1),WOOD);
  for(const f of [-1,1])b.box(x+f*size*.34,y,z,size*.078,h*1.02,size*1.03,tar,IRON);
  b.tube([x-size*.42,y-h*.42,z+size*.51],[x+size*.42,y+h*.42,z+size*.51],.075*A,brass,GOLD,4);
 }
 // Companionway, bronze handrails and lamp mark the two deck levels.
 for(const f of [-1,1]){
  const x=f*.276*L,high=profile.sheer(x/L)-.25*A,z=-B*.067;
  for(const k of [-1,1]){
   const root=x+k*.75*A;
   b.tube([root,deckY,z],[root+f*.146*high,high,z],.113*A,brass,GOLD,6);
  }
  for(let i=1;i<7;i++){
   const at=i/7,m=x+f*.146*high*at;
   b.box(m,lerp(deckY,high,at),z,1.54*A,.13*A,.46*A,timber,WOOD);
  }
  b.cyl(x-.027*f*L,high-.58*A,z,.26*A,.65*A,0xffb047,LAMP,8);
  b.cyl(x-.027*f*L,high-.17*A,z,.37*A,.19*A,brass,GOLD,8);
 }
 for(let i=0;i<24;i++){
  const u=lerp(-.433,.433,i/24),w=lerp(-.433,.433,(i+1)/24);
  const deck=t=>[t*L,profile.sheer(t),0];
  b.tube(deck(u),deck(w),.138*A,brass,GOLD,6);
  // Steel strake on the retained half. A thicker belt projects beyond
  // the opening so the two backing plates can be seen end-on.
  if(plate){
   const strip=(t,h)=>{const p=side(t,h);p[2]*=.855;return p};
   b.quad(strip(u,.03),strip(w,.03),strip(w,.34),strip(u,.34),steel,IRON);
   b.tube(strip(u,.34),strip(w,.34),.118*A,brass,GOLD,6);
  }
 }
}

function clip(poly,axis,max){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],p=poly[(i+1)%poly.length];
  if(a[axis]<=max)out.push(a);
  if((a[axis]>max)!==(p[axis]>max)){
   const t=(max-a[axis])/(p[axis]-a[axis]);
   out.push(a.map((x,j)=>lerp(x,p[j],t)));
  }
 }
 return out;
}

// Cut the original painted triangles at the centreline and at the gunwale.
// Copy only the retained faces. This keeps the source geometry, materials,
// shadows, depth and all other vessels untouched. Only runs on first reveal.
function shell(b,mesh,plan){
 const {position,color,kind}=mesh.geometry.attributes;
 const {L,profile,base,floor,draft}=plan;
 const yMax=Math.max(profile.sheer(.5),profile.sheer(-.5))+L*.012;
 const point=i=>{
  const x=position.getX(i),y=position.getY(i);
  return [x,y,position.getZ(i),color.getX(i),color.getY(i),color.getZ(i),y-profile.sheer(x/L)];
 };
 for(let i=0;i<position.count;i+=3){
  if(position.getY(i)>yMax&&position.getY(i+1)>yMax&&position.getY(i+2)>yMax)continue;
  if(position.getZ(i)>0&&position.getZ(i+1)>0&&position.getZ(i+2)>0)continue;
  const keep=clip(clip([point(i),point(i+1),point(i+2)],2,0),6,L*.012);
  for(const p of keep)if(p[1]<base)p[1]=base+(p[1]-base)*(base-floor)/draft;
  for(let j=1;j<keep.length-1;j++){
   const a=keep[0],q=keep[j],r=keep[j+1];
   b.tri(a,q,r,a.slice(3,6),kind.getX(i),q.slice(3,6),r.slice(3,6));
  }
 }
}

// Only the submerged framing gets a translucent pass. Never change the
// shared water material, clear depth, or lift the hull out of its waves.
function submergedFrames(b,start){
 const positions=[],colors=[];
 for(let i=start;i<b.k.length;i+=3){
  if(b.k[i]===PLANK||Math.min(b.p[i*3+1],b.p[i*3+4],b.p[i*3+7])>=0)continue;
  const vertex=j=>[b.p[j],b.p[j+1],b.p[j+2],b.c[j],b.c[j+1],b.c[j+2]];
  const a=i*3,poly=clip([vertex(a),vertex(a+3),vertex(a+6)],1,0);
  for(let k=1;k<poly.length-1;k++){
   for(const [x,y,z,r,g,blue] of [poly[0],poly[k],poly[k+1]]){
    positions.push(x,y,z);
    colors.push(.08+.81*r,.16+.79*g,.18+.69*blue,Math.min(1,-y/.62));
   }
  }
 }
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new Float32BufferAttribute(colors,4));
 const ghost=new Mesh(geometry,new MeshBasicMaterial({
  transparent:true,vertexColors:true,opacity:.61,depthWrite:false,depthTest:false
 }));
 ghost.name='水下肋骨与龙骨';ghost.renderOrder=21;
 return ghost;
}

export function buildSection(item){
 const plan=sectionPlan(item.v),{floor}=plan;
 const source=item.model.userData.main,b=new Forge('ship-section');
 shell(b,source,plan);
 const start=b.k.length;
 framing(b,item.v,plan);
 const mesh=b.mesh(source.material);
 mesh.name='龙骨纵剖面';
 mesh.add(submergedFrames(b,start));
 mesh.userData.floor=floor;mesh.userData.tune=plan.tune;
 return mesh;
}

export function showSection(item,on,yaw=Math.PI/2){
 const {model}=item;
 if(!item.section&&on&&hasSection(item.v)&&model.userData.main){
  const cut=buildSection(item),exterior=new Group();
  exterior.add(...model.children.slice());
  model.add(exterior,cut);
  cut.visible=false;
  item.section={cut,exterior};
 }
 if(!item.section)return false;
 const {cut,exterior}=item.section;
 // Open the nearer side once. Orbiting afterwards must not flip the ribs.
 if(on&&!cut.visible)cut.scale.z=Math.sin(yaw-(item.h||0))<0?-1:1;
 cut.visible=on;exterior.visible=!on;
 return on;
}
