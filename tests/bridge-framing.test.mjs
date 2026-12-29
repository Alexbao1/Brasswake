import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {HELM_PITCH,HELM_FOV,openingView,placeNameplate} from '../src/ui/bridgeFraming.js';
import {newCampaign,engagePatrol,OPENING} from '../src/game/campaign.js';
import {launchFleet,raiders,formations,targetOf} from '../src/game/voyage.js';
import {createBattle} from '../src/sim/battle.js';
import {active,spotted} from '../src/sim/world.js';
import {dist,pickBy} from '../src/math.js';
import {sternYaw} from '../src/ui/battleFrame.js';

test('首屏取景 · 旗舰、最近目击和近处僚舰在初始操控栏以外，挥旗与开炮条件不变',t=>{
 let poses=0,points=0,failed=0,example;
 const cam=new PerspectiveCamera(HELM_FOV,1,.18,15000);
 for(const {id} of raiders)for(const form in formations)for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,c=newCampaign({lead:OPENING[i%OPENING.length]}),n=launchFleet(c);
  n.form=form;const goal=targetOf(c,'e'+id);
  Object.assign(n.fleet[0],{x:goal.x-195*Math.cos(angle),z:goal.z-195*Math.sin(angle),h:angle});
  assert.equal(engagePatrol(c,id,i%2===0),'');
  const w=createBattle(c.battle.spec),ours=active(w,0),u=ours[0];
  const contacts=active(w,1).filter(v=>spotted(w,v)),nearest=pickBy(contacts,v=>dist(v,u));
  const originals=JSON.stringify(w);
  for(const aspect of [4/3,16/9,64/27]){
   const {x,z,distance:d}=openingView(u,ours,nearest,w.setup==='cross'?921:1260,aspect,contacts);
   const ox=u.x+x,oz=u.z+z,yaw=sternYaw(u.h),reach=d*Math.cos(HELM_PITCH);
   cam.aspect=aspect;cam.position.set(ox+Math.cos(yaw)*reach,4+d*Math.sin(HELM_PITCH),oz+Math.sin(yaw)*reach);
   cam.lookAt(ox,4,oz);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   const check=ours.filter(v=>dist(v,u)<=260);
   if(nearest&&dist(nearest,u)<=680)check.push(...contacts.filter(v=>v===nearest||dist(v,nearest)<225&&dist(v,u)<=620));
   for(const v of check){
    const screen=new Vector3(v.x,4,v.z).project(cam);
    const px=(screen.x+1)/2,py=(1-screen.y)/2;points++;
    if(px<.247||px>.81||py<.147||py>.682){
     failed++;example??={id,form,angle,aspect,px,py,d};
    }
   }
   poses++;
  }
  assert.equal(JSON.stringify(w),originals);
 }
 t.diagnostic(JSON.stringify({poses,points,failed,example}));
 assert.equal(failed,0);
});
test('未目击的敌舰和远离旗舰的同伴不会拉远首屏镜头',()=>{
 const lead={x:0,z:0,h:.1,s:{length:80}},far={...lead,x:600,z:490};
 const only=openingView(lead,[lead],null,921);
 assert.deepEqual(openingView(lead,[lead,far],null,921),only);
 assert.equal(only.distance,921);
});

test('姓名牌避让时间盘和前一艘船，屏幕已满时不覆盖操作',()=>{
 const clock={x:640,y:44,w:328,h:60},v={q:{x:640,y:97},a:{x:647,y:103},b:{x:634,y:91},lift:39};
 const area=[clock],place=()=>placeNameplate(v,88,22,area,1280,720,true);
 for(let i=0;i<4;i++){
  const r=place();
  assert.ok(r);
  assert.ok(r.y>=18&&r.y<=702&&r.x>=50&&r.x<=1230);
  assert.ok(area.every(a=>Math.abs(a.x-r.x)>=(a.w+r.w)/2+5||Math.abs(a.y-r.y)>=(a.h+r.h)/2+5));
  area.push(r);
 }
 area.push({x:640,y:360,w:1280,h:720});
 assert.equal(place(),null);
});
