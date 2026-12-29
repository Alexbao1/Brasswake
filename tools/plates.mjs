import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {TYPES,HULLS} from '../src/game/hulls.js';
await build({entryPoints:['tools/plates.js'],bundle:true,format:'iife',loader:{'.png':'dataurl'},target:'chrome110',outfile:'qa/plates.js'});
await mkdir('assets/ships',{recursive:true});
await writeFile('qa/plates.html','<!doctype html><meta charset="utf-8"><title>舰籍 · 烬潮</title><script src="plates.js"></script>');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-gpu','--ignore-gpu-blocklist']});
try{
const page=await browser.newPage({viewport:{width:1600,height:1200}});
page.on('pageerror',e=>console.log(e));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,900))});
await page.goto(pathToFileURL(resolve('qa/plates.html')).href);
await page.waitForFunction(()=>window.enamel.image?.complete);
const view=process.argv[2]||'base';
let batch=process.argv.slice(3);if(!batch.length)batch=TYPES;
if(view!=='base')await mkdir('qa/'+view,{recursive:true});
const path=view==='base'?'../assets/ships/':view+'/';
for(const type of batch){
 const data=await page.evaluate(([type,view])=>window.plate(type,view==='side'?1.57:view==='top'?1.57:1.03,view==='top'?1.53:view==='side'?.071:.238,1,view==='active'),[type,view]);
 await writeFile(resolve('qa/'+path+type+'.webp'),Buffer.from(data.split(',')[1],'base64'));
}
console.log(batch.length+' ships rendered');
const pages=Math.ceil(TYPES.length/12);
const html=Array.from({length:pages},(_,j)=>'<section><div class="top"><strong>烬 潮　/　万舰志</strong><span>BRASSWAKE　 ◇　 '+(j+1)+'　／　'+pages+'</span></div><div class="board">'+TYPES.slice(j*12,j*12+12).map(k=>{
 const s=HULLS[k];return '<figure><img src="'+path+k+'.webp"><b>'+s.name+'</b>　'+s.role+'<span>'+String(s.index+1).padStart(2,'0')+'</span></figure>'
}).join('')+'</div></section>').join('');
await page.setContent('<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#081725;color:#b6c5c7;font:16px Microsoft YaHei UI}section{padding:24px 26px 26px;width:1600px}figure{margin:0;background:linear-gradient(#2a4c5d,#0d2232);padding:9px 15px 16px;border:1px solid #a8bdc124}b,.top{color:#ffe5b6;font:22px STZhongsong,serif}span{float:right;color:#89bfcc;font:18px Georgia}.top{padding:2px 2px 18px}.board{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}img{width:100%;display:block;margin-bottom:5px}</style>'+html);
await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete));
for(let i=0;i<pages;i++)await page.locator('section').nth(i).screenshot({path:'qa/shots/'+view+(i+1)+'.png'});
}finally{await browser.close()}
