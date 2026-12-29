// Script packs are plain data. No executable snippets, account objects, DOM or battle code here.
export function createReader(pack){
 return {pack:pack.id,at:pack.start,index:0,flags:{},trust:{},clues:[],letters:[],history:[],seen:[],ending:'',done:false};
}
export function testFacts(reader,req={}){
 if(!reader)return false;
 const has=f=>!!reader.flags[f];
 if(req.all&&!req.all.every(has))return false;
 if(req.none&&req.none.some(has))return false;
 if(req.any&&!req.any.some(has))return false;
 if(req.clues&&!req.clues.every(k=>reader.clues.includes(k)))return false;
 if(req.count!=null&&reader.clues.length<req.count)return false;
 if(req.trust&&Object.entries(req.trust).some(([k,n])=>(reader.trust[k]||0)<n))return false;
 return true;
}
const lineData=l=>typeof l==='string'?{who:'',text:l}:Array.isArray(l)?{who:l[0],text:l[1]}:l;
export function chapter(pack,reader,at,jobs=[]){
 if(!pack||!reader||reader.done||reader.pack!==pack.id)return null;
 const section=pack.nodes[reader.at];if(!section)return null;
 const lines=section.lines.map(lineData).filter(l=>testFacts(reader,l.if));
 const choices=section.choices.map((a,i)=>({...a,order:i})).filter(a=>testFacts(reader,a.if)&&(!a.if?.jobs||a.if.jobs.every(k=>jobs.includes(k))));
 const ready=(!section.requires||!!reader.flags[section.requires])&&(section.where==null||section.where.includes(at));
 const goal=ready&&section.readyGoal?section.readyGoal:section.goal;
 return {...section,goal,id:reader.at,lines,choices,ready,finalLine:reader.index>=lines.length-1,line:lines[Math.min(reader.index,lines.length-1)]};
}
// The current scene may be put aside without answering for the player.
// A return to the same port, modal dismissal or reload must not summon it.
// A choice opens a fresh visit, even in a pack that loops to this node.
export function chapterDue(c,pack){
 const r=c?.story;
 if(!r||r.done||r.presented===r.at||c.cruise?.underway||c.battle||c.encounter)return false;
 return !!chapter(pack,r,c.at)?.ready;
}
export function markPresented(c,pack){
 if(!chapterDue(c,pack))return false;
 c.story.presented=c.story.at;
 return true;
}
export function read(pack,r,at,n=1){
 const scene=chapter(pack,r,at);
 if(scene?.ready)r.index=Math.max(0,Math.min(scene.lines.length-1,r.index+n));
}
export function chooseLine(pack,r,at,index,day=0,jobs=[]){
 const scene=chapter(pack,r,at,jobs);
 if(!scene?.ready||!scene.finalLine)return null;
 const q=scene.choices.find(o=>o.order===index);
 if(!q)return null;
 if(!r.seen.includes(r.at))r.seen.push(r.at);
 r.history.push({id:r.at,answer:q.label,day,lines:scene.lines.map(l=>[l.who,l.text])});
 for(const f of q.set||[])r.flags[f]=true;
 for(const f of q.clear||[])delete r.flags[f];
 for(const [key,n] of Object.entries(q.trust||{}))r.trust[key]=(r.trust[key]||0)+n;
 for(const [arr,values] of [[r.clues,q.clues],[r.letters,q.letters]])for(const k of values||[])if(!arr.includes(k))arr.push(k);
 r.index=0;delete r.presented;
 if(q.ending){
  r.done=true;r.ending=q.ending;
 }else if(!q.battle)r.at=q.go;
 return {effects:structuredClone(q.effects||[]),battle:q.battle?structuredClone(q.battle):null,ending:q.ending||''};
}
export function readVerdict(r,battle,won){
 const dest=won?battle.win:battle.loss;
 r.at=dest;r.index=0;delete r.presented;
 if(won&&battle.flag)r.flags[battle.flag]=true;
}
// Validate identifiers at the boundary, including references in inactive branches.
// The host may restrict what it knows how to award without knowing the plot.
export function validatePack(pack,{portCount,types,events,arts,jobs}={}){
 const errors=[];
 if(!pack||!pack.nodes||!pack.id||!pack.nodes[pack.start])return ['剧本缺少入口'];
 const visited=new Set(),todo=[pack.start];
 const check=(data,key,part)=>{if(!Object.hasOwn(data||{},key))errors.push(part+' 引用不存在的 '+key)};
 for(const [id,n] of Object.entries(pack.nodes)){
  if(!n.title||!n.lines?.length||!n.choices?.length)errors.push(id+' 不是完整场景');
  if(arts&&n.art&&!arts.includes(n.art))errors.push(id+' 插画缺失');
  if(n.where?.some(i=>!Number.isInteger(i)||i<0||i>=portCount))errors.push(id+' 港口无效');
  if(n.choices?.every(c=>c.if))errors.push(id+' 需要一个无前置的选择');
  for(const line of n.lines||[]){const l=lineData(line);if(l.who)check(pack.cast,l.who,id);if(typeof l.text!=='string')errors.push(id+' 对白无效')}
  for(const q of n.choices||[]){
   if(q.if?.jobs&&(!Array.isArray(q.if.jobs)||q.if.jobs.some(k=>typeof k!=='string'||jobs&&!jobs.includes(k))))errors.push(id+' 船队专长无效');
   if(q.battle){
    check(pack.nodes,q.battle.win,id);check(pack.nodes,q.battle.loss,id);
    if(!q.battle.enemies?.length||types&&q.battle.enemies.some(t=>!types.includes(t)))errors.push(id+' 舰型无效');
   }else if(q.ending)check(pack.endings,q.ending,id);
   else check(pack.nodes,q.go,id);
   for(const k of q.clues||[])check(pack.clues,k,id);
   for(const k of q.letters||[])check(pack.letters,k,id);
   for(const e of q.effects||[]){
    if(events&&!events.includes(e.kind))errors.push(id+' 未知效果 '+e.kind);
    if(e.type&&types&&!types.includes(e.type))errors.push(id+' 未知舰型 '+e.type);
   }
  }
 }
 while(todo.length){
  const k=todo.pop();
  if(visited.has(k)||!pack.nodes[k])continue;
  visited.add(k);
  for(const q of pack.nodes[k].choices||[])todo.push(q.go,q.battle?.win,q.battle?.loss);
 }
 for(const k of Object.keys(pack.nodes))if(!visited.has(k))errors.push('未连接 '+k);
 return [...new Set(errors)];
}
