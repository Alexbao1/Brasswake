import assert from 'node:assert/strict';
import test from 'node:test';
import {founderPreview} from '../src/game/founder.js';
import {makeShip,flagGeometry,updateFlag} from '../src/view/ships.js';
import * as T from 'three';
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function evaluate(j,lod){
 const v=founderPreview(32,{lead:'freight',tune:0,parts:[],flag:j}).flagship;
 const model=makeShip(v,mat,lod),{eye,shell}=model.userData.helmSeat;
 const f=model.userData.flags[0];
 assert.ok(f.len>9&&f.wide>1);
 const {geom,n,m}=flagGeometry(lod),mesh={userData:{n,m},geometry:geom},p=geom.attributes.position;
 const cap=new T.Box3().setFromObject(shell),ridge=cap.max.y;
 let min=Infinity,xmax=-Infinity;
 for(const speed of [0,.5,1,2,3,4,5,6,6.35,9,18])for(let i=0;i<34;i++){
   updateFlag(f,mesh,i*.173,speed,0);
   for(let k=0;k<p.count;k++){
    const x=f.p[0]+p.getX(k),z=p.getZ(k),height=f.p[1]+p.getY(k);
    xmax=Math.max(xmax,Math.hypot(x-f.p[0],z)+f.p[0]);
    if(height<min)min=height;
   }
 }
 const mast=model.userData.flags[1].p[0];
 // Rotating the wind about the staff does not change radial reach or Y.
 // All triangles are linear interpolations of these same cloth vertices.
 assert.ok(xmax<mast-.5,'after pennant can wrap around the working mast');
 assert.ok(min>ridge+.25,'hanging pennant enters the wheelhouse');
 assert.ok(ridge>eye[1]+.6,'canopy missing from sample');
 geom.dispose();
 model.traverse(o=>o.geometry?.dispose());
 return +(min-ridge).toFixed(3);
}

for(const lod of [0,1,2])test('驮鲸舵楼 · 第 '+lod+' 档四种旗式从无风到疾风都在顶篷以上',t=>{
 t.diagnostic('最低余隙（米） '+[0,1,2,3].map(j=>evaluate(j,lod)).join(' / '));
});
