import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {walkEntry,walkHud,updateWalkWatch} from '../src/ui/walkWatch.js';
import {handbook} from '../src/ui/handbook.js';

function node(children={},hidden=false){
 const attrs={};
 return {dataset:{},style:{},textContent:'',hidden,querySelector:key=>children[key],
  getAttribute:key=>attrs[key],setAttribute:(k,v)=>{attrs[k]=v}};
}
function sample(){
 const mark=node(),distance=node(),name=node(),pause=node(),take=node({},true);
 const route=node({'.walkNeedle':mark,b:distance});
 const hud=node({'#walkPause':pause,'#walkTake':take,'.wheelRoute':route},true);
 const entry=node({span:name},true);
 const root=node({'#walkHud':hud,'#walkEntry':entry});
 const update=state=>updateWalkWatch(root,{allowed:true,walking:true,near:false,paused:false,bearing:0,metres:18,...state});
 return {root,update,hud,entry,name,pause,take,route,mark,distance};
}
test('入口和接舵默认隐藏，步行按键都接既有动作',()=>{
 const entry=walkEntry(),hud=walkHud();
 assert.match(entry,/data-act="nav:walk".*Shift\+V.*hidden.*上甲板.*<kbd>⇧ V<\/kbd>/s);
 assert.match(hud,/id="walkHud" hidden/);
 assert.match(hud,/nav:pause.*Space/);
 assert.match(hud,/nav:takeWheel.*hidden.*接舵.*<kbd>F<\/kbd>/s);
 assert.match(hud,/nav:backHelm.*V Escape.*<kbd>V<\/kbd>/);
});
test('旧船、禁用、离舵、重回海上，不改主线开关',()=>{
 const {root,entry,hud,name,update}=sample();
 update({allowed:false,walking:false});assert.ok(entry.hidden&&hud.hidden);
 update({walking:false});assert.equal(name.textContent,'上甲板');assert.ok(!entry.hidden&&hud.hidden);
 update({walking:false,aboard:true});assert.equal(name.textContent,'离舵');
 root.dataset.walk='yes';update();assert.ok(entry.hidden&&!hud.hidden);
 update({allowed:false});assert.ok(entry.hidden&&hud.hidden);assert.equal(root.dataset.walk,'yes');
 delete root.dataset.walk;update({walking:false});assert.ok(!entry.hidden&&hud.hidden);
});
test('下一处路标按视线转向，近舵只留接舵，退出范围恢复距离',()=>{
 const {route,mark,distance,take,update,pause}=sample();
 for(const [bearing,turn,description] of [[0,0,'前方'],[Math.PI/2,90,'向右'],[-Math.PI/2,-90,'向左'],[-Math.PI,-180,'身后']]){
  update({bearing,metres:7.8});
  assert.equal(mark.style.transform,'rotate('+turn+'deg)');
  assert.ok(route.getAttribute('aria-label').includes(description));
  assert.equal(distance.textContent,'8 米');assert.ok(!route.hidden&&take.hidden);
 }
 update({near:true,paused:true});assert.ok(route.hidden&&!take.hidden);assert.match(pause.innerHTML,/继续/);
 update({metres:.4});assert.ok(!route.hidden&&take.hidden);assert.equal(distance.textContent,'不足 1 米');
 assert.match(pause.innerHTML,/暂停/);
 update({bearing:NaN});assert.ok(route.hidden&&take.hidden);
});
test('海上步行和战场射界各自保留，委任指挥手册未丢失',()=>{
 assert.match(handbook({},'look'),/Shift \+ V.*离舵.*WASD.*F 接舵.*Esc/s);
 assert.match(handbook({},'fight'),/Shift \+ V.*火炮射界/s);
 assert.match(handbook({},'battle'),/旗舰委任.*按常令.*分队旗令/s);
});
test('首课避让、步行双开关和窄屏边界静算',()=>{
 const css=readFileSync(new URL('../src/ui/walkWatch.css',import.meta.url),'utf8');
 assert.match(css,/\.watchButtons #walkEntry\{\s*position:absolute;left:8px;top:calc\(100% \+ 8px\)/);
 assert.match(css,/\.beingTaught/);assert.match(css,/#firstSail:not\(\[hidden\]\)/);
 assert.match(css,/\[data-walk="yes"\]:has\(>#walkHud:not\(\[hidden\]\)\)>:not\(#walkHud\)/);
 assert.match(css,/#walkHud .walkKeys\{right:33px;top:28px/);
 assert.match(css,/bottom:29px;left:50%/);
 for(const [w,h] of [[960,600],[1280,720],[1440,900]]){
  // Reserve up to 440 for the top rail, 358 for the task column.
  assert.ok(w-33-440+8>33+358);
  assert.ok(w/2-120>0&&28+40<h-29-50);
 }
});
