import test from 'node:test';
import assert from 'node:assert/strict';
import {hullArt} from '../src/game/hullArt.js';
import {hullCanvas,mountHullCanvas} from '../src/ui/hullCanvas.js';

test('船台、船谱的同船同地题签，原图和无图两级回退',()=>{
 for(const type of ['freight','hive','dawn','winch']){
  const boat=Object.freeze({type}),p=hullArt(type);
  for(const scope of ['gallery','yard','works']){
   const out=hullCanvas({},boat,scope);
   assert.ok(out.includes('data-scope="'+scope+'"'));
   assert.ok(out.includes('src="assets/origin-'+p.file+'.png"'));
   assert.ok(out.includes('data-fallback="assets/'+p.file+'.png"'));
   assert.ok(p.port&&out.includes(p.port+'　·　'+p.caption));
   assert.ok(out.includes('background-image:url(assets/'+p.originFile+'.png)'));
  }
 }
 assert.equal(hullCanvas({},{type:'missing'}),'');
});
test('新画无效时仍可读旧稿，两份都缺失不会留下空白或抢走实舰',()=>{
 const img={complete:true,naturalWidth:0,naturalHeight:0,dataset:{fallback:'assets/shipyard.png'}};
 const plate={style:{}},paper={hidden:true},buttons=['art','model'].map(printMode=>({dataset:{printMode},setAttribute(){}}));
 const node={dataset:{scope:'yard',ratio:1},hidden:true,style:{setProperty(){}},
  querySelector:key=>({'img':img,'.hullPlate':plate,'.hullPrint':paper})[key],querySelectorAll:()=>buttons};
 mountHullCanvas({screen:{querySelectorAll:()=>[node]}});
 assert.equal(img.src,'assets/shipyard.png');
 assert.equal(plate.style.backgroundImage,'url("assets/shipyard.png")');
 assert.equal(img.dataset.fallback,undefined);
 img.naturalWidth=1670;img.naturalHeight=941;img.onload();
 assert.equal(node.hidden,false);buttons[0].onclick();assert.equal(paper.hidden,false);
 img.onerror();assert.equal(node.hidden,true);assert.equal(paper.hidden,true);
 assert.equal(node.dataset.mode,'model');
});
