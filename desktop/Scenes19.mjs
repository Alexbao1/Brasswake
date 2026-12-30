// Checksummed ordinary saves, exclusively for a fresh, unpacked EXE test directory.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {raised,pack,beginning} from '../qa/Windows-1.9/inlet/voyages.mjs';
import {returnTrip,meet} from '../qa/Windows-1.9/inlet/back.mjs';
import {fileLight} from '../src/game/coveEvents.js';
import {startCareer,actStory,sortie} from '../src/game/campaign.js';
import {Convoy,drive,toggleAnchor,holdCourse} from '../src/game/voyage.js';
import {read} from '../src/game/story.js';
import {movingFront,fronts,weatherField} from '../src/game/weather.js';
import {addShip} from '../src/game/company.js';
import {serialized,parseArchive} from '../src/ui/archive.js';

const old=JSON.parse(await readFile(new URL('../src/story/lowtide.json',import.meta.url),'utf8'));
function deposit(choice=0){
 const v=raised();
 fileLight(v,'white');
 v.n.respite[0]=v.c.day+4;
 const {c}=returnTrip(v.c);
 if(!c?.tide.paid||c.fleet.length!==2)throw Error('log not deposited');
 if(choice<0)return c;
 for(const i of [choice,0]){
  read(pack,c.story,c.at,999);
  const why=actStory(c,pack,i);
  if(why)throw Error(why);
 }
 return c;
}
import {inkScenes} from './Scenes110.mjs';
const scenes={
 ...inkScenes,
 // Use a moving ship inside the same front as the original stationary test.
 // Start the sails and reach speed through the normal convoy update.
 'ink-wash'(){
  const v=beginning(32),{c,n,lead}=v;
  c.firstRun.lesson='skip';n.guide=false;n.viewMode='chart';n.time=746;
  const q=movingFront(fronts[11],c.day,780);
  Object.assign(lead,{x:q.x+28,z:q.z-140,h:1.63});
  holdCourse(n,lead.h);
  const anchor=toggleAnchor(n);if(anchor)throw Error(anchor);
  v.step(4);const sail=drive(n,2);if(sail)throw Error(sail);v.step(30);
  if(n.report||n.anchor!=='up'||lead.speed<3||weatherField(c).zone?.kind!=='wind')throw Error('missing squall run');
  return c;
 },
 // Pre-existing auto slot for the real new-story confirmation.
 strike(){return beginning().c},
 legacy(){
  const c=startCareer({lead:'kite',seed:6,pack:old});
  new Convoy(c);
  c.cruise.coastEdition=1;
  return c;
 },
 lights(){const v=raised();v.c.firstRun.lesson='done';return v.c},
 log(){const c=deposit();new Convoy(c);return c},
 sight(){
  const {c,n,lead}=beginning();
  c.firstRun.lesson='skip';n.guide=false;n.viewMode='pilot';
  // Keep the old underway instrument as a separate compatibility case.
  // Test the mounted lens in m19-ink-lens and paired impressions in m19-ink-south.
  delete c.emberKit;delete n.ember;
  Object.assign(lead,{x:1186,z:552,h:.76});
  return c;
 },
 calf(){
  const c=scenes.sight(),n=c.cruise;n.time=13.6*8+5.2;
  return c;
 },
 dock(){return deposit()},
 album(){return deposit(1)},
 choice(){return deposit(-1)},
 fight(){
  const v=raised();
  v.c.firstRun.lesson='done';
  if(!meet(v,true))throw Error('no contact');
  return v.c;
 },
 walk(){
  const v=beginning();
  v.c.firstRun.lesson='skip';
  v.n.guide=false;v.n.viewMode='pilot';
  holdCourse(v.n,24*Math.PI/180);toggleAnchor(v.n);v.step(4);drive(v.n,1);v.step(10);
  return v.c;
 },
 tab(){
  const c=deposit();
  const ship=addShip(c,'hive','海战专项');
  if(!c.fleet.includes(ship.id))c.fleet.push(ship.id);
  const err=sortie(c,'patrol',1);
  if(err)throw Error(err);
  return c;
 }
};
for(const [key,x,z,bearing] of [
 ['bridge',9188,8899,48],['belfry',9050,7720,133],['zero',39600,-16400,339],
 ['sail',-12110,27148,183],['forge',24097,-69906,29],['sky',114025,-56318,108],['whale',84086,34978,185]
])scenes[key]=()=>{
 const {n,c,lead}=beginning();c.firstRun.lesson='skip';n.guide=false;n.viewMode='pilot';
 Object.assign(lead,{x,z,h:(bearing-90)*Math.PI/180});
 return c;
};
for(const key of ['haze','squall'])scenes[key]=()=>{
 const {n,c,lead}=beginning();c.firstRun.lesson='skip';n.guide=false;n.viewMode='pilot';n.time=780;
 const q=movingFront(fronts[11],c.day,n.time);
 Object.assign(lead,{x:q.x-(key==='haze'?q.r+1590:0),z:q.z,h:.45});
 const a=weatherField(c);
 if(a.bank?.kind!=='wind'||(key==='squall')!==(a.zone?.kind==='wind'))throw Error('no wind bank');
 return c;
};
const dir=process.argv[2]?resolve(process.argv[2]):null;
if(dir){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'../qa/desktop');
 if(!/^[0-9a-f]{32}$/.test(basename(dir))||basename(dirname(dir))!=='QA'||resolve(dir,'../../..')!==root)
  throw Error('仅可写入独立桌面测试存档');
}
const names=dir?process.argv.slice(3):Object.keys(scenes).map(k=>'m19-'+k);
const snapshots=[];
for(const name of names){
 const key=name.slice(4);
 if(!name.startsWith('m19-')||!Object.hasOwn(scenes,key))throw Error('未知场景 '+name);
 const c=scenes[key](),data=serialized(c);
 try{parseArchive(data,key==='legacy'?old:pack)}catch(e){throw Error(name+' '+e.message,{cause:e})}
 snapshots.push({name,data});
 console.log(name,c.fleet.length,c.story?.at,c.cruise?.viewMode||'default',c.battle?.spec?.name||'');
}
if(dir){
 await mkdir(join(dir,'Saves'),{recursive:true});
 const write=(key,value)=>writeFile(join(dir,key),value,{flag:'wx'});
 await write('Saves/slot.0.json',snapshots[0].data);
 for(const {name,data} of snapshots)await write(name+'.json',data);
 await write('coasts.txt',names.join('\n'));
 await write('test.txt','Meridian scenes\n');
}
