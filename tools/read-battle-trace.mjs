// Read local renderer traces only. Aggregate by thread and duration. Avoid
// persisting raw renderer event arguments in the public evidence index.
import {createInterface} from 'node:readline';
import {createReadStream} from 'node:fs';
import {realpath} from 'node:fs/promises';
import {relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const folder=await realpath(fileURLToPath(new URL('../qa/desktop',import.meta.url)));
const source=await realpath(resolve(process.argv[2],'battle-events.ndjson'));
const name=relative(folder,source).split(sep).join('/');
if(!/^解压 试航 [0-9a-f]{32}\/QA\/[0-9a-f]{32}\/battle-events\.ndjson$/.test(name))throw Error('仅允许读取独立战斗跟踪');
const rows=[],threads=new Map(),markers=[];
let n=0;
for await(const line of createInterface({input:createReadStream(source),crlfDelay:Infinity})){
 const bucket=JSON.parse(line).value;
 if(!bucket?.length)continue;
 for(const e of bucket){
  n++;
  const thread=e.pid+'-'+e.tid;
  if(e.name==='thread_name')threads.set(thread,e.args.name);
  if(e.name.startsWith('wake-gap-'))markers.push({t:e.ts,label:e.name,gap:+e.name.split('-').at(-1)});
  if(e.ph==='X'&&e.dur>=500)rows.push({thread,t:e.ts,d:e.dur,name:e.name});
 }
}
const ms=q=>Math.round(q/100)/10;
console.log(JSON.stringify({events:n,timeline:markers.map(({t,label,gap})=>{
 const start=t-gap*1000;
 const match=rows.filter(q=>q.t+q.d>=start-8000&&q.t<t);
 const tasks=match.sort((a,b)=>b.d-a.d).slice(0,18).map(q=>[threads.get(q.thread)||q.thread,q.name,ms(q.t-start),ms(q.d)]);
 return {label,gap,tasks};
})},null,2));
