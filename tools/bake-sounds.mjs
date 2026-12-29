// node tools/bake-sounds.mjs — offline, deterministic, one uncompressed file.
import {writeFileSync} from 'node:fs';
import {bankUrl,instruments,clipFrames,soundPCM,soundRate} from '../src/view/soundBank.js';
import {wave} from './audio-wave.mjs';

const data=new Float32Array(instruments.reduce((n,k)=>n+clipFrames(k),0));
let pos=0;
for(const key of instruments){
 const pcm=soundPCM(key);
 data.set(pcm,pos);pos+=pcm.length;
}
const file=wave([data],soundRate);
writeFileSync(new URL('../'+bankUrl,import.meta.url),file);
console.log(bankUrl,instruments.length,'instruments',file.length,'bytes');
