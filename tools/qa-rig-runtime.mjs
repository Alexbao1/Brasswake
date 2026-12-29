// Load a fresh campaign from the live source in an isolated Chromium profile.
// Requests for production JS and CSS are answered from memory.
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export async function voyageRun(report,run,reproducible=false){
 const {width,height}=report,root=pathToFileURL(resolve('.')).href+'/';
const bundle=await build({entryPoints:['src/main.js'],outfile:'qa/rigs/demo.js',write:false,bundle:true,platform:'browser',format:'iife',
 target:'chrome110',minify:true,external:['../assets/brass-*.svg'],define:{__DEV__:'true'},charset:'utf8',
 loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'}});
const files=new Map(bundle.outputFiles.map(f=>[root+'game/brasswake.'+(f.path.endsWith('.css')?'css':'js'),f.contents]));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--autoplay-policy=no-user-gesture-required']});
try{
 const p=await browser.newPage({viewport:{width,height}});
 await p.route('**/*',route=>{
  const url=route.request().url();
  if(files.has(url)){
   report.assets++;
   return route.fulfill({status:200,contentType:url.endsWith('.css')?'text/css':'text/javascript',body:Buffer.from(files.get(url))});
  }
  if(url.startsWith(root)||/^(data:|blob:|about:blank)/.test(url))return route.continue();
  return route.abort();
 });
 p.on('pageerror',e=>report.errors.push(e.stack?.slice(0,420)));
 p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,420))});
 if(reproducible)await p.addInitScript(()=>{Date.now=()=>42});
 await p.goto(root+'index.html');
 await p.locator('[data-act="quick"]:visible').first().click({timeout:18000});
 await p.waitForSelector('#voyage',{timeout:12000});
 await run(p);
}finally{await browser.close()}
}
