// Markers on the original recording 守住西堤. Seconds are measured on the
// audio device, never on the render loop or the variable battle clock.
// The four-bar vamp ends before the horn. The last bar of the introduction
// is a pickup into the horn and stays attached to the rest of the take.
export const pulse=60/118;
export const cueIn=28*pulse-.063;
const overlap=.045,prep=.036;
const cycle=16*pulse,entry=8*pulse-.05;

// Cross the two takes just before their downbeats. Only allocate the short
// leader. Keep the decoded master intact for the pickup and all future cuts.
export function makeVamp(ctx,master){
 if(master.duration<33||!ctx.createBuffer||!master.getChannelData)return null;
 const sr=master.sampleRate,n=Math.round(cycle*sr),first=Math.round(entry*sr),last=first+n;
 const a=ctx.createBuffer(master.numberOfChannels,last+4,sr),joint=Math.round(.082*sr);
 for(let i=0;i<a.numberOfChannels;i++){
  const src=master.getChannelData(i),dst=a.getChannelData(i);
  dst.set(src.subarray(0,last+4));
  for(let j=0;j<joint;j++){
   const w=.5-.5*Math.cos(Math.PI*(j+1)/joint);
   dst[last-joint+j]+=w*(src[first-joint+j]-src[last-joint+j]);
  }
  dst.set(src.subarray(first,first+4),last);
 }
 return {buffer:a,loop:true,loopStart:first/sr,loopEnd:last/sr};
}
export function handoff(now,hold){
 // Lock the pickup to the next available pulse even after many loops.
 const {loopStart:a,loopEnd:b}=hold.source;
 let pos=Math.max(0,now-hold.time);
 if(pos>=b)pos=a+(pos-a)%(b-a);
 const t=pos+prep+.063;
 const when=now+prep+Math.ceil(t/pulse)*pulse-t;
 return {when,blend:overlap,offset:cueIn};
}
