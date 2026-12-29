// A six-window lookout carried by the hull. The pilot can lean around a post
// while turning. View-only layer keeps the interior out of the sea reflection.
import * as T from 'three';
import {wetUniform,rainFilm} from './wetDeck.js';
import {isWorkboat,workPaint} from '../game/workboat.js';
import {Forge,add,mix,shade,blend,WOOD,PLANK,IRON,GOLD,IVORY,CORD,CLOTH} from './forge.js';
const LAYER=11,oak=0x653925,edge=0x895030,brass=0xb08347,bright=0xddba72,
 dark=0x2b1c1b,enamel=0x17434a,iron=0x18242b;
const polar=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
const tau=Math.PI*2;
const hemp=0xb2986b,tar=0x39332b,strap=0x514c42;
const plain=workPaint({type:'kite',paint:0,drivetrain:'sail'});

function varnish(view,working){
 return new T.ShaderMaterial({
  side:T.DoubleSide,vertexColors:true,transparent:true,forceSinglePass:true,
  uniforms:{wetDeck:wetUniform(view.material),grain:{value:view.noise},sun:{value:view.sunDir},show:{value:new T.Vector2(1,1)},inspect:{value:0}},
  defines:working?{WORKING_HOUSE:1}:{},
  vertexShader:`
   attribute float kind,roof;
   uniform vec2 show;
   varying float reveal;
   varying vec3 local,eye,norm,tint;
   varying float k;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    local=position;eye=-p.xyz;norm=normalMatrix*normal;tint=color;k=kind;
    reveal=mix(show.x,show.y,roof);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   ${rainFilm}
   varying vec3 local,eye,norm,tint;
   varying float k;
   varying float reveal;
   uniform float inspect;
   uniform sampler2D grain;
   uniform vec3 sun;
   void main(){
    vec3 v=normalize(eye),n=normalize(norm);
    if(dot(n,v)<0.) n=-n;
    vec3 s=normalize(mat3(viewMatrix)*sun+vec3(.002,.01,.001));
    vec3 key=normalize(vec3(.44,.82,.31)+.57*s);
    float light=max(0.,dot(n,key)),rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    float spec=max(0.,dot(n,normalize(v+key)));
    float gold=1.-step(.25,abs(k-1.));
    vec3 base=tint;
    if(abs(k-2.)<.25||abs(k-13.)<.25){
     vec2 uv=abs(k-2.)<.25?vec2(local.x+local.z*1.48,local.y)
                        :vec2(local.y+length(local.xz)*.73,local.z-local.x);
     vec2 g=texture2D(grain,uv*vec2(2.8,.29)).ba;
     float lines=sin(uv.x*404.+g.x*21.+g.y*2.);
     base*=.74+.38*g.x+.16*g.y+.083*lines;
    }
    vec3 col=base*(vec3(.44,.47,.50)+vec3(1.,.92,.76)*light*.77);
    col+=mix(vec3(.088,.083,.076),vec3(1.45,1.12,.72),gold)*pow(spec,32.);
    col+=mix(vec3(.036,.06,.07),vec3(.52,.37,.13),gold)*rim;
    #ifdef WORKING_HOUSE
    if(abs(k-10.)<.25||abs(k-11.)<.25){
     float strand=sin(dot(local,vec3(286.,-143.,379.)));
     float weave=texture2D(grain,local.xy*7.+local.zy*3.).g;
     col=base*(.62+.24*weave+.09*strand+.41*light);
    }
    #endif
    if(k>15.5) col=base*.91;
    if(wetDeck.x>0. && (abs(k-2.)<.25||abs(k-13.)<.25||abs(k-6.)<.25)){
     float lip=smoothstep(1.06,1.47,length(local.xz));
     float topFace=smoothstep(.57,.95,(n*mat3(viewMatrix)).y);
     float damp=lip*wetDeck.x*(.19+.81*topFace);
     col*=1.-.23*damp;
     col+=vec3(.54,.75,.91)*damp*(.13*rim+.38*pow(spec,48.)+.28*topFace*dropRing(local.xz*4.));
    }
    float aperture=inspect*(1.-smoothstep(.02879,.04362,length(v.xy-vec2(0.,.032))));
    if(aperture>.999)discard;
    gl_FragColor=vec4(col,reveal*(1.-aperture));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}

// Chamfered stanchions with rolled mouldings, brass shoes and through-bolts.
function upright(b,a,work){
 const axis=polar(a+Math.PI/2,1,0);
 const p=(x,y,z=0)=>add(polar(a,1.44+x,y),axis,z);
 function post(y0,y1,d,w,col,k){
  const section=[[-d,-w+.012],[-d,w-.012],[-d+.012,w],[d-.012,w],
   [d,w-.012],[d,-w+.012],[d-.012,-w],[-d+.012,-w]];
  for(let i=0;i<8;i++){
   const [x,z]=section[i],[u,v]=section[(i+1)%8];
   b.quad(p(x,y0,z),p(x,y1,z),p(u,y1,v),p(u,y0,v),i%2?shade(col,1.26):col,k);
   if(k!==WOOD)for(const h of [y0,y1])b.tri(p(0,h),p(x,h,z),p(u,h,v),col,k);
  }
 }
 if(work){
  post(-.71,.605,.052,.031,blend(work.hull,0xb98e60,.34),WOOD);
  // Sailors have belayed a split post with hemp. The two crossed turns
  // pass inside the jamb, outside the eye's view of sea and sky.
  for(const [base,d] of [[-.666,1],[.477,-1]]){
   post(base,base+d*.062,.059,.036,strap,IRON);
   b.tube(p(-.060,base+d*.032),p(-.070,base+d*.032),.013,tar,IRON,6,.008);
   for(let i=0;i<4;i++){
    const y=base+d*(.069+i*.012);
    b.pipe([p(-.021,y,-.034),p(-.048,y,-.034),p(-.055,y,-.022),
     p(-.055,y+d*.005,.022),p(-.048,y+d*.005,.034),p(-.021,y+d*.005,.034)],
     .0065,i%2?hemp:0x93764f,CORD,5);
   }
   b.tube(p(-.062,base+d*.065,-.021),p(-.062,base+d*.118,.011),.0056,0xc7ae7b,CORD,5);
  }
  return;
 }
 post(-.71,.605,.056,.033,oak,WOOD);
 for(const side of [-1,1]){
  const z=.0205*side;
  b.tube(p(-.056,-.593,z),p(-.056,.419,z),.0039,brass,GOLD,5);
 }
 for(const [base,d] of [[-.666,1],[.48,-1]]){
  const step=(j,h,w,c,k)=>post(base+d*j,base+d*(j+h),w+.025,w,c,k);
  step(0,.077,.050,enamel,IRON);
  step(.064,.018,.054,brass,GOLD);
  step(.083,.036,.045,iron,IRON);
  step(.12,.009,.046,bright,GOLD);
  for(const t of [.041,.10])b.tube(p(-.071,base+t*d),p(-.08,base+t*d),.010,bright,GOLD,7,.006);
 }
}

function windowBay(top,base,left,right,work){
 // Miter the shelf: both bays meet at the same radius along the post.
 const halfCos=Math.cos((right-left)/2);
 function at(t,y,d){
  const r=1.44+d/halfCos;
  return mix(polar(left,r,y),polar(right,r,y),t);
 }
 function plate(b,t,u,y0,y1,d0,d1,col,k=PLANK){
  const A=at(t,y0,d0),B=at(u,y0,d0),C=at(u,y1,d0),D=at(t,y1,d0);
  const E=at(t,y0,d1),F=at(u,y0,d1),G=at(u,y1,d1),H=at(t,y1,d1);
  b.quad(A,B,C,D,col,k);b.quad(E,F,G,H,col,k);
  b.quad(A,B,F,E,shade(col,.64),k);b.quad(D,C,G,H,col,k);
  b.quad(A,E,H,D,col,k);b.quad(B,F,G,C,col,k);
 }
 base.tri([0,-1.61,0],at(0,-1.61,.045),at(1,-1.61,.045),0x503027,PLANK);
 if(work){
  // Tarred seams, a scrubbed sill, a short timber knee at either end and
  // a made-up canvas sun blind. No new objects or shadow/reflection draws.
  const pine=blend(work.hull,0xb89672,.37);
  plate(base,0,1,-1.72,-.672,-.043,.047,tar);
  for(let i=0;i<7;i++){
   const t=i/7;
   plate(base,t+.001,t+.141,-1.607,-.706,-.053,-.039,shade(work.hull,.86+.12*(i%3)),WOOD);
  }
  plate(base,0,1,-.753,-.673,-.171,.051,shade(pine,.59));
  plate(base,0,1,-.695,-.639,-.24,-.118,pine);
  plate(base,0,1,-.695,-.641,-.115,.065,shade(pine,.75));
  plate(base,0,1,-.7,-.686,-.242,-.118,work.trim);
  for(const t of [.066,.934]){
   plate(base,t-.014,t+.014,-1.63,-.736,-.068,-.041,work.hull,WOOD);
   for(const d of [-.193,-.074])base.cyl(...at(t,-.64,d),.009,.006,strap,IRON,6);
  }
  plate(top,0,1,.496,.655,-.079,.067,pine);
  plate(top,0,1,.582,.656,-.194,-.065,shade(work.hull,.65));
  const blind=(t,y=.532)=>at(t,y,-.107);
  top.tube(blind(.023),blind(.977),.038,work.canvas,CLOTH,10,.04);
  top.tube(blind(.715),blind(.807),.041,blend(work.canvas,hemp,.8),CLOTH,10);
  for(const t of [.093,.868]){
   top.tube(blind(t),blind(t+.028),.043,work.trim,CLOTH,10);
   top.tube(blind(t+.01),blind(t+.018),.046,hemp,CORD,10);
  }
  for(const dir of [-1,1]){
   const q=(t,y,d=-.075)=>at(dir===1?t:1-t,y,d);
   top.quad(q(.015,.389),q(.015,.459),q(.097,.547),q(.145,.547),pine,PLANK);
   top.quad(q(.015,.389),q(.145,.547),q(.145,.547,.021),q(.015,.389,.021),work.hull,PLANK);
   top.tube(q(.059,.468),q(.059,.468,-.09),.012,strap,IRON,6,.009);
  }
  return;
 }
 plate(base,0,1,-1.72,-.672,-.043,.047,enamel,IRON);
 plate(base,0,1,-1.601,-1.522,-.079,-.039,dark);
 plate(base,0,1,-1.5,-1.488,-.053,-.039,brass,GOLD);
 for(let i=0;i<6;i++){
  const l=.083+i*.139;
  plate(base,l,l+.132,-1.452,-.856,-.053,-.038,i%2?0x213a3d:0x244043,IRON);
 }
 plate(base,0,1,-.74,-.666,-.204,.051,dark);
 plate(base,0,1,-.684,-.64,-.242,.071,oak);
 for(const [d,y,r,c,m] of [[-.238,-.647,.014,edge,PLANK],[-.244,-.672,.004,brass,GOLD],
   [-.096,-.638,.003,dark,PLANK],[-.057,-.636,.006,brass,GOLD],[-.054,-.81,.009,brass,GOLD]])
  base.tube(at(.005,y,d),at(.995,y,d),r,c,m,6);
 for(const t of [.066,.934]){
  plate(base,t-.011,t+.011,-1.64,-.736,-.067,-.039,oak,WOOD);
  for(const y of [-.775,-.853])base.tube(at(t,y,-.066),at(t,y,-.075),.013,brass,GOLD,7,.009);
 }
 const arch=t=>.406+.104*Math.sqrt(Math.max(0,4*t*(1-t)));
 for(let i=0;i<12;i++){
  const t=i/12,u=(i+1)/12,y=arch(t),v=arch(u);
  top.quad(at(t,y,-.077),at(u,v,-.077),at(u,.61,-.077),at(t,.61,-.077),oak,PLANK);
  top.quad(at(t,y,-.077),at(u,v,-.077),at(u,v,.065),at(t,y,.065),dark,PLANK);
  top.tube(at(t,y,-.078),at(u,v,-.078),.009,brass,GOLD,6,.009,false);
  top.tube(at(t,y+.022,-.077),at(u,v+.022,-.077),.004,bright,GOLD,5,.004,false);
 }
 plate(top,0,1,.548,.635,-.114,.07,dark);
 plate(top,0,1,.605,.665,-.288,-.087,oak);
 top.tube(at(0,.606,-.286),at(1,.606,-.286),.012,brass,GOLD,7);
 for(const dir of [-1,1]){
  const q=(t,y,d=-.084)=>at(dir===1?t:1-t,y,d);
  top.tri(q(.014,.367),q(.014,.539),q(.135,.539),enamel,IRON);
  top.tube(q(.014,.367),q(.135,.539),.0062,brass,GOLD,6);
  for(const [t,y] of [[.041,.433],[.045,.511],[.091,.511]])
   top.tube(q(t,y),q(t,y,-.094),.011,bright,GOLD,7,.007);
 }
}

// The card turns under a fixed red lubber mark, including in HUD-free mode.
function compassCard(work){
 const ink=work?0x2e2922:0xf2dfab,north=work?0xaf321e:0xff6942;
 const b=new Forge(),p=(a,r,z=.0006)=>[r*Math.sin(a),r*Math.cos(a),z];
 b.tube([0,0,-.006],[0,0,0],.084,work?0xdfc998:0x10353c,IVORY,48);
 for(let i=0;i<72;i++){
  const a=i*tau/72,s=i%3?.007:.014,d=i%3?.075:.07;
  b.quad(p(a-s,d),p(a+s,d),p(a+s,.081),p(a-s,.081),work?ink:bright,IVORY);
 }
 for(let i=0;i<8;i++){
  const a=i*tau/8,d=i%2?.032:.046,col=i?(work?ink:0xffe3a3):(work?north:0xff5232);
  const tip=p(a,d),left=p(a-tau/16,.009),right=p(a+tau/16,.009),o=p(a,0);
  b.tri(o,tip,left,col,IVORY);b.tri(o,tip,right,shade(col,.45),IVORY);
 }
 const glyphs=[
  [[-1,-1],[-1,1],[1,-1],[1,1]],
  [[1,1],[-1,1],[-1,-1],[1,-1],null,[-1,0],[.75,0]],
  [[1,1],[-1,1],[-1,0],[1,0],[1,-1],[-1,-1]],
  [[-1,1],[-.65,-1],[0,.25],[.65,-1],[1,1]]
 ];
 glyphs.forEach((path,i)=>{
  const a=i*Math.PI/2,point=([x,y])=>add(p(a,.058+y*.007),p(a+Math.PI/2,x*.005,0));
  for(let j=1;j<path.length;j++)if(path[j]&&path[j-1])
   b.line(point(path[j-1]),point(path[j]),.0014,i?ink:north,IVORY);
 });
 b.tube([0,0,0],[0,0,.005],.006,work?tar:bright,work?IRON:GOLD,10,.004);
 return b;
}

const COMPASS_SIZE=.9;
function binnacle(b,work){
 const center=[.938,-.392,-.444],x=[0,0,1],y=[.8,.6,0],n=[-.6,.8,0];
 const p=(u,v,w)=>add(add(add(center,x,u),y,v),n,w);
 const origin=[1.003,-.644,center[2]];
 if(work){
  b.cyl(...origin,.082,.032,tar,IRON,10,.076);
  b.cyl(1.003,-.552,center[2],.068,.17,work.hull,WOOD,10,.056);
  for(const y of [-.604,-.486])b.cyl(1.003,y,center[2],y<-.56?.07:.062,.02,strap,IRON,10);
 }else{
  b.cyl(...origin,.085,.037,iron,IRON,24,.078);
  b.cyl(1.003,-.619,center[2],.079,.013,brass,GOLD,24);
  b.cyl(1.003,-.544,center[2],.066,.147,enamel,IRON,24,.051);
  b.cyl(1.003,-.509,center[2],.057,.008,brass,GOLD,24);
 }
 const start=b.p.length;
 if(work){
  const rim=blend(work.hull,0xb38b5e,.52);
  b.tube(p(0,0,-.124),p(0,0,-.055),.06,tar,IRON,16,.086);
  b.tube(p(0,0,-.063),p(0,0,-.009),.091,rim,WOOD,24,.102);
  b.tube(p(0,0,-.05),p(0,0,-.036),.099,strap,IRON,24,.1);
  b.arc(p(0,0,-.006),[0,0,.094],[.0752,.0564,0],0,tau,.0105,tar,IRON,36,6);
  for(let i=0;i<8;i++){
   const a=(i+.5)*tau/8,u=Math.sin(a)*.094,v=Math.cos(a)*.094;
   b.tube(p(u,v,0),p(u,v,.006),.0042,strap,IRON,6);
  }
 }else{
  b.tube(p(0,0,-.121),p(0,0,-.053),.056,brass,GOLD,28,.086);
  b.tube(p(0,0,-.057),p(0,0,-.011),.085,iron,IRON,36,.1);
  b.tube(p(0,0,-.021),p(0,0,-.009),.101,brass,GOLD,40);
  for(const [r,z,w,c] of [[.09,-.003,.008,brass],[.084,0,.002,bright],[.103,-.034,.005,bright]])
   b.arc(p(0,0,z),[0,0,r],[.8*r,.6*r,0],0,tau,w,c,GOLD,40,7);
  for(const s of [-1,1]){
   b.tube(p(.078*s,0,-.034),p(.115*s,0,-.034),.018,brass,GOLD,12,.014);
   b.tube(p(.115*s,0,-.034),p(.119*s,0,-.034),.011,iron,IRON,8,.009);
  }
 }
 b.tri(p(-.008,.097,.006),p(.008,.097,.006),p(0,.078,.006),0xfb3c1e,IVORY);
 for(let i=start;i<b.p.length;i++)b.p[i]=center[i%3]+(b.p[i]-center[i%3])*COMPASS_SIZE;
 return new T.Matrix4().makeBasis(...[x,y,n].map(v=>new T.Vector3(...v))).setPosition(...center);
}

// The optional full helm carries its own compass. Leave that sill bare and
// hang a working tool on the outer face of one jamb, outside the forward bay.
function cornerGear(b,type,work){
 if(!['swift','freight','winch','kite'].includes(type))return;
 const s=type==='swift'||type==='winch'?-1:1;
 const pine=work?.hull??oak,cloth=work?.canvas??0xf5dfb4,metal=work?IRON:GOLD;
 const p=(u,y,d=0)=>[1.114-.71*u+.704*d,y,s*(.778+.704*u+.71*d)];
 const tangent=r=>[-.71*r,0,.704*s*r];
 const ring=(u,y,d,r,h,g,c,k=CORD)=>b.arc(p(u,y,d),tangent(r),[0,h,0],0,tau,g,c,k,18,5);
 const rivet=(u,y,r,col=bright)=>b.tube(p(u,y,.018),p(u,y,-.027),r,col,metal,10);
 b.tube(p(-.012,.471),p(.206,.471),.012,strap,IRON,7);
 rivet(0,.471,.024);
 if(type==='swift'){
  // A split-tail dispatch pennant, folded diagonally at the lashing.
  const at=(u,y)=>p(u,y,-.014*Math.sin(34*u));
  for(const u of [.035,.157])b.line(p(u,.493),p(u,.436),.008,hemp,CORD);
  const a=at(.025,.459),c=at(.175,.459),d=at(.188,.202),e=at(.099,.264),f=at(.028,.219);
  b.quad(a,c,at(.177,.402),at(.026,.381),0xbe3823,CLOTH);
  b.quad(at(.026,.381),at(.177,.402),at(.18,.363),at(.026,.34),cloth,CLOTH);
  b.tri(at(.026,.34),at(.18,.363),e,0xc34328,CLOTH);
  b.tri(at(.18,.363),d,e,0x8a2719,CLOTH);b.tri(at(.026,.34),e,f,0xc34328,CLOTH);
 }else if(type==='freight'){
  ring(.109,.425,0,.028,.049,.01,strap,IRON);
  b.tube(p(.109,.323,.043),p(.109,.323,-.024),.075,pine,WOOD,14);
  ring(.109,.323,-.027,.068,.068,.012,hemp);
  b.tube(p(.109,.323,-.032),p(.109,.323,-.043),.043,strap,IRON,12);
  b.line(p(.109,.41,-.048),p(.109,.229,-.048),.014,pine,WOOD);
  for(const y of [.395,.323,.245])b.tube(p(.109,y,-.04),p(.109,y,-.062),y===.323?.016:.008,bright,metal,8);
  for(const u of [.042,.176])b.line(p(u,.318,-.028),p(u,.189,-.028),.011,hemp,CORD);
 }else if(type==='winch'){
  for(let j=0;j<4;j++)ring(.098+.005*j,.362,.015-.015*j,.061+.004*j,.103,.009,j%2?hemp:0xd2ac78);
  for(const y of [.42,.431,.442])b.line(p(.02,y,-.049),p(.19,y,-.049),.006,work?.trim??enamel,CORD);
  b.line(p(.141,.276,-.042),p(.141,.217,-.042),.01,iron,IRON);
  b.arc(p(.112,.217,-.042),tangent(.029),[0,.034,0],0,-Math.PI*1.18,.009,strap,IRON,10);
  rivet(.141,.273,.012);
 }else{
  // Quarter circle, sighting arm and tethered plumb bob on the survey ship.
  const pivot=p(.112,.428),at=(a,r)=>p(.112+r*Math.sin(a),.428-r*Math.cos(a));
  b.line(p(.112,.467),pivot,.009,hemp);
  b.arc(pivot,tangent(.164),[0,.164,0],-2.26,-.882,.014,brass,metal,24);
  for(const a of [-.69,.69])b.line(pivot,at(a,.174),.009,pine,WOOD);
  for(let i=-5;i<=5;i++)b.line(at(.117*i,.162),at(.117*i,i%2?.146:.136),.003,bright,metal);
  b.line(pivot,at(.244,.188),.006,0xb73722,IRON);rivet(.112,.428,.019);
  b.line(p(.112,.425,-.023),p(.112,.223,-.023),.003,hemp);
  b.cyl(...p(.112,.212,-.023),.003,.039,bright,metal,7,.014);
 }
}

export class Pilothouse{
 constructor(view){
  this.view=view;
 }
 build(work=null,type=''){
  this.finish=work;this.stationType=type;
  const {view}=this,camera=view.camera;
  this.originalLayer=camera.layers.isEnabled(LAYER);
  camera.layers.enable(LAYER);
  const mat=this.material=varnish(view,!!work),root=this.root=new T.Group();
  root.name='Pilot house';root.userData.working=!!work;view.scene.add(root);
  const draw=(b,roof=0)=>{
   const mesh=b.mesh(mat,false);
   const count=mesh.geometry.attributes.position.count;
   mesh.geometry.setAttribute('roof',new T.BufferAttribute(new Uint8Array(count).fill(roof),1));
   mesh.layers.set(LAYER);mesh.frustumCulled=false;root.add(mesh);
   return mesh;
  };
  const top=new Forge(),base=new Forge();
  const angles=[-34,34,90,146,214,270,326].map(a=>a*Math.PI/180);
  for(let i=0;i<6;i++){
   upright(top,angles[i],work);windowBay(top,base,angles[i],angles[i+1],work);
  }
  if(type)cornerGear(top,type,work);
  const mount=type?null:binnacle(base,work);
  this.top=draw(top,1);draw(base);
  if(!mount)return;
  this.card=draw(compassCard(work));
  this.card.position.setFromMatrixPosition(mount);
  this.card.scale.setScalar(COMPASS_SIZE);
  this.mount=new T.Quaternion().setFromRotationMatrix(mount);
  this.axis=new T.Vector3(0,0,1);
 }
 update(eye,t,reveal=1,open=0,inspect=eye?.inspect?1:0){
  const {view}=this;
  if(eye?.mode!=='pilot'||!eye.ship||eye.ship.model.userData.helmSeat||view.harbor||reveal<=.001){
   if(this.root)this.root.visible=false;
   return;
  }
  const {ship,look=0,tilt=0}=eye;
  // Match the yard's finish even after an engine refit. A collector's
  // livery and all original powered hulls retain the gilt pilothouse.
  const working=ship.model.userData.working??isWorkboat(ship.v);
  const finish=working?(ship.v?workPaint(ship.v):plain):null;
  const type=view.helmConsole?(ship.v?.type||ship.s?.frame||'other'):'';
  if(this.root&&(finish!==this.finish||type!==this.stationType))this.dispose();
  if(!this.root)this.build(finish,type);
  const root=this.root;
  root.visible=true;
  this.top.visible=!eye.observing&&!eye.instrument&&open<.999;
  this.material.uniforms.show.value.set(reveal,reveal*(1-open));
  this.material.uniforms.inspect.value=inspect;
  root.quaternion.copy(ship.model.quaternion);
  root.position.set(.085*(1-Math.cos(look)*Math.cos(tilt)),-.084*Math.sin(tilt),-.085*Math.sin(look));
  root.position.applyQuaternion(root.quaternion).add(view.camera.position);
  if(!this.card)return;
  this.card.quaternion.copy(this.mount);
  this.card.rotateOnAxis(this.axis,ship.h+Math.PI/2);
 }
 dispose(){
  if(!this.root)return;
  if(!this.originalLayer)this.view.camera.layers.disable(LAYER);
  this.root.removeFromParent();
  for(const child of this.root.children)child.geometry.dispose();
  this.material.dispose();
  this.root=this.card=this.top=this.material=this.finish=null;
 }
}
