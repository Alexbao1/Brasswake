import {drake} from './drake.js';
import {treasury} from './treasury.js';
import {foundry} from './foundry.js';
import {arcadia} from './arcadia.js';
import {skiff} from './pinnace.js';
import {quicksilver} from './quicksilver.js';
import {abbey} from './abbey.js';
import {palace} from './keep.js';
import {launchMaterial} from './weathering.js';
import {wetMaterial} from './wetDeck.js';
import {mountHeirlooms} from './heirlooms.js';
import {nephrite} from './nephrite.js';
import {gemini} from './gemini.js';
import {horloge} from './horloge.js';
import {heliotrope} from './heliotrope.js';
import {borealis} from './borealis.js';
import {heather} from './heather.js';
import {merlin} from './merlin.js';
import {stingray} from './stingray.js';
import {flettnerShip} from './flettner.js';
import {loomShip} from './loom.js';
import {phoenix} from './phoenix.js';
import {equinox} from './orangery.js';
import {apiaryShip} from './hive.js';
import {volute} from './coil.js';
import {bathyal} from './bell.js';
import {sculler} from './crab.js';
import {pelagic} from './pelagic.js';
import {pyre} from './pyre.js';
import {aviary} from './aviary.js';
import {salvageShip} from './salvage.js';
import * as T from 'three';
import { inlay, FOLIO } from './inlay.js';
import { lineShip } from './admiralty.js';
import { cetacean } from './cetacean.js';
import { frameOf } from '../game/structure.js';
import {HULLS,PAINTS} from '../game/hulls.js';
import {installEyes} from './rigEyes.js';
import {originOf,yardFlag} from './shipOrigins.js';
export function makeShip(vessel,basis,lod=0){
 if(vessel.faction==null&&vessel.s?.faction)vessel={...vessel,faction:originOf(vessel)};
 const material=wetMaterial(basis,launchMaterial(basis,vessel,HULLS[vessel.type]));
 const model=build(vessel,material,lod);
 if(vessel.relics?.length)mountHeirlooms(model,vessel,HULLS[vessel.type],material,lod);
 if(model.userData.working)for(const flag of model.userData.flags)flag.plain=true;
 const crest=model.userData.flags.reduce((a,b)=>!a||a.wide*a.len<b.wide*b.len?b:a,null);
 if(crest&&vessel.keel){
  const j=vessel.keel.flag;
  crest.cut=j;crest.fork=j===0||j===2;
  // The founding pennant matches its signed paint swatch. Smaller signal
  // flags retain the identifying colours of the original class.
  if(vessel.drivetrain==='sail'){
   crest.c=PAINTS[vessel.paint]?.flag??crest.c;
   crest.wide*=1.48;crest.len*=1.067;
  }
  crest.len*=[1,.866,1.259,.723][j];crest.wide*=[1,1.229,.742,1.213][j];
  if(!vessel.skin)crest.emblem=[FOLIO.ginkgo,FOLIO.lily,FOLIO.storm,FOLIO.wings,FOLIO.bouquet,FOLIO.sun,FOLIO.wave,FOLIO.wreath][vessel.keel.yard];
 }
 yardFlag(vessel,crest);
 installEyes(model,HULLS[vessel.type]);
 return model;
}
function build(vessel,material,lod){
 const v={...vessel,frame:HULLS[vessel.type].frame};
 if(v.frame==='furnace')return drake(v,material,lod);
 if(v.frame==='mint')return treasury(v,material,lod);
 if(v.frame==='forge')return foundry(v,material,lod);
 if(v.frame==='ark')return arcadia(v,material,lod);
 if(v.frame==='mirror')return quicksilver(v,material,lod);
 if(v.frame==='skiff')return skiff(v,material,lod);
 if(v.frame==='abbey')return abbey(v,material,lod);
 if(v.frame==='citadel')return palace(v,material,lod);
 if(v.frame==='fog')return nephrite(v,material,lod);
 if(v.frame==='gyro')return gemini(v,material,lod);
 if(v.frame==='clock')return horloge(v,material,lod);
 if(v.frame==='prism')return heliotrope(v,material,lod);
 if(v.frame==='auger')return borealis(v,material,lod);
 if(v.frame==='bastion')return heather(v,material,lod);
 if(v.frame==='lance')return merlin(v,material,lod);
 if(v.frame==='manta')return stingray(v,material,lod);
 if(v.frame==='cyclone')return flettnerShip(v,material,lod);
 if(v.frame==='weaver')return loomShip(v,material,lod);
 if(v.frame==='revel')return phoenix(v,material,lod);
 if(v.frame==='garden')return equinox(v,material,lod);
 if(v.frame==='hive')return apiaryShip(v,material,lod);
 if(v.frame==='nautilus')return volute(v,material,lod);
 if(v.frame==='diver')return bathyal(v,material,lod);
 if(v.frame==='crab')return sculler(v,material,lod);
 if(v.frame==='ray'||v.frame==='choir')return pelagic(v,material,lod);
 if(['organ','mortar','layer','raft'].includes(v.frame))return pyre(v,material,lod);
 if(['osprey','gull','lantern','roost'].includes(v.frame))return aviary(v,material,lod);
 if(['winch','dock','dredge','tug'].includes(v.frame))return salvageShip(v,material,lod);
 if(frameOf(v.frame)==='classic')return lineShip(v,material,lod);
 if(v.frame==='dawn'||v.frame==='leviathan')return cetacean(v,material,lod);
 throw new Error('没有登记舰体 '+v.frame);
}

export {updateFlag} from './underway.js';
// Three fixed grids across the fleet. Only CPU topology is shared. Separate
// attributes keep GPU uploads and disposal local to each moving flag.
function flagGrid(n,m){
 const ix=[],uv=[];
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  uv.push(i/n,j/m);
  const a=i*(m+1)+j;
  if(i<n&&j<m)ix.push(a,a+1,a+m+2,a,a+m+2,a+m+1);
 }
 return {n,m,index:new Uint16Array(ix),uv:new Float32Array(uv)};
}
const flagGrids=[flagGrid(32,4),flagGrid(17,4),flagGrid(9,2)];
export function flagGeometry(level=0){
 const {n,m,index,uv}=flagGrids[level===2?2:level?1:0];
 const geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3).setUsage(T.DynamicDrawUsage));
 geom.setIndex(new T.BufferAttribute(index,1));
 geom.setAttribute('uv',new T.BufferAttribute(uv,2));
 return {geom,n,m};
}
export function makeFlag(flag,level=0){
 const {geom,n,m}=flagGeometry(level);
 const col=Array.isArray(flag.c)?new T.Color().fromArray(flag.c):new T.Color(flag.c);
 const glyph=(flag.emblem||FOLIO.ginkgo)-1;
 const mat=new T.ShaderMaterial({
  uniforms:{homespun:{value:flag.plain?1:0},silk:{value:col},crest:{value:inlay()},shift:{value:new T.Vector2(glyph%4,Math.floor(glyph/4))}},
  vertexShader:`varying vec2 local; varying float fold;
  void main(){
   local=uv;fold=.82+.26*sin(uv.x*27.+position.y*1.811);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec2 local;varying float fold;uniform vec3 silk;uniform float homespun;uniform vec2 shift;uniform sampler2D crest;
  void main(){
   vec2 p=local;
   float edge=smoothstep(.432,.493,abs(p.y-.5));
   float band=1.-smoothstep(.009,.018,abs(p.x-.084));
   vec2 uv=clamp(vec2((p.x-.14)*3.599,p.y),.013,.987);
   float g=texture2D(crest,(uv+shift)*.25).r;
   vec3 c=mix(silk,vec3(1.,.629,.24),clamp(edge+band+g,0.,1.));
   if(homespun>.5)c=mix(silk,vec3(.65,.47,.27),band*.65);
   gl_FragColor=vec4(c*fold*(homespun>.5?1.09:1.43),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
  side:T.DoubleSide});
 const mesh=new T.Mesh(geom,mat);mesh.userData={n,m};
 mesh.position.set(...flag.p);mesh.frustumCulled=false;return mesh;
}
