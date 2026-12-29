import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const args=process.argv.slice(2);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
try{
const page=await browser.newPage({viewport:{width:Number(process.env.W||1280),height:Number(process.env.H||720)}});
page.on('pageerror',e=>console.log('ERROR',e.stack?.slice(0,2000)));
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,2200))});
for(let i=0;i<Math.max(1,args.length);i++){
 const [name,query]=(args[i]||'sea').split('?');
 await page.goto(pathToFileURL(resolve('qa/probe.html')).href+'?'+(query||''));
 await page.waitForFunction(()=>window.frame>12,{},{timeout:17000});
 console.log(name,await page.evaluate(()=>[frame,v.renderer.info.render.calls,v.renderer.info.render.triangles,performance.now()]));
 await page.screenshot({path:'qa/shots/'+name+'.png'});
}
}finally{await browser.close()}
