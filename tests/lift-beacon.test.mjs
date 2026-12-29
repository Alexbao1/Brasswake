import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,PerspectiveCamera,Raycaster,Scene,ShaderMaterial,Vector3} from 'three';
import {D,dist,direction,xy} from '../src/math.js';
import {watchSky} from '../src/game/almanac.js';
import {weatherField} from '../src/game/weather.js';
import {berths,islands} from '../src/game/archipelago.js';
import {headmarks,shorePoint} from '../src/game/world/cliffRelief.js';
import {liftBeaconVisible,liftLanterns,liftLightGain,visibleMark} from '../src/game/world/story.js';
import {noticeCoast} from '../src/game/coastJournal.js';
import {cruisePorcelain} from '../src/view/porcelain.js';
import {WeatherBank} from '../src/view/weatherBank.js';

const lift=headmarks.find(m=>m.id==='lift');
// Rounded seconds and metres from meal-approach.json, at the entry to
// the 135° ± 1° window. These are sightlines, not simulated helm orders.
const crossings=[
 [8326.8,4620],[9437.9,4821],[3653.5,1705],[3753.4,1701],
 [3767.1,1702],[3752.7,1700],[3752.7,1700],[3758.3,1700],
 [8204.8,2101],[8486.8,2404],[8465.8,2391],[4150.5,1703]
];
function lookout(day,time,p){
 const ship={...p,h:direction(p,lift)},n={day,time,underway:true,fleet:[ship]};
 const c={day,cruise:n,log:[]},field=weatherField(c);
 return {c,ship,view:{bearing:ship.h,weather:field.zone?.kind,cloud:field.bank}};
}
function at(day){
 const [time,gap]=crossings[day-1];
 return lookout(day,time,xy(lift,gap,0,(316-90)*D));
}

test('西口十二次东南视角 · 暮色能认双灯，灯光不会把近梯和白痕写进见闻',()=>{
 const beams=[],ladders=[],chalk=[];
 for(let day=1;day<=12;day++){
  const {c,view}=at(day),n=c.cruise,copy=structuredClone(n);
  if(liftBeaconVisible(c,view))beams.push(day);
  if(visibleMark(c,'cut',view))ladders.push(day);
  if(visibleMark(c,'rim',view))chalk.push(day);
  assert.deepEqual(n,copy);
  if(day===1||day>=9){
   assert.equal(noticeCoast(c,view),null);
   assert.ok(!n.coastNotes&&!n.coastBook&&!n.survey&&!c.log.length);
  }
 }
 assert.deepEqual(beams,[1,4,5,6,7,8,9,10,11,12]);
 assert.deepEqual(ladders,[3]);
 assert.deepEqual(chalk,[2,3,4,5,6,7,8]);
});

test('只见一灯、背航、越界、雾中、隔有雨墙或遮蔽物都不能认作灯对',()=>{
 const {c,view,ship}=at(12);
 assert.ok(liftBeaconVisible(c,view));
 assert.ok(!liftBeaconVisible(c,{...view,bearing:ship.h+Math.PI}));
 assert.ok(!liftBeaconVisible(c,{...view,tilt:-1.23}));
 assert.ok(!liftBeaconVisible(c,{...view,inFrame:p=>p.x<lift.x}));
 assert.ok(!liftBeaconVisible(c,{...view,halfWidth:.05*D}));
 for(const weather of ['mist','squall','fog','wind'])assert.ok(!liftBeaconVisible(c,weather));
 for(const p of [shorePoint(lift,0,-550),shorePoint(lift,0,5501),shorePoint(lift,2100,300)])
  assert.ok(!liftBeaconVisible(lookout(12,4150.5,p).c));
 const {target}=liftLanterns[0];
 islands.push({x:(ship.x+target.x)*.5,z:(ship.z+target.z)*.5,r:7});
 try{assert.ok(!liftBeaconVisible(c,view))}finally{islands.pop()}
 assert.ok(liftBeaconVisible(c,view));
 const rain=lookout(1,4150,xy(lift,4600,0,198*D));
 assert.equal(rain.view.cloud.kind,'wind');
 assert.ok(rain.view.cloud.range>0&&!rain.view.weather);
 assert.ok(liftLightGain(rain.ship,-7*D,'')>.9);
 assert.equal(liftLightGain(rain.ship,-7*D,'',rain.view.cloud),0);
 assert.ok(!liftBeaconVisible(rain.c),'even without a bridge report, the crossing front is present');
});

test('黎明灯芯渐暗，远端淡出；读灯无需认过灯塔或更改当前故事进度',()=>{
 const p=shorePoint(lift,0,1800);
 const ramp=[-8,4,5,7,9,18].map(a=>liftLightGain(p,a*D,'fair'));
 assert.ok(ramp[0]===1&&ramp[1]===1&&ramp[2]>ramp[3]&&ramp[3]>0&&ramp[4]===0&&ramp[5]===0);
 const gain=m=>liftLightGain(shorePoint(lift,0,m),-8*D,'fair');
 assert.ok(gain(4600)>gain(5000)&&gain(5000)>gain(5200)&&gain(5200)>0&&gain(5500)===0);
 const {c,view}=at(4);
 assert.ok(liftBeaconVisible(c,view));
 assert.equal(noticeCoast(c,view)?.key,'rim');
 assert.equal(noticeCoast(c,view),null);
 assert.deepEqual(c.cruise.coastBook,{rim:true,last:'rim'});
});

test('两盏玻璃灯都在视线内，天光和雨墙控制亮度，退远释放独立材质',()=>{
 const scene=new Scene(),root=cruisePorcelain(),sky=new Object3D();
 const u={sunDir:{value:new Vector3()},lunar:{value:0},night:{value:0}};
 sky.material=new ShaderMaterial({uniforms:u});
 const bank=new WeatherBank(scene,u);
 scene.add(root,sky);
 const camera=new PerspectiveCamera(67,16/9,.13,15000),ray=new Raycaster();
 const renderer={getCurrentViewport:v=>v.set(0,0,960,540)};
 function frame({ship,c,view},mode='fair'){
  root.userData.visibility(ship,mode,0);
  root.updateMatrixWorld(true);
  const work=root.getObjectByName('Headmark lift'),lamps=work.getObjectByName('West lift · twin lanterns');
  assert.ok(work.visible&&lamps.material.depthTest&&!lamps.material.depthWrite);
  camera.position.set(ship.x,13,ship.z);
  camera.lookAt(lift.x,13,lift.z);camera.updateMatrixWorld(true);
  const sun=watchSky(c.cruise.time,ship);
  u.lunar.value=+sun.night;u.sunDir.value.y=Math.sin(sun.altitude);
  bank.read(view.cloud,mode);
  lamps.onBeforeRender(renderer,scene,camera);
  const {gain,pixels}=lamps.material.uniforms;
  assert.equal(pixels.value,540);
  return {work,lamps,gain:gain.value};
 }
 for(let day=1;day<=12;day++){
  const here=at(day),{work,lamps,gain}=frame(here);
  assert.equal(gain>=.22,liftBeaconVisible(here.c,here.view));
  const surfaces=[],pixels=[];
  root.traverseVisible(o=>{if(o.isMesh)surfaces.push(o)});
  for(const [i,site] of liftLanterns.entries()){
   const aim=lamps.localToWorld(new Vector3().fromBufferAttribute(lamps.geometry.attributes.position,i*4));
   assert.ok(dist(aim,site.target)<.001&&aim.y===site.height);
   const ndc=aim.clone().project(camera);
   assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1);
   pixels.push(ndc.x*480);
   const length=aim.distanceTo(camera.position);
   ray.set(camera.position,aim.sub(camera.position).normalize());
   const hit=ray.intersectObjects(surfaces,false)[0];
   assert.ok(hit?.object===work);
   assert.ok(length-hit.distance>1.64&&length-hit.distance<1.93,'ray must hit the solid glass');
  }
  assert.ok(Math.abs(pixels[1]-pixels[0])>5);
 }
 const rain=lookout(1,4150,xy(lift,4600,0,198*D));
 assert.equal(frame(rain).gain,0);
 assert.equal(frame(at(12),'mist').gain,0);
 const {lamps,gain}=frame(lookout(12,4150.5,shorePoint(lift,0,5200)));
 assert.ok(gain>.22);
 let disposed=0;
 for(const resource of [lamps.geometry,lamps.material])resource.addEventListener('dispose',()=>disposed++);
 root.userData.visibility(berths[0],'mist',0);
 assert.equal(disposed,2);
 assert.equal(root.getObjectByName('Headmark lift'),undefined);
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
});
