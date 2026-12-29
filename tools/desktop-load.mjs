// Optional QA companion to Verify.ps1. Machine totals only. No process
// enumeration, application names, player profiles or background jobs.
import {cpus,freemem,totalmem} from 'node:os';
import {stat} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
const [label='last',limit='320']=process.argv.slice(2);
const seconds=Number(limit);
if(!['last','coast','helm','first-voyage'].includes(label)||!Number.isInteger(seconds)||seconds<1||seconds>900)
 throw Error('用法 node tools/desktop-load.mjs last|coast|helm|first-voyage [秒数，最多 900]');
const result=new URL('../qa/desktop-'+label+'.json',import.meta.url);
async function modified(){
 try{return (await stat(result)).mtimeMs}
 catch(e){if(e.code==='ENOENT')return 0;throw e}
}
const round=n=>Math.round(10*n)/10,gib=n=>round(n/2**30);
function reading(){
 let total=0,idle=0;
 const processors=cpus();
 for(const c of processors){
  total+=Object.values(c.times).reduce((s,x)=>s+x,0);
  idle+=c.times.idle;
 }
 return {total,idle,logical:processors.length,freeGiB:gib(freemem())};
}
const initial=await modified(),began=Date.now(),samples=[];
let prev=reading(),status='sample limit';
while(Date.now()-began<seconds*1000){
 await delay(1000);
 const at=Date.now(),curr=reading(),dt=curr.total-prev.total;
 if(dt>0&&curr.logical===prev.logical)samples.push({
  atSec:round((at-began)/1000),busyPercent:round(100*(1-(curr.idle-prev.idle)/dt)),freeGiB:curr.freeGiB
 });
 prev=curr;
 if(await modified()!==initial){status='report updated';break}
}
const busy=samples.map(x=>x.busyPercent).sort((a,b)=>a-b);
const quantile=q=>busy[Math.ceil(busy.length*q)-1];
console.log(JSON.stringify({scope:'All processes on the host, including unrelated activity; no GPU data',beganUTC:new Date(began).toISOString(),
 label,logical:prev.logical,totalGiB:gib(totalmem()),status,median:quantile(.5),p95:quantile(.95),peak:quantile(1),
 lowestFreeGiB:Math.min(...samples.map(q=>q.freeGiB)),samples},null,2));
