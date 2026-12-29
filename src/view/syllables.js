// Small pitched syllables. Identity comes from formant spacing, cadence and
// register. There are no recorded voices, TTS engines or language services.
import {hash,clamp,rng,TAU,smooth} from '../math.js';

const profiles=new Map();
function role(keys,pitch,timbre,pace,air){
 const [id]=keys;
 const profile=Object.freeze({id,pitch,timbre,pace,air});
 for(const key of keys)profiles.set(key,profile);
}
role(['xiaoman','方小满'],237,1.08,1.08,.13);
role(['s','林见潮'],215,.98,.92,.25);
role(['h','贺砚'],148,.89,.91,.06);
role(['y','迟雁'],229,1.02,1.02,.17);
role(['d','杜檀'],171,.93,.84,.07);
role(['i','你'],185,1,1,.11);
role(['a','铜筒录音'],156,.84,.81,.54);
role(['b','船工'],124,.91,1.03,.11);
role(['m','燕婆'],183,.92,.83,.34);
role(['p','老于'],113,.87,.76,.38);
role(['l','小喻'],213,1.12,1.11,.16);
role(['lin','林澄'],209,1.04,.95,.16);
role(['kestrel','柯隼'],168,1.039,1.09,.13);
role(['ember','阿玛拉'],192,1,.916,.14);
role(['brann','布兰'],116,.842,.924,.197);
role(['aziz','阿齐兹'],154,.908,.966,.11);
role(['zhu','朱萤'],248,1.103,1.16,.17);
role(['shi','石砚'],121,.916,.85,.25);
role(['indigo','靛羽'],204,.989,1.07,.153);
role(['winter','伊瑟'],205,1.07,.946,.215);
role(['sable','萨洛'],139,.926,1.14,.181);
role(['kiran','琦岚'],225,1.01,1.02,.09);
role(['tide','潮婆'],171,.984,.84,.264);
role(['yan','严海'],126,.906,.88,.105);
role(['maeve','梅芙'],220,1.071,1.07,.17);
role(['luis','路易'],155,.918,.96,.161);
role(['sue','苏姨'],183,.996,.87,.209);
role(['wu','武桥'],136,.903,1.11,.193);
role(['mira','米拉'],196,1.011,.937,.19);
role(['remy','雷米'],172,1.031,1.16,.119);
role(['fan','范青'],153,.944,.95,.11);

export function voiceOf(speaker){
 const id=String(speaker?.key??speaker?.name??speaker??'i');
 const name=profiles.get(id);if(name)return name;
 const n=hash(id);
 return {id,pitch:129+n%105,timbre:.89+(n>>9&31)*.008,pace:.91+(n>>14&31)*.007,air:.09+(n>>20&31)*.005};
}
const emotion={
 calm:[0,1,1,1],warm:[.51,1.017,1.118,.994],happy:[1.8,1.13,1.27,1.04],urgent:[2.3,1.31,1.35,1.107],
 sad:[-2.13,.788,.61,.884],angry:[-.94,1.16,1.16,1.113],
 soft:[-.63,.91,.81,.87],worried:[1.22,1.07,1.51,.954],
 firm:[-.44,1.05,.77,1.084],playful:[1.11,1.11,1.39,1.03]
};
const moods={bright:'happy',joy:'happy',alarm:'urgent',warning:'urgent',anxious:'worried',gentle:'soft',quiet:'soft',stern:'firm',neutral:'calm'};
const pauses={'、':.064,'，':.098,',':.098,'。':.196,'.':.196,'！':.197,'!':.197,'？':.22,'?':.22,
 '—':.114,'…':.172,'：':.111,':':.111,'；':.121,';':.121,'\n':.181};
const spoken=/[\p{L}\p{N}]/u;
function clean(text){
 return String(text??'').replace(/<[^>]*>/g,'').replace(/[ \t]+/g,' ').trim().slice(0,680);
}
export function phrase(text,options={}){
 const speaker=voiceOf(options.speaker),line=clean(text);
 const mood=options.mood||(/[!！]/.test(line)?'urgent':/[？?]/.test(line)?'worried':'calm');
 const expression=Object.hasOwn(moods,mood)?moods[mood]:mood;
 const [shift,pace,span,vol]=Object.hasOwn(emotion,expression)?emotion[expression]:emotion.calm;
 const hz=speaker.pitch*2**(shift/12),speed=clamp(pace*speaker.pace*(Number(options.pace)||1),.67,1.64);
 const R=rng(speaker.id+'|'+line),characters=Array.from(line);
 const stride=Math.max(1,Math.ceil(characters.filter(c=>spoken.test(c)).length/49));
 const units=[];
 let time=.008,skip=0,accent=0,pause=0;
 for(const c of characters){
  if(pauses[c]){
   const last=units.at(-1);
   if(last){
    const up=c==='?'||c==='？',sharp=up||c==='!'||c==='！';
    last.bend=up?3.5:sharp?-3.98:-2.24;
    last.level*=sharp?1.127:1;
    pause=Math.min(.34,pause+pauses[c]);
   }
   accent=0;skip=0;continue;
  }
  if(!spoken.test(c)){if(c===' ')pause=Math.max(pause,.018);continue}
  if(skip>0){skip--;continue}
  if(time+pause>6.48||units.length>=58)break;
  time+=pause/speed;pause=0;skip=stride-1;
  const stress=accent===0||accent%4===0;
  const contour=(stress?1.19:0)+Math.sin(accent*1.31)*1.63+R(-.94,.94)-Math.min(1.7,accent*.139);
  const frequency=hz*2**(span*contour/12);
  const duration=(stress?.098:.076)*R(.931,1.114)/speed;
  const bend=R(-1.56,1.83)+(speaker.id==='xiaoman'?.312:0);
  const vowel=(c.codePointAt(0)+accent+Math.floor(R(0,4)))%5;
  const level=vol*(stress?1.019:.911)*R(.866,1);
  units.push({at:time,duration,frequency,bend,vowel,level});
  time+=duration+R(.014,.029)/speed;accent++;
 }
 return {speaker,units,duration:units.length?time:0};
}

const resonances=[[676,1240],[459,1857],[351,2139],[534,938],[386,808]];
const N=512;
function vowelTables(speaker){
 return resonances.map(([f1,f2])=>{
  const data=new Float32Array(N+1);
  for(let h=1;h<=12;h++){
   const f=h*speaker.pitch/speaker.timbre;
   const r=.56*Math.exp(-(((f-f1)/213)**2))+.207*Math.exp(-(((f-f2)/332)**2));
   const gain=h===1?.459:r/Math.sqrt(h)+.114/Math.pow(h,1.5);
   for(let i=0;i<N;i++)data[i]+=gain*Math.sin(TAU*h*i/N+.207*h);
  }
  data[N]=data[0];return data;
 });
}
export const syllableRate=24000;
export function syllablePCM(line){
 const {speaker,units,duration}=line,s=syllableRate;
 const pcm=new Float32Array(Math.ceil(s*duration));
 if(!units.length)return pcm;
 const tables=vowelTables(speaker),R=rng(speaker.id+' consonants');
 for(const {at,duration,frequency,bend,vowel,level} of units){
  const table=tables[vowel],start=Math.round(at*s),count=Math.floor(duration*s);
  const slope=2**(bend/12)-1;
  let phase=0,prior=0;
  for(let j=0;j<count;j++){
   const u=j/count,attack=smooth(u/.119),release=smooth((1-u)/.29);
   const env=attack*release*(1-.28*u);
   const f=frequency*(.931+.069*smooth(u/.197)+slope*u+.011*Math.sin(5.5*u));
   phase+=f*N/s;if(phase>=N)phase-=N;
   const k=phase|0,tone=table[k]+(phase-k)*(table[k+1]-table[k]);
   const noise=R(-1,1),air=(noise-prior)*speaker.air*(.031+.184*smooth(1-u/.283));
   prior=noise;
   pcm[start+j]=Math.tanh((tone+air)*1.19)*level*env*.69;
  }
 }
 return pcm;
}
