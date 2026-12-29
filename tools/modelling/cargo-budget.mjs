import {Forge,CLOTH,CORD} from '../../src/view/forge.js';
import {portColors} from '../../src/view/harbourWorks.js';
import {cargoCover} from '../../src/view/modelling/cargoCover.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3} from 'three';

function measure(draw){
 const b=new Forge('cargo-check',1);
 draw(b);
 const g=b.geometry();
 g.computeBoundingBox();
 const p=g.attributes.position;
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
 for(let i=0;i<p.count;i+=3){
  const [a,c,d]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,i+j));
  assert.ok(c.sub(a).cross(d.sub(a)).lengthSq()>1e-9);
 }
 return {triangles:p.count/3,bytes:Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0),
  min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()};
}
const baseline=measure(b=>{
 b.box(0,2.12,0,4.45,.76,3.12,portColors[0],CLOTH);
 for(const f of [-1,1])b.box(f*1.471,1.418,0,.12,2.32,3.21,0xe5bf84,CORD);
});
const variants=[0,1,2].map(v=>measure(b=>cargoCover(b,0,0,0,portColors[0],v)));
for(const m of variants){
 assert.ok(m.triangles<=110&&m.min[1]>=0&&m.max[1]<=2.85);
 for(const i of [0,2])assert.ok(m.min[i]>=baseline.min[i]&&m.max[i]<=baseline.max[i]);
}
// Mirror the three cargoBay loops in harbourWorks.apron and loadingArea.
const ports=portColors.map((color,id)=>{
 const places=[];
 function add(x,z,mode){if(Math.abs(mode%4)===3)places.push([x,z])}
 for(const s of [-1,1]){
  for(const j of [24,57])add(j*s,33.27,id+s+(j===24?2:1));
  for(const x of [31,57,87])add(x*s,-21.34,id+x+s);
  for(const x of [47,57,89,97])add(x*s,-37.77,id+x*s);
 }
 return {id,places,extraTriangles:places.length*(variants[0].triangles-baseline.triangles),
  extraBytes:places.length*(variants[0].bytes-baseline.bytes)};
});
assert.ok(ports.every(p=>p.extraTriangles<=600));
const result={baseline,variants,ports};
writeFileSync(new URL('../../qa/modelling/cargo-budget.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(baseline,variants[0]);console.table(ports.map(({id,places,extraTriangles,extraBytes})=>({id,count:places.length,extraTriangles,extraBytes})));
