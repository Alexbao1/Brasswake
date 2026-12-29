// Dry mono instruments, generated from scratch. No sample downloads, game
// clock, simulation state or ambient RNG. A cached buffer costs one source
// per playback, even when a report contains many resonances and reflections.
import {TAU,clamp,rng,smooth} from '../math.js';

export const soundRate=24000;
const spans={
 gun:2.18,far:2.73,blast:3.4,hit:.95,splash:1.63,glance:.85,collision:1.46,
 horn:2.75,drop:1.98,weigh:2.24,lines:1.17,oars:.7,canvas:1.09,creak:1.21,
 swell:4.66,gull:1.77,handling:1.73,voices:3.85
};
export const instruments=Object.freeze(Object.keys(spans));
const s=soundRate;
function instrument(length,seed){
 const out=new Float32Array(Math.ceil(s*length)),R=rng(seed);
 // Exponential pitch decay gives a deep body after a sharp initial crack.
 function strike(at,dur,f0,f1,power,decay=4,attack=.004,bend=5,vibrato=0){
  let phase=0,df=f0-f1,env=power;
  const step=Math.exp(-bend/(dur*s)),fall=Math.exp(-decay/(dur*s)),rate=TAU/s;
  const n=Math.min(out.length,Math.floor((at+dur)*s));
  for(let i=Math.round(at*s),j=0;i<n;i++,j++){
   const pitch=f1+df+(vibrato?Math.sin(j*.001653)*vibrato:0);
   phase+=pitch*rate;
   out[i]+=Math.sin(phase)*env*Math.min(1,j/(s*attack),(n-i)/(.015*s));
   env*=fall;df*=step;
  }
 }
 // A band-limited, exponentially dying burst. Six dB/octave edges avoid
 // sharp resonances on cannon tails. Scale each band by its bandwidth.
 function breath(at,dur,lo,hi,level,decay=4,attack=.005){
  let low=0,high=0,env=level*Math.sqrt(s/(hi-lo))*.72;
  const a=1-Math.exp(-TAU*hi/s),b=1-Math.exp(-TAU*lo/s);
  const fall=Math.exp(-decay/(dur*s)),n=Math.min(out.length,Math.floor((at+dur)*s));
  for(let i=Math.round(at*s),j=0;i<n;i++,j++){
   const sample=R(-1,1);
   high+=(sample-high)*a;low+=(sample-low)*b;
   out[i]+=(high-low)*env*Math.min(1,j/(s*attack),(n-i)/(.026*s));
   env*=fall;
  }
 }
 function echo(delay,level,hz){
  const d=Math.round(delay*s),a=1-Math.exp(-TAU*hz/s);
  let x=0;
  for(let i=d;i<out.length;i++){
   x+=(out[i-d]-x)*a;
   out[i]+=x*level;
  }
 }
 function clonk(t,f,a){
  breath(t,.062,472,7149,.22*a,4,.0006);
  strike(t,.209,f,f*.92,.42*a,5,.001);
  strike(t,.253,f*1.598,f*1.547,.26*a,6,.001);
  strike(t+.012,.29,f*3.11,f*3.087,.153*a,5,.002);
 }
 function wood(t,a){
  breath(t,.29,162,3310,.39*a,6,.001);
  strike(t,.251,357,167,.49*a,5,.001);
  strike(t+.006,.231,529,403,.19*a,4,.001);
  strike(t+.01,.32,156,91,.51*a);
 }
 function report(t,weight,far=false){
  // Crack, gas release, recoil transmitted through timber, then the
  // slower sea reflection. Distant guns trade air detail for a longer tail.
  const a=weight;
  breath(t,far?.37:.16,861,far?3071:8551,a*(far?.38:.84),7,.001);
  breath(t+.005,far?1.071:.536,225,far?1091:2362,a*.624,6,.003);
  breath(t+.019,1.57,57,493,a*.62,4.7,.018);
  breath(t+.027,1.84,26,155,a*.41,4.14,.016);
  strike(t+.003,.423,272,107,a*.53,6,.002,8);
  strike(t+.009,.777,157,61,a*.83,5.27,.008,6.71);
  strike(t+.036,1.37,91,39,a*.61,5,.016,5.3);
  strike(t+.059,.58,236,131,a*.21,5,.005);
  if(!far){wood(t+.073,.401*a);clonk(t+.123,352,.231*a)}
  breath(t+.149,1.37,95,769,a*.29,4,.038);
  breath(t+.431,1.43,66,521,a*.117,3.9,.091);
 }
 return {out,R,strike,breath,clonk,wood,report,echo};
}
export function soundPCM(key){
 if(!Object.hasOwn(spans,key))return null;
 const {out,R,strike,breath,clonk,wood,report,echo}=instrument(spans[key],73121+instruments.indexOf(key)*197);
 let drive=1.13;
 switch(key){
  case 'gun':case 'far':
   report(0,1,key==='far');
   if(key==='far'){echo(.139,.337,1600);echo(.297,.386,860);echo(.563,.279,530)}
   else{echo(.084,.217,2100);echo(.256,.224,1060)}
   drive=.621;break;
  case 'blast':
   report(0,1.29);report(.184,.633,true);
   breath(.149,2.81,41,284,.767,4,.09);
   strike(.073,2.417,89,32,.8,5,.027);
   for(let i=0;i<14;i++)clonk(.24+R(0,1.26),R(241,1328),R(.057,.225));
   echo(.387,.32,718);drive=.419;break;
  case 'hit':
   wood(.002,1.27);clonk(.019,451,.764);
   breath(.011,.479,422,5737,.41,5,.001);
   for(let j=0;j<7;j++)wood(.043+R(0,.25),R(.063,.211));
   breath(.071,.841,131,1094,.247,5);echo(.121,.183,1685);break;
  case 'glance':
   clonk(.001,1133,.771);breath(0,.173,1852,8521,.38);
   strike(.013,.656,2237,713,.318,4,.014,1.7,16);
   strike(.021,.479,3346,979,.137,4,.014,1.8,17);break;
  case 'collision':
   wood(.008,1.137);wood(.166,.74);wood(.439,.413);
   breath(.044,1.39,55,614,.64,4,.102);
   strike(.006,.894,153,47,.807);strike(.178,.862,252,147,.214,3,.093,2,37);
   for(let i=0;i<7;i++)clonk(.133+R(0,.61),R(256,892),R(.086,.27));break;
  case 'splash':
   breath(.001,.341,299,2821,.586,6,.004);
   strike(.002,.193,347,89,.476,5,.003);
   breath(.018,.94,98,689,.61,5,.065);
   breath(.039,1.12,1847,8761,.45,4,.087);
   breath(.214,1.35,371,4611,.28,4,.186);
   for(let i=0;i<25;i++){
    const t=R(.094,.816);
    strike(t,R(.037,.103),R(710,1640),R(230,511),R(.021,.11)*(1-t),4,.003);
   }
   break;
  case 'horn':
   // Two brass reeds sharing an air reservoir. Their slow pitch sag,
   // asynchronous attacks and a second shore reflection carry over water.
   for(const [at,dur,base,v] of [[0,1.493,129.4,1],[.039,1.317,172.2,.48]]){
    const partials=[.603,.331,.257,.163,.104,.047,.052,.032];
    let phase=0;
    for(let i=0;i<dur*s;i++){
     const t=i/s;
     const wind=smooth(t/.145)*smooth((dur-t)/.231);
     phase+=TAU/s*(base*(.946+.054*wind)+.22*Math.sin(t*14)+.161*Math.sin(t*22));
     let x=0,y=Math.sin(phase),sum=0;const k=2*Math.cos(phase);
     for(let j=0;j<partials.length;j++){sum+=partials[j]*y;const next=k*y-x;x=y;y=next}
     out[Math.round(at*s)+i]+=v*sum*wind*(.91+.078*Math.cos(t*17));
    }
   }
   breath(0,1.61,314,2810,.073,1,.112);echo(.352,.272,881);echo(.581,.16,671);drive=.83;break;
  case 'drop':case 'weigh':{
   const down=key==='drop',d=down?1.074:1.761,n=down?14:19;
   if(down)wood(0,.56);
   for(let i=0;i<n;i++){
    const u=i/n,t=d*(down?1-(1-u)**1.4:u);
    // Short, irregular pairs of links scraping the iron hawse. A shared
    // inharmonic spectrum keeps the chain from sounding like a scale.
    const hit=t+.016+R(0,.008),strength=R(.65,1.08),f=R(537,583);
    breath(hit,.102,1310,7980,strength*.476,6,.0005);
    breath(hit+.006,.086,326,2597,strength*.28,4,.001);
    strike(hit,.096,f,f*.976,strength*.184,6,.001);
    strike(hit+.002,.117,f*3.39,f*3.29,strength*.094,4,.001);
    strike(hit+.006,.109,f*5.64,f*5.54,strength*.077,5,.001);
    breath(hit+.019,.082,1032,6157,strength*.294,4,.002);
    if(i%3===1)strike(hit,.151,192,131,strength*.184,4,.001);
   }
   breath(.021,d,344,1877,.298,.71,.064);
   breath(.057,d,1094,6131,.174,.91,.052);
   if(down){breath(d,.868,329,4471,.56,4,.009);strike(d,.72,115,47,.653)}
   else{wood(1.783,.93);clonk(1.869,461,.74);breath(1.698,.522,1285,7711,.196)}
   break;
  }
  case 'lines':
   breath(0,.639,489,4483,.394,4,.083);
   strike(.139,.333,988,308,.117,4,.011);
   clonk(.277,474,.57);wood(.377,.553);
   breath(.469,.639,691,2282,.228);strike(.475,.669,179,261,.183,3,.052,2,19);break;
  case 'oars':
   breath(.006,.463,139,1054,.51,4.83,.018);
   breath(.029,.583,1101,6805,.412,4,.03);strike(.001,.17,352,98,.277);
   clonk(.147,307,.144);breath(.225,.411,366,5859,.128,2,.04);break;
  case 'canvas':
   breath(0,.851,118,1424,.375,3.14,.052);breath(.091,.57,769,3914,.274,4,.008);
   for(const t of [.132,.211,.477,.498,.764]){wood(t,.291);breath(t,.147,277,2557,.194,4,.007)}
   break;
  case 'creak':
   for(let j=1;j<5;j++){
    strike(.001,.51,j*119,j*216,.245/j,4,.057,2,11*j);
    strike(.267,.857,j*214,j*121,.293/j,4,.071,3,17*j);
   }
   breath(0,.76,167,1181,.211,3,.061);wood(.769,.131);break;
  case 'swell':
   breath(0,4.4,57,643,.36,3.1,.961);breath(.191,4.42,461,3571,.29,3.3,.78);
   breath(.593,3.91,1522,7312,.159,3,.694);breath(1.486,3.16,151,1351,.137,3,.514);break;
  case 'gull':
   for(const [at,d,hz] of [[0,.617,1131],[.731,.361,1089],[1.165,.39,1201]]){
    for(let i=0;i<d*s;i++){
     const u=i/(s*d),a=TAU*hz*d*(.811*u+.37*u*u-.311*u*u*u)+.43*Math.sin(i*.0051);
     out[Math.round(at*s)+i]+=(Math.sin(a)+.287*Math.sin(a*2.011)+.133*Math.sin(a*3.016))*Math.sin(u*Math.PI)**2*.43;
    }
    breath(at,d,1126,2981,.033,2,.084);
   }
   echo(.149,.201,2071);break;
  case 'handling':
   wood(.024,.86);clonk(.101,621,.427);wood(.302,.535);
   breath(.409,.73,143,1310,.286,2,.213);wood(1.056,.676);clonk(1.218,791,.337);break;
  case 'voices':
   // A crowd heard from the far end of the quay. No recorded speech.
   for(let n=0;n<8;n++){
    const base=R(92,231),start=R(.018,2.216);
    for(let k=0;k<5;k++){
     const hz=base*R(.81,1.14),t=start+k*.213+R(0,.054);
     for(let j=1;j<=4;j++)strike(t,.29,hz*j,hz*j*R(.94,1.06),.054/j,2,.067,2);
     breath(t,.231,357,1941,.015,2,.047);
    }
   }
   break;
 }
 // Constant peak calibration across devices/sample rates. Leave the final
 // 50 ms tapered so a reflected tail cannot click at its buffer edge.
 let peak=.0001;
 for(let i=0;i<out.length;i++){
  out[i]=Math.tanh(out[i]*drive)*smooth((out.length-1-i)/(.05*s));
  peak=Math.max(peak,Math.abs(out[i]));
 }
 const gain=.89/peak;
 for(let i=0;i<out.length;i++)out[i]*=gain;
 return out;
}

export const bankUrl='assets/nautical-v1.wav';
export const clipFrames=key=>Math.ceil(spans[key]*soundRate);
export class SoundBank{
 constructor(ctx){this.ctx=ctx;this.buffers=new Map()}
 // The desktop host serves Content/assets directly. Decode the single PCM
 // bank off the main thread. A web export opened via file: can fall back to
 // the deterministic synthesis above without making a failing CORS request.
 async prime(){
  if(!['http:','https:'].includes(globalThis.location?.protocol))return false;
  try{
   const response=await fetch(bankUrl,{mode:'same-origin'});
   if(!response.ok)return false;
   const decoded=await this.ctx.decodeAudioData(await response.arrayBuffer());
   const total=instruments.reduce((n,k)=>n+clipFrames(k),0);
   if(decoded.numberOfChannels!==1||Math.abs(decoded.duration-total/soundRate)>.002)return false;
   const sr=decoded.sampleRate,channel=decoded.getChannelData(0);
   let offset=0;
   for(const key of instruments){
    const start=Math.round(offset*sr/soundRate);
    offset+=clipFrames(key);
    const end=Math.min(Math.round(offset*sr/soundRate),decoded.length);
    if(this.buffers.has(key))continue;
    const b=this.ctx.createBuffer(1,end-start,sr);
    b.copyToChannel(channel.subarray(start,end),0);
    this.buffers.set(key,b);
   }
   return true;
  }catch{return false}
 }
 get(key){
  if(this.buffers.has(key))return this.buffers.get(key);
  const pcm=soundPCM(key);
  if(!pcm)return;
  const b=this.ctx.createBuffer(1,pcm.length,soundRate);
  b.copyToChannel(pcm,0);this.buffers.set(key,b);return b;
 }
}
