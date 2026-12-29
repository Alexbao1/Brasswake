import * as T from 'three';
import {current,original,BeforeState,SeaState} from './fixture.mjs';
import {islands} from '../../../src/game/archipelago.js';
import {clearCrest,waterOrbit} from '../../../src/ui/seaCamera.js';

export const site={x:-57000,z:-77555},wind=-Math.PI/4;
export const distances=[0,60,150,320,650,1000];
export const poses={
 low:[119,-.055,Math.PI*.75],mid:[560,.61,Math.PI*.71],far:[1050,.91,Math.PI*.61],
 high:[220,1.21,Math.PI/6],deck:[16,.061,Math.PI*1.25]
};
export function update(s,t,storm=false,p=site,land=islands,harbor=false){
 s.windLoad=storm?1:0;
 s.update(t,wind,storm?1.84:.84,p.x,p.z,land,harbor);
 return s;
}
// Reproduce the helm's shift of up to (14 + speed in m/s) metres, plus
// 1.1 % of the orbit arm towards the eye. The water clock can stand
// still while the external camera advances by many display frames.
export function aim(mesh,s,focus,stamp=s.t){
 const ocean=Object.assign(Object.create(mesh.api.Ocean.prototype),{surface:s,
  travel:{owner:{},stamp,elapsed:s.motion,blur:0},bank:{depth:1,shape:{x:1}},
  u:{swell:{value:1.84},energy:{},rough:{},bedMap:{value:{}},onChart:{},inHarbor:{}},
  contact:{locate(){}}});
 return ocean.prepare(stamp,focus,wind,islands,false);
}
export function aimPoint(p,h,speed,angle,dist){
 const forward=dist<120?0:14+Math.min(speed,18),side=dist*.011;
 return {x:p.x+Math.cos(h)*forward+Math.cos(angle)*side,z:p.z+Math.sin(h)*forward+Math.sin(angle)*side};
}
export function view(s,name,angle=poses[name][2]){
 const [dist,pitch]=poses[name],center=new T.Vector3(...[s.origin[0],4,s.origin[1]]);
 const pose={center,yaw:angle,distance:dist,pitch,ocean:{surface:s}};
 if(name==='low'){
  Object.assign(pose,waterOrbit(210,-.72,64));
  clearCrest(pose,1,0);
 }
 if(name==='deck')center.y=9.7;
 const lens=new T.PerspectiveCamera(38,1.6,Math.min(3,Math.max(.12,dist*.002)),13000);
 const arm=pose.distance*Math.cos(pose.pitch);
 lens.position.set(center.x+Math.cos(angle)*arm,center.y+pose.distance*Math.sin(pose.pitch),center.z+Math.sin(angle)*arm);
 lens.lookAt(center);lens.updateMatrixWorld(true);
 return {lens,center};
}

// Invoke the actual camera-to-grid path. Skip only unrelated shore,
// wildlife and texture painting, isolating the wind-wave surface.
export function align(mesh,s,pose){
 const {lens,center}=pose,noop=()=>{};
 const u={time:{},center:{value:new T.Vector2()},patchOrigin:{value:new T.Vector2()},
  washSize:{},fastSea:{},currents:{value:new Float32Array(12)}};
 const ocean=Object.assign(Object.create(mesh.api.Ocean.prototype),{surface:s,watch:{},u,
  life:{update:noop},contact:{advance:noop},target:{width:mesh.fine?780:270},
  mesh:{geometry:mesh.geo},paintWash:noop});
 ocean.update(s.t,center,lens,[],[],false,false);
 return {x:u.center.value.x,z:u.center.value.y,count:Math.min(mesh.geo.drawRange.count,mesh.geo.index.count)};
}
export function model(version='fine'){
 const old=version==='before',fine=version!=='low';
 const api=old?original:current,State=old?BeforeState:SeaState;
 return {api,State,old,fine,geo:api.grid(old?284:fine)};
}

// Point location is independent of either triangulation. Search a spatial
// bin and solve the barycentric coordinates in the actual index buffer.
export function indexFaces(mesh,extent=1800){
 const pos=mesh.geo.attributes.position.array,ix=mesh.geo.index.array;
 const cells=new Map(),span=15;
 for(let k=0;k<ix.length;k+=3){
  const a=3*ix[k],b=3*ix[k+1],c=3*ix[k+2];
  const x0=Math.min(pos[a],pos[b],pos[c]),x1=Math.max(pos[a],pos[b],pos[c]);
  if(x0>extent||x1< -extent)continue;
  const z0=Math.min(pos[a+2],pos[b+2],pos[c+2]),z1=Math.max(pos[a+2],pos[b+2],pos[c+2]);
  if(z0>extent||z1< -extent)continue;
  for(let i=Math.floor(x0/span);i<=Math.floor(x1/span);i++){
   for(let j=Math.floor(z0/span);j<=Math.floor(z1/span);j++){
    const key=i*8192+j;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(k);
   }
  }
 }
 return function face(cx,cz,where){
  const X=Math.fround(where.x),Z=Math.fround(where.z);
  const key=Math.floor((cx-X)/span)*8192+Math.floor((cz-Z)/span);
  for(const k of cells.get(key)||[]){
   const a=ix[k]*3,b=ix[k+1]*3,c=ix[k+2]*3;
   const x=Math.fround(pos[a]+X),z=Math.fround(pos[a+2]+Z);
   const x1=Math.fround(pos[b]+X),z1=Math.fround(pos[b+2]+Z);
   const x2=Math.fround(pos[c]+X),z2=Math.fround(pos[c+2]+Z);
   const u=x1-x,v=z1-z,w=x2-x,r=z2-z,area=u*r-w*v;
   const p=((cx-x)*r-(cz-z)*w)/area,q=((cz-z)*u-(cx-x)*v)/area;
   if(p< -1e-6||q< -1e-6||p+q>1.000001)continue;
   return {k,cx,cz,ids:[ix[k],ix[k+1],ix[k+2]],weights:[1-p-q,p,q],
    at(s,out={}){
     const h=s.height(x,z),e=s.height(x1,z1)-h,f=s.height(x2,z2)-h;
     out.y=h+e*p+f*q;out.dx=(e*r-f*v)/area;out.dz=(f*u-e*w)/area;
     return out;
    }};
  }
  throw Error('outside fixture '+[cx,cz,where.x,where.z]);
 };
}
export function stats(){
 let xx=0,yy=0,xy=0,n=0,sx=0,sy=0,peak=0;
 const errors=[];
 return {
  add(a,b){n++;xx+=a*a;yy+=b*b;xy+=a*b;sx+=a;sy+=b;
   const e=Math.abs(a-b);peak=Math.max(peak,e);errors.push(e)},
  get(){
   const corr=(xy-sx*sy/n)/Math.sqrt((xx-sx*sx/n)*(yy-sy*sy/n));
   return {rmsA:Math.sqrt(xx/n),rmsB:Math.sqrt(yy/n),corr:Number.isFinite(corr)?corr:null,
    rmse:Math.sqrt(Math.max(0,(xx+yy-2*xy)/n)),p95:errors.sort((a,b)=>a-b)[Math.floor(n*.95)],max:peak};
  }
 };
}
export function profile(mesh,locate,kind,storm,steps=45){
 const s=update(new mesh.State(),750,storm);
 const origin=align(mesh,s,view(s,kind)),probe={};
 const rows=distances.map(d=>{
  const spots=[];
  for(let i=0;i<(d===0?1:12);i++){
   const h=i*Math.PI/6+.157;
   spots.push(locate(site.x+d*Math.cos(h),site.z+d*Math.sin(h),origin));
  }
  return {d,spots,height:stats(),slope:stats()};
 });
 for(let j=0;j<steps;j++){
  update(s,750+j*.45,storm);
  for(const row of rows)for(const p of row.spots){
   const {cx:x,cz:z}=p;
   p.at(s,probe);
   row.height.add(s.height(x,z),probe.y);
   row.slope.add((s.height(x+.05,z)-s.height(x-.05,z))/.1,probe.dx);
   row.slope.add((s.height(x,z+.05)-s.height(x,z-.05))/.1,probe.dz);
  }
 }
 return rows.map(r=>({m:r.d,height:r.height.get(),slope:r.slope.get()}));
}
