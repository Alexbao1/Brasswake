// Moving packets bend the travelling crests and group the energy into
// sets. All distances are chart metres and all phases are local radians.
// A slow common swell survives a gust; the shorter cross-sea overtakes it.
import {TAU,angle} from '../math.js';

// Length, propagation speed, direction relative to wind, initial phase.
const groups=[
 [403,7.58,.16,-1.59],[279,5.85,-1.31,.16],
 [137,4.21,.94,2.87],[73,2.83,-.43,-.78]
];
const k=groups.map(q=>TAU/q[0]),omega=groups.map((q,i)=>k[i]*q[1]);
// The long wave groups steer the two shorter trains. Their envelopes
// drift as well as their crests, breaking up rows of identical scallops.
const shear=[0,0,1.08,-1.47],cross=[0,0,-.67,.98];
// Short crests interact across the two moving envelopes. Use integral
// combinations of their phases: wrapping through 2π and moving the local
// origin cannot jump the waves. Gradients are shared with hull sampling.
const carrier=.768,edge=.444,tip=.218;
// Column-major transforms in both paths. Difference phases give short
// spans in space without high temporal harmonics that shimmer in motion.
const mid=[2,1,-1,1],short=[3,-1,-1,2];
// Eight wave bands × four envelopes. Vary amplitude and phase separately;
// amplitude gains are normalised to retain approximately the same RMS.
const bend=[
 [.84,-.42,0,0],[-.57,.83,.16,0],[.35,.65,-.72,0],
 [.33,-.81,1.05,-.64],[.51,-.98,-1.32,1.16],[-.57,.84,1.28,-1.47],
 [-.66,.97,1.12,1.76],[.47,-.83,-1.61,1.32]
];
const weights=[
 [.28,.21,0,0],[-.18,.31,.09,0],[.13,-.32,.22,0],
 [0,.21,.4,-.12],[0,0,.26,.41],[.19,0,-.36,.23],
 [.17,.06,.29,.31],[-.1,.07,.38,-.35]
];
export const packetScale=weights.map(row=>1/Math.sqrt(1+.5*dot(row,row)));
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]}

export class WaveGroups{
 constructor(){
  for(const name of ['x','z','phase'])this[name]=new Float32Array(4);
  for(const name of ['bias','wave','sx','sz','st'])this[name]=new Float64Array(4);
  this.drift=new Float64Array(2);
  for(const name of ['gain','shift','kx','kz','frequency','ax','az'])this[name]=new Float64Array(bend.length);
 }
 update(state,reset,turn,oldX,oldZ){
  const {direction,origin,motion:t=state.t}=state;
  for(let i=0;i<4;i++){
   const a=direction+groups[i][2],dx=Math.fround(k[i]*Math.cos(a)),dz=Math.fround(k[i]*Math.sin(a));
   if(reset)this.bias[i]=0;
   else if(turn)this.bias[i]=angle(this.bias[i]+(this.x[i]-dx)*oldX+(this.z[i]-dz)*oldZ);
   this.x[i]=dx;this.z[i]=dz;
   this.phase[i]=angle(groups[i][3]+this.bias[i]+dx*origin[0]+dz*origin[1]-omega[i]*t);
  }
 }
 // Height, local angular frequency, crest direction and envelope slopes.
 // The same derivatives drive the hull, water highlights and foam.
 sample(x,z,slopes){
  for(let i=0;i<4;i++){
   let p=x*this.x[i]+z*this.z[i]+this.phase[i];
   if(i>=2)p+=shear[i]*this.wave[0]+cross[i]*this.wave[1];
   if(i>=2)this.drift[i-2]=p;
   this.wave[i]=Math.sin(p);
   if(slopes){
    const c=Math.cos(p);
    this.sx[i]=c*this.x[i];this.sz[i]=c*this.z[i];this.st[i]=c*omega[i];
    if(i>=2){
     this.sx[i]+=c*(shear[i]*this.sx[0]+cross[i]*this.sx[1]);
     this.sz[i]+=c*(shear[i]*this.sz[0]+cross[i]*this.sz[1]);
     this.st[i]+=c*(shear[i]*this.st[0]+cross[i]*this.st[1]);
    }
   }
  }
  const u=this.drift[0],v=this.drift[1];
  const a=mid[0]*u+mid[2]*v,b=mid[1]*u+mid[3]*v,c=short[0]*u+short[2]*v,d=short[1]*u+short[3]*v;
  this.wave[2]=carrier*this.wave[2]+edge*Math.sin(a)+tip*Math.sin(c);
  this.wave[3]=carrier*this.wave[3]+edge*Math.sin(b)+tip*Math.sin(d);
  if(slopes){
   const A=edge*Math.cos(a),B=edge*Math.cos(b),C=tip*Math.cos(c),D=tip*Math.cos(d);
   this.turnSlope(this.sx,this.x,A,B,C,D);
   this.turnSlope(this.sz,this.z,A,B,C,D);
   this.turnSlope(this.st,omega,A,B,C,D);
  }
  for(let i=0;i<bend.length;i++){
   this.shift[i]=dot(bend[i],this.wave);
   this.gain[i]=1+dot(weights[i],this.wave);
   if(!slopes)continue;
   this.kx[i]=dot(bend[i],this.sx);this.kz[i]=dot(bend[i],this.sz);
   this.frequency[i]=dot(bend[i],this.st);
   this.ax[i]=dot(weights[i],this.sx);this.az[i]=dot(weights[i],this.sz);
  }
  return this;
 }
 turnSlope(out,base,a,b,c,d){
  const u=base[2]+shear[2]*out[0]+cross[2]*out[1],v=base[3]+shear[3]*out[0]+cross[3]*out[1];
  out[2]=carrier*out[2]+a*(mid[0]*u+mid[2]*v)+c*(short[0]*u+short[2]*v);
  out[3]=carrier*out[3]+b*(mid[1]*u+mid[3]*v)+d*(short[1]*u+short[3]*v);
 }
}

// Matrices in GLSL are constructed column by column. Share all coefficients
// with the CPU sampler instead of maintaining a second wave spectrum.
const v4=r=>'vec4('+r.map(x=>x.toFixed(3)).join(',')+')';
function coefficients(name,rows){
 return 'const mat4 '+name+'=mat4('+rows.slice(0,4).map(v4).join(',')+');\n'
  +'const mat4 '+name+'Short=mat4('+rows.slice(4).map(v4).join(',')+');\n';
}
export const groupShader=`
 uniform vec4 packetX,packetZ,packetPhase;
 const vec3 packetMix=vec3(${carrier},${edge},${tip});
 const mat2 mixA=mat2(${mid.map(v=>v+'.').join(',')}),mixB=mat2(${short.map(v=>v+'.').join(',')});
 varying vec4 packetWave,packetTilt;
 const mat2 packetDrift=mat2(${shear.slice(2).join(',')},${cross.slice(2).join(',')});
 ${coefficients('phaseBend',bend)}
 ${coefficients('amplitudeSet',weights)}
 vec4 packetSwellGain(){return 1.+packetWave*amplitudeSet;}
 vec4 packetSeaGain(){return 1.+packetWave*amplitudeSetShort;}
`;
