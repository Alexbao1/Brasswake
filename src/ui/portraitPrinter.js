// A warm renderer lives in one worker. New jobs come from the visible DOM,
// not an unbounded list captured before the player changed screens.
export class PortraitPrinter {
 constructor({start=()=>new Worker('game/ship-portraits.js',{name:'ship-portraits'}),timeout=30000,idle=90000}={}){
  this.start=start;this.timeout=timeout;this.idle=idle;
  this.serial=0;this.worker=null;this.pending=null;this.unavailable=false;
 }
 release(){
  clearTimeout(this.sleep);
  const old=this.worker;this.worker=null;
  if(old){old.onerror=old.onmessageerror=old.onmessage=null;old.terminate()}
 }
 fail(err){
  this.unavailable=true;
  const job=this.pending;this.pending=null;
  this.release();
  if(job){clearTimeout(job.deadline);job.reject(err)}
 }
 draw(ship,level){
  if(this.unavailable||this.pending)return Promise.reject(new Error('画像暂时不可用'));
  clearTimeout(this.sleep);
  const id=++this.serial;
  return new Promise((resolve,reject)=>{
   this.pending={resolve,reject,deadline:setTimeout(()=>{
    if(this.pending&&this.serial===id)this.fail(new Error('船像绘制超时'));
   },this.timeout)};
   try{
    const worker=this.worker??=this.start();
    worker.onerror=worker.onmessageerror=e=>{
     e.preventDefault?.();
     if(this.worker===worker)this.fail(new Error(e.message||'船像画室无法启动'));
    };
    worker.onmessage=({data})=>{
     if(this.worker!==worker||this.serial!==id||data?.id!==id||!this.pending)return;
     clearTimeout(this.pending.deadline);this.pending=null;
     // A malformed hull must not hold up a different card or an entire port.
     if(typeof data.url==='string'&&/^data:image\/(webp|png);base64,[a-z0-9+/]+=*$/i.test(data.url))resolve(data.url);
     else reject(new Error(data.error||'船像数据无效'));
     this.sleep=setTimeout(()=>{if(!this.pending&&this.serial===id)this.release()},this.idle);
    };
    worker.postMessage({id,ship,level});
   }catch(err){this.fail(err)}
  });
 }
}
