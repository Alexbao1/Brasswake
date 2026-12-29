// Availability follows the ships actually sailing, including older campaigns.
const pages=[
 ['formation','编队',c=>c.cruise.fleet.length>1],
 ['combat','战斗',c=>c.cruise.fleet.length>1],
 ['sailing','航行',c=>c.cruise.fleet.length>1]
];
export function orderPages(c,content,nearCargo){
 const n=c.cruise;
 const available=pages.filter(([key,,open])=>open(c)&&content[key]);
 if(!available.length)return '<p class="flagHint">仅旗舰</p>';
 const wanted=n.signal||c.firstRun?.crew==='hoist'?'formation':
  n.detail?.kind==='retire'?'combat':n.detail||nearCargo?'sailing':'formation';
 const start=available.find(([key])=>key===wanted)||available[0];
 return '<div class="orderPages" style="--pages:'+available.length+'">'+available.map(page=>{
  const [key,title]=page;
  return `<input type="radio" name="orderPage" id="order-${key}" ${start===page?'checked':''}>
   <label for="order-${key}">${title}</label><section aria-label="${title}">${content[key]}</section>`;
 }).join('')+'</div>';
}

// Replies follow sailing order, not ship serial numbers. Never cache the
// worker or the reply between pointer hits.
export function wingOrder(n,id,forms,names){
 const i=n.fleet.findIndex(p=>p.id===id);
 if(i<1)return '';
 const p=n.fleet[i],q=n.detail,f=n.signal;
 const current=p.towing||p.warp>0?'绞缆移船':p.anchored?'锚泊':forms[n.form]||'随队';
 if(n.job?.worker===i)return '打捞中';
 if(f){
  const reply=n.time-f.at>=f.replies[i-1];
  return current+' · '+forms[f.form]+(reply?'已回旗':'待回旗');
 }
 if(q&&(!q.worker||q.worker===i)){
  if(q.go!=null)return names[q.kind];
  return current+' · '+names[q.kind]+(n.time-q.at+1e-6>=q.delay?'待落旗':'待回旗');
 }
 return '';
}
