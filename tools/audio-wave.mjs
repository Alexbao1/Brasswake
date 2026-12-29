// Share the exact PCM export format between the sample bank and the QA reel.
export function wave(channels,rate){
 const count=channels.length,size=channels[0].length,bytes=count*size*2;
 const out=Buffer.alloc(44+bytes);
 out.write('RIFF',0);out.writeUInt32LE(36+bytes,4);out.write('WAVEfmt ',8);
 out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(count,22);
 out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*count*2,28);
 out.writeUInt16LE(count*2,32);out.writeUInt16LE(16,34);
 out.write('data',36);out.writeUInt32LE(bytes,40);
 let pos=44;
 for(let i=0;i<size;i++)for(const channel of channels){
  if(!Number.isFinite(channel[i]))throw new Error('Non-finite PCM at '+i);
  out.writeInt16LE(Math.round(Math.max(-1,Math.min(channel[i],1))*32767),pos);pos+=2;
 }
 return out;
}
