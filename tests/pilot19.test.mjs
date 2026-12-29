import test from 'node:test';
import assert from 'node:assert/strict';
import {sailingView,forbiddenAtDesk} from '../src/ui/fitting.js';
import {Voyage} from '../src/ui/voyage.js';
import {Command} from '../src/ui/command.js';
import {Orchestra} from '../src/view/audio.js';

const ship=()=>({model:{userData:{helmSeat:{walk:{tools:[{key:'chart'}]}}}}});
test('剧情驮鲸直接从舵位起步，手选俯视、旧船、旧生涯和练习独立',()=>{
 const v={c:{tide:{}},n:{},friends:[ship()]};
 assert.equal(sailingView(v),'pilot');
 for(const [saved,mode] of [['bow','pilot'],['pilot','pilot'],['chart','chart']]){
  v.n.viewMode=saved;assert.equal(sailingView(v),mode);assert.equal(v.n.viewMode,saved);
 }
 delete v.n.viewMode;
 assert.equal(sailingView({...v,drill:true}),'chart');
 assert.equal(sailingView({...v,c:{}}),'chart');
 v.friends=[];assert.equal(sailingView(v),'chart');assert.equal(sailingView(v,'bow'),'bow');
});
test('离舵或伏案时，上一帧排入的水面点击、保向、炮令和拖舵不能改船令',()=>{
 const v={a:{say(){}},n:{},awayStep:{},contacts:[],lead:{},bearingTo(){throw Error('changed course')}};
 for(const key of ['ink','anchor','adoptGlass','rudder','ahead','volley','view'])assert.equal(forbiddenAtDesk(v,key),true);
 for(const key of ['nudge','map','book','stamp','foldGlass'])assert.equal(forbiddenAtDesk(v,key),false);
 Voyage.prototype.seaPoint.call(v,{x:0,z:0},false);
 v.foot=v.awayStep;v.awayStep=null;Voyage.prototype.seaPoint.call(v,{x:0,z:0},true);
});
test('战斗实体桌面不叠第二套纸笔，切船后恢复旧船的桌面',()=>{
 const d={mode:'pilot',w:{time:2},a:{W:1280,H:720},view:{cameraPhase:1},console:{update(w,h,p){d.phase=p}}};
 d.consoleTarget=d.consoleShip=ship();Command.prototype.syncConsole.call(d);assert.equal(d.phase,0);
 d.consoleTarget=d.consoleShip={};Command.prototype.syncConsole.call(d);assert.equal(d.phase,1);
});
test('受击声随视线反向，一组命中一次船体回响，其他船、外景与静音不叠加',()=>{
 const a=new Orchestra(),events=[],echo=[];
 a.play=(...p)=>events.push(p);a.emit=(...p)=>echo.push(p);a.duckScore=()=>{};
 a.gains={sfx:1};a.ctx={currentTime:1};
 const seat={x:0,z:0,id:17,team:0,s:{beam:12}};
 const view={eye:{ship:{v:seat},mode:'pilot'},camera:{matrixWorld:{elements:[1,0,0]}},center:{x:0,z:0},distance:4};
 const hit=Object.freeze({target:17,kind:'hit',amount:34,x:6,z:2,owner:3});
 a.battleEvent(hit,view,17);
 assert.equal(events.at(-1)[2].pan,.78);assert.equal(echo[0][0],'collision');
 a.ctx.currentTime=1.09;view.camera.matrixWorld.elements[0]=-1;
 a.battleEvent(hit,view,17);assert.equal(events.at(-1)[2].pan,-.78);assert.equal(echo.length,1);
 a.ctx.currentTime=2;a.battleEvent({...hit,target:18},view,17);
 view.eye=null;a.ctx.currentTime=3;a.battleEvent(hit,view,17);
 a.settings.mute=true;a.ctx.currentTime=4;view.eye={ship:{v:seat},mode:'pilot'};a.battleEvent(hit,view,17);
 assert.equal(echo.length,1);
 a.settings.mute=false;a.ctx.currentTime=5;a.battleEvent(hit,view,17);assert.equal(echo.length,2);
});
