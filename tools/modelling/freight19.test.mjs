import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {registerHooks} from 'node:module';
import {founderPreview} from '../../src/game/founder.js';
const hook=registerHooks({load(url,ctx,next){
 const res=next(url,ctx);
 if(process.env.BW_CARD!=='HOLD'||!url.endsWith('/view/lineRig.js'))return res;
 const src=res.source.toString();
 if(src.includes('k.freightRoof'))return res;
 return {...res,source:src.replace(/const roof=k.C.working\?(doghouse\(k,-\.359.*?);/,'const roof=k.freightRoof??(k.C.working?$1);')
  .replace(/(spareStores\(k,-\.211.*?;\s*spareStores\(k,-\.211.*?;)/,'if(!k.freightRoof){$1}')};
}});
const {makeShip}=await import('../../src/view/ships.js');
hook.deregister();
const {updateMachines}=await import('../../src/view/sculpt.js');
const {HULLS}=await import('../../src/game/hulls.js');
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const vessel=founderPreview(42,{lead:'freight',tune:0,parts:[],flag:2}).flagship;
const vec=(...p)=>new T.Vector3(...p);
for(const lod of [0,1,2])test('freight '+lod,()=>{
 const m=makeShip(vessel,mat,lod);m.updateMatrixWorld(true);
 const {walk:w,shell}=m.userData.helmSeat;
 const s=HULLS.freight;
 const ship={model:m,v:{...vessel,x:0,z:0,h:0,speed:6,canvas:1},s,length:s.length,beam:s.beam};
 const bins=new Map(),hit=vec();
 for(const wind of [0,-1.57,1.57]){
 if(wind)for(let i=0;i<32;i++)updateMachines(ship,i*.1,.1,wind,9);
 m.updateMatrixWorld(true);
 for(const dir of [vec(1,0,0),vec(0,0,1),vec(0,0,-1)]){
  const sight=new T.Raycaster(vec(...m.userData.helmSeat.eye),dir);
  assert.equal(sight.intersectObject(m,true).length,0);
 }
 m.traverse(o=>{
  if(!o.isMesh||wind&&(o===m.userData.main||o===shell))return;
  const p=o.geometry.attributes.position;
  const point=i=>vec().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
  for(let i=0;i<p.count;i+=3){
   const tri=[point(i),point(i+1),point(i+2)];
   const box=new T.Box3().setFromPoints(tri);
   if(box.max.y<6||box.min.y>15)continue;
   for(let x=Math.floor(box.min.x);x<=box.max.x;x++)for(let z=Math.floor(box.min.z);z<=box.max.z;z++){
    const key=x*100+z;
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(tri);
   }
  }
 });
 }
 const missing=[],blocked=[];
 const reach=new Set([0]),seen=new Set(),spots={};let samples=0;
 const floor=(s,x)=>s.y0+(s.y1-s.y0)*(x-s.x0)/(s.x1-s.x0);
 for(const i of reach){
  const a=w.zones[i];
  for(const [j,d] of w.zones.entries()){
   const x=Math.max(a.x0,d.x0),z=Math.max(a.z0,d.z0);
   const x1=Math.min(a.x1,d.x1),z1=Math.min(a.z1,d.z1);
   if(x<=x1+1e-6&&z<=z1+1e-6&&Math.max(z1-z,x1-x)>.09&&Math.abs(floor(a,x)-floor(d,x))<=.26)reach.add(j);
  }
 }
 assert.equal(reach.size,w.zones.length);
 const targets=w.tools.map(t=>({...t,p:vec(...t.point)}));
 for(const [i,s] of w.zones.entries()){
  const nx=Math.ceil((s.x1-s.x0)/.12),nz=Math.ceil((s.z1-s.z0)/.12);
  let miss=0,block=0;
  for(let a=0;a<=nx;a++)for(let c=0;c<=nz;c++){
   const x=s.x0+(s.x1-s.x0)*a/nx,z=s.z0+(s.z1-s.z0)*c/nz,y=s.y0+(s.y1-s.y0)*a/nx;
   const ray=new T.Ray(vec(x,y+1.84,z),vec(0,-1,0));
   samples++;
   const eye=vec(x,y+w.eyeHeight,z);
   for(const t of targets){
    const dist=t.p.distanceTo(eye);
    if(seen.has(t.key)||dist>t.range)continue;
    const look=new T.Ray(eye,t.p.clone().sub(eye).normalize());
    let near=Infinity;
    for(let u=Math.floor(Math.min(x,t.p.x));u<=Math.max(x,t.p.x);u++)for(let v=Math.floor(Math.min(z,t.p.z));v<=Math.max(z,t.p.z);v++){
     for(const tri of bins.get(u*100+v)||[])if(look.intersectTriangle(...tri,false,hit))near=Math.min(near,eye.distanceTo(hit));
    }
    if(Math.abs(dist-near)<(['bell','lamp'].includes(t.key)?.2:.115)){seen.add(t.key);spots[t.key]=[x,z].map(n=>+n.toFixed(2))}
   }
   let high=-100;
   for(const tri of bins.get(Math.floor(x)*100+Math.floor(z))||[]){
    if(ray.intersectTriangle(...tri,false,hit))high=Math.max(high,hit.y-y);
   }
   if(high<-.14&&!miss++)missing.push([i,x,z,high].map(n=>+n.toFixed(2)));
   if(high>.14&&!block++)blocked.push([i,x,z,high].map(n=>+n.toFixed(2)));
  }
 }
 console.log(samples,spots);
 assert.deepEqual(missing,[]);
 assert.deepEqual(blocked,[]);
 assert.deepEqual([...seen].sort(),['bell','book','chart','glass','hold','lamp','log','spy']);
 assert.ok(w.zones.some(z=>z.x0<=-32)&&w.zones.some(z=>z.x1>=30));
 console.log('zones, shell, hull',w.zones.length,shell.geometry.attributes.position.count/3,m.userData.main.geometry.attributes.position.count/3);
});
