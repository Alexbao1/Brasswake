import test from 'node:test';
import assert from 'node:assert/strict';
import {coasts,coastClearance} from '../src/game/world/coasts.js';
import {bounds} from '../src/game/archipelago.js';
import {inland,crossing} from '../src/game/world/geometry.js';
import {clear} from '../src/game/pilotage.js';
import {bottomKind,sounding} from '../src/game/world/shoalField.js';
import {shipDraft,keelSounding,bottomWatch} from '../src/game/world/shoals.js';

const ship={length:64,beam:11.5,lading:1},half=(ship.length-ship.beam)/2,r=ship.beam/2;
// Wheel conditions and the renderer's two aliases share two visibility ranges.
const angles=[-.53,0,.53],weather=['','set','fog','wind','mist','squall'];
const report=(watch,p,w)=>watch({n:{fleet:[p]},info:[ship],weather:w});
const course=(q,h)=>({...q,h,speed:15,vx:15*Math.cos(h),vz:15*Math.sin(h)});

test('折返堤先报近岬，雾中不透视，接近时先转浅再触底',()=>{
 // The old longest-face probe starts in open water. Both endpoints of
 // the approach are afloat, but it runs through a second face en route.
 const from={x:-12685.822727951909,z:27942.188753269278},h=1.2910544714697032;
 const at=d=>course({x:from.x+d*Math.cos(h),z:from.z+d*Math.sin(h)},h);
 for(const d of [0,320]){
  const p=at(d);
  assert.equal(inland(p),false);
  assert.ok((keelSounding(p,ship)?.depth??9)>shipDraft(ship)+1.8);
 }
 assert.ok(crossing(from,at(320),0));
 assert.ok(inland(at(230)));
 assert.ok(clear(from,at(160),45));
 for(const w of weather){
  const poor=['fog','wind','mist','squall'].includes(w);
  const distant=report(bottomWatch,at(-300),w);
  if(poor)assert.equal(distant,null);
  else assert.equal(distant?.stage,'ahead');
  for(const [d,stage] of [[0,'ahead'],[170,'shoal'],[180,'aground']]){
   const m=report(bottomWatch,at(d),w);
   assert.equal(m?.stage,stage);
   assert.equal(m.kind,'reef');
  }
 }
});

// Exercise the same probes on either an archived survey or the live one.
// No lookout result is used to choose a ray, exclude it or change its target.
export function checkApproaches(world){
 const {coasts,coastClearance,bounds,clear,inland,keelSounding,shipDraft,bottomWatch,bottomKind,sounding}=world;
 const draft=shipDraft(ship);
 const count={banks:coasts.length,rays:0,outside:0,inland:0,overlap:0,aground:0,shoal:0,
  edge:0,blocked:0,narrow:0,direct:0,reef:0,sand:0,weather:weather.length,calls:0};
 for(const coast of coasts){
  // Some archived outlines fold back across themselves. Resolve the
  // local wet side on every face, independent of the outline's winding.
  const faces=coast.points.map((a,i,ring)=>{
   const b=ring[(i+1)%ring.length],x=(a.x+b.x)/2,z=(a.z+b.z)/2;
   const normal=Math.atan2(b.z-a.z,b.x-a.x)+Math.PI/2;
   const side=d=>coastClearance({x:x+d*Math.cos(normal),z:z+d*Math.sin(normal)},3);
   const left=side(2);
   assert.ok(left*side(-2)<0,coast.name+'/'+i);
   return {x,z,inward:normal+(left>0?Math.PI:0)};
  });
  for(const phi of angles){
   let direct=0;
   for(const [j,{x,z,inward}] of faces.entries()){
    count.rays++;
    const h=inward+phi;
    const ux=Math.cos(h),uz=Math.sin(h),dx=half*Math.abs(ux)+r,dz=half*Math.abs(uz)+r;
    const fits=q=>q.x-dx>=bounds.left&&q.x+dx<=bounds.right&&q.z-dz>=bounds.top&&q.z+dz<=bounds.bottom;
    const at=d=>({x:x-ux*d,z:z-uz*d});
    const p=course(at(400),h);
    if(!fits(p)){count.outside++;continue}
    if(inland(p)){count.inland++;continue}
    if(!clear(at(400+half),at(400-half),r)){count.overlap++;continue}

    const here=keelSounding(p,ship);
    const stage=here?.depth<=draft+.001?'aground':here?.depth<=draft+1.8?'shoal':'ahead';
    const label=[coast.name,j,phi].join('/');
    let kind=here?.kind;
    if(stage!=='ahead')count[stage]++;
    else{
     // Sweep from 400 m to the original 80 m gate, including both
     // half-hulls. Keep tight, intercepted and chart-edge rays in the
     // warning check even though they are not unimpeded approaches.
     const bed=sounding(at(240),ux,uz,160+half,r,true);
     kind=bottomKind(coast);
     if(!fits(at(0)))count.edge++;
     else if(!clear(p,at(80),45)){
      if(bed?.depth<=draft){
       count.blocked++;
       // First contact, not the material of the shore behind it.
       let first;
       for(let d=400;d>=80;d--){
        const q=keelSounding({...at(d),h},ship);
        if(q?.depth<=draft+.5){first=q;break}
       }
       assert.ok(first,label);
       kind=first.kind;
      }else count.narrow++;
     }else{
      assert.ok(!bed||bed.depth>draft,label);
      direct++;count.direct++;count[kind]++;
     }
    }
    for(const w of weather){
     const m=report(bottomWatch,p,w);
     assert.equal(m?.stage,stage,label+' '+w);
     assert.equal(m.kind,kind,label+' '+w);
     count.calls++;
    }
   }
   assert.ok(direct>0,'无直达样本 '+coast.name+'/'+phi);
  }
 }
 assert.ok(count.sand&&count.reef);
 assert.equal(count.sand+count.reef,count.direct);
 assert.equal(count.rays,coasts.reduce((n,c)=>n+c.points.length*angles.length,0));
 const assessed=count.direct+count.narrow+count.blocked+count.edge+count.shoal+count.aground;
 assert.equal(count.rays,assessed+count.outside+count.inland+count.overlap);
 assert.equal(count.calls,assessed*weather.length);
 return count;
}

test('逐岸逐边三向驶近，各天气及别名下可航、截岬、贴底与搁浅都不能漏报',t=>{
 const result=checkApproaches({coasts,coastClearance,bounds,clear,inland,keelSounding,shipDraft,bottomWatch,bottomKind,sounding});
 t.diagnostic(JSON.stringify(result));
});
