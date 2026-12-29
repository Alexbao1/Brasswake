import assert from 'node:assert/strict';
import {glassAim,pointGlass} from '../../src/ui/skyGlass.js';
import {D,angle} from '../../src/math.js';

// Open the glass before calling. The canvas double has no WebGL render
// loop. Only the camera settling is stubbed. The final key must record
// the observed angle and time, without number entry or simulated plotting.
export function exerciseSight(v){
 const q=v.instrument;
 assert.ok(q?.inspect);
 const key=(code,shiftKey=false)=>v.keydown({code,shiftKey,preventDefault(){}});
 pointGlass(v,angle(q.line.bearing-q.yaw)/.0035,(q.pitch-q.line.altitude)/.0035,false);
 glassAim(v);q.ready=true;key('KeyR');assert.equal(q.inspect,false);
 q.ready=true;
 for(let i=0;i<8&&Math.abs(q.index-q.line.altitude/D)>.051;i++)key(q.index<q.line.altitude/D?'ArrowDown':'ArrowUp',true);
 key('KeyR');
 assert.ok(q.shot&&q.fix&&!q.sheet);
 assert.equal(q.shot.at,v.n.time);assert.equal(q.shot.read,q.index);
 return q.fix;
}
