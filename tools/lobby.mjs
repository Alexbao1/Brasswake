import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile,readFile} from 'node:fs/promises';
await build({entryPoints:['tools/lobby.js'],bundle:true,format:'iife',target:'chrome110',outfile:'qa/lobby.js',loader:{'.png':'dataurl'}});
await writeFile('qa/lobby.html',(await readFile('index.html','utf8')).replace('game/brasswake.js','qa/lobby.js').replace('game/brasswake.css','qa/lobby.css').replace('<head>','<head><base href="../">'));
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.on('pageerror',console.error);
 await page.goto(pathToFileURL(resolve('qa/lobby.html')).href);
 for(let i=0;i<3;i++){
  await page.evaluate(v=>window.show(v),i);
  await page.waitForTimeout(i?420:1210);
  await page.screenshot({path:'qa/shots/lobby'+i+'.png'});
 }
}finally{await browser.close()}
