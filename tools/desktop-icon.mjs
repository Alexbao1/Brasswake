// Convert the project's existing vector emblem to an application icon at build time.
import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
const svg=await readFile('assets/emblem.svg','utf8');
const b=await chromium.launch({headless:true,channel:'chrome',args:['--disable-background-networking']});
try {
 const p=await b.newPage();
 await p.evaluate(async text=>{
  const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text);
  await img.decode();window.emblem=img;
 },svg);
 const sizes=[16,24,32,48,64,128,256],header=Buffer.alloc(6+sizes.length*16),png=[];
 header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4);
 let o=header.length;
 for(const [i,size] of sizes.entries()){
  const data=await p.evaluate(n=>{
   const c=document.createElement('canvas');c.width=c.height=n;
   const g=c.getContext('2d');g.fillStyle='#071f31';g.beginPath();g.roundRect(0,0,n,n,n*.2);g.fill();
   g.drawImage(window.emblem,0,0,n,n);return c.toDataURL('image/png').split(',')[1];
  },size);
  const buf=Buffer.from(data,'base64');
  const j=6+i*16;
  header[j]=header[j+1]=size%256;
  header.writeUInt16LE(1,j+4);header.writeUInt16LE(32,j+6);
  header.writeUInt32LE(buf.length,j+8);header.writeUInt32LE(o,j+12);
  o+=buf.length;png.push(buf);
 }
 await writeFile('desktop/brasswake.ico',Buffer.concat([header,...png]));
}finally{await b.close()}
