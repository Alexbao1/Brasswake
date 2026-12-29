// Run without options to verify a delivery. --archive <test> checks and
// copies one completed diagnostic run before its next run overwrites the
// temporary JSON. Never read a WebView profile, a save or a user's game.
import {createHash} from 'node:crypto';
import {copyFileSync,mkdirSync,readFileSync,statSync,readdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const project=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const evidence=path.join(project,'qa','Windows-1.5'),dist=path.join(project,'dist');
const collect=process.argv[2]==='--archive';
const group=collect?process.argv[3]:null;
const alternate=process.argv[collect?4:2];
if(alternate!==undefined)assert.match(alternate,/^烬潮-更新-[a-f0-9]{10}$/);
const installed=alternate?path.join(dist,alternate):project;
const zip=path.join(dist,'烬潮-Windows-x64.zip');
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex').toUpperCase();
const sha256=hash(zip),manifest=path.join(installed,'files.sha256');
const entries=readFileSync(manifest,'utf8').trimEnd().split(/\r?\n/);
for(const line of entries){
 const match=/^([A-F0-9]{64})  (.+)$/.exec(line);
 assert.ok(match,line);
 assert.match(match[2],/^(?:烬潮\.exe(?:\.config)?|游玩说明\.txt|Content\/(?:index\.html|(?:assets|game|game\/ships)\/[^/\\:]+)|Runtime\/[^/\\:]+)$/);
 const target=path.resolve(installed,match[2]);
 assert.ok(target.startsWith(installed+path.sep),line);
 assert.equal(hash(target),match[1],match[2]);
}
assert.ok(entries.some(x=>x.endsWith('  Content/game/ship-portraits.js')),'缺少船像线程');
assert.ok(!readFileSync(path.join(installed,'Content/game/brasswake.js'),'utf8').includes('__wakeMeter'),'测量脚本不得进入发布版');
// Require named screenshots from each run before copying the set.
const tasks={
 guns15:['ordnance','guns-fire guns-trail guns-smoke guns-hit guns-strike guns-burn guns-patch guns-patch-work guns-bow guns-splash'],
 first:['first','starter starter-spin starter-prints starter-compare starter-compare-details starter-parts-compare starter-keel starter-profile starter-paint starter-freight starter-winch find-sun on-sun sextant angle-reading sight-paper sight-pencil sight-slip wind paper-cross tacking weigh-anchor first-canvas wheel-bow underway-quarter spyglass notebook reef-at-crates alongside-crates stop-at-crates anchor-at-crates lift-crates salvage partner-hail partner-stations partner-watch partner-flag partner-reply next-letter blank-letter merchant-letter-small plotted-log opening-battle disoriented aftermath-find-sun aftermath-angle-reading aftermath-sight-paper aftermath-fix captain-appointed'],
 repair:['combat','battle-repair battle-repair-small battle-repairing'],
 combat:['combat','battle-cadence battle-full battle-orders'],
 sight:['coast','lift-dusk lift-night lift-far ridge-east near-west ruler barge-chart barge-approach-wheelhouse barge-approach-anchored'],
 'supply-gallery':['origins','gallery-silhouettes gallery-clue gallery-lot-compare gallery-lot-compare-details gallery-auction gallery-yard-compare gallery-yard-cut gallery-sisters gallery-prize gallery-court gallery-blackflag gallery-contract gallery-delivered gallery-small-trial-moving gallery-dock-trial barge-cancel barge-haul barge-side-haul'],
 helm:['helm','swift freight winch guide-star star-turn cloud-turn downpour night-rain dry-deck wet-deck wet-sun deck-after-20'],
 market:['market','port-memory port-local port-local-small port-local-ruler port-legacy port-legacy-small port-sail port-sail-contract port-steam port-steam-contract port-offshore yard-day-one yard-engine powered-contract goods goods-small goods-turn goods-meal goods-kit goods-crafted goods-ledger'],
 wildlife:['ocean','flying-fish dolphins whale-blow whale-tail'],
 impact:['combat','impact-adrift-hit impact-adrift impact-roll-hit impact-roll impact-keel-hit impact-keel impact-victory impact-victory-report impact-defeat impact-defeat-report impact-crash-before impact-crash impact-crash-after'],
 cargo15:['harbor','trial-pair trial-pair-lead trial-pair-wing trial-pair-return trial-pair-crane trial-fleet trial-fleet-lead trial-fleet-wing trial-fleet-return trial-fleet-crane trial-first'],
 contact15:['harbor','trial-hit trial-touch trial-shallow trial-buoy'],
 deck15:['sea','trial-rifle-ready trial-rifle trial-wind trial-wind-8 trial-wind-32 trial-wind-pause trial-patch'],
 effects15:['ordnance','trial-salvo salvo-flash salvo-smoke salvo-splash relay-captain trial-relay'],
 nav15:['combat','battle-navigation bridge-pilot bridge-bow bridge-spy bridge-note bridge-chart bridge-log bridge-find-sun bridge-on-sun bridge-sextant bridge-angle-reading bridge-sight-paper bridge-fix bridge-update trial-almanac officer-watch officer-angle-reading officer-sight-paper'],
 drives:['drives','drive-living drive-screw drive-paddle drive-vector drive-twin pace pace-skip trim berth-left berth-right']
};
if(collect)assert.ok(Object.hasOwn(tasks,group),'请指定要归档的检查组');
const audited={},sizes={},runsSeen=new Set();
for(const [test,[folder,critical]] of Object.entries(tasks)){
 if(collect&&group!==test)continue;
 const target=path.join(evidence,'desktop-'+test+'.json');
 const temp=test==='first'?'last':test==='helm'?'helm':'coast';
 const source=collect?path.join(project,'qa','desktop-'+temp+'.json'):target;
 const report=JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''));
 assert.equal(report.sha256,sha256,test+' 不是当前包');
 const runs=test==='first'?5:1;
 assert.equal(report.log.filter(s=>s==='PASS').length,runs,test);
 assert.equal(report.log.filter(s=>s==='Background test without focus = True').length,runs,test+' 未确认后台运行');
 if(test==='first'){
  assert.equal(report.verifiedFiles,entries.length);
  assert.equal(report.savedCargo,12);
  for(const action of ['compact hull comparison starter-compare','hold Shift for all changes starter-compare','shorten comparison starter-compare','one part fits in the card','request help before training','second drawing after withdrawal','compare without purchase starter-compare','compare without purchase starter-parts-compare','zoom to waterline','cannot take a blind sight','wrong angle keeps the pencil dry','mark the bearing by hand','drawn course and first log','preview released','four real starter portraits','aim spyglass','lens wheel','handwritten note survives restart','helm unchanged','paper exercise does not move the ship','first action protected','one sail order at a time','lookout sighted cargo','one reef on the dial','sail order accepted once','next order replaces reef receipt','one matching M control','anchor comes after the log','course remembered before weighing anchor','putting the paper away leaves the anchor down','no extra input to sail past the crates','station deferred until anchor up','pass beside the cargo','spent clue filed away','new crew aboard','named battle assignment','visible rescue boat','station choices','nav:mentor:cell30','hoist then wait','received order saved','review stays on paper','nav:mentor:skip']){
   assert.ok(report.log.includes(action+' = true'),action);
  }
  assert.equal(report.captain,'lin');
  assert.deepEqual(report.rareParts,['echo','lamp']);
  assert.ok(report.reports===1&&report.shots>0&&report.missingContentDetected);
 }
 const checks={
  'supply-gallery':['compact hull comparison gallery-lot-compare','hold Shift for all changes gallery-lot-compare','shorten comparison gallery-lot-compare','unowned silhouettes only','mask location .unknownHull .shipSilhouette','mask location #modal .shipLead .shipSilhouette','trial keeps sail equipment','prize trial uses actual paddle helm','preview selected ship equipment','actual delivery'],
  contact15:['trial-hit distinct quay call','trial-touch distinct quay call','trial-hit cleared on return','trial-touch cleared on return'],
  deck15:['starboard cools independently','field repair timer'],
  effects15:['timed salvo trial-salvo','timed salvo salvo-flash','timed salvo salvo-smoke','timed salvo salvo-splash','wing response recorded'],
  nav15:['bridge paused with campaign instruments','battle lens wheel','battle paper cannot set a course','draw measured correction','entry in log','save observation in battle','crew can take the next reading','request help after training','save trained navigator']
 };
 for(const key of checks[test]||[]){
  assert.ok(report.log.includes(key+' = true'),key);
 }
 if(test==='cargo15')for(const key of ['berth focus engaged','berth focus released','cancel keeps the load'])
  assert.equal(report.log.filter(x=>x===key+' = true').length,2,key);
 if(test==='guns15')for(const label of ['fire','hit','patch','splash','strike']){
  assert.ok(report.log.includes('quarter speed trial guns-'+(label==='patch'?'burn':label)+' = true'));
  assert.ok(report.log.some(line=>line.startsWith('guns-'+label+' at step ')));
 }
 if(test==='effects15')assert.equal(report.log.filter(x=>/salvo age = [0-9.]+/.test(x)).length,4);
 if(test==='impact'){
  for(const action of ['clear view of last hit','one report'])assert.equal(report.log.filter(x=>x===action+' = true').length,2,action);
  for(const action of ['hold Space to dismiss only the animation','ships still battling after the crash','own ships have their own portraits','do not render enemy loadouts'])assert.ok(report.log.includes(action+' = true'),action);
 }
 if(test==='market')for(const action of ['cargo trade in reach','grains turn with handwheel','pay warehouse for ingredients','newest trade receipt stays off cargo','small chart clear of panels','M in the destination selector stays in the chart','wheel and drag at the wharf','ruler and distance at port','first ship matters']){
  assert.ok(report.log.includes(action+' = true'),action);
 }
 if(test==='helm')assert.ok(report.log.includes('resuming has not duplicated any ships = true'));
 const rel=report.diagnostic.replaceAll('\\','/');
 assert.match(rel,/^qa\/desktop\/解压 试航 [0-9a-f]{32}\/QA\/[0-9a-f]{32}$/);
 assert.ok(!runsSeen.has(rel),test+' 重复使用了另一组的诊断目录');
 runsSeen.add(rel);
 const session=path.join(project,rel);
 assert.equal(hash(path.join(session,'..','..','files.sha256')),hash(manifest),test+' 清单不符');
 const raw=readFileSync(path.join(session,'test.txt'),'utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 assert.deepEqual(report.log,raw,test+' 的原始记录与摘要不同');
 const png=readdirSync(session).filter(s=>/^[a-z0-9-]+\.png$/.test(s));
 for(const key of critical.split(' '))assert.ok(png.includes(key+'.png'),key);
 const archived=[];
 for(const name of png){
  if(test==='repair'&&!name.startsWith('battle-'))continue;
  const set=name.startsWith('barge')?'supply':folder;
  const archive=path.join(evidence,set,name);
  if(collect){
   mkdirSync(path.dirname(archive),{recursive:true});
   copyFileSync(path.join(session,name),archive);
  }
  assert.equal(hash(archive),hash(path.join(session,name)),name+' 与复拍原图不符');
  const image=readFileSync(archive);
  assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
  const size=image.readUInt32BE(16)+'x'+image.readUInt32BE(20);
  sizes[size]=(sizes[size]||0)+1;
  archived.push(set+'/'+name);
 }
 if(collect)writeFileSync(target,JSON.stringify(report,null,2)+'\n');
 audited[test]={runs,screenshots:archived};
}
const shots=Object.values(audited).flatMap(v=>v.screenshots);
assert.equal(shots.length,new Set(shots).size,'重复归档的截图');
if(!collect){
 // Do not mistake a screenshot left by a different revision for fresh proof.
 const allShots=[];
 for(const dir of readdirSync(evidence,{withFileTypes:true})){
  if(!dir.isDirectory()||dir.name==='during')continue;
  for(const name of readdirSync(path.join(evidence,dir.name)))if(name.endsWith('.png'))allShots.push(dir.name+'/'+name);
 }
 assert.deepEqual(allShots.sort(),shots.slice().sort(),'请核对本次验收目录内额外的旧图');
 const previous=path.join(evidence,'during');
 const history=JSON.parse(readFileSync(path.join(previous,'origins.json'),'utf8'));
 for(const [key,source] of Object.entries(history)){
  assert.match(key,/^[a-z0-9-]+$/);
  assert.match(source.original,/^qa\/desktop\/解压 试航 [0-9a-f]{32}\/QA\/[0-9a-f]{32}\/[a-z0-9-]+\.png$/);
  const origin=path.join(project,source.original);
  assert.equal(hash(origin),source.image.toUpperCase(),key+' 制作时的源画面已变化');
  assert.equal(hash(path.resolve(path.dirname(origin),'../../files.sha256')),source.manifest.toUpperCase(),key+' 制作时的清单不符');
  assert.equal(hash(path.join(previous,key+'.png')),source.image.toUpperCase(),key+' 制作中的原截图已变化');
 }
}
console.log(JSON.stringify({zip:path.basename(zip),bytes:statSync(zip).size,sha256,files:entries.length,
 verifiedProcesses:Object.values(audited).reduce((s,v)=>s+v.runs,0),
 verifiedScreenshots:shots.length,sizes,audited},null,2));
