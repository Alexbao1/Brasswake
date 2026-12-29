import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const args=process.argv.slice(2);
const W=+(process.env.W||1280),H=+(process.env.H||720);
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
let issues=[];
try{
 const page=await browser.newPage({viewport:{width:W,height:H}});
 await mkdir('qa/shots',{recursive:true});
 page.on('pageerror',e=>console.error('PAGE ERR',e.stack?.slice(0,1200)));
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,1600))});
 page.on('requestfailed',req=>console.log('FAILED',req.url().slice(-40)));
 await page.goto(pathToFileURL(resolve('index.html')).href);
 await page.waitForFunction(()=>window.__brass,null,{timeout:4800});
 const evaluate=async(code)=>page.evaluate(source=>{const a=window.__brass;return eval(source)},code);
 const screenshot=async name=>{
  await page.waitForTimeout(name==='home'?1210:525);
  const state=await page.evaluate(()=>{
   const a=window.__brass,report=[];
   const els=[...document.querySelectorAll('#screen *,#modal *')].filter(el=>el.clientHeight>5&&el.clientWidth>5);
   for(const el of els){
    const style=getComputedStyle(el);
    const rect=el.getBoundingClientRect();
    if(style.display==='inline'||el.tagName==='svg'||el.tagName==='CANVAS'||el.classList.contains('ellipsis'))continue;
    const scroll=el.closest('.scroll');
    const any=el.scrollWidth-el.clientWidth>6||el.scrollHeight-el.clientHeight>6;
    if(style.overflowY==='auto'||style.overflowX==='auto'){
     if(el.scrollWidth-el.clientWidth>6)report.push(['x-scroll',el.className,el.scrollWidth-el.clientWidth]);
     continue;
    }
    if(!any)continue;
    if(el.querySelector('.hugeRing')||el.classList.contains('hugeRing')||el.classList.contains('coreRoom')||el.classList.contains('portStage'))continue;
    report.push([el.tagName,el.className?.toString().slice(0,32),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,el.textContent.trim().slice(0,28)]);
   }
   return {id:a.page,count:a.frames,err:a.graphicsError||false,report};
  });
  if(state.report.length)issues.push([name,state.report]);
  console.log(name,state.id,state.count||0,state.err?'GRAPHICS ERROR':'',JSON.stringify(state.report.slice(0,4)));
  await page.screenshot({path:'qa/shots/'+name+'.png'});
 };
 for(const x of args){
  if(x.startsWith('!')){console.log('eval',String(await evaluate(x.slice(1))).slice(0,200));continue}
  if(x.startsWith('~')){await page.waitForTimeout(+x.slice(1));continue}
  if(x.startsWith('=')){await screenshot(x.slice(1));continue}
  if(x.startsWith('@')){await page.keyboard.press(x.slice(1));continue}
  if(x.startsWith('%')){await evaluate('a.click('+JSON.stringify(x.slice(1))+')');continue}
  const surface=await page.locator('#modal .modalCard:visible').count()?'#modal ':'';
  const el=page.locator(surface+'[data-act="'+x+'"]:visible').first();
  try{await el.click({timeout:3800})}catch(error){console.error('AT',x,await evaluate('a.page+" "+a.modal?.kind'));await screenshot('failed');throw error}
 }
}finally{
 await browser.close();
 await writeFile('qa/review-'+W+'.json',JSON.stringify(issues,null,1));
}
