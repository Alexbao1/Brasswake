// Browser-side observations. No access to the game instance or player data.
// Functions are serialized separately by Playwright. Keep each self-contained.
export function watchCurtain(trigger){
 const trace={trigger,started:performance.now(),seen:[],gone:0,blocked:false};
 const get=()=>document.querySelector('.launchCurtain');
 let previous='';
 const inspect=()=>{
  const cover=get();
  if(!cover){
   if(trace.seen.length){trace.gone=performance.now()-trace.started;mo.disconnect()}
   return;
  }
  const text=cover.innerText;
  if(text===previous)return;
  previous=text;
  const button=document.querySelector('[data-act="'+trigger+'"]'),r=button?.getBoundingClientRect();
  const center=(x,y)=>cover.contains(document.elementFromPoint(x,y));
  const blocked=r?center(r.x+r.width/2,r.y+r.height/2):false;
  const rose=cover.querySelector('.loadingRose');
  trace.blocked||=blocked;
  trace.seen.push({at:performance.now()-trace.started,text,blocked,
   center:center(innerWidth/2,innerHeight/2),role:cover.getAttribute('role'),live:cover.getAttribute('aria-live'),
   rose:!!rose?.getBoundingClientRect().width,
   image:rose?getComputedStyle(rose,'::before').backgroundImage.match(/brass-[\w-]+\.svg/g):[]});
 };
 const mo=new MutationObserver(inspect);
 mo.observe(document.querySelector('#frame'),{childList:true,subtree:true,characterData:true});
 return ()=>{mo.disconnect();return trace};
}

// Use real rendered transforms. Reading only CSS custom properties would
// miss overriding rules, a broken selector or the wrong transform origin.
export function readDials(){
 const q=sel=>document.querySelector(sel);
 const degrees=sel=>{
  const el=q(sel);if(!el)return null;
  const value=getComputedStyle(el).transform;
  if(!value||value==='none')return null;
  const m=new DOMMatrixReadOnly(value);
  return +(Math.atan2(m.b,m.a)*180/Math.PI).toFixed(3);
 };
 const text=s=>q(s)?.textContent.trim()||'';
 const ship=text('#navHeading')||text('#bridgeCrew');
 const bar=q('.logTrace');
 return {heading:ship,windWord:text('#navWind'),drive:text('#driveMode')||text('#combatMode'),
  speed:parseFloat(text('#knots')||text('#combatSpeed')),needle:degrees('.logHand'),
  wheel:degrees('.woodwheel'),bow:degrees('.bowPointer'),wind:degrees('.windPointer'),
  trace:bar?parseFloat(getComputedStyle(bar).strokeDasharray):null,
  frame:q('#frame').getBoundingClientRect().width};
}

// Evaluate a control's real centre after the page has scrolled it into view.
export function hitAtCenter(el){
 const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
 const top=document.elementFromPoint(x,y);
 return {ok:!!top&&el.contains(top),action:el.dataset.act||el.dataset.change||el.dataset.input||el.id,
  x:+x.toFixed(2),y:+y.toFixed(2),width:+r.width.toFixed(2),height:+r.height.toFixed(2),
  top:top?.closest('[data-act]')?.dataset.act||top?.id||top?.tagName||'outside',
  enabled:!el.matches(':disabled')};
}

// Wait for active finite entry and curtain transitions, never for the
// decorative waves, compass or looping engine animations.
export async function settle(){
 await document.fonts.ready;
 const finite=document.getAnimations().filter(a=>{
  const timing=a.effect?.getComputedTiming();
  return a.playState==='running'&&timing?.endTime>0&&timing.endTime<=1100&&
   !a.effect.target?.closest?.('#notices,#helpbubble');
 });
 await Promise.all(finite.map(a=>a.finished.catch(()=>{})));
}

// Read rendered backgrounds on elements and generated content. Inherited
// custom properties and URLs appearing only in style sheets are not evidence.
export function inspectScene({graphics=false}={}){
 const q=s=>document.querySelector(s);
 const nodes=(e,s)=>Array.from(e.querySelectorAll(s));
 const selector='button,[data-act],select,input:not([type=hidden]),canvas.interactive,canvas#navMap,[data-map]';
 const simple=e=>!e?'outside':e.id?'#'+e.id:e.dataset.act||e.dataset.change||e.dataset.input||
  e.tagName.toLowerCase()+'.'+[...e.classList].slice(0,3).join('.');
 const name=e=>e.id&&e.dataset.act?e.dataset.act+'@'+e.id:simple(e);
 const active=q('.modalBg')||q('.navCurtain')||q('#screen');
 const hasModal=active!==q('#screen');
 const shown=e=>{
  const r=e.getBoundingClientRect();
  return !!(r.width&&r.height)&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 };
 const compact=r=>[r.x,r.y,r.width,r.height].map(n=>+n.toFixed(1));
 const controls=[],problems=[],deferred=[],disabled=[],slivers=[],small=[],clipped=[],ellipses=[];
 const blocker=(e,x,y)=>{
  const hit=document.elementFromPoint(x,y);
  return hit&&e.contains(hit)?'':simple(hit?.closest('[data-act],button,select,[id]')||hit);
 };
 const hiddenBy=(e,x,y)=>{
  // Controls outside their own scroll viewport have a different status
  // than a visible button under decoration. The runner tests scrolling.
  for(let parent=e.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
   const r=parent.getBoundingClientRect(),s=getComputedStyle(parent);
   if(/auto|scroll/.test(s.overflowY)&&parent.scrollHeight>parent.clientHeight&&
    (y<r.top||y>=r.bottom))return simple(parent);
   if(/auto|scroll/.test(s.overflowX)&&parent.scrollWidth>parent.clientWidth&&
    (x<r.left||x>=r.right))return simple(parent);
  }
  return '';
 };
 // Scroll only an actual overflow viewport. Preserve every initial position,
 // including nonzero scroll in a selected squad. This is separate from the
 // real wheel and click sequence on the 10-ship list.
 const afterScroll=(el,id,scroll)=>{
  const restore=[];
  try{
   for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){
    const style=getComputedStyle(p);
    const y=/auto|scroll/.test(style.overflowY)&&p.scrollHeight>p.clientHeight;
    const x=/auto|scroll/.test(style.overflowX)&&p.scrollWidth>p.clientWidth;
    if(!x&&!y)continue;
    const e=el.getBoundingClientRect(),r=p.getBoundingClientRect();
    restore.push([p,p.scrollTop,p.scrollLeft]);
    if(y)p.scrollTop+=(e.y+e.height/2-r.y-r.height/2)*p.offsetHeight/r.height;
    if(x)p.scrollLeft+=(e.x+e.width/2-r.x-r.width/2)*p.offsetWidth/r.width;
   }
   const r=el.getBoundingClientRect();
   return {id,scroll,box:compact(r),blocked:blocker(el,r.x+r.width/2,r.y+r.height/2)};
  }finally{
   for(const [p,y,x] of restore.reverse()){p.scrollTop=y;p.scrollLeft=x}
  }
 };
 const enabled=nodes(active,selector).filter(shown);
 for(const el of enabled){
  const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,id=name(el);
  if(el.matches(':disabled,[aria-disabled="true"]')){disabled.push(id);continue}
  const scroll=hiddenBy(el,x,y);
  if(scroll){deferred.push(afterScroll(el,id,scroll));continue}
  const blocked=blocker(el,x,y);
  const row={id,box:compact(r),blocked};
  controls.push(row);
  if(blocked)problems.push(row);
  // Four near-edge points, inside the rounded portion of the button.
  let misses=0;
  for(const [a,b] of [[.22,.5],[.78,.5],[.5,.22],[.5,.78]]){
   const X=r.x+a*r.width,Y=r.y+b*r.height;
   if(!hiddenBy(el,X,Y)&&blocker(el,X,Y))misses++;
  }
  if(misses)slivers.push({id,misses});
  if(Math.min(r.width,r.height)<20)small.push(id);
 }
 const leaks=[];
 if(hasModal){
  for(const el of nodes(q('#screen'),selector).filter(shown)){
   if(active.contains(el)||el.matches(':disabled'))continue;
   const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   if(x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&!hiddenBy(el,x,y)&&!blocker(el,x,y))leaks.push(name(el));
  }
 }
 const invalidText=/\b(?:NaN|undefined|Infinity)\b|\[object Object\]/.test(active.innerText);
 for(const el of nodes(active,'button,h1,h2,h3,strong,.ellipsis,.logNumber,#driveMode,#combatMode,#fireSolution .mountState,#navWind,#navHeading,.returnFire,.unitInfo,.drillCard,.navFleetRows span')){
  if(!el.clientWidth||!shown(el)||el.scrollWidth<=el.clientWidth+2)continue;
  const s=getComputedStyle(el);
  const entry={id:name(el),text:el.innerText?.trim().slice(0,54),extra:el.scrollWidth-el.clientWidth};
  if(s.textOverflow==='ellipsis'||el.classList.contains('ellipsis'))ellipses.push(entry);
  else if(s.overflowX==='hidden'||s.overflowX==='clip')clipped.push(entry);
 }
 const overlays=[];
 for(const e of nodes(active,'.modalCard,.deckPanel,.approachPanel,.helmBox,.windRose,.logSpeed,.watchMap,.navFleet,.orderDeck,.warHeader,.battleWing,.miniBox,.captainBar,.barLower,.drillCard,.debriefPanel')){
  if(!shown(e))continue;
  const r=e.getBoundingClientRect();
  if(r.x< -1||r.y< -1||r.right>innerWidth+1||r.bottom>innerHeight+1)overlays.push({id:simple(e),box:compact(r)});
 }
 const usage={};
 if(graphics)for(const e of [active,...nodes(active,'*:not(svg *)')]){
  if(!shown(e))continue;
  const r=e.getBoundingClientRect();
  if(r.right<0||r.x>=innerWidth||r.bottom<0||r.y>=innerHeight)continue;
  for(const pseudo of ['', '::before','::after']){
   const s=getComputedStyle(e,pseudo||null);
   if(!s||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)continue;
   if(pseudo&&['none','normal'].includes(s.content))continue;
   for(const prop of ['backgroundImage','borderImageSource','maskImage']){
    for(const file of s[prop]?.match(/brass-[\w-]+\.svg/g)||[]){
     const record={node:simple(e)+pseudo,prop,pointer:s.pointerEvents,size:pseudo?[s.width,s.height]:compact(r).slice(2)};
     const entries=usage[file]??=[];
     if(entries.length<8)entries.push(record);
    }
   }
  }
 }
 // A transparent panel may be pointer-transparent while its text is hidden
 // by a sea marker. Test visible rectangles as well as elementFromPoint.
 const overlaps=[],markers=[],folded=[];
 if(!hasModal&&q('#voyage')){
  const plates=nodes(active,'#contactLabels [data-act]');
  const labels=plates.filter(shown);
  for(const el of plates.filter(e=>e.hidden))folded.push({id:name(el),text:el.textContent.trim()});
  const panels=nodes(active,'#voyage .navBrand,#passageNote,.coursePlate,.windRose,.watchButtons,.navFleet,.watchMap,.helmBar,#actionAtSea,#navPaused').filter(shown);
  for(const [i,el] of labels.entries()){
   const a=el.getBoundingClientRect();
   const marker={id:name(el),text:el.innerText.trim(),box:compact(a),flipped:el.classList.contains('flipped'),chosen:el.classList.contains('chosen')};
   markers.push(marker);
   for(const h of [...panels,...labels.slice(i+1)]){
    const b=h.getBoundingClientRect();
    const x=Math.max(a.left,b.left),y=Math.max(a.top,b.top);
    const width=Math.min(a.right,b.right)-x,height=Math.min(a.bottom,b.bottom)-y;
    if(width<=2||height<=2||width*height<45)continue;
    overlaps.push({...marker,panel:simple(h),panelBox:compact(b),
     overlap:compact({x,y,width,height}),covered:+(100*width*height/(a.width*a.height)).toFixed(1)});
   }
  }
 }
 const sea=document.querySelector('#water');
 const seaTarget=document.elementFromPoint(innerWidth/2,innerHeight/2);
 const photos=nodes(active,'img').filter(shown);
 return {scope:simple(active),controls,disabled,deferred,problems,markers,folded,overlaps,slivers,small,clipped,ellipses,usage,leaks,overlays,
  sea:!!sea&&sea===seaTarget,center:simple(seaTarget),invalidText,
  images:photos.length,broken:photos.filter(e=>e.complete&&!e.naturalWidth).map(e=>e.getAttribute('src')),
  width:innerWidth,height:innerHeight,scale:getComputedStyle(q('#frame')).transform,
  overflow:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]};
}
