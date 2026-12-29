import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

// Keep the mapping owned by FOLIO outside this test, including its module load.
const stub='gild:paint';
const hook=registerHooks({
 resolve(spec,ctx,next){return spec.endsWith('/game/hullArt.js')?{url:stub,shortCircuit:true}:next(spec,ctx)},
 load(url,ctx,next){
  if(url!==stub)return next(url,ctx);
  return {format:'module',shortCircuit:true,source:`export function hullArt(v){
   const type=v.type||v;
   return type==='kite'||type==='swift'?{file:'admiralty',x:type==='kite'?.5:0,y:.5,w:.5,h:.5,caption:'金纹 & <试制>'}:null;
  }`};
 }
});
const {hullCanvas,printRect,mountHullCanvas}=await import('../src/ui/hullCanvas.js');
const {mountGalleryArt}=await import('../src/ui/album.js');
hook.deregister();

function setup(){
 let node,markup;
 const room={
  querySelector:()=>node,
  insertAdjacentHTML(pos,html){
   markup=html;
   const img={complete:true,naturalWidth:1672,naturalHeight:941},paper={hidden:true};
   const buttons=['model','art'].map(printMode=>({dataset:{printMode},setAttribute(k,v){this[k]=v}}));
   node={img,paper,buttons,style:{setProperty(k,v){this[k]=v}},dataset:{scope:'gallery',ratio:'1',hullArt:html.match(/data-hull-art="(.*?)"/)[1]},
    querySelector:k=>k==='img'?img:paper,querySelectorAll:()=>buttons,remove(){node=null}};
  }
 };
 const screen={querySelector:()=>room,querySelectorAll:()=>node?[node]:[]};
 const app={screen,page:'showroom',showTab:'overview',anchor:{yaw:1.78},demo:{type:'kite',id:18},
  c:{collection:['kite','swift'],ships:[{id:18,type:'kite',name:'夜渡'}]}};
 return {app,room,draw(){mountGalleryArt(app);return node},html:()=>markup};
}
test('整张图、四分图和单轴完整图的还原，无记录与越界矩形不生成',()=>{
 assert.deepEqual(printRect({x:0,y:0,w:1,h:1}),{size:'100% 100%',position:'0% 0%',ratio:1});
 assert.deepEqual(printRect({x:0,y:.5,w:1,h:.5}),{size:'100% 200%',position:'0% 100%',ratio:2});
 assert.equal(printRect({x:.8,y:0,w:.5,h:1}),null);
 const inset=printRect({x:.502,y:.504,w:.496,h:.492});
 assert.equal(inset.ratio,.496/.492);
 assert.equal(inset.position,.502/.504*100+'% '+.504/.508*100+'%');
 assert.equal(hullCanvas({},'ark'),'');
 assert.match(hullCanvas({},'kite','yard'),/data-scope="yard".*hidden[\s\S]*background-size:200% 200%;background-position:100% 100%/);
 assert.match(hullCanvas({},'swift'),/金纹 &amp; &lt;试制&gt;/);
});
test('图鉴切换不重建模型，不改真实船和预览，换船重新取图，坏图退回',()=>{
 const {app,draw,html}=setup(),before=structuredClone([app.c,app.demo,app.anchor]);
 const first=draw();assert.equal(first.dataset.mode,'model');
 assert.equal(+first.style['--print-ratio'],1672/941);
 first.buttons[1].onclick();assert.equal(first.paper.hidden,false);
 assert.equal(first.buttons[1]['aria-pressed'],'true');
 assert.equal(draw(),first);first.buttons[0].onclick();assert.equal(first.paper.hidden,true);
 assert.deepEqual([app.c,app.demo,app.anchor],before);
 first.buttons[1].onclick();app.demo={type:'swift'};
 const other=draw();assert.notEqual(other,first);assert.equal(other.dataset.mode,'art');
 assert.match(html(),/background-position:0% 100%/);
 other.img.onerror();assert.equal(other.hidden,true);assert.equal(other.paper.hidden,true);
 assert.equal(other.dataset.mode,'model');mountHullCanvas(app);assert.equal(other.hidden,true);
 app.c.collection.push('ark');app.demo={type:'ark'};assert.ok(!draw());
});
test('沿用图鉴许可，试色、合同、未入籍与离开展厅不展示',()=>{
 const {app,draw}=setup();app.c.collection=[];
 assert.ok(!draw());app.c=null;assert.ok(draw());
 app.offer={};assert.ok(!draw());app.offer=null;app.showTab='colors';assert.ok(!draw());
 app.showTab='overview';app.page='album';assert.ok(!draw());
});
test('两档尺寸按容器等比内接，不覆盖右栏和底部控件',()=>{
 const css=readFileSync(new URL('../src/ui/hullCanvas.css',import.meta.url),'utf8');
 assert.match(css,/width:min\(100cqw,calc\(100cqh \* var\(--print-ratio\)\)\);aspect-ratio:var\(--print-ratio\)/);
 const gallery=readFileSync(new URL('../src/ui/album.css',import.meta.url),'utf8');
 assert.match(gallery,/inset:42px 464px 108px 40px/);
 for(const [w,h] of [[1280,720],[1440,900]]){
  const width=w-464-40-32,height=h-42-108-110-27-10-26;
  const ratio=1672/941,shown=Math.min(width,height*ratio);
  assert.ok(shown>690&&shown<=width&&shown/ratio<=height+.001);
 }
});
