// Injected only into the in-memory QA bundle. All changes below are
// scoped to the private battle HUD. No prototypes are patched globally.
export function instrumentPanel(d,minimap,frame,probe){
 const root=document.querySelector('.fightHud');
 if(!root)throw new Error('Expected tactical HUD');
 const mode=probe.split('+'),known=['raw','same','patch','mini','prior','current'];
 if(!mode.every(k=>known.includes(k)))throw new Error('Unknown panel sample '+probe);
 if(mode.length>1&&mode.some(k=>k==='prior'||k==='current'))throw new Error('Use separate pages for production versions');
 if(mode.includes('prior')&&!window.__oldPanel)throw new Error('Supply a prior panel source directory');
 let count=0,run=null;
 // Paired, balanced history: ABCD, DCBA, BCDA, ADCB, ...
 function treatment(i){
  const n=mode.length,flip=Math.floor(i/n)%2,off=Math.floor(i/(2*n));
  return mode[(off+(flip?n-1-i%n:i%n))%n];
 }
 const original=d.updatePanel.bind(d);
 if(mode.some(k=>k==='same'||k==='patch')){
  const template=document.createElement('template');
  function patch(a,b){
   if(a.nodeType===3){
    if(a.data!==b.data)a.data=b.data;
    return;
   }
   for(const name of a.getAttributeNames())if(!b.hasAttribute(name))a.removeAttribute(name);
   for(const name of b.getAttributeNames()){
    const value=b.getAttribute(name);
    if(a.getAttribute(name)!==value)a.setAttribute(name,value);
   }
   const source=b.childNodes,target=a.childNodes;
   if(source.length!==target.length){a.replaceChildren(...source);return}
   for(let i=target.length-1;i>=0;i--){
    if(target[i].nodeName!==source[i].nodeName)target[i].replaceWith(source[i].cloneNode(true));
    else patch(target[i],source[i]);
   }
  }
  const register=(node,key,mutable)=>{
   const proto=key==='innerHTML'?Element.prototype:Node.prototype;
   const {get,set}=Object.getOwnPropertyDescriptor(proto,key);
   let previous;
   Object.defineProperty(node,key,{configurable:true,get,set(v){
    if(run){
     run.writes++;
     if(v===previous){
      run.same++;
      if(run.treatment==='patch'||run.treatment==='same')return;
     }
     if(mutable&&run.treatment==='patch'&&node.childNodes.length>0){
      template.innerHTML=v;
      const arr=template.content.childNodes,here=node.childNodes;
      if(here.length===arr.length&&Array.from(arr).every((el,i)=>el.nodeName===here[i].nodeName)){
       for(let i=0;i<here.length;i++)patch(here[i],arr[i]);
       previous=v;run.diff++;return;
      }
     }
    }
    set.call(node,v);previous=v;
   }});
  };
  for(const css of ['.unitInfo','#weather','.controls .iconOnly','.pauseBanner','.miniCount','#batteryDetail','.warRadio','.targetBox'])
   for(const el of root.querySelectorAll(css))register(el,'innerHTML',css==='.unitInfo'||css==='#batteryDetail');
  for(const css of ['.flagNum','#battleGoal','.battleClock','#castTime','#auxTime','.castButton .grow b'])
   for(const el of root.querySelectorAll(css))register(el,'textContent',false);
 }
 const changes=new MutationObserver(()=>{});
 changes.observe(root,{subtree:true,attributes:true,characterData:true,childList:true});
 d.updatePanel=()=>{
  const q=frame();
  if(!q)return original();
  changes.takeRecords();
  const kind=treatment(count++);
  run=q;
  Object.assign(q,{treatment:kind,writes:0,same:0,diff:0});
  const start=performance.now();
  try{
   if(kind==='mini')minimap(d);
   else if(kind!=='current'&&window.__oldPanel)window.__oldPanel(d);
   else original();
  }finally{
   q.js=performance.now()-start;
   const records=changes.takeRecords();
   q.changes=records.length;
   q.children=records.filter(x=>x.type==='childList').length;
   q.edits=records.filter(x=>x.type==='characterData').length;
   q.created=records.reduce((a,x)=>a+x.addedNodes.length,0);
   run=null;
  }
 };
}
