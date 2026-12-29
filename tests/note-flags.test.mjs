import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {notePaper} from '../src/ui/watchTools.js';

test('随船旗签 · 两项进度独立，不改笔记、按钮和已有记录',()=>{
 const c={company:'海鸥',notebook:'自写的内容',firstRun:{crew:'post'},victories:0};
 const clean=notePaper({c});
 assert.doesNotMatch(clean,/noteFlag/);
 c.victories=1;
 assert.match(notePaper({c}),/首胜纪念.*英格兰期盼人人各尽其责/s);
 assert.doesNotMatch(notePaper({c}),/Z 字旗/);
 c.victories=0;c.firstRun.crew='done';
 assert.match(notePaper({c}),/编队纪念 · Z 字旗/);
 assert.doesNotMatch(notePaper({c}),/首胜纪念/);
 c.victories=9;
 const before=structuredClone(c),paper=notePaper({c,tactical:true});
 assert.equal(paper.match(/class="noteFlag"/g).length,2);
 assert.doesNotMatch(paper,/自写的内容/);
 assert.equal(paper.split('</footer>')[0],clean.split('</footer>')[0]);
 for(const mode of [{drill:true},{drill:'sail'},{review:true}])assert.doesNotMatch(notePaper({c,...mode}),/noteFlag/);
 assert.deepEqual(c,before);
});

test('纸边旗签 · 两枚同时显示时，题签在纸外且留在窗内',()=>{
 const css=readFileSync(new URL('../src/ui/watchTools.css',import.meta.url),'utf8');
 const width=+css.match(/\.watchBook\{[^}]*width:min\((\d+)px/)[1];
 const tip=+css.match(/\.noteFlag>span\{[^}]*width:(\d+)px/)[1];
 for(const [w,h] of [[1280,720],[1440,900]]){
  assert.ok((w-width)/2>tip+26);
  assert.ok(h*.78*.17+52*2+12+10+3*26+22<h*.78);
 }
});
