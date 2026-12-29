// Check the installed files and the exact ZIP used by the hidden EXE tests.
// Only release receipts and public screenshots are read. Do not open user profiles.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const project=fileURLToPath(new URL('../../',import.meta.url));
const proof=fileURLToPath(new URL('hotfix/release/',import.meta.url));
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
assert.ok(read(project,'游玩说明.txt').toString('utf8').includes('BRASSWAKE　1.9.1'));
const checked=(tag)=>{
 const r=JSON.parse(read(proof,tag+'.json').toString('utf8').replace(/^\uFEFF/,''));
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
const list={
 restart:['menu-19','one-charter','starter-compare','bell-title','bell-take','bell-pilot','bell-launch','bell-net','night-after','ash-book','ash-calf','ash-hidden','quay-1280','quay-sign-1280','home-water-1280','bay-letter','bay-underway'],
 legacy:['first-return-story','partner-harbour','lookout','opening-battle','aftermath-fix','captains'],
 bay:['m19-lights-offer','m19-lights','m19-tab','m19-log-map','m19-log','m19-choice','m19-choice-ending'],
 decks:['m19-walk-pilot','m19-walk-lamp','m19-walk-book','m19-walk','m19-dock-pier','m19-dock-hull','m19-dock','m19-album-pier','m19-album-hull','m19-album','m19-legacy'],
 battle:['m19-strike','m19-strike-dual','m19-strike-after','m19-fight','m19-fight-helm','m19-fight-hit','m19-fight-break','m19-fight-report'],
 sight:['m19-find-sun','m19-on-sun','m19-sextant','m19-sight-record','m19-sight','m19-sight-pin'],
 field:['m19-calf-notice','m19-calf-glass','m19-calf','m19-calf-outer','m19-haze','m19-haze-outer','m19-squall','m19-squall-outer'],
 map:["m19-bridge-outer","m19-forge-outer","m19-bridge","m19-belfry","m19-zero","m19-sail","m19-forge","m19-sky","m19-whale"]
};
let shots=0;
const issued=new Map();
for(const [tag,views] of Object.entries(list)){
 const report=checked(tag);
 const folder=path.resolve(project,report.diagnostic);
 const inside=path.relative(path.join(project,'qa','desktop'),folder);
 assert.match(inside,/^解压 试航 [0-9a-f]{32}[\\/]QA[\\/][0-9a-f]{32}$/i);
 assert.equal(read(path.resolve(folder,'../..'),'files.sha256').toString('utf8').replace(/^\uFEFF/,''),manifest);
 for(const name of views){
  const data=read(folder,name+'.png');
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
  assert.ok(data.readUInt32BE(16)>=1200&&data.readUInt32BE(20)>=700&&data.length>60000,name);
  issued.set(name+'.png',digest(data));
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
 const rec=JSON.parse(read(proof,key+'.json').toString('utf8'));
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
 const views=[key+'.png'];
 if(scene==='enter')views.push(key+'-hits.png');
 if(scene!=='watch')views.push(key+'-report.png',key+'-sea.png');
 assert.equal(Object.keys(rec.shots).length,views.length);
 for(const name of views){
  const data=read(folder,name);
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
  assert.equal(digest(data),rec.shots[name],name);
  issued.set(name,rec.shots[name]);earlyShots++;
 }
}
assert.equal(earlyIds.size,early.length);
// Anchor the original log and isolated fault test to the scripts that
// actually ran. Never use a successful load of a battle as the baseline.
const previous=read(proof,'../before/files.sha256');
assert.equal(digest(previous),'A1E8AC21F867106DF98FB30CCF311CDDB1C6EEC1EC810AFDD8C96CB568099748');
const before=previous.toString('utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
assert.equal(before.length,entries.size);
const changed=before.filter(row=>!manifest.includes(row)).map(row=>row.slice(66)).sort();
assert.deepEqual(changed,['Content/game/brasswake.js','游玩说明.txt','烬潮.exe'].sort());
const original=read(proof,'../before/old.log').toString('utf8');
assert.ok(original.includes(before.find(row=>row.endsWith('  Content/game/brasswake.js')).slice(0,64)));
assert.ok(original.includes('ReferenceError: t is not defined')&&original.includes('reproduced stuck clock = true'));
const recovery=read(proof,'../repro/fault.log').toString('utf8');
assert.ok(recovery.includes(zipHash)&&recovery.includes(digest(read(project,'Content/game/brasswake.js'))));
assert.ok(recovery.includes('new battle advances after failed sea frame = true')&&recovery.trimEnd().endsWith('PASS'));
const finished=read(proof,'../tests/home.log').toString('utf8').trim().split(/\r?\n/).map(row=>JSON.parse(row));
assert.deepEqual(finished.map(r=>r.desktop).sort(),['backup','enter','sail','save','withdraw']);
for(const f of finished){
 assert.equal(f.lifts,1);
 assert.equal(f.crewShips,2);
 assert.equal(f.duel,'');
 assert.equal(f.secondFee,0);
 assert.equal(f.quest,'t_bill');
}
const copies=readdirSync(proof).filter(name=>name.endsWith('.png'));
assert.ok(copies.length>0);
for(const name of copies)assert.equal(digest(read(proof,name)),issued.get(name),'证据与独立版实拍不一致 '+name);
for(const [,name] of read(proof,'../README.md').toString('utf8').matchAll(/\]\(release\/([^)]+\.png)\)/g))
 assert.ok(copies.includes(name),'缺少已引用的实拍 '+name);
console.log(JSON.stringify({version:'1.9.1',earlyProcesses:earlyIds.size,earlyShots,homecomings:finished.length,changed,zipHash,zipBytes:statSync(path.join(project,zip)).size,manifestFiles:entries.size,newProcesses:restart.processes,legacyProcesses:legacy.processes,missingContentDetected:true,shots,groups:Object.keys(list),verifiedCopies:copies.length,originPlates:plates.length,pickupSeconds:pickup[3]}));
