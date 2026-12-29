import test from 'node:test';
import assert from 'node:assert/strict';
import {startCareer} from '../src/game/campaign.js';
import {meridianChapter} from '../src/game/meridianChapter.js';
import {newVoyage,founderChoice} from '../src/ui/landing.js';
import {mountGalleryArt} from '../src/ui/album.js';
import {vessel} from '../src/game/hulls.js';

test('故事锁定白鲸湾驮鲸，切回自由航海记得原选船；名字和四个页签均保留',()=>{
 for(const lead of ['swift','kite','freight','winch']){
  const a={page:'new',free:true,startType:lead,founder:{seed:55},company:'长风',name:'渡鸥',render(){}};
  founderChoice(a,'startMode','story');
  founderChoice(a,'lead','kite');
  assert.equal(a.startType,'freight');
  for(const page of ['hull','colors','parts','keel']){
   founderChoice(a,'page',page);
   const html=newVoyage(a);
   assert.equal(html.match(/data-starter-view/g)?.length,1);
   assert.match(html,/data-starter-view data-type="freight"[^>]*><\/div>/);
   assert.match(html,/<b>船体<\/b><span>驮鲸型<\/span>/);
   if(page==='hull')assert.match(html,/西南帆贸诸湾.*白鲸湾.*驮鲸型/);
   assert.match(html,/渡鸥/);
   assert.doesNotMatch(html,/data-act="lead:/);
  }
  const story=startCareer({lead,pack:meridianChapter,name:a.name,seed:55});
  assert.equal(story.ships.length,1);
  assert.deepEqual(story.fleet,[story.ships[0].id]);
  assert.equal(story.ships[0].name,'渡鸥');
  assert.equal(story.ships[0].type,'freight');
  assert.equal(story.ships[0].drivetrain,'sail');
  founderChoice(a,'startMode','free');
  assert.equal(a.startType,lead);
  founderChoice(a,'page','hull');
  assert.equal(newVoyage(a).match(/data-act="lead:/g)?.length,4);
  assert.equal(startCareer({lead,bonus:true,seed:55}).ships[0].type,lead);
 }
});
test('设定画沿用舰籍授权，切到未收藏、船契或涂装时撤下旧画',()=>{
 const c=startCareer({pack:meridianChapter,seed:55});
 let html='',old=null;
 const room={querySelector:()=>old,insertAdjacentHTML(where,s){
  assert.equal(where,'beforeend');html=s;
  old={dataset:{hullArt:a.demo.type},remove(){old=null;html=''}};
 }};
 const a={c,page:'showroom',showTab:'overview',demo:c.ships[0],screen:{querySelector:()=>room,querySelectorAll:()=>[]}};
 const before=structuredClone(c);
 mountGalleryArt(a);
 assert.match(html,/data-hull-art="freight".*白鲸湾.*实舰.*设定画/s);
 a.demo=vessel('citadel',0);mountGalleryArt(a);assert.equal(html,'');
 a.fromShow='scenario';mountGalleryArt(a);assert.match(html,/data-hull-art="citadel"/);
 a.showTab='colors';mountGalleryArt(a);assert.equal(html,'');
 a.showTab='overview';a.offer={};mountGalleryArt(a);assert.equal(html,'');
 assert.deepEqual(c,before);
});
