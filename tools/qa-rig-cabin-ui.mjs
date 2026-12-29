// Exercise the real voyage controls using an in-memory build and a clean profile.
import {voyageRun} from './qa-rig-runtime.mjs';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [name='cabin',size='1440x900']=process.argv.slice(2);
assert.match(name,/^[a-z0-9_-]+$/i);assert.match(size,/^\d+x\d+$/);
const [width,height]=size.split('x').map(Number);
const out=resolve('qa/rigs',name);
const report={width,height,assets:0,errors:[],frames:[]};
try{
 await voyageRun(report,async p=>{
 const ready=()=>p.waitForFunction(()=>window.__brass?.nav?.view?.pilothouse?.root?.visible);
 const press=async key=>p.keyboard.press(key);
 const snap=async(key,ms=450)=>{
  await p.waitForTimeout(ms);
  const state=await p.evaluate(()=>{
   const nav=window.__brass.nav,H=nav.view.pilothouse;
   return {mode:nav.mode,hidden:nav.photo,visible:H.root?.visible,top:H.top?.visible,observing:!!nav.view.eye?.observing,heading:nav.view.eye?.ship?.h,tilt:nav.elevation,look:nav.gaze};
  });
  report.frames.push({key,...state});
  await p.screenshot({path:out+'-'+key+'.jpg',type:'jpeg',quality:93,timeout:8000});
 };
 await press('v');await ready();await snap('hud',1300);
 await press('F9');await snap('photo');
 await p.mouse.move(.72*width,.42*height);await p.mouse.down();
 await p.mouse.move(.41*width,.40*height,{steps:9});await p.mouse.up();await snap('turn',680);
 await p.mouse.dblclick(.48*width,.52*height);await p.waitForTimeout(570);
 await press('F9');await press('r');await snap('sun',770);
 await p.waitForTimeout(3400);
 await press('v');await snap('bow',570);
 const [hud,photo,turn,sun,bow]=report.frames;
 assert.ok(hud.visible&&!hud.hidden&&hud.top&&photo.hidden&&photo.visible);
 assert.ok(turn.visible&&Math.abs(turn.look-hud.look)>.2);
 assert.ok(sun.observing&&!sun.top&&sun.visible);
 assert.ok(!bow.visible&&bow.mode==='bow');
 assert.ok(report.assets===2);assert.deepEqual(report.errors,[]);
 },true);
}finally{
 writeFileSync(out+'.json',JSON.stringify(report,null,2));
 console.log(report);
}
