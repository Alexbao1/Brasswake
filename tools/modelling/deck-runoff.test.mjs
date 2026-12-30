import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SeaState} from '../../src/view/seaState.js';
import {WeatherBank} from '../../src/view/weatherBank.js';
import {craftMaterial,noiseTexture} from '../../src/view/forge.js';
import {makeShip} from '../../src/view/ships.js';
import {HULLS} from '../../src/game/hulls.js';
import {fronts,movingFront,seaWind} from '../../src/game/weather.js';
import {founderPreview} from '../../src/game/founder.js';
import {updateDeckWash,updateWetDeck,wetUniform} from '../../src/view/wetDeck.js';

const noise=noiseTexture();
test('real patina data, colour channels and mip maps',()=>{
 assert.equal(noise.format,T.RGBAFormat);
 assert.equal(noise.type,T.UnsignedByteType);
 assert.equal(noise.wrapS,T.RepeatWrapping);
 assert.equal(noise.minFilter,T.LinearMipmapLinearFilter);
 const {data,width}=noise.image;
 assert.equal(width,512);
 const sd=[0,1,2,3].map(c=>{
  let x=0,xx=0;
  for(let i=c;i<data.length;i+=4){x+=data[i]/255;xx+=(data[i]/255)**2}
  return Math.sqrt(xx/(width*width)-(x/(width*width))**2);
 });
 console.log('RGBA deviation',sd);
 assert.ok(sd[2]>.15&&sd[2]>sd[0]);
});
function fixture(){
 const material=craftMaterial(null,null);
 const v=founderPreview(32,{lead:'freight',tune:0,parts:[],flag:2}).flagship;
 const model=makeShip(v,material,0),s=HULLS.freight;
 const ship={model,v,s,x:0,z:0,h:.38,length:s.length,beam:s.beam,speed:8};
 const bank=new WeatherBank(new T.Scene(),{night:{value:0}});
 const surface={t:0,height:()=>0,rough:1};
 const view={noise,ships:new Map([[1,ship]]),material,quality:2,hoistVoyage:{fleet:[{id:1}]},ocean:{bank,surface}};
 const shader={...T.ShaderLib.standard,uniforms:{}};
 // Only the ornament canvas is absent in Node.
 const canvas=globalThis.OffscreenCanvas,path=globalThis.Path2D;
 globalThis.Path2D=class {};
 globalThis.OffscreenCanvas=class {getContext(){return new Proxy({},{get:()=>()=>{}})}};
 try{model.userData.main.material.onBeforeCompile(shader)}
 finally{globalThis.OffscreenCanvas=canvas;globalThis.Path2D=path}
 const tick=(dt,rain=1)=>{
  surface.t+=dt;
  updateWetDeck(material,rain,surface.t,dt);
  updateDeckWash(view,dt);
  return model.getObjectByName('Scupper wash');
 };
 return {model,surface,ship,view,tick,shader};
}
function checkLip(mesh,model){
 model.updateMatrixWorld(true);
 const {position,color,parcel}=mesh.geometry.attributes;
 const main=model.userData.main;
 const ray=new T.Raycaster(),dir=new T.Vector3(0,-1,0).applyQuaternion(model.quaternion);
 let count=0,max=0;
 for(let i=0;i<mesh.geometry.drawRange.count/684;i++){
  const first=i*342;
  for(let j=0;j<18;j++){
   const k=first+j;
   if(j<9)assert.equal(color.getW(k),0);
   assert.ok(parcel.getY(k)<0);
   const start=new T.Vector3().fromBufferAttribute(position,k).applyMatrix4(model.matrixWorld);
   ray.set(start.addScaledVector(dir,-.12),dir);ray.far=.21;
   const hits=ray.intersectObject(main,false);
   const error=Math.min(...hits.map(h=>Math.abs(h.distance-.12)));
   max=Math.max(max,error);
   count++;
  }
 }
 console.log('lip rays',count,max);
 assert.ok(count>0&&max<.04);
}
function sample(mesh,model,sea){
 const {position:p,color}=mesh.geometry.attributes;
 const count=mesh.geometry.drawRange.count/(228*3);
 const widths=[0,0],wide=[0,0],v=new T.Vector3();
 model.updateMatrixWorld(true);
 const point=i=>v.fromBufferAttribute(p,i).applyMatrix4(model.matrixWorld);
 for(let i=0;i<count;i++){
  const a=i*342;
  const side=p.getZ(a)>0?1:0;
  const span=p.getX(a+24)-p.getX(a+20);
  widths[side]+=span;
  if(span>.55)wide[side]++;
  assert.ok(wide[side]<=3);
  assert.ok(mesh.geometry.attributes.parcel.getW(a+127)<0);
  const bottom=point(a+121).clone();
  assert.ok(Math.abs(bottom.y-sea.height(bottom.x,bottom.z))<.24);
  assert.ok(point(a+22).y>bottom.y);
  assert.ok(color.getW(a+22)>0);
 }
 return widths;
}
test('real rig, opposite heels, fresh rain, surge, pause, interrupted voyage',()=>{
 const {model,ship,view,tick,surface,shader}=fixture();
 model.rotation.set(.12,-ship.h,0,'YXZ');
 assert.equal(tick(1,0),undefined);
 const mesh=tick(15);
 assert.ok(mesh.material.forceSinglePass);
 const stream={...T.ShaderLib.basic,uniforms:{}};
 mesh.material.onBeforeCompile(stream);
 assert.match(stream.fragmentShader,/float veil=/);
 assert.match(stream.fragmentShader,/smoothstep\(-\.48,-\.16,fall/);
 assert.match(stream.vertexShader,/vParcel=parcel/);
 assert.equal(stream.uniforms.waterFibre.value,view.noise);
 const rain=sample(mesh,model,surface);
 assert.ok(rain[1]>rain[0]&&rain[1]<1.5);
 surface.height=x=>x>22?5:0;
 tick(.02);surface.height=()=>0;
 const peak=sample(tick(1.69),model,surface);
 checkLip(mesh,model);
 const {position:pos,color}=mesh.geometry.attributes;
 let sprays=0,fans=0;
 for(let i=0;i<mesh.geometry.drawRange.count/684;i++){
  const a=i*342,width=pos.getX(a+24)-pos.getX(a+20);
  if(width<2)continue;
  const lower=pos.getX(a+123)-pos.getX(a+119);
  assert.ok(lower>width);
  for(let j=12;j<40;j++){
   const v=a+126+3*j;
   if(color.getW(v)>.25&&pos.getY(v+2)>pos.getY(a+121)+.65)sprays++;
  }
  fans++;
 }
 console.log({sprays,fans});
 assert.ok(fans>=2&&sprays>8);
 assert.ok(peak[1]>2*rain[1]&&peak[1]>peak[0]);
 const snapshot=mesh.geometry.attributes.position.array.slice();
 assert.equal(mesh,tick(0));
 assert.deepEqual(mesh.geometry.attributes.position.array,snapshot);
 model.rotation.x=-.12;
 const reverse=sample(tick(.01),model,surface);
 assert.ok(reverse[0]>reverse[1]);
 console.log({rain,peak,reverse,triangles:mesh.geometry.index.count/3});
 assert.match(shader.fragmentShader,/filmCover\*=exposed/);
 assert.match(view.ocean.bank.rain.material.vertexShader,/roomCover\(\(rainHull/);
 for(const tool of model.userData.helmSeat.walk.tools){
  if(!['chart','log','glass','book'].includes(tool.key))continue;
  const p=new T.Vector3(...tool.point).applyMatrix4(model.matrixWorld).applyMatrix4(shader.uniforms.rainHull.value);
  const roof=shader.uniforms.rainRoom.value.y;
  const margin=tool.key==='book'?Math.min(p.x+20.79,-15.77-p.x,1.61-Math.abs(p.z-2.22),p.y-roof+.12,roof+2.5-p.y)
   :Math.min(p.x+28,-17-p.x,4.23-Math.abs(p.z),p.y-8.95,roof-.2-p.y);
  if(tool.key==='glass'){
   assert.ok(tool.bench&&tool.pivot&&p.x>0);
   assert.ok(margin<-.06&&-15.77-p.x<-.06,'instrument outside both rain shelters');
  }else assert.ok(margin>.24,tool.key);
  assert.ok(p.distanceTo(new T.Vector3(...tool.point))<.001);
 }
 tick(6,0);assert.ok(!mesh.visible&&wetUniform(view.material).value.x>.3);
 tick(320,0);assert.equal(wetUniform(view.material).value.x,0);
 tick(10);assert.ok(mesh.visible);
 view.quality=0;tick(.01);assert.ok(!mesh.visible);
 view.quality=2;tick(.01);assert.ok(mesh.visible);
 view.ocean.bank.reducedMotion=true;tick(.1);assert.ok(!mesh.visible);
 view.ocean.bank.reducedMotion=false;tick(.01);
 view.hoistVoyage.fleet[0].id=4;tick(0);
 assert.ok(!mesh.visible);assert.equal(shader.uniforms.rainRoom.value.x,0);
});
test('fixed crest and drift are independent of render cadence',()=>{
 const widths=[];
 for(const hz of [20,60]){
  const {model,ship,tick,surface,shader}=fixture();
  model.rotation.set(.08,-ship.h,.015,'YXZ');
  tick(8);
  surface.height=x=>x>22?5:0;
  tick(.01);
  surface.height=()=>0;
  let mesh;
  for(let i=0;i<hz*1.5;i++)mesh=tick(1/hz);
  widths.push(sample(mesh,model,surface));
  assert.ok(shader.uniforms.rainRoom.value.w>.6);
  tick(32,0);
  assert.ok(shader.uniforms.rainRoom.value.w<.001);
 }
 for(let i=0;i<2;i++)assert.ok(Math.abs(widths[0][i]-widths[1][i])<.001);
});
test('front 11, day one, moving sea and real hull',()=>{
 const {model,ship,view,shader}=fixture();
 const sea=view.ocean.surface=new SeaState(),origin=movingFront(fronts[11],1,780);
 sea.windLoad=1;
 let high=0,shown=0,ms=0,max=0,err=0;
 const point=new T.Vector3();
 for(let i=0;i<570;i++){
  const t=764+i/24,wind=seaWind(1,t,1);
  ship.h=1.777;ship.speed=7.15;ship.canvas=.67;view.wind=wind;
  ship.x=origin.x+ship.speed*(t-780)*Math.cos(ship.h);ship.z=origin.z+ship.speed*(t-780)*Math.sin(ship.h);
  sea.update(t,wind,1.84,ship.x,ship.z);
  const ride=sea.hull({},ship,ship.length,ship.beam,true);
  model.position.set(ship.x,ride.y,ship.z);
  model.rotation.set(ride.roll,-ship.h,ride.pitch,'YXZ');
  updateWetDeck(view.material,1,t,1/24);
  const start=performance.now();
  updateDeckWash(view,1/24);
  ms+=performance.now()-start;
  const mesh=model.getObjectByName('Scupper wash');
  if([408,420,565].includes(i))assert.ok(mesh?.visible,`missing probe ${i}`);
  if(mesh?.visible){
   shown++;max=Math.max(max,mesh.geometry.drawRange.count/3);
   if(i===565)checkLip(mesh,model);
   if(i===408||i===420){
    console.log(i,sample(mesh,model,sea));
    const yaw=ship.h-2.25,pitch=.335,dist=68;
    const lens=new T.PerspectiveCamera(38,2504/1360,.18,15000);
    const centre=new T.Vector3(ship.x-5*Math.cos(ship.h),6,ship.z-5*Math.sin(ship.h));
    lens.position.set(dist*Math.cos(yaw)*Math.cos(pitch),dist*Math.sin(pitch),dist*Math.sin(yaw)*Math.cos(pitch)).add(centre);
    lens.lookAt(centre);lens.updateMatrixWorld();
    const pos=mesh.geometry.attributes.position;
    const pixel=j=>point.fromBufferAttribute(pos,j).applyMatrix4(model.matrixWorld).project(lens).x*1252;
    // Day-one front 11 with integrated storm swell. Values in pixels
    // are inlet width, landing width and centre displacement.
    const expected=i===408?[[67.306,102.354,58.721],[58.941,100.149,52.271]]:[[49.284,70.371,52.874]];
    let seen=0;
    for(let j=0;j<mesh.geometry.drawRange.count/684;j++){
     const b=j*342;
     if(pos.getZ(b)>0||pos.getX(b+24)-pos.getX(b+20)<1.45)continue;
     const inlet=Math.abs(pixel(b+24)-pixel(b+20)),end=Math.abs(pixel(b+123)-pixel(b+119));
     const offset=Math.abs(pixel(b+121)-pixel(b+22));
     console.log('stern px',i,inlet,end,offset);
     const ref=expected[seen++];
     assert.ok(ref&&[inlet,end,offset].every((x,k)=>Math.abs(x-ref[k])<.05));
     assert.ok(end>inlet&&offset>inlet*.3);
    }
    assert.equal(seen,i===408?2:1);
   }
   const count=mesh.geometry.drawRange.count/684;
   for(let j=0;j<count;j++){
    point.fromBufferAttribute(mesh.geometry.attributes.position,j*342+121).applyQuaternion(model.quaternion).add(model.position);
    err=Math.max(err,Math.abs(point.y+.09-sea.height(point.x,point.z)));
   }
  }
  high=Math.max(high,shader.uniforms.washFront.value.w);
 }
 console.log({shown,high,msPerFrame:ms/570,max,err});
 assert.ok(err<.16);
 assert.ok(shown>400&&max<=1824&&high>0);
});
