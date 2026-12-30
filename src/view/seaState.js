// Rendering only. Metres, seconds, and the same +X bow / +Z starboard
// frame as the helm. The surface, hulls, buoys and boats share phases.
// No taps into the campaign PRNG, no state written to a simulation unit.
import {TAU,angle,clamp,smooth} from '../math.js';
import {WaveGroups,packetScale} from './waveGroups.js';
import {bands as reliefBands,exposure,shape,relief} from './seaRelief.js';
import {stormExposure,stormPower,stormEdge,stormFilter} from './stormSwell.js';
import {chartWater,paintCoasts,sampleWater} from './regionWater.js';
import {shores} from '../game/archipelago.js';

// Two bytes per texel: width of the local shelf, signed distance near the
// shoreline. Paint the union of capes, not overlapping additive halos.
// This patch is fixed to the chart grid, independent of the wake texture,
// camera height and heading. Most chart tiles are entirely open ocean.
export const BED_SIZE=768, BED_STEP=4, BED_SPAN=BED_SIZE*BED_STEP;
const quarter=BED_SPAN/4;
// Ordinary sailing moves the cached tile by one strip. Its overlap is
// identical in world space, so only rasterise the newly exposed pixels.
// Scene changes, teleports and diagonal jumps use a fresh tile.
function shiftShelf(bytes,dx,dz){
 const n=BED_SIZE;
 if(dx&&dz||Math.abs(dx)>=n||Math.abs(dz)>=n)return;
 const shift=2*(dx+n*dz);
 bytes.copyWithin(Math.max(0,-shift),Math.max(0,shift));
 const x0=dx>0?n-dx:0,x1=dx<0?-dx:n;
 const z0=dz>0?n-dz:0,z1=dz<0?-dz:n;
 if(dx){
  for(let j=0;j<n;j++)bytes.fill(0,2*(j*n+x0),2*(j*n+x1));
 }else bytes.fill(0,2*n*z0,2*n*z1);
 return {x0,x1:x1-1,z0,z1:z1-1};
}
export const shelfWidth=r=>clamp(125+r*1.11,158,416);
export class Seabed{
 constructor(){
  this.bytes=new Uint8Array(BED_SIZE*BED_SIZE*2);
  this.origin=new Float32Array(2);
  this.frame=new Float32Array(4);
  this.revision=0;
  this.clear();
 }
 clear(){this.land=this.site=null;this.chart=false;this.cx=NaN;this.cz=NaN}
 update(land,x,z){
  this.focusX=x;this.focusZ=z;
  const cx=Math.round(x/quarter)*quarter,cz=Math.round(z/quarter)*quarter;
  if(this.land===land&&cx===this.cx&&cz===this.cz)return false;
  const strip=this.chart&&this.count&&this.land===land?
   shiftShelf(this.bytes,(cx-this.cx)/BED_STEP,(cz-this.cz)/BED_STEP):null;
  this.land=land;this.chart=chartWater(land);this.cx=cx;this.cz=cz;
  const x0=cx-BED_SPAN/2,z0=cz-BED_SPAN/2,n=BED_SIZE,h=BED_STEP;
  this.origin[0]=x0;this.origin[1]=z0;
  const a=this.bytes;
  let count=0,nearest=Infinity;
  this.site=null;
  for(const q of land){
   if(q.jetty||!(q.r>0))continue;
   const band=shelfWidth(q.r),R=q.r+band;
   if(Math.abs(q.x-cx)>R+BED_SPAN/2||Math.abs(q.z-cz)>R+BED_SPAN/2)continue;
   // Chart islands are at least 9 km apart. At most one can fill the
   // local 3 km depth tile. The harbour frame also locates its pilings.
   if(this.chart){
    const site=shores[q.port]??q,dd=(site.x-cx)**2+(site.z-cz)**2;
    if(dd<nearest){this.site=site;nearest=dd}
   }
   if(!count++&&!strip)a.fill(0);
   const px=(q.x-x0)/h-.5,pz=(q.z-z0)/h-.5;
   const lo=Math.max(strip?.z0??0,Math.floor(pz-R/h)),hi=Math.min(strip?.z1??n-1,Math.ceil(pz+R/h));
   for(let j=lo;j<=hi;j++){
    const dz2=((j-pz)*h)**2,run=Math.sqrt(Math.max(0,R*R-dz2))/h;
    const left=Math.max(strip?.x0??0,Math.ceil(px-run)),right=Math.min(strip?.x1??n-1,Math.floor(px+run));
    for(let i=left,o=(j*n+left)*2;i<=right;i++,o+=2){
     const d=Math.sqrt(((i-px)*h)**2+dz2)-q.r;
     a[o]=Math.max(a[o],Math.min(255,Math.round(255*(1-d/band))));
     if(d<86)a[o+1]=Math.max(a[o+1],Math.min(255,Math.round(255*(86-d)/118)));
    }
   }
  }
  if(this.site){
   const {x,z,yaw=0}=this.site,f=this.frame;
   f[0]=x;f[1]=z;f[2]=Math.cos(yaw);f[3]=Math.sin(yaw);
  }
  if(this.chart)count+=paintCoasts(a,n,x0,z0,h,count,strip);
  if(!count&&!this.count)return false;
  if(!count)a.fill(0);
  this.count=count;this.revision++;
  return true;
 }
 // The half-texel offset and bilinear sampling match WebGL LINEAR.
 at(x,z,ch=0){
  if(!this.count)return 0;
  const i=(x-this.origin[0])/BED_STEP-.5,j=(z-this.origin[1])/BED_STEP-.5,n=BED_SIZE;
  if(i<0||j<0||i>=n-1||j>=n-1)return 0;
  const u=i|0,v=j|0,dx=i-u,dz=j-v,a=this.bytes,k=(v*n+u)*2+ch,l=k+n*2;
  const s=(a[k]*(1-dx)+a[k+2]*dx)*(1-dz)+(a[l]*(1-dx)+a[l+2]*dx)*dz;
  // The chart tile can jump a quarter span. Fade on the moving overlap
  // shared by both tiles so a far shelf cannot blink into existence.
  const edge=this.chart?Math.sqrt((x-this.focusX)**2+(z-this.focusZ)**2)/(BED_SPAN*.37):
   Math.max(Math.abs(x-this.cx),Math.abs(z-this.cz))/(BED_SPAN*.5);
  return s/255*(1-smooth((edge-.79)/.21));
 }
 // Long swells lose energy inside the protected landing. Match the
 // water vertices even for the small working boats under the crane.
 inlet(x,z){
  if(!this.site?.quay)return 0;
  const f=this.frame,dx=x-f[0],dz=z-f[1];
  const along=Math.abs(dx*f[2]+dz*f[3]),out=dz*f[2]-dx*f[3]-this.site.r;
  return (1-smooth((along-105)/38))*(1-smooth((Math.abs(out-12)-36)/56));
 }
}

// Deep-water gravity waves. Long swells travel predominantly downwind,
// shorter crests and a crossing swell give the beam a different rhythm.
// Entries are amplitude, angle from the wind and initial phase. See
// seaRelief for wavelengths, shelter and the shared mesh filter.
const spectrum=[
 [.88,-.19,2.08],[.56,.41,-.27],[.35,-1.06,1.67],[.25,.83,-2.61],
 [.146,-.59,-.88],[.078,1.26,.34],[.071,-.044,1.22],[.043,.72,-2.34]
];
const count=spectrum.length;
const k=reliefBands.map(q=>TAU/q[0]),frequency=k.map(n=>Math.sqrt(9.81*n));
const empty=[];
const shelter=s=>1-.69*smooth((s-.04)/.96);
const bound=(a,max)=>max*Math.tanh(a/max);

export class SeaState{
 constructor(){
  this.bed=new Seabed();
  this.groups=new WaveGroups();
  this.bands=new Float32Array(2);
  this.panel=new Float64Array(count*2);
  this.origin=new Float32Array(2);
  for(const name of ['kx','kz','phase','amp'])this[name]=new Float32Array(count);
  this.bias=new Float64Array(count);
  this.reset();
 }
 reset(){
  this.offsetX=0;this.offsetZ=0;
  this.t=null;this.bed.clear();this.bias.fill(0);
  this.swell=this.windLoad=this.rough=0;this.harbor=false;
 }
 // Moving the coordinate frame must not change the water under the keel.
 // Translate the local origin first, before an updated wind rotates k.
 shiftFrame(x,z){
  this.offsetX+=x;this.offsetZ+=z;
  this.origin[0]+=x;this.origin[1]+=z;
  for(let i=0;i<this.bias.length;i++)this.bias[i]=angle(this.bias[i]-this.kx[i]*x-this.kz[i]*z);
  const g=this.groups;
  for(let i=0;i<g.bias.length;i++)g.bias[i]=angle(g.bias[i]-g.x[i]*x-g.z[i]*z);
 }
 // Rotate established wave fronts slowly around the current water patch.
 // Rotating absolute coordinates on the 32x chart would push crests through
 // a moored hull at thousands of metres per second when the wind changes.
 update(t,wind,swell,x,z,land=empty,harbor=false,motion=t,blur=0){
  const reset=this.t==null||t<this.t||motion<this.motion;
  const dt=reset?0:motion-this.motion;
  this.motion=motion;
  const ox=this.origin[0],oz=this.origin[1];
  const turn=reset?0:clamp(angle(wind-this.direction),-dt*.05,dt*.05);
  if(reset)this.direction=wind;
  else if(turn)this.direction=angle(this.direction+turn);
  this.t=t;
  const next=(harbor ? .54 : 1)*swell;
  // Selecting a different practice sky stops the clock. Show the new
  // spectrum once at the old phases. An ordinary pause moves nothing.
  const snapshot=reset||!dt&&(swell!==this.swell||harbor!==this.harbor);
  this.harbor=harbor;
  this.swell=swell;
  const follow=snapshot?1:1-Math.exp(-dt*.84);
  this.energy=snapshot?next:this.energy+(next-this.energy)*follow;
  this.rough+=(this.windLoad-this.rough)*follow;
  this.origin[0]=x;this.origin[1]=z;
  for(let i=0;i<count;i++){
   const [strength,spread,phi]=spectrum[i];
   const a=this.direction+spread;
   const dx=Math.fround(k[i]*Math.cos(a)),dz=Math.fround(k[i]*Math.sin(a));
   if(reset)this.bias[i]=0;
   else if(turn)this.bias[i]=angle(this.bias[i]+(this.kx[i]-dx)*ox+(this.kz[i]-dz)*oz);
   this.kx[i]=dx;this.kz[i]=dz;
   // Attenuate only short chop under long exposures. Both the hull and
   // the shader use this array, with unmodified propagation frequency.
   this.amp[i]=packetScale[i]*strength*this.energy*(1+this.rough*reliefBands[i][4])*(1-blur*.67*smooth((i-1)/4));
   this.phase[i]=angle(phi+this.bias[i]+dx*this.origin[0]+dz*this.origin[1]-frequency[i]*motion);
  }
  this.groups.update(this,reset,turn,ox,oz);
  this.bed.update(land,x,z);
 }
 hull(out,v,length,beam,sail=false){
  const h=v.h||0,speed=v.speed||0;
  this.ride(out,v.x||0,v.z||0,h,length,beam,speed);
  // Only the drawable heels. The anchor and moorings restrain a hull,
  // and a submerged or airborne craft leaves the surface response behind.
  const depth=v.deployment||0,device=v.s?.trait?.device??v.device;
  const water=device==='diver'?1-smooth(depth/.32):v.s?.lift?1-smooth((v.elevation||0)/6):1;
  const held=v.moored ? .49 : v.anchor||v.anchored ? .78 : 1;
  const weight=water*held*(v.disabled ? .54 : 1);
  const heel=sail&&!v.disabled?Math.sin(this.direction-h)*clamp(v.canvas||0)*.027:0;
  const bank=clamp(v.rudder||0,-1,1)*clamp(Math.abs(speed)/13)**2*.029;
  out.y*=water*(v.moored ? .77 : 1);
  out.roll=(out.roll+heel-bank)*weight;
  out.pitch*=weight;
  return out;
 }
 // Regional long swell and short chop use the same energy multipliers
 // as the vertex shader. Strong local winds override most regional shelter.
 waveBands(x,z){
  const bands=this.bands;
  if(!this.bed.chart){bands[0]=bands[1]=1;return bands}
  sampleWater(x,z,bands);
  const local=1-.72*this.rough;
  bands[0]=1+(bands[0]/128-1)*local;
  bands[1]=1+(bands[1]/128-1)*local;
  return bands;
 }
 height(x,z){return this.displacement(x,z,null)}
 displacement(x,z,filter){
  const dx=x-this.origin[0],dz=z-this.origin[1],d=Math.hypot(dx,dz);
  const shoal=this.bed.at(x,z),lee=shelter(shoal),bands=this.waveBands(x,z);
  const storm=stormExposure(shoal,this.harbor,this.rough),soft=stormFilter(d,storm);
  const open=exposure(shoal,this.harbor,this.rough),chop=shape(open)+stormEdge(storm,soft);
  const short=bands[1]*(1+this.rough*(1-lee));
  const packet=this.groups.sample(dx,dz,false);
  let y=0;
  for(let i=0;i<count;i++){
   const amp=this.amp[i]*relief(i,d,open)*stormPower(i,storm,soft);
   if(!amp)continue;
   const s=Math.sin(dx*this.kx[i]+dz*this.kz[i]+this.phase[i]+packet.shift[i]);
   const crest=filter?chop*filter[i+count]:chop;
   y+=(s+crest*(2*s*s-1))*amp*packet.gain[i]*(i<3?bands[0]:short)*(filter?filter[i]:1);
  }
  return y*lee*(1-this.bed.inlet(x,z)*(.23+.398*this.rough));
 }
 // Average wave pressure over a tapered waterplane. The transform of a
 // Gaussian footprint attenuates short waves; its two directional slopes
 // give pitch and roll without treating a long ship like a point buoy.
 // Higher encounter frequencies are further damped by hull inertia.
 ride(out,x,z,h,length,beam,speed=0){
  const c=Math.cos(h),s=Math.sin(h),dx=x-this.origin[0],dz=z-this.origin[1];
  const dist=Math.hypot(dx,dz),shoal=this.bed.at(x,z),sea=shelter(shoal);
  const storm=stormExposure(shoal,this.harbor,this.rough),soft=stormFilter(dist,storm);
  const open=exposure(shoal,this.harbor,this.rough),chop=shape(open)+stormEdge(storm,soft);
  const bands=this.waveBands(x,z),short=bands[1]*(1+this.rough*(1-sea));
  const local=sea*(1-this.bed.inlet(x,z)*(.23+.398*this.rough));
  let y=0,pitch=0,roll=0;
  const inertia=clamp(Math.sqrt(length/62),.26,1.65);
  // Short impacts run up the ship rather than swinging the whole deck.
  // Slow heave still follows the same pressure field as the hull stations.
  const responseTime=.45+.14*storm;
  const stations=smooth((length-10)/25)*exposure(shoal,this.harbor,0);
  const panel=this.panel;
  const packet=this.groups.sample(dx,dz,true);
  for(let i=0;i<count;i++){
   const kx=this.kx[i]+packet.kx[i],kz=this.kz[i]+packet.kz[i],f=c*kx+s*kz,r=c*kz-s*kx;
   const a=this.amp[i]*relief(i,dist,open)*local*(i<3?bands[0]:short)*stormPower(i,storm,soft);
   if(!a&&!stations)continue;
   const encounter=(frequency[i]+packet.frequency[i]-speed*f)*inertia;
   const damping=1/Math.sqrt(1+(encounter*responseTime)**4);
   // The centre can cross a band's outer limit while the bow is still
   // in that band. Apply each panel's own taper in displacement().
   if(stations){
    const spread=Math.exp(-.5*((length*f*.067)**2+(beam*r*.14)**2));
    panel[i]=spread*damping;
    panel[i+count]=spread*spread*spread;
   }
   if(!a)continue;
   const theta=dx*this.kx[i]+dz*this.kz[i]+this.phase[i]+packet.shift[i],sin=Math.sin(theta),cos=Math.cos(theta);
   const footprint=(length*f*.178)**2+(beam*r*.219)**2;
   const response=a*Math.exp(-.5*footprint)*damping;
   const crest=chop*Math.exp(-1.5*footprint);
   const lift=response*(sin+crest*(2*sin*sin-1));
   y+=lift*packet.gain[i];
   const slope=response*packet.gain[i]*cos*(1+4*crest*sin);
   pitch+=f*slope+lift*(c*packet.ax[i]+s*packet.az[i]);
   roll-=r*slope+lift*(c*packet.az[i]-s*packet.ax[i]);
  }
  // A single centre tangent cannot measure trim when bow and stern
  // straddle different groups. Integrate four smaller pressure patches
  // at their actual positions, with the same encounter-time response
  // as the whole hull. A rigid deck never follows every passing ripple.
  if(stations){
   const l=length*.352,b=beam*.365;
   const fore=this.displacement(x+c*l,z+s*l,panel),aft=this.displacement(x-c*l,z-s*l,panel);
   const port=this.displacement(x+s*b,z-c*b,panel),star=this.displacement(x-s*b,z+c*b,panel);
   y+=.29*stations*((fore+aft)*.22+(port+star)*.28-y);
   pitch+=.71*stations*((fore-aft)/(.704*length)-pitch);
   roll+=.54*stations*((port-star)/(.73*beam)-roll);
  }
  out.y=y;
  out.pitch=bound(pitch,.101);
  // Keep breaking beams from snapping the deck over at each small crest.
  out.roll=bound(roll*(1.37-.17*inertia)*(1-.165*storm),.165);
  out.shoal=shoal;
  return out;
 }
}

// Vertical offset of a bitt or fairlead on the same YXZ transform as
// the hull. Each tender has its own waterline, not the tug's waterline.
export function deckRise(ride,forward,across,above=0){
 if(!ride)return 0;
 const cp=Math.cos(ride.pitch),cr=Math.cos(ride.roll);
 return ride.y+forward*Math.sin(ride.pitch)*cr-across*Math.sin(ride.roll)+above*(cp*cr-1);
}
