import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {founderPreview} from '../../src/game/founder.js';
import {HULLS,vessel} from '../../src/game/hulls.js';
import {ADMIRALTY,stations} from '../../src/game/stations.js';
import {loft} from '../../src/game/lofts.js';
import {registerHooks} from 'node:module';
// Until main integrates the classic builder, inject only the three call sites
// in the frozen source in memory. An integrated builder is used untouched.
let injected=false;
const hook=registerHooks({load(url,ctx,next){
 const result=next(url,ctx);
 if(process.env.BW_CARD!=='SEAL'||!url.endsWith('/view/admiralty.js'))return result;
 const src=result.source.toString();
 if(src.includes('sealSide('))return result;
 injected=true;
 return {...result,source:"import {sealSide,sealEnd} from './starterSeams.js';\n"+
  src.replace('gallerySkin(params,f,res,layers);','const seamStart=b.patches.length;gallerySkin(params,f,res,layers);')
   .replace(/surface\(b,res,6,deckSkin,.*?;/,'$& sealSide(params,f,seamStart);')
   .replace(/surface\(b,12,7,panel,.*?;/,'$& sealEnd(params,u);')};
}});
const {makeShip}=await import('../../src/view/ships.js');
hook.deregister();
console.log('injected classic hooks',injected);

const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function leaks(m,s){
 const mesh=m.userData.main,winch=s.frame==='winch',L=s.length,B=s.beam;
 const p=winch?loft(s):stations(s);
 const ray=new T.Raycaster(),miss=[0,0,0,0];
 const send=(i,pos,dir)=>{
  ray.ray.origin.set(...pos);ray.ray.direction.set(...dir).normalize();
  if(!ray.intersectObject(mesh).length)miss[i]++;
 };
 for(const f of [-1,1]){
  for(const u of [-.109,-.043,.013,.061,.097,.151]){
   const [x,y,z]=winch?p.section(u,f,1):[u*L,p.sheer(u),f*p.beam(u)*.907];
   send(0,[x-.063,y+.023,z-f*.64],[.098,.023,f]);
  }
  const [x,y,z]=winch?p.section(f*.5,1,0):[L*f*(f>0?.5-.68*({swift:.142,freight:.071,kite:.1}[s.frame]):-.5+.426*({freight:.073}[s.frame]||.044)),-.51,p.beam(f*.5)*.936];
  for(const h of [.13,.29,.43,.61]){
   const depth=(winch?p.draft:B*.372)*h,cut=winch?x*(1-.086*h*h):x-.015*L*h*f;
   send(f<0?1:2,[cut-f*1.2,y-depth-.031,z*.14],[f,.026,.004]);
  }
  const [end,base]=winch?p.section(f*.5,1,1):[L*f*(f>0?.5+.479*({swift:.142,freight:.071,kite:.1}[s.frame]):-.5+.574*({freight:.073}[s.frame]||.044)),p.sheer(f*.5)];
  for(const v of [.08,.14,.19])send(3,[end-.38*f,base+v-.031,.006],[f,.082,.007]);
 }
 const [station,dx,dz,rise]={
  kite:[-.374,.087,.315,.048],freight:[-.359,.103,.381,.054],
  swift:[-.299,.102,.339,.063],winch:[-.368,.091,.346,.059]
 }[s.frame];
 const center=winch?p.deck(station)[0]:L*(station-(s.frame==='freight'?.073:.044)*Math.max(0,(-station-.317)/.183)**2.348*.574);
 const roof=m.userData.helmSeat.eye[1]-1.63-.16;
 ray.far=.63;miss.push(0);
 if(s.frame==='freight'){
  // The chart room has two open doors and a continuous flat roof.
  for(const [end,f] of [[-28,-1],[-17,1]]){
   send(4,[end-f*.42,12,-1.42],[f,.009,0]);
   ray.ray.origin.y=11.17;
   assert.equal(ray.intersectObject(mesh).length,0,'clear doorway '+end);
  }
  for(const x of [-27.65,-22.5,-17.35])for(const z of [-2.4,2.4])
   send(4,[x,roof-.5,z],[.037,1,.024]);
 }else for(const f of [-1,1])for(const v of [-.77,-.59,.59,.77]){
  ray.ray.origin.set(center+f*(dx*L-.44),roof-rise*L*(.24*Math.abs(v)/1.127+.008)-.004,B*dz*v);
  ray.ray.direction.set(f,.009,0).normalize();
  if(!ray.intersectObject(mesh).length)miss[4]++;
 }
 miss.push(0);ray.far=1.6;
 for(const f of [-1,1])for(const u of [-.16,-.04,.073,.152]){
  const [x,y,z]=winch?p.section(u,f,0):[u*L,-.51,f*p.beam(u)*.936];
  send(5,[x-.1,y-.05,z-f*.65],[.15,.078,f]);
 }
 return miss;
}
for(const type of ['kite','freight','winch','swift'])test(type,()=>{
 const v=founderPreview(42,{lead:type,tune:0,parts:[],flag:2}).flagship;
 for(const lod of [0,1,2]){
  const m=makeShip(v,mat,lod);m.updateMatrixWorld(true);
  const misses=leaks(m,HULLS[type]);
  console.log(type,lod,m.userData.main.geometry.attributes.position.count/3,misses);
  assert.deepEqual(misses,[0,0,0,0,0,0]);
  const {eye,walk,shell}=m.userData.helmSeat;
  assert.deepEqual(m.userData.pilotEye,eye);
  const ray=new T.Raycaster();
  ray.ray.origin.fromArray(eye);
  for(const d of [0,Math.PI/2,-Math.PI/2]){
   ray.ray.direction.set(Math.cos(d),0,Math.sin(d));
   assert.ok(!ray.intersectObject(shell,true).length,'helm '+d);
  }
  const route=walk.route;
  ray.ray.direction.set(0,-1,0);
  for(let i=1;i<route.length;i++)for(let j=0;j<=8;j++){
   ray.ray.origin.fromArray(route[i-1]).lerp(new T.Vector3(...route[i]),j/8);
   const floor=ray.intersectObject(shell,true)[0]?.distance;
   assert.ok(Math.abs(floor-walk.eyeHeight)<.14,'floor '+[lod,i,j,floor]);
  }
  const [end,low,lane]=route[1],[front,top]=route[2],n=Math.ceil((top-low)/.205);
  for(let i=0;i<n;i++)for(const f of [-1,1]){
   ray.ray.origin.set(front+(end-front)*(i+.22)/n,top-walk.eyeHeight-(top-low)*(i+.5)/n-.116,lane);
   ray.ray.direction.set(0,0,f);
   const support=ray.intersectObject(shell,true)[0]?.distance;
   assert.ok(support<.62,'stringer '+[lod,i,f,support]);
  }
 }
});
test('other shared classic hulls retain deck edges at distance',()=>{
 for(const type of ADMIRALTY.filter(t=>!['kite','swift','freight'].includes(t))){
  const m=makeShip(vessel(type,1),mat,2),s=HULLS[type],p=stations(s);
  m.updateMatrixWorld(true);
  assert.ok(m.userData.pilotEye.every(Number.isFinite));
  for(const f of [-1,1])for(const u of [-.043,.061]){
   const ray=new T.Raycaster(new T.Vector3(u*s.length-.063,p.sheer(u)+.023,f*(p.beam(u)*.907-.64)),new T.Vector3(.098,.023,f).normalize(),0,2);
   assert.ok(ray.intersectObject(m.userData.main).length,type);
  }
 }
});
