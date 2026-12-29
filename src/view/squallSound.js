// Local sound only. The visible bank is already selected by the lookout.
// Distances are measured to its edge. Wind is the direction of travel.
import {clamp,rng,smooth} from '../math.js';

const dry=Object.freeze({kind:'',veil:0,wind:0,wet:0,rain:0,rig:0,thunder:0});
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
export function weatherEar(bank,heading=0,near=false,canvas=0,t=0){
 if(!bank||!Number.isFinite(bank.range))return dry;
 const range=bank.range,wet=clamp(finite(bank.strength,range<0?1:0));
 if(bank.kind==='fog'){
  const veil=smooth((810-range)/810)*(.21+.79*wet);
  return veil?{...dry,kind:'fog',veil}:dry;
 }
 if(bank.kind!=='wind'||range>=5000)return dry;
 const far=smooth((5000-range)/4220),wall=smooth((1040-range)/1020);
 const distance=clamp(range/5000);
 const breadth=clamp(finite(bank.spread)/(Math.PI*.5));
 const direction=Math.sin(finite(bank.bearing)-heading);
 const windward=-Math.sin(finite(bank.wind)-heading);
 const exposed=near?1:.73;
 // The bank can move hundreds of metres between frames in fast travel.
 // A material gust and all audible intervals follow the audio clock.
 const gust=.87+.19*Math.sin(.723*t)+.067*Math.sin(1.626*t+.63);
 const pressure=(.16*far+.23*wall+.61*wet)*gust;
 return {
  kind:'wind',veil:0,wet,wind:pressure,
  thunder:(.085+.243*far+.121*wet)*(.86+.14*exposed)*(1-smooth((distance-.91)/.09)),
  pan:direction*(.81-.32*breadth)*(1-.37*wet),
  rainPan:direction*.52*wall*(1-wet)+windward*.233*wet,
  rigPan:windward*.31,
  rain:exposed*gust*(.067*wall+.358*wet),
  rig:exposed*pressure*clamp(canvas)
 };
}

// Build only on first use. A low, rolling bank of air arrives in several
// overlapping lobes. No gun report or sharp cannon transient is involved.
export const thunderRate=12000,rainRate=16000;
export function thunderPCM(){
 const hz=thunderRate,out=new Float32Array(hz*5),R=rng(752247);
 // One noise pass. A receding succession of ridges retains a low body
 // after the brighter, closer arrivals have died away.
 const crests=[[.14,.46],[.293,1],[.438,.59],[.613,.81],[.923,.28],
  [1.16,.55],[1.62,.15],[1.91,.32],[2.44,.063],[2.86,.15],[3.42,.041],[3.8,.062],[5,0]];
 let air=0,chest=0,floor=0,gain=0,peak=0,i=0;
 for(const [end,target] of crests){
  const next=Math.round(end*hz),step=(target-gain)/(next-i);
  for(;i<next;i++){
   air+=(R(-1,1)-air)*.129;
   chest+=(air-chest)*.079;
   floor+=(chest-floor)*.021;
   const v=(chest-floor+(air-chest)*.171*gain)*gain;
   peak=Math.max(peak,Math.abs(v));out[i]=v;gain+=step;
  }
 }
 const scale=.835/peak;
 for(let j=0;j<out.length;j++)out[j]*=scale;
 out[out.length-1]=0;
 return out;
}

// Diffuse hiss and separate impacts on wood and taut cloth. Droplets wrap
// across the buffer boundary, with no rhythmic fade or recurring gap.
export function rainPCM(side){
 const R=rng(709181+3159*side),n=rainRate*5,out=new Float32Array(n);
 let low=0;
 for(let i=0;i<n;i++){
  const x=R(-1,1);
  low+=.31*(x-low);
  out[i]=.128*(x-low);
 }
 for(let j=0;j<648;j++){
  let at=Math.floor(R(0,n));
  const heavy=j%9===0;
  const step=R(.66,2.32)*(heavy?.39:1),fade=R(.936,.982);
  const coef=2*Math.cos(step)*fade,fall=fade*fade;
  let a=R(.062,.231)*(heavy?1.28:1),last=0;
  let hit=(j%2?1:-1)*a*Math.sin(step);
  for(;a>.001;a*=fade){
   out[at]+=hit+R(-.49,.49)*a;
   const next=coef*hit-fall*last;last=hit;hit=next;
   if(++at===n)at=0;
  }
 }
 return out;
}

function sample(ctx,rate,data,other=null){
 const buffer=ctx.createBuffer(other?2:1,data.length,rate);
 buffer.copyToChannel(data,0);
 if(other)buffer.copyToChannel(other,1);
 return buffer;
}

// A single stereo loop at the rain wall. It is never connected outside
// an audible squall. The occasional roll or tackle knock shares the
// existing one-shot pool and follows its gain, limiting and cleanup.
export class SquallSound{
 constructor(audio){
  this.a=audio;this.random=rng(91871);
  this.field=dry;this.nextRoll=this.nextRope=0;
 }
 stopRain(t){
  if(!this.loop)return;
  const {src,amp}=this.loop;
  amp.gain.cancelScheduledValues(t);amp.gain.setTargetAtTime(0,t,.018);
  src.stop(t+.094);
  this.loop=null;
 }
 clear(t){
  this.stopRain(t);
  if(this.field.kind==='wind'){
   for(const v of this.a.voices)if(v.scope==='weather')this.a.retire(v,.072);
  }
  this.field=dry;this.roll=null;
 }
 // Split the two cold channel fills across different sound updates as
 // the ship approaches. A save loaded inside the rain can also start now.
 prepareRain(){
  this.drops=sample(this.a.ctx,rainRate,this.left??rainPCM(0),rainPCM(1));
  this.left=null;
 }
 rain(t,q){
  if(q.rain<.003){this.stopRain(t);return}
  if(!this.loop){
   if(q.rain<.007)return;
   const c=this.a.ctx,src=c.createBufferSource(),filter=c.createBiquadFilter();
   const amp=c.createGain(),pan=c.createStereoPanner?.();
   if(!this.drops)this.prepareRain();
   src.buffer=this.drops;src.loop=true;
   filter.type='lowpass';filter.frequency.value=1390;filter.Q.value=.61;
   amp.gain.value=0;
   src.connect(filter);filter.connect(amp);
   amp.connect(pan??this.a.ambience);pan?.connect(this.a.ambience);
   src.onended=()=>{src.disconnect();filter.disconnect();amp.disconnect();pan?.disconnect()};
   src.start(t,t%this.drops.duration);
   this.loop={src,filter,amp,pan};
  }
  const {amp,filter,pan}=this.loop;
  amp.gain.setTargetAtTime(q.rain,t,.167);
  filter.frequency.setTargetAtTime(1390+5620*q.wet,t,.26);
  pan?.pan.setTargetAtTime(q.rainPan,t,.149);
 }
 update(t,bank,heading,near,canvas,flash){
  // The view carries the strike serial across the 11 Hz audio sampling interval.
  const changed=flash&&flash===this.storm&&flash.strike>this.lastStrike;
  this.storm=flash;this.lastStrike=flash?.strike||0;
  const q=weatherEar(bank,heading,near,canvas,t),a=this.a,R=this.random;
  if(q.kind!=='wind'){
   this.waitRoll=false;
   if(this.field.kind==='wind')this.clear(t);
   this.field=q;return;
  }
  if(this.field.kind!=='wind'){
   // Dipping across the boundary, opening a chart and returning to the
   // helm must not replay the first thunderclap on each crossing.
   this.nextRoll=Math.max(this.nextRoll,t+R(.39,1.24));
   this.nextRope=Math.max(this.nextRope,t+R(1.4,3.1));
  }
  this.field=q;
  if(!this.drops&&bank.range<3200&&bank.range>1040){
   if(!this.left)this.left=rainPCM(0);
   else this.prepareRain();
  }
  this.rain(t,q);
  if(this.roll&&!a.voices.has(this.roll))this.roll=null;
  this.roll?.side?.pan.setTargetAtTime(q.pan,t,.143);
  const sync=Number.isFinite(flash?.strike);
  if(sync&&changed&&Number.isFinite(flash.strikeRange)){
   this.nextRoll=t+clamp(flash.strikeRange/343,.16,12);
   this.waitRoll=true;
  }
  if((!sync||this.waitRoll)&&t>=this.nextRoll&&q.thunder>.06){
   this.waitRoll=false;
   this.rumble??=sample(a.ctx,thunderRate,thunderPCM());
   this.roll=a.emit(this.rumble,a.ambience,q.thunder,
    {scope:'weather',pan:q.pan,spatial:true,rate:R(.84,1.05)+q.wet*.09});
   this.nextRoll=t+R(22,38)-q.wet*6;
  }
  if(t>=this.nextRope&&q.rig>.21){
   const clip=R()<.59?'creak':'canvas';
   a.emit(clip,a.ambience,.064+.139*q.rig,
    {scope:'weather',pan:q.rigPan+R(-.16,.16),rate:R(1.04,1.28)});
   this.nextRope=t+R(6.7,13.4);
  }
 }
}
