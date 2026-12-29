// A2. The landing lies off the +Z side. +X is the bow, y=0 the waterline.
// World placement, weather, the collision circle and work all belong to the voyage.
import {Group,Mesh,BufferGeometry,BufferAttribute,MeshBasicMaterial,DoubleSide,DynamicDrawUsage,Sphere,Vector3} from 'three';
import {Forge,WOOD,IRON,CLOTH,CORD,GOLD,LAMP,PLANK,shade} from './forge.js';
import {cask} from './harbourWorks.js';

const tar=0x30272a,iron=0x334149,teak=0x9a5c37,oak=0x663c2b,brass=0xe8a452,copper=0xbc5c2e;
const linen=0xffebba,red=0xb03921,teal=0x126263,blue=0x214555,flax=0xd3a368,yellow=0xffc516;
const deck=2.16,TAU=Math.PI*2;
const stations=[
 [-14.92,1.32,.74],[-14.16,2.69,.47],[-12.91,3.87,.19],[-10.8,4.54,0],
 [-7.6,4.86,0],[-4.7,4.99,0],[0,5,0],[4.7,4.99,0],[7.6,4.86,0],
 [10.8,4.54,0],[12.91,3.78,.21],[14.16,2.48,.54],[14.92,.83,.89]
];

function lighter(b){
 // A nearly flat bottom and flared plank ends, with an iron rubbing strake.
 const yy=[-1.37,-.45,.13,.34,1.47,1.63,1.91,2.04,deck];
 const beam=[.68,.85,.93,.95,1,1.028,1.01,1.02,.98];
 const wood=[tar,oak,tar,red,iron,red,linen,teak];
 function vertex(i,j,side){
  const [x,w,lift]=stations[i],y=yy[j],rise=Math.max(0,y/deck);
  return [x*(1-.048*(1-rise)),y+lift*rise,w*side*beam[j]];
 }
 const end=stations.length-1;
 for(const side of [-1,1]){
  const start=b.k.length;
  for(let i=0;i<end;i++)for(let j=0;j<8;j++){
   const u=side>0?i:end-i,v=u+side;
   b.quad(vertex(u,j,side),vertex(v,j,side),vertex(v,j+1,side),vertex(u,j+1,side),
    shade(wood[j],b.R(.94,1.035)),j===4?IRON:WOOD);
  }
  b.patch(start,end,8,{reversed:true});
  for(let i=0;i<end;i++)b.line(vertex(i,8,side),vertex(i+1,8,side),.095,oak,WOOD);
  // The fenders hang from the curved rail, clear of the boarding ladder.
  for(const i of [3,4,5,7,8,9]){
   const [x,w]=stations[i],z=side*(w+.3);
   b.line([x,deck+.065,side*w*.97],[x,1.81,z],.065,flax);
   b.cyl(x,1.33,z,.209,.995,flax,CORD,7,.205);
   for(const y of [.98,1.64])b.cyl(x,y,z,.225,.119,oak,CORD,7,.225,false);
   b.cyl(x,deck+.24,side*(w-.27),.114,.54,iron,IRON,6);
   b.cyl(x,deck+.5,side*(w-.27),.164,.089,brass,GOLD,6);
  }
  for(const sign of [-1,1]){
   const x=sign*11.92;
   b.cyl(x,deck+.49,side*2.77,.217,1.03,oak,WOOD,8);
   b.cyl(x,deck+.934,side*2.77,.259,.154,iron,IRON,8);
   b.sag([x,deck+.68,side*2.77],[sign*10.8,deck+.29,side*4.27],.216,.055,flax,CORD,4);
  }
 }
 for(let i=0;i<end;i++){
  b.quad(vertex(i,8,-1),vertex(i,8,1),vertex(i+1,8,1),vertex(i+1,8,-1),shade(teak,b.R(.92,1.03)),PLANK);
  b.quad(vertex(i,0,1),vertex(i,0,-1),vertex(i+1,0,-1),vertex(i+1,0,1),tar,WOOD);
 }
 for(const s of [-1,1]){
  const i=s<0?0:end;
  for(let k=0;k<8;k++)b.quad(vertex(i,k,s),vertex(i,k,-s),vertex(i,k+1,-s),vertex(i,k+1,s),k===6?linen:oak,WOOD);
  // The furnace crew can work either end in the cut.
  const x=s*15.035;
  b.cyl(x,1.38,0,.149,4.83,iron,IRON,9);
  b.box(x,.24,0,.32,2.29,1.13,tar,WOOD);
  // The pintles carry the rudder on the raked transom, above the blade.
  for(const y of [1.58,2.49]){
   b.box(s*14.77,y,0,.743,.177,.25,iron,IRON);
   b.cyl(x,y,0,.218,.208,brass,GOLD,8);
  }
  b.cyl(x,3.46,0,.236,.32,brass,GOLD,8);
  b.tube([x,3.68,0],[s*12.03,3.24,-.38],.161,teak,WOOD,7,.093);
 }
 for(const x of [5.58,6.5])b.line([x,.32,5.33],[x,2.73,5.23],.085,oak,WOOD);
 for(const y of [.53,1,1.47,1.94,2.41])b.line([5.52,y,5.34-.04*y],[6.56,y,5.34-.04*y],.084,flax,WOOD);
 for(const x of [5.58,6.5])b.line([x,2.35,5.24],[x,2.15,4.69],.064,brass,GOLD);
}

// Brass-tipped masts and two dyed, forked loading flags. The luffs stay sewn
// to their halyards. Only 2 small strips of cloth change with the wind.
const poles=[[-10.35,10.52],[10.58,11.32]];
function signals(body,material){
 const b=new Forge('meal flags');
 for(const [x,h] of poles){
  body.cyl(x,(deck+h)/2,0,.184,h-deck+.14,oak,WOOD,9,.097);
  body.cyl(x,h+.124,0,.183,.26,brass,GOLD,8,.081);
  for(const s of [-1,1])body.line([x,h-(x<0?3.2:.51),0],[Math.sign(x)*11.92,deck+.86,s*2.77],.045,flax);
  body.line([x-.14,h-.22,0],[x-.22,deck+.4,0],.034,flax);
  const point=(i,j)=>{
   const u=i/12,v=j/4,split=Math.max(0,(u-.5)*2)*(1-Math.abs(2*v-1));
   return [x-.145-4.2*u+1.34*split,h-.32-2.21*v-.25*u+.15*Math.sin(6*u),.32*Math.sin(8*u)];
  };
  for(let i=0;i<12;i++)for(let j=0;j<4;j++){
   const col=i===0?linen:i===2||i===11?red:yellow;
   b.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),col,CLOTH);
  }
 }
 const flags=b.mesh(material,false),p=flags.geometry.attributes.position;
 flags.name='A2 · loading flags';
 const normal=flags.geometry.attributes.normal;
 p.setUsage(DynamicDrawUsage);normal.setUsage(DynamicDrawUsage);
 const rest=p.array.slice();
 flags.geometry.boundingSphere.radius+=.8;
 return {mesh:flags,update(t){
  for(let i=0;i<p.count;i++){
   const x=rest[i*3],mast=poles[x<0?0:1][0],u=Math.max(0,(mast-.145-x)/4.2);
   const a=7.8*u-t*3.32+mast*.73,sw=Math.sin(a),cw=Math.cos(a);
   const amp=.49*u+.066*Math.sin(Math.PI*u);
   const slope=((.49+.066*Math.PI*Math.cos(Math.PI*u))*sw+amp*7.8*cw)/4.2;
   const nz=1/Math.sqrt(1+slope*slope);
   p.setY(i,rest[3*i+1]+.172*u*Math.cos(a*.82));
   p.setZ(i,amp*sw);
   normal.setXYZ(i,slope*nz,0,nz);
  }
  p.needsUpdate=normal.needsUpdate=true;
 }};
}

// Oilcloth over bent ribs with a scalloped valance, open toward the anchorage.
function galley(b){
 const roof=(i,j)=>{
  const z=1-j/5;
  return [-9.48+10.8*i/20,6.98-1.4*z*z-.117*Math.sin(i*Math.PI/2)**2,4.18*z];
 };
 const start=b.k.length;
 for(let i=0;i<20;i++)for(let j=0;j<10;j++)
  b.quad(roof(i,j),roof(i+1,j),roof(i+1,j+1),roof(i,j+1),i%5===0?linen:i%5===1?0x278580:teal,CLOTH);
 b.patch(start,20,10,{reversed:true});
 for(const side of [-1,1]){
  const j=side<0?10:0,z=side*3.83;
  for(let i=0;i<20;i++){
   const a=roof(i,j),c=roof(i+1,j);
   const toe=v=>[v[0],v[1]-.27-.22*(1-Math.abs((i+(v===c?1:0))%5-2.5)/2.5),v[2]+side*.06];
   b.quad(a,c,toe(c),toe(a),i%5===0?linen:teal,CLOTH);
   b.line(toe(a),toe(c),.044,flax,CORD);
  }
  b.line([-9.41,5.49,z],[1.24,5.49,z],.114,oak,WOOD);
  for(const i of [0,10,20]){
   const [x]=roof(i,j);
   b.cyl(x,3.92,z,.114,3.536,teak,WOOD,7);
   b.cyl(x,5.704,z,.069,.084,oak,WOOD,7);
   b.line([x,5.452,z],[x,6.101,side*3.029],.093,oak,WOOD);
   b.cyl(x,2.48,z,.157,.65,iron,IRON,7);
   const dx=x< -5?.75:-.75;
   b.line([x,4.85,z],[x+dx,5.46,z],.085,oak,WOOD);
  }
 }
 for(const i of [0,10,20])for(let j=0;j<10;j++)b.line(roof(i,j),roof(i,j+1),.075,teak,WOOD);
 // Sliding rear shutters and a lit shelf behind the service window.
 for(let j=0;j<5;j++){
  const x=-8.016+1.963*j;
  b.box(x,3.185,-3.65,1.921,2.05,.154,j%2?teal:0x287571,WOOD);
  b.box(x,4.19,-3.65,1.968,.15,.267,teak,WOOD);
  b.line([x-.86,2.31,-3.76],[x+.86,4.1,-3.76],.073,flax,WOOD);
 }
 b.box(-4.12,3.28,-2.89,9.67,.18,1.25,teak,PLANK);
 for(const x of [-8.33,-5.58,-2.91,.11])b.box(x,2.68,-2.56,.17,1.09,.19,oak,WOOD);
 for(const x of [-7.72,-6.73,-3.61,-2.64,-1.67]){
  b.cyl(x,3.72,-2.94,.341,.707,0xbe6636,WOOD,8,.404);
  b.cyl(x,4.098,-2.94,.424,.089,linen,CLOTH,8);
 }
 for(const x of [-8.59,-3.37,.39]){
  b.line([x,5.53,3.83],[x,4.87,3.83],.037,tar);
  b.cyl(x,4.66,3.83,.201,.479,0xffb449,LAMP,7);
  b.cyl(x,4.973,3.83,.302,.187,copper,GOLD,8,.09);
  b.cyl(x,4.4,3.83,.234,.078,iron,IRON,8);
 }
 // One end of the sawn board has a forked wing and a missing copper nail.
 b.box(-6.43,3.061,4.49,5.58,.18,1.068,teak,PLANK);
 for(const x of [-8.95,-5.78,-3.94])b.box(x,2.57,4.387,.145,.856,.81,oak,WOOD);
 b.box(-6.43,2.628,4.844,5.4,.72,.105,flax,WOOD);
 const point=(a,h)=>[-6.4+a,2.64+h,4.908];
 const wing=[[-.79,.275],[-.287,.187],[-.071,.09],[.207,.076],[.375,.01],[.065,-.042],
  [-.296,-.157],[-.581,-.229],[-.354,-.092],[-.663,-.074],[-.323,.014],[-.52,.088]];
 for(let j=0;j<wing.length;j++)b.tri(point(...wing[j]),point(...wing[(j+1)%wing.length]),point(-.185,.019),tar,WOOD);
 // Red-rimmed bowls stack by the hatch, off the moving pail's arc.
 for(let i=0;i<3;i++){
  const y=3.217+i*.101;
  b.cyl(-4.512,y,4.5,.135,.14,linen,CLOTH,10,.282,false);
  b.cyl(-4.512,y+.067,4.5,.287,.03,red,CLOTH,10,.294,false);
 }
 b.cyl(-4.512,3.481,4.5,.256,.013,linen,CLOTH,10);
 for(const j of [-7,-6,-5,-4,-3,3,4,6,7])
  b.tube([-6.4+j*.332,2.715,4.89],[-6.4+j*.332,2.715,4.948],.058,j===6?iron:brass,GOLD,5);
}

// Insulated bail, bottom hoop and a shallow wooden tub. The used sleeve has
// a canvas patch held by two stitches, the new sleeve still has its red hem.
function bucket(b,x,y,z,r,worn,lid=true){
 const h=r*1.45,top=y+h,grip=top+.94*r;
 b.cyl(x,y+.5*h,z,.836*r,h,worn?oak:teak,WOOD,10,r,false);
 for(const t of [.128,.904]){
  const k=r*(.866+.164*t);
  b.cyl(x,y+h*t,z,k,r*.147,iron,IRON,10,k,false);
 }
 b.cyl(x,top-.049*r,z,r,.09*r,lid?flax:0x368993,lid?PLANK:IRON,10);
 if(lid)b.box(x,top+.052*r,z,r*.65,r*.135,r*.134,oak,WOOD);
 for(const s of [-1,1]){
  const a=x+s*(r+.012);
  b.line([a,top-.24*r,z],[a,grip,z],r*.067,iron,IRON);
  b.tube([x+s*.95*r,top-.21*r,z],[x+s*1.11*r,top-.21*r,z],r*.114,brass,GOLD,6);
 }
 b.line([x-r-.033,grip,z],[x+r+.033,grip,z],.079*r,iron,IRON);
 const cuff=(a,c,w,col)=>b.tube([x+a*r,grip,z],[x+c*r,grip,z],w*r,col,CLOTH,8);
 cuff(-.78,.78,.196,worn?blue:linen);
 for(const s of [-1,1])cuff(s*.54,s*.737,.218,worn?flax:red);
 if(worn){
  b.box(x-.12*r,grip,z+.184*r,.49*r,.293*r,.056*r,flax,CLOTH);
  for(const s of [-1,1])b.box(x+(-.12+s*.127)*r,grip,z+.224*r,.052*r,.18*r,.035*r,red,CLOTH);
 }
}

function furnace(b){
 // The exposed kettle is forward of the oilcloth. Its chimney and the
 // smaller lid vent have separate plumes, both outside the canopy.
 const x=3.66,z=2.32;
 b.box(x,deck+.095,z,3.45,.19,3.45,iron,IRON);
 b.cyl(x,2.88,z,1.27,1.072,tar,IRON,16,1.124);
 b.cyl(x,2.483,z,1.285,.19,copper,GOLD,16,1.274,false);
 b.box(x,2.919,3.509,1.166,.748,.237,iron,IRON);
 b.box(x,2.921,3.636,.877,.492,.038,0xff6a18,LAMP);
 for(const i of [-2,-1,0,1,2])b.box(x+i*.172,2.92,3.674,.057,.57,.071,tar,IRON);
 b.cyl(x,3.351,z,1.292,.222,brass,GOLD,16);
 b.cyl(x,3.71,z,1.096,.56,copper,GOLD,16,1.494,false);
 b.cyl(x,4.03,z,1.491,.141,iron,IRON,16,1.489,false);
 b.cyl(x,4.132,z,1.549,.116,brass,GOLD,16);
 b.cyl(x,4.282,z,1.466,.223,teak,PLANK,16,.77);
 b.box(x,4.416,z,1.21,.156,.16,oak,WOOD);
 for(const s of [-1,1]){
  const a=x+s*1.461;
  b.line([a,3.92,z-.286],[a+s*.332,4.09,z-.286],.076,iron,IRON);
  b.line([a,3.92,z+.286],[a+s*.332,4.09,z+.286],.076,iron,IRON);
  b.line([a+s*.332,4.09,z-.304],[a+s*.332,4.09,z+.304],.081,iron,IRON);
 }
 b.cyl(x-.24,4.319,z+.99,.14,.215,brass,GOLD,8);
 const chimney=-.12;
 b.box(x,2.631,chimney+.36,1.16,.943,1.97,iron,IRON);
 b.cyl(x,4.966,chimney,.48,3.94,iron,IRON,14,.426);
 for(const y of [3.33,5.25,6.72])b.cyl(x,y,chimney,.511,.123,brass,GOLD,13,.511,false);
 b.cyl(x,6.225,chimney,.454,.598,red,IRON,13,.449,false);
 b.cyl(x,7.093,chimney,.424,.37,copper,GOLD,14,.617,false);
 b.cyl(x,7.28,chimney,.655,.119,brass,GOLD,14,.655,false);
 b.cyl(x,7.194,chimney,.549,.04,tar,IRON,14);
}

function supplies(b){
 // Replaceable wooden cistern, wrapped with a painted tide band.
 const x=7.69;
 b.cyl(x,3.19,0,1.371,2.06,teak,WOOD,16,1.57);
 for(const k of [0,1,2]){
  const r=1.44+.089*k;
  b.cyl(x,2.42+k*.83,0,r,k===1?.51:.204,k===1?teal:iron,k===1?WOOD:IRON,16,r,false);
 }
 b.cyl(x,4.239,0,1.643,.14,flax,PLANK,16,1.611);
 b.cyl(x,4.378,0,.69,.199,oak,WOOD,12);
 b.tube([x,2.86,1.36],[x,2.86,2.12],.091,brass,GOLD,8);
 b.cyl(x,2.775,2.08,.108,.362,copper,GOLD,8);
 b.line([x-.26,3,1.862],[x+.26,3,1.862],.069,iron,IRON);
 for(const [u,v,d] of [[-11.27,1.514,1.36],[-11.02,-1.61,1.73],[4.94,-2.68,1.74],
  [6.58,-2.78,1.85],[8.2,-2.75,1.56],[9.39,2.025,1.344],[10.78,1.716,1.465]]){
  cask(b,u,deck+Math.max(0,Math.abs(u)-10.8)*.09,v,d);
 }
 bucket(b,-7.56,3.151,4.43,.551,true);
 bucket(b,-5.96,3.151,4.43,.512,false);
 // Coil one wet line beside the after post.
 for(let i=0;i<3;i++)b.arc([-10.18,deck+.067,2.42],[.341+.111*i,0,0],[0,0,.341+.111*i],0,TAU,.061,flax,CORD,12,4);
}

function server(b,material){
 // Two forearms pivot on the same elbow axis. The grip stays in the hands
 // while the bucket hangs vertically, at a safe distance from the rail.
 const x=-2.33,z=4.03,foot=deck+.132,skin=0xcb8056;
 b.box(x,deck+.064,z,1.387,.128,1.28,oak,PLANK);
 for(const s of [-1,1]){
  const a=x+s*.189;
  b.box(a,foot+.09,z+.067,.225,.18,.39,tar,WOOD);
  b.tube([a,foot+.157,z],[x+s*.135,foot+.885,z],.114,blue,CLOTH,7,.15);
 }
 b.cyl(x,foot+1.124,z,.316,.795,red,CLOTH,9,.298);
 b.cyl(x,foot+.98,z,.337,.115,blue,CLOTH,9,.337,false);
 b.cyl(x,foot+1.499,z,.307,.144,linen,CLOTH,9,.199);
 b.cyl(x,foot+1.708,z+.036,.165,.345,skin,WOOD,9,.189);
 const face=(a,h,d)=>[x+a,foot+h,z+d];
 for(const s of [-1,1]){
  b.tri(face(.037*s,1.739,.222),face(.106*s,1.741,.192),face(.071*s,1.714,.211),tar,CLOTH);
  b.tri(face(.04*s,1.659,.219),face(0,1.695,.271),face(0,1.759,.216),skin,WOOD);
  b.tri(face(.027*s,1.658,.218),face(.105*s,1.622,.189),face(.023*s,1.619,.216),tar,WOOD);
  b.tri(face(.149*s,1.793,.167),face(.174*s,1.858,.106),face(.164*s,1.639,.104),tar,CLOTH);
  b.tri(face(.212*s,1.522,.246),face(.025*s,1.521,.318),face(0,1.26,.318),blue,CLOTH);
  b.tube(face(.304*s,1.260,.296),face(.314*s,1.225,.349),.116,teal,CLOTH,8,.111,false);
 }
 b.cyl(x,foot+1.888,z,.378,.068,flax,CLOTH,11,.362);
 b.cyl(x,foot+2.008,z,.226,.179,blue,CLOTH,10,.155);
 b.cyl(x,foot+1.956,z,.231,.06,red,CLOTH,10,.213,false);
 const arm=new Forge('pouring arms'),bucketMesh=new Forge('water pail');
 const ey=foot+1.194,ez=z+.399;
 for(const s of [-1,1]){
  const shoulder=[x+s*.267,foot+1.422,z+.013],elbow=[x+s*.317,ey,ez];
  b.tube(shoulder,elbow,.137,linen,CLOTH,8,.094);
  arm.tube([s*.317,0,0],[s*.194,.08,.446],.099,skin,WOOD,7,.066);
  arm.cyl(s*.194,.07,.451,.094,.157,skin,WOOD,7);
 }
 const r=.308;
 bucket(bucketMesh,0,-2.39*r,0,r,true,false);
 const arms=arm.mesh(material,false),pail=bucketMesh.mesh(material,false);
 arms.name='A2 · water tender';arms.position.set(x,ey,ez);
 pail.name='A2 · water pail';pail.position.set(0,.08,.446);
 arms.add(pail);
 return {arms,update(t){
  const a=-.286-.326*Math.cos(t*1.562);
  arms.rotation.x=a;pail.rotation.x=-a;
 }};
}

// Two crossed, feathered wisps at each outlet. Vertex alpha falls to zero
// along the edges and at the top. No sprite, canvas or texture allocation.
function kitchenSteam(){
 const outlets=[[3.66,7.31,-.12,4.35,1.84,.436],[3.42,4.42,3.31,2.49,.92,.168]];
 const n=12,count=outlets.length*2*(n+1)*3;
 const pos=new BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage);
 const tint=new BufferAttribute(new Float32Array(count*4),4),indices=[];
 for(let k=0;k<count;k+=3){
  const j=k/3%(n+1),u=j/n;
  tint.setXYZW(k,1,.959,.87,0);
  tint.setXYZW(k+1,1,.959,.87,.595*(1-u)*Math.min(1,u*7));
  tint.setXYZW(k+2,1,.959,.87,0);
  if(j<n)for(const i of [k,k+1])indices.push(i,i+1,i+3,i+3,i+1,i+4);
 }
 const g=new BufferGeometry();
 g.setAttribute('position',pos);g.setAttribute('color',tint);g.setIndex(indices);
 g.boundingSphere=new Sphere(new Vector3(2,8,1.42),5.65);
 const mat=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide});
 mat.forceSinglePass=true;
 const mesh=new Mesh(g,mat);mesh.name='A2 · kettle steam';
 return {mesh,update(t){
  let k=0;
  for(const [x,y,z,h,wind,width] of outlets)for(let axis=0;axis<2;axis++)for(let j=0;j<=n;j++){
   const u=j/n,p=9*u-t*2.1+h;
   const dx=x-u*u*wind+.31*u*Math.sin(p),dz=z+.34*u*Math.cos(p*1.32);
   const r=width*(.555+2.1*u)*(.91+.24*Math.sin(p-.66));
   for(let s=-1;s<=1;s++)pos.setXYZ(k++,dx+(axis?0:s*r),y+u*h,dz+(axis?s*r:0));
  }
  pos.needsUpdate=true;
 }};
}

export function mealBarge(material){
 const group=new Group(),b=new Forge('A2 galley');
 group.name='A2 · 缺口饭驳';
 lighter(b);galley(b);furnace(b);supplies(b);
 const water=server(b,material),flags=signals(b,material),steam=kitchenSteam();
 const boat=b.mesh(material,true);boat.name='A2 · furnace lighter';
 group.add(boat,water.arms,flags.mesh,steam.mesh);
 group.userData.update=(time=0)=>{
  water.update(time);flags.update(time);steam.update(time);
 };
 group.userData.update(0);
 return group;
}
