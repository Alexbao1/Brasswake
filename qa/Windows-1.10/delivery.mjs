// Check the installed files and the exact ZIP used by the hidden EXE tests.
// Only release receipts and public screenshots are read. Do not open user profiles.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,statSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const project=fileURLToPath(new URL('../../',import.meta.url));
const {version}=JSON.parse(readFileSync(path.join(project,'package.json'),'utf8'));
assert.match(version,/^\d+\.\d+\.\d+$/);
// Keep the original tenth-iteration proof. Each release needs its own
// screenshots and receipts, even when only the version string changes.
const proof=path.join(project,'qa','Windows-'+version,'release');
const read=(base,name)=>readFileSync(path.join(base,name));
const digest=data=>createHash('sha256').update(data).digest('hex').toUpperCase();
const zip='dist/烬潮-Windows-x64.zip';
const zipHash=digest(read(project,zip));
const manifest=read(project,'files.sha256').toString('utf8').replace(/^\uFEFF/,'');
const entries=new Map();
for(const row of manifest.trimEnd().split(/\r?\n/)){
 const [,hash,name]=row.match(/^([0-9A-F]{64})  (.+)$/)??[];
 assert.ok(name&&/^(?:Content\/|Runtime\/|烬潮\.exe(?:\.config)?$|游玩说明\.txt$)/.test(name),row);
 assert.equal(path.posix.normalize(name),name);
 assert.ok(!name.includes('\\')&&!entries.has(name.toLowerCase()),name);
 assert.equal(digest(read(project,name)),hash,name);
 entries.set(name.toLowerCase(),name);
}
for(const dir of ['Content','Runtime']){
 const folder=path.join(project,dir);
 for(const entry of readdirSync(folder,{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue;
  const rel=path.relative(project,path.join(entry.parentPath,entry.name)).split(path.sep).join('/');
  assert.ok(entries.has(rel.toLowerCase()),'运行目录中有未入清单文件 '+rel);
 }
}
for(const name of ['烬潮.exe','烬潮.exe.config','游玩说明.txt','Content/game/ship-portraits.js','Content/game/brasswake.js','Content/index.html'])
 assert.equal(entries.get(name.toLowerCase()),name);
const main=read(project,'Content/game/brasswake.js').toString('utf8');
for(const key of ['__wakeMeter','compareOrderOfSampling','readSeaFrame','wave-squall','compareWaveSurface'])
 assert.ok(!main.includes(key),'测试脚本进入运行包 '+key);
assert.ok(read(project,'游玩说明.txt').toString('utf8').includes('BRASSWAKE　'+version+'　'));
assert.ok(main.includes('BRASSWAKE　'+version+'</span>'));
// A new desktop build has one run prefix. Only collect files verified by
// the checks below. Never copy an archive, profile or WebView cache.
const collect=process.argv[2]==='--gather'?process.argv[3]:null;
if(process.argv.length>2)assert.ok(collect&&/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(collect),'--gather <run prefix>');
const receipts=new Map();
const checked=(tag)=>{
 const data=read(proof,collect?'../gui/'+collect+tag+'.json':tag+'.json');
 const r=JSON.parse(data.toString('utf8').replace(/^\uFEFF/,''));
 receipts.set(tag+'.json',data);
 assert.equal(r.sha256,zipHash,tag+' 解压的 ZIP 不同');
 assert.ok(r.log.includes('PASS')&&!r.log.some(s=>s.startsWith('FAIL')),tag);
 return r;
};
const restart=checked('restart'),legacy=checked('legacy');
for(const [test,count] of [[restart,2],[legacy,5]]){
 assert.equal(test.processes,count);
 assert.equal(test.verifiedFiles,entries.size);
 assert.equal(test.log.filter(line=>line==='PASS').length,count);
}
assert.equal(legacy.missingContentDetected,true);
assert.equal(legacy.captain,'lin');
assert.deepEqual(legacy.rareParts,['echo','lamp']);
assert.equal(legacy.savedCargo,12);
assert.ok(legacy.shots>0&&legacy.reports===1);
assert.ok(restart.log.includes('one pickup after reading, quantized within one pulse = true'));
assert.ok(restart.log.includes('day, night, story, battle and harbour music files = true'));
const recorded=restart.log.find(s=>s.startsWith('score bridge '));
const starts=JSON.parse(JSON.parse(recorded.slice('score bridge '.length)));
const pickup=starts.find(row=>!row[1]&&Math.abs(row[4]-(28*60/118-.063))<.0001);
assert.ok(pickup&&pickup[3]>-.01&&pickup[3]<.56);
for(const name of ['port','stars','watch','strait','night']){
 const key='content/assets/score-'+name+'.wav';
 assert.ok(entries.has(key),key);
 assert.equal(digest(read(project,entries.get(key))),digest(read(project,'assets/score/'+name+'.wav')));
}
const plates=[...entries.values()].filter(n=>/^Content\/assets\/origin-.*\.png$/.test(n));
assert.equal(plates.length,12);
for(const f of plates.concat(['clockfall','ashwhale','whitequay'].map(n=>'Content/assets/'+n+'.png'))){
 assert.equal(digest(read(project,f)),digest(read(project,f.slice('Content/'.length))),f);
}
const checks={
 nav:['a single angle costs nothing','two printed angles, one film','copy the visible angles through the six inputs','place an intentionally manual cross on paper',
  'return via focused desk','different pencil fix, film not charged twice','lamp without a film','a distant light without film'],
 fleet:['no shot when entering aim','only starboard reloading','cancel leaves both guns ready','buy through supply counter','turn the auction preview','switch to actual local stock','walk up ladder'],
 routes:['short time still 1x','orbit keeps rate','lamp without a film','walk in a moving hull'],
 restart:["the player's line is not a title",'real rescue outcome','one ship, local voyage','after restart, the right log'],
 fight:['reference only, no automatic helm setting','real skiff objective','pencil on paper, no hidden mark']
};
const list={
 restart:['menu-19','one-charter','starter-compare','bell-title','bell-take','bell-pilot','bell-launch','bell-net','night-after','ash-book','ash-calf','ash-hidden','quay-1280','quay-sign-1280','home-water-1280','bay-letter','bay-underway'],
 legacy:['first-return-story','partner-harbour','lookout','opening-battle','legacy-point-aim','aftermath-fix','captains'],
 nav:['m19-ink-lens-a-sight-record','m19-ink-lens-b-sight-record','m19-ink-lens-blank','m19-ink-lens-read','m19-ink-lens','m19-ink-lens-zoom','m19-ink-lens-mark','m19-ink-lens-replot',
   'm19-ink-bellport-scope','m19-ink-bellport-lamp','m19-ink-bellport-call','m19-ink-bellport-chart','m19-ink-far','m19-ink-far-scope','m19-ink-far-finder'],
 fight:['m19-fight','m19-fight-helm','qa-skiff-lead-1','qa-skiff-lead-2','m19-fight-hit','m19-fight-break','m19-fight-report','m19-sight','m19-sight-pin','m19-choice','m19-choice-ending'],
 fleet:['m19-ink-bell-dialogue','m19-ink-bell','m19-ink-bell-fire','m19-ink-aim','m19-ink-aim-shot','m19-ink-shop','m19-ink-shop-spares','m19-ink-shop-receipt','m19-ink-shop-auction','m19-ink-shop-stock','m19-ink-room','m19-ink-room-rise','m19-ink-room-steps'],
 routes:['m19-ink-cruise-start','m19-ink-cruise','m19-ink-south-lamp','m19-ink-south-call','m19-ink-south-chart','m19-ink-wind-lamp','m19-ink-wind-call','m19-ink-wind-chart','m19-walk-pilot','m19-walk-lamp','m19-walk-book','m19-walk']
};
let shots=0;
const issued=new Map();
const originals=new Map();
function remember(name,folder,hash){
 assert.match(name,/^[a-z0-9-]+\.png$/i);
 assert.ok(!issued.has(name),'Duplicate release proof: '+name);
 issued.set(name,hash);
 originals.set(name,folder);
}
for(const [tag,views] of Object.entries(list)){
 const report=checked(tag);
 const folder=path.resolve(project,report.diagnostic);
 for(const item of checks[tag]??[])assert.ok(report.log.some(s=>s.includes(item+' = true')),tag+' / '+item);
 const actual=read(folder,'test.txt').toString('utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 assert.deepEqual(report.log,actual,tag+' / actual log');
 const inside=path.relative(path.join(project,'qa','desktop'),folder);
 assert.match(inside,/^解压 试航 [0-9a-f]{32}[\\/]QA[\\/][0-9a-f]{32}$/i);
 assert.equal(read(path.resolve(folder,'../..'),'files.sha256').toString('utf8').replace(/^\uFEFF/,''),manifest);
 for(const name of views){
  const data=read(folder,name+'.png');
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
  assert.ok(data.readUInt32BE(16)>=1200&&data.readUInt32BE(20)>=700&&data.length>60000,name);
  remember(name+'.png',folder,digest(data));
  shots++;
 }
}
// Check the isolated recovery receipts only. The player archives are not
// an input to npm run qa:delivery, and are never included in the product.
const early=['enter','watch','sail','withdraw','save','backup'];
const earlyIds=new Set();
let earlyShots=0;
for(const scene of early){
 const key='m19-early-'+scene;
 const rec=JSON.parse(read(proof,'../hotfix/release/'+key+'.json').toString('utf8'));
 assert.equal(rec.zipHash,zipHash,key);
 assert.equal(rec.key,key);
 assert.match(rec.id,/^[0-9a-f]{32}$/);
 assert.match(rec.folder,/^qa\/desktop\/白鲸湾提前接敌 [0-9a-f]{32}\/QA\/[0-9a-f]{32}$/);
 assert.equal(path.basename(rec.folder),rec.id);
 earlyIds.add(rec.id);
 const folder=path.resolve(project,rec.folder);
 assert.equal(read(path.resolve(folder,'../..'),'files.sha256').toString('utf8').replace(/^\uFEFF/,''),manifest);
 const text=read(folder,'test.txt');
 assert.equal(digest(text),rec.log);
 const checks=text.toString('utf8').trimEnd();
 assert.ok(checks.endsWith('PASS')&&!checks.includes('= false'),key);
 assert.equal(rec.route,'c0');
 if(scene==='sail')assert.ok(rec.range>352);
 else assert.ok(rec.range>350&&rec.range<=352);
 const commands={save:28,backup:14}[scene]??0;
 assert.equal(rec.commandsIn,commands);
 if(!commands)assert.ok(checks.includes('F available before lookout = true'));
 if(scene==='watch'){
  assert.equal(rec.result,'report');
  assert.ok(checks.includes('lookout without forced battle = true'));
 }else{
  assert.ok(rec.timer>0&&rec.duration>rec.timer);
  assert.equal(rec.commandsSaved,commands);
  assert.match(rec.result,/继续寻找白布箱/);
  assert.ok(checks.includes('no script errors on return = true'));
  assert.ok(checks.includes('Objective: '+(scene==='save'?'脱离接战':'击退快艇')));
  assert.equal(rec.reward,scene==='enter'||scene==='save'?180:0);
  if(scene==='enter')assert.ok(checks.includes('mainMenu = true')&&checks.includes('confirmed broadside 2'));
  if(scene==='withdraw')assert.ok(checks.includes('b:wing:retreat = true')&&rec.result.includes('甩开'));
 }
 if(scene==='enter'){
   assert.equal(checks.split('pointer on sea 0 = true').length-1,2);
   assert.equal(checks.split('keyboard KeyQ = true').length-1,2);
   for(const i of [1,2]){
     const name='qa-pre-log-lead-'+i+'.png';
     const shot=read(folder,name);
     assert.equal(shot.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
     remember(name,folder,digest(shot));earlyShots++;
   }
 }
 const views=[key+'.png'];
 if(scene==='enter')views.push(key+'-hits.png');
 if(scene!=='watch')views.push(key+'-report.png',key+'-sea.png');
 assert.equal(Object.keys(rec.shots).length,views.length);
 for(const name of views){
  const data=read(folder,name);
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
  assert.equal(digest(data),rec.shots[name],name);
  remember(name,folder,rec.shots[name]);earlyShots++;
 }
}
assert.equal(earlyIds.size,early.length);
const finished=read(proof,'../hotfix/home.log').toString('utf8').trim().split(/\r?\n/).map(row=>JSON.parse(row));
assert.deepEqual(finished.map(r=>r.desktop).sort(),['backup','enter','sail','save','withdraw']);
for(const f of finished){
 assert.equal(f.lifts,1);
 assert.equal(f.crewShips,2);
 assert.equal(f.duel,'');
 assert.equal(f.secondFee,0);
 assert.equal(f.quest,'t_bill');
}
const test=read(proof,'../full.log').toString('utf8');
const total=Number(test.match(/ℹ tests (\d+)/)?.[1]);
assert.ok(total>1659&&test.includes('ℹ pass '+total)&&test.includes('ℹ fail 0')&&test.includes('ℹ skipped 0'));
const trial=JSON.parse(read(proof,'../trials/all.log').toString('utf8').replace(/^\uFEFF/,''));
assert.equal(trial.rules,12);
assert.equal(trial.summary.rows,192);
assert.deepEqual(trial.issues,[]);
// Guard the claims in the playable guide as well as the screenshots.
const runData=name=>JSON.parse(read(proof,'../'+name+'.json').toString('utf8').replace(/^\uFEFF/,''));
const wind=runData('helm/wind-track');
assert.equal(wind.samples.length,84);
assert.equal(new Set(wind.samples.map(q=>[q.type,q.off,q.action].join('/'))).size,84);
assert.ok(wind.samples.every(q=>q.firstPush>0&&q.makeWay>0&&q.outOfSector>0&&q.outOfSector<=120));
assert.equal(Math.max(...wind.samples.map(q=>q.makeWay)),34.9);
const ports=['close','reach','reach30','chart60'].map(name=>runData('ports/'+name));
const counts=[];
for(const rows of ports){
 assert.equal(rows.length,24);
 assert.equal(new Set(rows.map(p=>p.id)).size,12);
 assert.ok(rows.every(p=>!p.impacts&&p.moved>300));
 for(const p of rows.filter(p=>p.filled)){
  assert.equal(p.filled,3);assert.equal(p.duplicate,'已靠泊');
  assert.ok(p.offset<=p.radius&&p.anchor>=p.brake&&p.brake>0);
 }
 counts.push([false,true].map(v=>rows.filter(p=>p.correct===v&&p.filled===3).length));
}
assert.deepEqual(counts,[[12,12],[6,11],[6,11],[6,12]]);
const direct=rows=>rows.filter(r=>!r.correct);
assert.deepEqual(direct(ports[1]),direct(ports[2]));
assert.deepEqual(direct(ports[1]),direct(ports[3]));
for(const rows of ports.slice(1)){
 assert.deepEqual(rows.filter(r=>r.correct).map(p=>[p.id,p.day,p.start]),
  direct(ports[1]).map(p=>[p.id,p.day,p.start]));
}
assert.equal(ports[3].find(p=>p.id==='r40'&&p.chart).offset,91);
if(collect){
 mkdirSync(proof,{recursive:true});
 for(const [name,folder] of originals){
  const png=read(folder,name);
  assert.equal(digest(png),issued.get(name));
  writeFileSync(path.join(proof,name),png);
 }
 for(const [name,data] of receipts)writeFileSync(path.join(proof,name),data);
}
const copies=readdirSync(proof).filter(name=>name.endsWith('.png'));
assert.equal(copies.length,issued.size);
for(const name of copies)assert.equal(digest(read(proof,name)),issued.get(name),'证据与独立版实拍不一致 '+name);
for(const [,name] of read(proof,'../README.md').toString('utf8').matchAll(/\]\(release\/([^)]+\.png)\)/g))
 assert.ok(copies.includes(name),'缺少已引用的实拍 '+name);
console.log(JSON.stringify({version,earlyProcesses:earlyIds.size,earlyShots,homecomings:finished.length,zipHash,zipBytes:statSync(path.join(project,zip)).size,manifestFiles:entries.size,tests:total,newProcesses:restart.processes,legacyProcesses:legacy.processes,missingContentDetected:true,shots,groups:Object.keys(list),verifiedCopies:copies.length,windRuns:wind.samples.length,portComparisons:counts,originPlates:plates.length,pickupSeconds:pickup[3]}));
