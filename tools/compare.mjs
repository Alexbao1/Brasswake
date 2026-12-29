import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdir,copyFile,writeFile,constants} from 'node:fs/promises';
import {HULLS,TYPES} from '../src/game/hulls.js';
import {OPENING} from '../src/game/campaign.js';
const archive='qa/previous';
const starters=Array.from(new Set([...OPENING,'swift','freight',...TYPES.filter(k=>HULLS[k].trait.source==='yard')]));
if(process.argv.includes('--snapshot')){
 await mkdir(archive,{recursive:true});
 for(const type of starters)await copyFile('assets/ships/'+type+'.webp',archive+'/'+type+'.webp',constants.COPYFILE_EXCL).catch(e=>{if(e.code!=='EEXIST')throw e;});
 console.log(starters.join(' '));
 process.exit(0);
}
const keys=process.argv.slice(2).filter(k=>starters.includes(k)),list=keys.length?keys:starters;
const trial=process.argv.includes('--active');
const pageFile='qa/compare.html';
const split=(items,n)=>items.length?[items.slice(0,n),...split(items.slice(n),n)]:[];
const sheet=split(list,4).map((row,i)=>`<section><h1>烬潮 <small>／　常备舰队　·　${i+1}</small></h1><header><span>${trial?'巡航':'改造前'}</span><span>${trial?'作业':'改造后'}</span></header>${row.map(type=>`<div><img src="${trial?'../assets/ships':'previous'}/${type}.webp"><p>${HULLS[type].name}<small>${HULLS[type].role}</small></p><img src="${trial?'active':'../assets/ships'}/${type}.webp"></div>`).join('')}</section>`).join('');
await writeFile(pageFile,`<!DOCTYPE html><meta charset="UTF-8"><style>
*{box-sizing:border-box}body{margin:0;color:#ffe3ae;font:22px "Microsoft YaHei UI";background:#071723}
section{width:1200px;padding:13px 25px}h1{font:28px STZhongsong,serif;margin:9px 0 -11px}
header{display:flex;justify-content:space-around;letter-spacing:.3em;font-size:16px;padding-bottom:12px}
div{display:grid;align-items:center;grid-template-columns:1fr 160px 1fr;background:linear-gradient(#193448,#0c2332);margin:5px 0}
p{letter-spacing:.2em;font-family:STZhongsong;text-align:center}small{font:15px "Microsoft YaHei UI";color:#a7c9de}p small{display:block;margin-top:9px}
img{width:100%}</style>${sheet}`);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1200,height:1340}});
 await page.goto(pathToFileURL(resolve(pageFile)).href);
 await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth));
 const panels=await page.locator('section').all();
 for(const [i,panel] of panels.entries())await panel.screenshot({path:'qa/shots/'+(trial?'deploy':'prior')+(i+1)+'.png'});
}finally{await browser.close()}
