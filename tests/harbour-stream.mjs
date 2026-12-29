import assert from 'node:assert/strict';

// Preserve each camera's animation sample. If CPU contention consumed a
// slice, allow the builders to finish at the same time on the ship's clock.
// Keep this bounded so a stalled loader still fails, even on a slow host.
export function settleHarbour(frames,step){
 let ready=false;
 for(let i=0;i<frames;i++)ready=step(i);
 for(let i=0;!ready&&i<128;i++)ready=step(frames-1);
 assert.equal(ready,true,'港区与视距内岸线没有在限定步数内组装完成');
}
