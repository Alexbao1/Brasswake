import {staticMesh} from './staticMesh.js';
import * as T from 'three';
import {rng,TAU,clamp} from '../../math.js';
import {Forge,WOOD,ROCK,shade,blend} from '../forge.js';
import {shores} from '../../game/archipelago.js';
import {townLots} from '../townLots.js';
import {climates} from '../shoreCanopy.js';
import {groundPatch} from '../shoreRelief.js';

// Four branch masks per species. No camera-facing trees. The atlas is generated
// only once on load, like the sail cloth and hull swatches in the main game.
function* branchMasks(){
 const surface=document.createElement('canvas'),size=384;
 surface.width=size*4;surface.height=size*2;
 const ctx=surface.getContext('2d'),R=rng(20261229);
 const stroke=(x,y,a,b,w,r,g,f)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.lineCap='round';ctx.lineWidth=w;ctx.strokeStyle='rgb('+r+','+g+','+f+')';ctx.stroke()};
 for(let l=0;l<8;l++){
  ctx.save();ctx.translate(l%4*size,(l>>2)*size);
  ctx.beginPath();ctx.rect(4,4,size-8,size-8);ctx.clip();
  let small=l<4;
  for(let j=0;j<14;j++){
   let y=330-20*j,p=192+4*Math.sin(j*.49+l*.91);
   stroke(p,y+20,p+1,y-3,(15-j)*.68,123,88,55);
   for(let sign of [-1,1]){
    if(R()<.09)continue;
    let w=(small?133:138)*Math.pow(Math.max(.01,1-j/15),.61)*R(.56,1.15),h=R(17,51);
    let X=p+sign*w,Y=y-h+R(-12,12);
    stroke(p,y,X,Y,3.1,123,107,84);
    for(let i=0;i<9;i++){
     let t=(i+.1)/9,k=p+(X-p)*t,z=y+(Y-y)*t;
     let b=sign*R(4,29),d=R(-59,3)+15*Math.sin(i*1.8+l);
     stroke(k,z,k+b,z+d,1.9,135,142,102);
     let bias=R(123,206);
     for(let f=0;f<19;f++){
      let u=(f+.5)/19,g=k+b*u+R(-5,5),v=z+d*u+R(-5,5),ty=R(-31,5);
      let bright=Math.min(255,bias+R(-38,38)+u*23);
      const tone=0.847+.254*(1-v/360);
      if(small)stroke(g,v,g+R(-12,22)*sign,v+ty*.67,R(1.3,4.1),bright*tone,bright,bright*.87);
      else{
       ctx.beginPath();ctx.ellipse(g+R(-22,22),v+R(-9,22),R(4,11),R(4,16),R(0,6),0,TAU);
       ctx.fillStyle='rgb('+bright*tone+','+bright+','+(bright*.87)+')';ctx.fill();
      }
     }
    }
   }
  }
  ctx.restore();yield;
 }
 const t=new T.CanvasTexture(surface);
 t.anisotropy=4;t.colorSpace=T.NoColorSpace;
 return t;
}
const xyz=(p,d,r)=>p.map((x,i)=>x+d[i]*r);
function crowns(){
 const pos=[],normal=[],tint=[],uv=[],index=[],R=rng(78191);
 function spray(p,a,len,w,tilt,roll,hue,kind,bright){
  const ca=Math.cos(a),sa=Math.sin(a),e=[ca*Math.cos(tilt),Math.sin(tilt),sa*Math.cos(tilt)];
  const right=[-sa*Math.cos(roll)-ca*Math.sin(tilt)*Math.sin(roll),Math.cos(tilt)*Math.sin(roll),ca*Math.cos(roll)-sa*Math.sin(tilt)*Math.sin(roll)];
  const tile=Math.floor(R(0,4));
  const i=pos.length/3;
  // Curved branch card, fading from a darker twig to a bright windward edge.
  for(let row=0;row<3;row++)for(let col=0;col<2;col++){
    const t=row*.5,l=(col-.5);
    let q=xyz(xyz(p,e,len*t),right,w*l*(.84+.16*row));
    q[1]+=len*(.099*(row===1?1:0)+.036*R(-1,1));
    pos.push(...q);uv.push((tile+.009+col*.982)/4,(1-kind+.009+.982*t)/2);
    const n=[ca*(.11+t*.5)-sa*l*.91,1.3-.45*t+right[1]*l,sa*(.11+t*.5)+ca*l*.91];
    normal.push(...n.map(x=>x/Math.hypot(...n)));
    const g=bright*R(.94,1.1)*(.38+.76*t);
    tint.push(hue[0]*g*(1+.21*t),hue[1]*g,hue[2]*g);
    if(row&&col)index.push(i+row*2-2,i+row*2,i+row*2-1,i+row*2-1,i+row*2,i+row*2+1);
  }
 }
 function* trees(root,day){
  const geo=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['color',tint,3]]){
   geo.setAttribute(key,new T.Float32BufferAttribute(arr,n));
   arr.length=0;yield;
  }
  geo.setIndex(new T.BufferAttribute(new Uint32Array(index),1));
  yield;
  const map=yield* branchMasks();
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.32,alphaToCoverage:true,roughness:.89,vertexColors:true});
  mat.shadowSide=T.DoubleSide;
  mat.onBeforeCompile=s=>{
   s.uniforms.bayDay=day;
   s.fragmentShader='uniform float bayDay;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;').replace('#include <opaque_fragment>',`
   #if NUM_DIR_LIGHTS > 0
   vec3 skyN=inverseTransformDirection(normal,viewMatrix);
   float sunBack=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),2.);
   float tip=smoothstep(.17,.94,skyN.y);
   outgoingLight+=bayDay*diffuseColor.rgb*vec3(.53,.51,.29)*(.28+.72*sunBack)*(.4+.6*tip);
   #endif
   #include <opaque_fragment>
   `);
  };
  const tree=new T.Mesh(geo,mat);tree.name='Pine needles & scrub';tree.castShadow=tree.receiveShadow=true;
  root.add(tree);
  return index.length/3;
 }
 return {spray,trees}
}
function shoreRock(g,R,x,y,z,w,h,d,rot,seed){
 let rows=[],n=10;const ca=Math.cos(rot),sa=Math.sin(rot);
 const lean=R(-.29,.28),bias=R(-.17,.22);
 let az=Array.from({length:n},(_,i)=>(i+R(-.24,.24))*TAU/n);
 let rt=az.map(()=>R(.76,1.19));
 for(let j=0;j<5;j++){
  const ring=az.map((a,i)=>{
   const s=[-.95,-.23,.45,.85,1][j],r=[.78,1,.959,.77,.37][j]*rt[i]*R(.94,1.05);
   const A=Math.cos(a)*r,B=Math.sin(a)*r;
   const u=(A+s*lean)*w,v=(B+s*bias)*d;
   return [x+ca*u-sa*v,y+h*(s+A*.154+B*.133+R(-.085,.085)),z+sa*u+ca*v]
  });
  rows.push(ring)
 }
 const wet=shade(seed,.292),dry=shade(seed,R(.81,1.08));
 const face=p=>blend(wet,dry,clamp((p[1]-.28)*.55));
 for(let i=0;i<n;i++)for(let j=0;j<5;j++){
  const a=rows[j][i],b=rows[j][(i+1)%n];
  if(j===4){g.tri(b,a,[x+lean*w,y+1.06*h,z+bias*d],face(a),ROCK,face(b),dry);continue}
  const c=rows[j+1][(i+1)%n],d0=rows[j+1][i];
  const value=R(.82,1.05);
  g.quad(a,d0,c,b,shade(face(a),value),ROCK,face(d0),face(c),shade(face(b),value))
 }
}
// The island relief mesh is the reference surface, including the platform cut.
export function* transplant(material,town,day){
 const land=shores[0];
 const gen=groundPatch(new Forge(71,1),land,climates[0],false);
 const {height}=yield* gen;
 const R=rng(76640501),{spray,trees}=crowns(),b=new Forge(483,1),rock=new Forge(67,1);
 let np=0,ns=0,nr=0;
 function pine(x,z,h,art=1){
  const y=height(x,z)-.66;
  if(y<1.2)return;
  np++;
  const base=[x,y,z],a0=R(0,TAU),lean=R(.023,.169),tint=blend(0x284941,0x7b8445,R(.02,.69)),brown=blend(0x312522,0x84583b,R());
  const at=t=>[x+h*(lean*t+.017*Math.sin(a0+t*5.5)),y+t*h,z+.042*h*t+.014*h*Math.sin(a0+5*t)];
  for(let i=0;i<6;i++)b.tube(i?at(i/6):[x,y-3,z],at((i+1)/6),h*(.022-.0034*i),brown,WOOD,7,h*(.0192-.0034*i),false);
  const branches=Math.floor(art*R(22,34));
  for(let i=0;i<branches;i++){
   const f=i/branches,t=.146+.8*f+R(-.015,.015),p=at(t);
   const l=h*R(.177,.35)*(.16+.84*(1-Math.pow(f,1.36)));
   const a=a0+2.39*i+R(-.4,.4),rise=f*.61+R(-.12,.23);
   const e=[Math.cos(a)*Math.cos(rise),Math.sin(rise),Math.sin(a)*Math.cos(rise)],root=xyz(p,e,l*.57);
   b.tube(p,root,l*.038,brown,WOOD,4,l*.008,false);
   const grade=R(.67,1.31)*(.63+.8*f);
   for (let j=-1;j<=1;j++){
    const angle=a+j*R(.33,.67);
    spray(xyz(p,e,l*.239),angle,l*R(.87,1.32),l*R(.69,1.04),rise+R(-.1,.18),j*.55+R(-.65,.65),tint,0,grade);
   }
   if(i%2===0)spray(root,a+.12,l*.76,l*.66,rise+.69,R(-1.35,1.35),tint,0,grade*1.36);
  }
  for(let j=0;j<6;j++)spray(at(.85),a0+j*1.3,h*R(.135,.194),h*.09,R(.86,1.57),R(-.83,.83),tint,0,1.66);
 }
 function bush(x,z,w,h,y=height(x,z),evergreen=false){
  if(y<.78)return;
  ns++;
  let col=evergreen?blend(0x133d2f,0x586533,R()):blend(0x3b5c33,0x97a447,R());
  let count=w>3?22:11;
  for(let j=0;j<count;j++){
   const a=j*2.396+R(-.29,.29),rise=R(.12,1.49),size=R(.74,1.26);
   const l=Math.sqrt((h*Math.sin(rise))**2+(w*Math.cos(rise))**2);
   spray([x,y-.16*h,z],a,size*l,w*R(.67,1.31),rise,R(-1.58,1.58),col,1,R(.89,1.49));
  }
 }
 function stone(x,z,w,h,d,y=height(x,z),angle=R(-.77,.34)){
  if(y< -h*.78)return;
  nr++;
  shoreRock(rock,R,x,y-h*.26,z,w,h,d,angle,blend(0x44545a,0xb19c78,R(.03,.92)));
 }
 // Group boulders around joints, keep the clock tower and first pier in the clear.
 for(const [x,z,w,h,d] of [[-165,198,13,6,9],[-160,207,9,8,7],[-153,202,7,10,9],[-142,196,8,8,8],[-128,202,6.8,5,7],[-131,190,11,6,9],[-115,197,6,4,8],[-177,219,10,10,8],[-203,219,12,7,8],[-230,220,16,8,12],[-159,166,13,14,17],[-146,149,11,13,18],[-171,152,13,11,13],[-138,133,19,16,20],[-114,74,11,11,14],[-180,170,10,9,7]]){
  stone(x,z,w,h,d);
  for(let i=0;i<11;i++){
  if(i%12===0)yield;
   const a=R(0,TAU),s=R(1,3.8);
   stone(x+Math.cos(a)*w,z+Math.sin(a)*d,s,s*R(.54,1.31),s*.88)
  }
 }
 for(let i=0;i<220;i++){
  if(i%12===0)yield;
  const x=R(-308,-122),z=R(88,222);
  const w=R(1.38,8);
  stone(x,z,w,w*R(.58,1.2),w*.91);
 }
 for(let i=0;i<76;i++){
  if(i%12===0)yield;
  let x=R(-196,115),z=R(27,69),w=R(4,15);
  stone(x,z,w,w*R(.65,1.59),w*R(.7,1.19));
 }
 for(const [x,z,h] of [[-181,193,33],[-176,180,27],[-160,178,39],[-132,169,28],[-144,184,29],[-205,206,36],[-214,197,26],[-197,169,25],[-115,126,26],[-130,117,23]])pine(x,z,h,1.17);
 for(let i=0;i<124;i++){
  if(i%12===0)yield;
  const x=R(-296,-126),z=R(71,206);
  pine(x,z,R(12,28),.74);
 }
 for(let i=0;i<127;i++){
  if(i%12===0)yield;
  const x=R(-216,134),z=R(34,81);
  pine(x,z,R(11,29),.7);
 }
 for(let i=0;i<139;i++){
  if(i%12===0)yield;
  let x=R(-370,233),z=R(-116,116);
  if(z>82&&x>-125&&x<147)continue;
  pine(x,z,R(8,22),.42)
 }
 for(let i=0;i<415;i++){
  if(i%12===0)yield;
  let x=R(-276,-108),z=R(77,219);
  if(x>-119&&z>166)continue;
  const w=R(1.24,6.14);
  bush(x,z,w,w*R(.68,1.17),height(x,z),i%3===0)
 }
 for(let i=0;i<185;i++){
  if(i%12===0)yield;
  const x=R(-122,130),z=R(47,95),w=R(2,8);
  bush(x,z,w,w*.95,height(x,z),true);
 }
 // Low clusters on either side of the administrative quarter stand clear of the quay.
 for(let i=0;i<54;i++){
  if(i%12===0)yield;
  const x=R(-114,-94),z=R(119,190);
  bush(x,z,R(1.26,4.5),R(1.39,5.79));
 }
 for(let i=0;i<240;i++){
  if(i%12===0)yield;
  const x=R(-207,-118),z=R(122,206),y=height(x,z);
  if(y>3.4)bush(x,z,R(2.5,6.57),R(1.82,4.8),y-.039,!!(i%4));
 }
 for(let i=0;i<360;i++){
  if(i%12===0)yield;
  const x=R(-265,-118),z=R(170,230),w=R(.47,2.8);
  stone(x,z,w,w*R(.64,1.75),w*.74);
 }
 for(let i=0;i<86;i++){
  if(i%12===0)yield;
  const x=R(-154,139),z=R(39,78);
  if(height(x,z)>13)pine(x,z,R(10,24),.63);
 }
 yield;
 const boughs=yield* staticMesh(b,material);
 town.add(boughs);yield;
 const stoneMesh=yield* staticMesh(rock,material);
 town.add(stoneMesh);yield;
 boughs.name='Bark';stoneMesh.name='Eroded granite';
 // Courtyard trees live in the architecture mesh, not the forest. Preserve
 // their exact branching and fill out their native crown with smaller sprays.
 const courtyard=townLots(land)[1];
 for(const side of [-1,1]){
  const h=side>0?13.31:11.16;
  const x=side*13.42,z=land.r-80.16,foot=courtyard.y+1.67;
  // A clipped garden pine needs shorter and more open tufts than the
  // ground-cover cards, especially against the smooth white tower.
  const leaf=blend(0x124139,0x6a742f,.281);
  for(let j=0;j<43;j++){
   const a=j*2.396+R(-.22,.22),d=R(.2,1.81);
   spray([x+d*Math.cos(a),foot-.04,z+d*Math.sin(a)],a,R(.75,1.732),R(.61,1.289),R(.055,1.27),R(-1.38,1.37),leaf,0,R(.86,1.38))
  }
  for(let j=0;j<26;j++){
   const a=j*2.4+R(-.13,.13),f=(j+.34)/26,l=h*R(.215,.281)*(1.-f**2*.79);
   const u=foot+h*(.44+.558*f);
   const col=blend(0x15392e,0x718746,R(.112,.8));
   for(let m=-2;m<=2;m++){
    const q=a+m*.226;
    const P=[x+Math.cos(q)*l*.75,u+l*R(-.082,.235),z+Math.sin(q)*l*.75];
    for(let i=0;i<9;i++){
     const g=q+R(-1.411,1.411);
     spray(P,g,R(.657,1.87),R(.576,1.368),R(-.41,1.46)+.27*f,R(-1.52,1.52),col,0,R(.78,1.56)*(.713+.455*f))
    }
   }
  }
 }
 const n=yield* trees(town,day);
 return {pines:np,shrubs:ns,rock:nr,stoneTriangles:rock.k.length/3,woodTriangles:b.k.length/3,leafTriangles:n};
}
