// Follow projected labels continuously through a sail, zoom changes and resizes.
// This runner samples the public DOM on a temporary profile, without a debug build.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const out='qa/contact-layout';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:[
 '--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'
]});
const page=await browser.newPage({viewport:{width:2560,height:1080}});
page.setDefaultTimeout(36000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const keys=async(...ks)=>{for(const key of ks)await page.keyboard.press(key)};
const snap=name=>page.screenshot({path:out+'/'+name+'.png'});
const watch=async(name,frames=6)=>page.evaluate(async({name,frames})=>{
 window.pinSample.stage=name;
 for(let i=0;i<frames;i++)await new Promise(done=>requestAnimationFrame(done));
},{name,frames});
try{
 await page.goto(pathToFileURL(resolve('index.html')).href);
 await page.locator('[data-act="quick"]:visible').click();
 await page.waitForSelector('#voyage .seaLabel.chosen');
 await page.waitForSelector('.launchCurtain',{state:'detached'});
 await page.evaluate(()=>{
  const stats=window.pinSample={stage:'start',frames:0,labels:0,hidden:0,flipped:0,states:{},issues:[]};
  const sample=()=>{
   const root=document.querySelector('#voyage');
   const labels=Array.from(root.querySelectorAll('.seaLabel:not([hidden])'));
   const hud=Array.from(root.querySelectorAll('.navBrand,#passageNote,.windRose,.coursePlate,.watchButtons,#actionAtSea,.navFleet,.helmBar,.logFace,.watchMap,#navPaused:not(:empty)'));
   const blocked=hud.map(node=>[node.id||node.className,node.getBoundingClientRect()]);
   const issue=(node,what)=>{
    if(stats.issues.length<8)stats.issues.push({frame:stats.frames,stage:stats.stage,width:innerWidth,label:node.innerText,what});
   };
   stats.frames++;
   stats.labels+=labels.length;
   stats.hidden+=root.querySelectorAll('.seaLabel[hidden]').length;
   stats.states[stats.stage]=(stats.states[stats.stage]||0)+1;
   for(const node of labels){
    const r=node.getBoundingClientRect();
    if(node.classList.contains('flipped'))stats.flipped++;
    if(!r.width||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)issue(node,'viewport');
    for(const [panel,b] of blocked){
     if(r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)issue(node,panel);
    }
    const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    if(!node.contains(hit))issue(node,'click '+hit?.tagName+'.'+hit?.className);
    blocked.push([node.innerText,r]);
   }
   window.pinFrame=requestAnimationFrame(sample);
  };
  window.pinFrame=requestAnimationFrame(sample);
 });
 await watch('wide');
 await snap('wide');
 const guide=page.locator('#contactLabels [data-act="nav:contact:c0"]');
 assert.equal(await guide.isVisible(),true);
 await page.mouse.move(1240,490);
 await page.mouse.wheel(0,390);await watch('zoom',15);
 await page.mouse.wheel(0,390);await watch('far',15);await snap('far');
 await keys('Space');await page.waitForSelector('#navPaused button');
 for(const [width,height] of [[1024,768],[1280,720],[1920,1080],[2560,1080]]){
  await page.setViewportSize({width,height});
  await watch('paused-'+width);
 }
 await keys('Space');await page.waitForSelector('#navPaused button',{state:'detached'});
 await page.mouse.move(1270,498);
 await page.mouse.wheel(0,-390);await watch('near',10);await page.mouse.wheel(0,-390);
 await page.keyboard.down('d');await keys('w');
 try{await page.waitForFunction(()=>parseInt(document.querySelector('#navHeading').textContent.match(/\d+/)?.[0])>=95)}
 finally{await page.keyboard.up('d')}
 await keys('s');await watch('turn');await snap('turn');
 await keys('x','x','g');
 await page.waitForSelector('#actionAtSea [data-act="nav:contact:c0"]',{timeout:62000});
 await watch('salvage');await keys('f','g');
 await page.waitForSelector('#actionAtSea [data-act="nav:bearing"]',{timeout:62000});
 await page.waitForSelector('.approachPanel');await watch('contact',12);
 await snap('encounter');
 const result=await page.evaluate(()=>{cancelAnimationFrame(window.pinFrame);return window.pinSample});
 result.errors=errors;
 await writeFile(out+'/samples.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));
 assert.ok(result.frames>70&&result.labels>100&&result.flipped>0);
 assert.deepEqual(errors,[]);
 assert.deepEqual(result.issues,[]);
}catch(error){
 await snap('error');
 throw error;
}finally{await browser.close()}
