// Reproduce the two portrait boards from the live UI artwork, without
// changing the composition of the game or opening a player profile.
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CAPTAINS} from '../src/game/captains.js';
import {likenessOf} from '../src/ui/marinerArt.js';
import assert from 'node:assert/strict';

const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-component-update']});
try{
 for(const rare of [true,false]){
  const count=rare?6:4,kind=rare?'legend':'common';
  const people=Object.values(CAPTAINS).filter(p=>p.rare===rare);
  assert.equal(people.length,2*count);
  const p=await b.newPage({viewport:{width:count*210,height:980}});
  await p.goto(pathToFileURL(resolve('qa/船长辨识对照.html')).href);
  await p.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <base href="${pathToFileURL(resolve('.')).href}/">
  <style>
   *{box-sizing:border-box}body{margin:0;background:#061c27;color:#ffdf9e;display:grid;grid-template-columns:repeat(${count},210px);font-family:"Microsoft YaHei",sans-serif}
   article{display:grid;grid-template-rows:380px 90px;justify-items:center;height:490px;padding:10px}
   .marinerFace,.marinerPoster{position:relative;display:block;overflow:hidden;outline:1px solid #be975a}
   .marinerFace{width:74px;height:74px;border-radius:50%}
   .marinerPoster{width:190px;height:380px}
   .marinerFace i,.marinerPoster i{position:absolute;display:block;inset:-3%;background-repeat:no-repeat}
   .marinerPoster i{inset:-.25%}
   footer{display:flex;gap:19px;width:177px;align-items:center;justify-content:flex-start}
   b{font-size:22px;letter-spacing:.09em;white-space:nowrap}
   small{color:#a5dae1;font-size:15px;display:block;letter-spacing:.07em;margin-top:4px}
  </style>
  ${people.map(u=>`<article>${likenessOf(u,true)}<footer>${likenessOf(u)}<div><b>${u.name}</b><small>${u.trait}</small></div></footer></article>`).join('')}</html>`);
  const records=await p.evaluate(async()=>{
   await document.fonts.ready;
   const loaded=await Promise.all([...document.querySelectorAll('article')].map(async card=>{
    const imgs=[...card.querySelectorAll('i i')];
    const ids=await Promise.all(imgs.map(async a=>{
     const img=new Image();img.src=a.style.backgroundImage.slice(5,-2);await img.decode();
     return [img.src,a.style.backgroundPosition];
    }));
    return {sheet:ids[0][0]===ids[1][0],face:ids[1].join(':'),full:ids[0].join(':'),fits:card.scrollWidth===card.clientWidth&&card.scrollHeight===card.clientHeight};
   }));
   return loaded;
  });
  assert.ok(records.every(row=>row.fits&&row.sheet));
  for(const key of ['face','full'])assert.equal(new Set(records.map(row=>row[key])).size,people.length);
  await p.screenshot({path:'qa/portrait-watch-'+kind+'.png'});
  await p.close();
  console.log(kind,people.length,'matched headshots and posters');
 }
}finally{await b.close()}
