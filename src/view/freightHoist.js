import * as T from 'three';
import {lerp,smooth} from '../math.js';
import {PAINTS} from '../game/hulls.js';
import {Forge,blend,shade} from './forge.js';
import {cargoGeometry} from './cargoModels.js';

// Close view of the same cargo as the sample counter. It has its own
// metre frame and lights, with a small render target on the sea renderer.
const teak=0x995b36,oak=0xd49859,iron=0x354958,brass=0xe1a652,rope=0xe6c588,
 charcoal=0x263237,canvas=0xffebbc,cedar=0x75412d;
const rail=4.55,reach=3.66,pulley=2.19;
// All fittings belong to their station's existing draw call. Keep the
// 2.72 x 1.96 m landing pad bare on both sides of the water.
const bittX=2.014,bittZ=1.52;
// Flush trim on the front of a solid object needs only its visible face.
function trim(b,x,y,z,w,h,c){
 const a=x-w*.5,d=x+w*.5,l=y-h*.5,t=y+h*.5;
 b.quad([a,l,z],[d,l,z],[d,t,z],[a,t,z],shade(c,.77),0,shade(c,.77),c,c);
}
function lash(b,x,z,y,r){
 for(let i=0;i<3;i++)b.arc([x,y+i*.056,z],[r,0,0],[0,0,r],0,Math.PI*2,.035,i===2?rope:0xb18458,0,10,3);
}
function wharf(b,s){
 const plank=[0xbe8550,0xae7044,0xbc804d,0xcd9055,0xb57647];
 for(let i=0;i<17;i++){
  const x=s*(1.95+i*.36),c=plank[i%5],a=x-.176,d=x+.176;
  b.box(x,-.148,-.7,.351,.296,5.5,c);
  // Shade under the awning and around the standing barrels.
  const shadeEnd=i>=10?1.42:-1.042;
  b.quad([a,.003,-3.24],[a,.003,shadeEnd],[d,.003,shadeEnd],[d,.003,-3.24],shade(c,.28),0,c,c,shade(c,.28));
  const u=x+b.R(-.137,.137),z=b.R(1.27,1.46);
  b.tri([u,.005,z-.21],[u,.005,z+.351],[u+.027,.005,z],shade(c,.67));
  b.quad([x-.02,.009,1.85],[x+.02,.009,1.85],[x+.02,.009,1.81],[x-.02,.009,1.81],cedar);
 }
 b.box(s*4.86,-.4,1.94,6.14,.27,.21,cedar);
 b.box(s*4.86,-.068,2.061,6.14,.102,.073,teak);
 b.box(s*1.817,-.045,-.7,.1,.15,5.49,cedar);
 for(const d of [1.96,3.61,5.26,6.91]){
  b.cyl(s*d,-.76,2,.166,1.68,cedar,0,7);
  b.cyl(s*d,.032,2,.184,.105,iron,0,7);
  b.cyl(s*d,-.21,2,.18,.081,brass,0,7);
 }
 const x=s*bittX;
 b.box(x,.047,bittZ,.464,.093,.472,charcoal);
 b.cyl(x,.231,bittZ,.149,.383,iron,0,8);
 b.cyl(x,.438,bittZ,.215,.089,brass,0,8);
 lash(b,x,bittZ,.173,.172);
 b.sag([x,.17,bittZ],[s*2.96,.054,1.56],.052,.031,0xbf9258,0,5);
 for(const r of [.188,.258,.331])b.arc([s*3.09,.054,1.56],[r,0,0],[0,0,r*.87],0,Math.PI*2,.037,rope,0,11,3);
}
function storeroom(b,x,tint){
 // Recessed doors, a lit transom and stacked chests under the eaves.
 for(const d of [-1,1]){
  const side=x+d*1.707;
  for(let i=0;i<9;i++)trim(b,side,.126+i*.219,-2.56,.614,.206,shade(tint,.63+(i%3)*.12));
  b.line([side-d*.22,.16,-2.538],[side+d*.22,1.67,-2.538],.052,teak);
  b.box(x+d*1.345,1,-2.55,.1,2,.16,cedar);
 }
 b.box(x,.697,-2.739,2.55,.074,.584,teak);
 for(let i=0;i<6;i++){
  const X=x+(i%3-1)*.795,y=i<3?.339:1.055,z=i===4?-2.67:-2.553;
  const c=[0x865039,0x643f30,0x916447,0x795139,0x614436,0x724935][i];
  b.box(X,y,z,.727,.591,.476,c);
  for(const d of [-1,1])trim(b,X+d*.249,y,z+.259,.058,.58,shade(c,1.72));
  trim(b,X,y+.192,z+.264,.716,.049,shade(c,.47));
  trim(b,X,y+.123,z+.288,.096,.124,0xba874f);
 }
 b.box(x,1.466,-2.62,2.671,.112,.38,cedar);
 for(let i=-3;i<=3;i++)trim(b,x+i*.365,1.715,-2.558,.315,.337,i%2?0xbe8347:0xe5b264);
 b.box(x,1.958,-2.63,2.691,.147,.345,cedar);
}
function landing(b,place,s){
 const x=s*reach;
 wharf(b,s);
 const awning=place==='market';
 const tint=awning?0xa84031:place==='shop'?0xa35a32:0x237568;
 b.box(x,1.069,-3.17,4.46,2.238,.2,0x362c2a);
 b.box(x,.018,-2.7,4.41,.073,1.02,cedar);
 for(const f of [-1,1]){
  b.box(x+f*2.07,1.24,-2.47,.18,2.48,.18,cedar);
  for(const y of [.232,1.855])b.box(x+f*2.07,y,-2.47,.21,.181,.21,iron);
  b.line([x+f*2.07,1.49,-2.38],[x+f*1.532,2.075,-2.38],.074,teak);
  b.line([x+f*2.07,1.78,-2.47],[x+f*2.07,2.31,-1.72],.055,brass);
 }
 b.box(x,2.097,-2.47,4.43,.17,.174,teak);
 if(awning){
  for(let i=-3;i<=3;i++){
   const X=x+i*.49;
   b.box(X,.44,-2.43,.466,.874,.374,i%2?0x8d573c:0x754436);
   b.box(X,1.24,-2.935,.469,.825,.15,0x243641);
   for(const y of [1.03,1.42])b.cyl(X,y,-2.768,.112,.244,[0xbb7453,0x919c77,0xd2a564][(i+3)%3],0,6,.086);
   trim(b,X,.692,-2.188,.362,.076,0xa76d42);
  }
  for(const y of [.896,1.268])b.box(x,y,-2.54,3.74,.061,.853,oak);
  b.box(x,.112,-2.211,3.667,.107,.111,teak);
 }else storeroom(b,x,tint);
 for(let i=-5;i<=5;i++){
  const color=awning&&i%2?0xe2c495:shade(tint,1-(i%3)*.08);
  const left=x+i*.44-.22,right=left+.44;
  b.quad([left,2.73,-3.37],[left,2.39,-1.57],[right,2.39,-1.57],[right,2.73,-3.37],shade(color,.71),0,color,shade(color,.9),shade(color,.65));
  if(!awning)b.line([left,2.739,-3.37],[left,2.395,-1.57],.026,shade(tint,1.4));
  b.box((left+right)/2,2.305,-1.57,.44,.17,.065,color);
  if(awning)b.tri([left,2.227,-1.56],[(left+right)/2,2.126,-1.56],[right,2.227,-1.56],color);
 }
 if(!awning)b.box(x,2.218,-1.565,4.526,.054,.11,0xb1834d);
 for(let i=0;i<3;i++){
  const X=s*(5.52+i*.57),z=.89-i*.42;
  b.cyl(X,.221,z,.276,.442,[cedar,teak,oak][i],0,8,.332,false);
  b.cyl(X,.659,z,.332,.439,[cedar,teak,oak][i],0,8,.276);
  for(const y of [.119,.443,.795]){
   const r=y===.443?.348:.31;
   b.cyl(X,y,z,r,.058,charcoal,0,8,r,false);
  }
  b.cyl(X,.886,z,.232,.021,0xaa7046,0,8);
 }
}
function bow(b,paint){
 const p=PAINTS[paint]??PAINTS[0];
 // Coaming, planked deck, sheer strakes, a pair of fairleads and a short
 // section of the forward rig, all following the roll of the same hull.
 const point=(u,y,f)=>[1.31+.44*u+Math.max(0,-y)*Math.exp(-u*.37)*.47,y,f*(2.01-1.663*Math.exp(-u*.56))];
 for(let i=0;i<15;i++){
  const x=1.53+.44*i,z=point(i+.5,0,1)[2];
  for(const [low,high,tint] of [[-1.45,-.87,0x823f32],[-.87,-.31,p.hull],[-.31,-.098,p.trim],[-.098,.038,p.stripe],[.038,.138,teak]]){
   b.quad(point(i,low,1),point(i+1,low,1),point(i+1,high,1),point(i,high,1),tint);
   if(!i)b.quad(point(i,low,-1),point(i,low,1),point(i,high,1),point(i,high,-1),tint);
  }
  const plank=[0xbe8046,0xc88b50,0xb57a4c,0xbb8252][i%4];
  b.quad(point(i,.138,-1),point(i,.138,1),point(i+1,.138,1),point(i+1,.138,-1),shade(plank,.57),0,plank,plank,shade(plank,.61));
  b.line(point(i,.138,1),point(i+1,.138,1),.058,p.trim);
  if(i%2===0){
   if(i<2)continue;
   b.tube([x,-.588,z-.093],[x,-.588,z+.082],.138,brass,0,12);
   b.tube([x,-.588,z+.083],[x,-.588,z+.092],.104,charcoal,0,12);
  }
 }
 b.box(reach,.243,0,3.16,.21,2.37,p.trim);
 b.box(reach,.353,0,3.25,.083,2.44,brass);
 for(let i=-4;i<=4;i++)b.box(reach+i*.34,.421,0,.33,.052,2.31,i%2?0x854e32:teak);
 for(const d of [-1,1]){
  b.box(reach+d*1.391,.279,1.24,.135,.224,.083,iron);
  b.box(reach+d*1.391,.28,1.29,.059,.054,.034,brass);
 }
 b.cyl(6.1,2.65,-1.044,.146,5.19,teak);
 for(const y of [.32,1.43,2.77,3.87])b.cyl(6.1,y,-1.044,.187,.103,brass);
 for(const z of [-1.74,1.68])b.line([6.1,3.93,-1.044],[5.51,.18,z],.029,rope);
 b.line([6.1,3.16,-2.08],[6.1,3.16,.37],.067,cedar);
 // Hang the pennant behind both falls, even during the vertical lift.
 const A=[6.03,3.096,-1.067],B=[6.03,2.32,-1.067],C=[5.25,2.156,-1.21],D=[4.68,3.052,-1.13];
 b.quad(D,C,B,A,p.flag);
 b.line(C,B,.024,p.stripe);
 b.tri([5.52,2.79,-1.039],[5.756,2.422,-1.036],[5.81,2.786,-1.039],canvas);
 for(const x of [1.66,5.49]){
  b.cyl(x,.372,.48,.126,.474,iron);b.cyl(x,.62,.48,.169,.083,brass);
 }
 // The eye has enough play to ride on the shore post as the bow heaves.
 b.sag([-bittX,.249,bittZ],[1.66,.441,.48],.232,.045,0xd5ac74,0,12);
 lash(b,1.66,.48,.372,.142);
 // Short windlass, belaying rail and two sections of guard rope.
 b.box(6.21,.196,.715,1.176,.114,.818,charcoal);
 b.tube([5.85,.601,.715],[6.58,.601,.715],.228,0xbe915a,0,8);
 for(const d of [-1,1]){
  const x=6.21+d*.396;
  b.box(x,.444,.715,.123,.549,.518,iron);
  b.tube([x-.058,.613,.715],[x+.058,.613,.715],.316,p.trim,0,8);
  b.tube([x-.083,.613,.715],[x+.083,.613,.715],.132,brass,0,8);
 }
 for(let i=-3;i<=3;i++){
  const x=6.21+i*.091;
  b.tube([x-.031,.601,.715],[x+.031,.601,.715],.243,rope,0,8,.243,false);
 }
 for(let i=0;i<3;i++){
  const x=5.35+i*.823;
  b.cyl(x,.438,1.827,.047,.62,p.trim,0,5);
  b.cyl(x,.754,1.827,.063,.09,brass,0,5);
  if(i)b.sag([x-.823,.718,1.827],[x,.718,1.827],.083,.024,rope,0,5);
 }
}
function gantry(b){
 for(const f of [-1,1]){
  b.box(0,rail+.17,f*.45,15,.219,.126,iron);
  b.box(0,rail+.049,f*.45,15,.075,.191,brass);
  b.box(0,rail+.725,f*.45,15,.091,.147,iron);
  for(let i=-8;i<8;i++){
   const x=.93*i,y=rail+.26;
   b.line([x,y,f*.45],[x+.465,y+.45,f*.45],.044,iron);
   b.line([x+.465,y+.45,f*.45],[x+.93,y,f*.45],.044,iron);
  }
 }
 b.box(-5.89,rail*.5,-1.44,.38,rail,.38,iron);
 b.line([-5.89,3,-1.44],[-5.13,rail,-.45],.128,iron);
 for(const d of [-1,1])b.box(-5.89+d*.195,2.209,-1.221,.076,4.418,.09,shade(iron,1.61));
 for(let i=0;i<12;i++)b.box(-5.89,.275+i*.346,-1.18,.406,.048,.089,i%4?0x876d51:brass);
 for(let i=-3;i<=3;i++){
  b.box(i*1.86,rail+.168,.527,.225,.185,.051,0x52636a);
  trim(b,i*1.86,rail+.168,.575,.068,.067,0xc28f52);
 }
}
function truck(b){
 b.box(0,0,0,1.52,.348,1.22,iron);
 b.box(0,-.074,.63,1.23,.146,.038,brass);
 for(let i=-1;i<=1;i++)b.line([i*.177-.043,-.142,.664],[i*.177+.043,-.008,.664],.034,iron);
 for(const s of [-1,1]){
  b.tube([s*.54,.17,-.618],[s*.54,.17,.644],.196,charcoal);
  b.tube([s*.54,.17,.644],[s*.54,.17,.712],.106,brass);
 }
 b.tube([-.58,-.228,0],[.58,-.228,0],.176,brass);
 b.tube([-.33,-.228,0],[.33,-.228,0],.181,iron);
}
function sling(b){
 for(let i=-3;i<=3;i++)b.box(0,.084,i*.27,2.72,.155,.255,i%2?teak:oak);
 b.box(0,pulley,0,2.82,.107,.16,brass);
 for(const s of [-1,1]){
  b.box(s*.78,.032,0,.146,.064,1.959,charcoal);
  b.box(s*1.225,.088,.953,.257,.146,.04,iron);
  b.box(s*1.225,.088,.983,.073,.074,.031,brass);
  for(const f of [-1,1])b.line([s*1.272,.086,f*.836],[s*1.272,pulley,0],.034,rope);
  b.tube([s*1.27,pulley,-.117],[s*1.27,pulley,.117],.121,charcoal);
  b.line([s*1.26,pulley,0],[0,pulley+.29,0],.029,iron);
 }
 b.tube([0,pulley+.225,-.107],[0,pulley+.225,.107],.161,brass);
}
function sea(b){
 // The orthographic view only sees a narrow strip of the basin. Interpolate
 // its depth colour and the shelter of both landings on one low-poly sheet.
 const xs=[-10,-6.8,-5.6,-4,-2.45,-1.64,-.84,0,.97,1.77,2.84,4,5.82,6.8,10];
 const zs=[-24,-20,-18,-16,-13,-10,-8,-6,-4.2,-2.1,0,1.7,3.4,7];
 const tint=(x,z)=>{
  const c=blend(0x123044,0x21847e,smooth((z+21)/17));
  const shadow=smooth((Math.abs(x)-.84)/1.62)*smooth((z+7.6)/5.7);
  return shade(blend(c,0x0c3544,shadow*.94),.94+.082*Math.sin(z*1.71+x*.82));
 };
 for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
  const x=xs[i-1],u=xs[i],z=zs[j-1],v=zs[j],y=-1.056;
  b.quad([x,y,v],[u,y,v],[u,y,z],[x,y,z],tint(x,v),0,tint(u,v),tint(u,z),tint(x,z));
 }
 // Broken reflections use single-sided facets in the same batch as the
 // water. Keep the channel behind the load quiet and the ripples off-axis.
 function glint(x,z,r,w,c,y=-1.046){
  b.quad([x-r,y,z],[x+r*.42,y,z+w],[x+r,y,z],[x-r*.14,y,z-w],c,0,shade(c,.8),c,shade(c,1.12));
 }
 for(let i=0;i<218;i++){
  const x=b.R(-8,8),z=b.R(-20,3);
  const c=tint(x,z),lit=i%4===0;
  glint(x,z,b.R(.17,.83),b.R(.075,.27),shade(c,lit?1.47:b.R(.56,.86)));
 }
 for(const x of [-6.01,-4.44,-1.88,1.58,4.52,6.24]){
  for(let i=0;i<14;i++){
   const z=-20+i*.42+b.R(-.18,.18);
   glint(x+b.R(-.192,.192),z,b.R(.131,.438),b.R(.091,.256),i%5?0x112f40:0x50635f,-1.038);
  }
 }
 for(let i=0;i<83;i++){
  const x=b.R(-7.1,7.1),z=b.R(-17,1.8);
  if(Math.abs(x)<1.58&&i%3)continue;
  const c=blend(tint(x,z),0x96d3be,b.R(.109,.52));
  glint(x,z,b.R(.096,.438),b.R(.046,.126),c,-1.03);
 }
 for(const s of [-1,1]){
  for(let i=0;i<26;i++){
   const z=b.R(-2.68,2.59),x=s*(b.R(1.52,1.849)+Math.max(0,z-1)*.37);
   glint(x,z,b.R(.081,.234),b.R(.079,.147),i%4?0x428986:0x916d46,-1.022);
  }
 }
}

export function liftFreight(batch,u,heave=0){
 const tr=smooth((u-.244)/.503),raise=smooth((u-.03)/.216)-smooth((u-.75)/.208);
 const x=lerp(-reach,reach,batch.forward?tr:1-tr);
 const deck=batch.right==='ship'?.447+heave:0;
 const floor=lerp(deck*(batch.forward?tr:1-tr),1.558,raise);
 const wireY=floor+pulley+.256;
 return {x,floor,wireY,wire:rail-.228-wireY};
}

export function freightStage(plan,paint=0){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-7.05,7.05,3.525,-3.525,.02,53);
 camera.position.set(1.17,6.84,19);camera.lookAt(0,1.82,0);
 scene.background=new T.Color(0x1e4a5a);
 const sun=new T.DirectionalLight(0xffedcc,2.24),edge=new T.DirectionalLight(0x98e8ef,1.4);
 sun.position.set(-4,6,3);edge.position.set(4,4,-4);
 scene.add(sun,edge,new T.HemisphereLight(0xf7faf8,0xa6a0a0,1.61));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
 const parts=new Set();
 const piece=(name,fn)=>{
  const b=new Forge(name,1);fn(b);
  const m=b.mesh(mat,false);parts.add(m.geometry);
  m.name=name;scene.add(m);return m;
 };
 const water=piece('Basin',sea);
 piece('Gantry',gantry);
 const cart=piece('Trolley',truck),pallet=piece('Cargo sling',sling);
 const lines=piece('Falls',b=>{
  for(const s of [-1,1])b.line([s*.116,0,0],[s*.116,1,0],.026,rope);
 });
 const stations=new Map(),goods=new Map(),loads=new Map();
 for(const batch of plan.batches){
  for(const s of [-1,1]){
   const place=s>0?batch.right:batch.left,id=place+s;
   if(!stations.has(id))stations.set(id,piece(id,b=>place==='ship'?bow(b,paint):landing(b,place,s)));
  }
  const group=new T.Group();pallet.add(group);loads.set(batch,group);
  const count=batch.lots.length;
  for(const [i,lot] of batch.lots.entries()){
   if(!goods.has(lot.key)){
    const geometry=cargoGeometry(lot.key);
    parts.add(geometry);goods.set(lot.key,geometry);
   }
   const item=new T.Mesh(goods.get(lot.key),mat);
   item.name=lot.key;item.scale.setScalar(count===1?1.69:count===2?1.11:.773);
   item.position.set((i-(count-1)/2)*2.428/count,.162,0);
   item.rotation.y=count===1?-.129:0;
   group.add(item);
  }
 }
 function set({batch,u},t,reduced=false){
  const heave=reduced?0:.054*Math.sin(t*2.78);
  water.position.x=reduced?0:.096*Math.sin(t*1.8);
  water.position.z=reduced?0:.067*Math.sin(t*2.13);
  for(const [k,obj] of stations){
   obj.visible=k===batch.left+'-1'||k===batch.right+'1';
   if(k==='ship1')obj.position.y=heave;
  }
  for(const [k,obj] of loads)obj.visible=batch===k;
  const q=liftFreight(batch,reduced?.5:u,heave);
  pallet.position.set(q.x,q.floor,0);
  cart.position.set(q.x,rail,0);lines.position.set(q.x,q.wireY,0);lines.scale.y=q.wire;
 }
 function dispose(){
  for(const p of parts)p.dispose();
  mat.dispose();scene.clear();
 }
 return {scene,camera,set,dispose};
}

// Restore the actual render target even when the market was opened over a
// still-visible first-sale dialog. No resize, second context or camera swap.
export function freightView(renderer,canvas,plan,paint){
 const {width,height}=canvas,ctx=canvas.getContext('2d',{alpha:false});
 if(!renderer||!ctx)return null;
 const stage=freightStage(plan,paint);
 const target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace});
 const frame=ctx.createImageData(width,height),pixels=new Uint8Array(frame.data.buffer);
 return {
  show(state,t,reduced){
   const prior=renderer.getRenderTarget();
   try{
    stage.set(state,t,reduced);
    renderer.setRenderTarget(target);
    renderer.render(stage.scene,stage.camera);
    renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
    ctx.putImageData(frame,0,0);
   }finally{renderer.setRenderTarget(prior)}
  },
  dispose(){target.dispose();stage.dispose()}
 };
}
