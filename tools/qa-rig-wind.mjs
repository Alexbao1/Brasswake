// Inspect a real launch through keyboard input only. Readbacks use the
// same in-memory Three.js meshes presented by the UI. No state is injected.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {voyageRun} from './qa-rig-runtime.mjs';
const [prefix='wind-ui',size='1440x900']=process.argv.slice(2);
assert.match(prefix,/^[a-zA-Z0-9_-]+$/);assert.match(size,/^\d+x\d+$/);
const [width,height]=size.split('x').map(Number);
const out=resolve('qa/rigs',prefix),report={width,height,assets:0,errors:[],events:[],frames:[]};
try{
 await voyageRun(report,async p=>{
  const key=async(k,how='press')=>{
   report.events.push(how+' '+k);
   await p.keyboard[how](k);
  };
  const wait=async(fn,timeout=12000)=>p.waitForFunction(fn,null,{timeout});
  const delay=ms=>p.waitForTimeout(ms);
  const snap=async(name,ms=160)=>{
   await delay(ms);
   const state=await p.evaluate(()=>{
    const a=window.__brass,N=a.nav;
    if(!N)throw Error('Unexpected departure from voyage');
    const {view,lead,n,convoy,mode}=N;
    const round=n=>Math.round(n*1000)/1000;
    const read=id=>document.getElementById(id)?.textContent.trim();
    const ships=N.friends.map(ship=>{
     const {model,runningRig:r,v}=ship,d=model.userData;
     const cloth=d.mechanics.filter(q=>q.action.type==='canvas');
     return {id:v.id,type:v.type,mount:v.mount,drive:d.drive,exhaust:d.smokestacks.length,
      plume:!!view.effects.exhaust.history.get(ship),shaft:round(r.shaft),
      canvas:round(r.canvas),trim:round(r.trim),wheel:round(r.wheel),
      reefs:cloth.map(q=>round(q.mesh.morphTargetInfluences?.[0]??0)),yards:cloth.map(q=>round(q.mesh.rotation.y))};
    });
    const result={mode,ships,gear:n.gear,speed:round(lead.speed),
     bearing:round((90+lead.h*180/Math.PI+360)%360),crosswind:round(Math.sin(convoy.wind-lead.h)),
     rawTrim:round(lead.trim||0),rawCanvas:round(lead.canvas||0),anchor:n.anchor,time:round(N.clock),
     ui:{heading:read('navHeading'),speed:read('knots'),wind:read('navWind'),wheel:read('wheelLabel'),engine:read('engineLabel')}};
    if(mode!=='pilot')return result;
    // Project the animated cloth, including morph targets. Five samples at
    // the horizon and a second row five degrees below measure forward blind spots.
    const {model}=N.friends[0],cam=view.camera;
    const v=[0,1,2].map(()=>model.position.clone()),blocked=new Set();
    const aspect=cam.aspect,fov=Math.tan(cam.fov*Math.PI/360);
    const points=[];
    for(const y of [-5,0])for(const x of [-10,-5,0,5,10]){
     points.push({x:Math.tan(x*Math.PI/180)/fov/aspect,y:Math.tan(y*Math.PI/180-N.elevation)/fov,name:x+','+y});
    }
    for(const {mesh,action} of model.userData.mechanics){
     if(action.type!=='canvas')continue;
     for(let i=0;i<mesh.geometry.attributes.position.count;i+=3){
      for(let k=0;k<3;k++)mesh.getVertexPosition(i+k,v[k]).applyMatrix4(mesh.matrixWorld).project(cam);
      if(v.some(p=>p.z< -1||p.z>1))continue;
      const [a,b,c]=v;
      const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-9)continue;
      for(const p of points){
       const x=p.x-a.x,y=p.y-a.y,alpha=(x*vy-y*vx)/det,beta=(y*ux-x*uy)/det;
       if(alpha>=0&&beta>=0&&alpha+beta<=1)blocked.add(p.name);
      }
     }
    }
    result.clothAt=[...blocked];return result;
   });
   report.frames.push({name,...state});
   const a=state.ships[0];
   console.log(name,state.mode,state.bearing,state.crosswind,a.canvas,a.trim,a.wheel,state.clothAt);
   await p.screenshot({path:out+'-'+name+'.jpg',type:'jpeg',quality:92,timeout:9000});
  };
  await wait(()=>window.__brass?.nav?.friends?.length===2);
  await snap('00-start',1250);
  await key('z');await wait(()=>window.__brass.nav.n.anchor==='up');
  await key('v');await key('w');
  await snap('01-low',2600);
  await key('w');await key('w');await snap('02-full',4400);
  await key('d','down');
  await wait(()=>{const n=window.__brass.nav;return Math.sin(n.convoy.wind-n.lead.h)<-.971},22000);
  await snap('03-starboard');await key('d','up');
  await key('s');await snap('04-reef',2850);
  await key('w');await delay(2300);await key('a','down');
  await wait(()=>{const n=window.__brass.nav;return Math.sin(n.convoy.wind-n.lead.h)>-.13},36000);
  await snap('05-aft');await wait(()=>{const n=window.__brass.nav;return Math.sin(n.convoy.wind-n.lead.h)>.29},18000);
  await key('a','up');await snap('06-port',2350);
  await key('s');await key('s');await key('s');
  await snap('07-furled',4400);await key('v');await snap('08-bow',870);await key('v');await snap('09-fleet',750);
  const records=report.frames;
  for(const f of records){
   assert.deepEqual(f.ships.map(s=>[s.id,s.type]),[[1,'kite'],[4,'swift']]);
   assert.equal(f.ships[1].mount,1);
   assert.ok(f.ships.every(s=>s.drive==='sail'&&!s.exhaust&&!s.plume&&!s.shaft));
   const own=f.ships[0];
   assert.ok(Math.abs(own.canvas-f.rawCanvas)<.03&&Math.abs(own.trim-f.rawTrim)<.04);
   for(const s of f.ships)assert.ok(s.reefs.every(q=>Math.abs(1-q-s.canvas)<.01));
   assert.ok(!f.clothAt?.includes('0,0'),'Cloth across horizon at '+f.name);
  }
  const lead=i=>records[i].ships[0];
  assert.ok(lead(2).canvas>lead(1).canvas&&lead(4).canvas<lead(3).canvas&&lead(7).canvas<.04);
  assert.ok(lead(3).trim<0&&lead(6).trim>0&&lead(3).yards[0]*lead(6).yards[0]<0);
  assert.ok(lead(3).wheel>.35&&lead(5).wheel<-.35);
  assert.equal(report.assets,2);assert.deepEqual(report.errors,[]);
 },true);
}finally{
 writeFileSync(out+'.json',JSON.stringify(report,null,2));
}
