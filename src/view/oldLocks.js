import * as T from 'three';
import {Forge,shade,blend,WOOD,GOLD,IRON,CLOTH,STONE,CORD,ROCK} from './forge.js';
import {TAU,lerp,clamp} from '../math.js';
import {liftLanterns,liftLightGain} from '../game/world/story.js';
import {followLight} from './coastStone.js';

const tar=0x282832,iron=0x3d4144,rust=0x954528,brass=0xd99c50,timber=0x7f4832,rope=0xcea06a;
const bed=y=>-.57*(y-4);

// A continuous cross-section around each link. No overlapping cylinder caps
// or daylight between segments when looking up at the ring from alongside.
function link(b,x,y,z,w,h,r,turn,col,span=TAU,offset=0,pitch=0){
 // The four load-bearing axes of a complete ring must have vertices
 // exactly at the crown and invert, even when the camera is alongside.
 const m=span===TAU?Math.max(16,4*Math.ceil(w*.48)):29,n=r>2?12:8;
 const c=Math.cos(turn),s=Math.sin(turn);
 const point=(i,j)=>{
  const a=offset+span*i/m,f=TAU*j/n;
  const u=Math.cos(a)*(w+r*Math.cos(f)),v=r*Math.sin(f);
  const rise=Math.sin(a)*(h+r*Math.cos(f)),depth=s*u+c*v;
  return [x+c*u-s*v,y+rise*Math.cos(pitch)+depth*Math.sin(pitch),
   z+depth*Math.cos(pitch)-rise*Math.sin(pitch)];
 };
 const start=b.k.length;
 for(let i=0;i<m;i++)for(let j=0;j<n;j++){
  const tint=shade(col,.84+.16*Math.sin(TAU*i/m)+.08*Math.cos(TAU*j/n));
  b.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),tint,IRON);
 }
 b.patch(start,m,n,{wrapU:span===TAU,wrapV:true,reversed:true});
 if(span<TAU)for(const i of [0,m])for(let j=1;j<n-1;j++)
  b.tri(point(i,0),point(i,j),point(i,j+1),0xd17b42,IRON);
}

function pulley(b,x,y,z,r){
 b.tube([x,y,z-6],[x,y,z+2],r*.31,tar,IRON,12);
 b.tube([x,y,z+2],[x,y,z+3],r*.23,brass,GOLD,12);
 link(b,x,y,z,r,r,r*.127,0,rust);
 link(b,x,y,z+.88,r*.92,r*.92,r*.042,0,brass);
 for(let j=0;j<8;j++){
  const a=j*TAU/8,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
  b.line([x,y,z],[x+dx,y+dy,z],r*.073,iron,IRON);
  b.tube([x+dx,y+dy,z],[x+dx,y+dy,z+r*.15],r*.051,brass,GOLD,6);
 }
}

function flag(b,x,y,z,w,h){
 b.cyl(x,y*.5+18,z,.68,y-36,tar,IRON,8,.31);
 b.oval(x,y+.5,z,.86,.86,.86,brass,GOLD,8,4);
 const point=(t,d)=>[x-w*t,y-1.2-d*h-t*1.32+Math.sin(t*7)*1.19,z+Math.sin(t*9)*2.1+.5*d];
 for(let j=0;j<8;j++){
  const a=j/8,u=(j+1)/8;
  b.quad(point(a,0),point(u,0),point(u,1),point(a,1),j===0?0xffedb1:0xffb716,CLOTH);
 }
 b.tri(point(1,0),point(1.36,.07),point(1,.58),0xffcd32,CLOTH);
 b.tri(point(1,.47),point(1.22,.86),point(1,1),0xef9011,CLOTH);
}

// Fixed harbour lights, not the coded flashes of a surveyed lighthouse.
// The foot is riveted to the upper collar and stayed to the post below.
function bracketLights(b){
 for(const {x,height:y,z} of liftLanterns){
  const side=Math.sign(x),pin=side*31;
  b.tube([pin,109,-10],[x,y-3.5,z],1.22,iron,IRON,8,.95);
  b.tube([pin,98,-10],[x,y-3.55,z],.85,rust,IRON,8,.65);
  b.cyl(x,y-3.22,z,1.36,1.82,tar,IRON,10);
  b.cyl(x,y-2.18,z,2.37,.75,brass,GOLD,12);
  b.cyl(x,y-1.69,z,2.05,.32,iron,IRON,12);
  b.oval(x,y,z,1.82,1.91,1.82,0xeaa238,GOLD,12,7);
  b.cyl(x,y+1.68,z,2.04,.36,brass,GOLD,12);
  b.cyl(x,y+2.27,z,2.57,.92,tar,IRON,12,1.14);
  b.cyl(x,y+2.89,z,.71,.59,brass,GOLD,10);
  // Keep the bars behind the luminous face on an oblique approach.
  for(const s of [-1,1])b.cyl(x+s*1.69,y,z-.94,.135,3.45,iron,IRON,6);
 }
}

// The glass stays in the lift geometry. Two small quads give a subpixel
// flame an optical footprint, still depth-tested against the actual shore.
function lightPair(work){
 const g=new T.BufferGeometry(),points=[],uv=[],index=[];
 for(const {x,height,z} of liftLanterns){
  const i=points.length/3;
  for(let j=0;j<4;j++)points.push(x,height,z);
  uv.push(-1,-1,1,-1,1,1,-1,1);
  index.push(i,i+1,i+2,i,i+2,i+3);
 }
 g.setIndex(index);
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeBoundingSphere();g.boundingSphere.radius+=36;
 const u={gain:{value:0},pixels:{value:720}};
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:u,
  vertexShader:`
   uniform float gain,pixels;
   varying vec2 disk;
   void main(){
    vec3 eye=(modelViewMatrix*vec4(position,1.)).xyz;
    float d=length(eye);
    disk=uv;
    if(!(gain>.001 && d>2. && d<16000. && eye.z<-.1)){
     gl_Position=vec4(2.,2.,2.,1.);return;
    }
    // Same perspective and distant depth as coastStone. Seat the flame
    // on the curved front glass, just clear of its depth buffer.
    float depth=d>4000.?4000.+9000.*(1.-exp(-(d-4000.)/9000.)):d;
    float metre=-2.*eye.z/max(1.,pixels*projectionMatrix[1][1]);
    float core=max(1.66,1.18*metre);
    eye.xy+=uv*(core*3.5);
    gl_Position=projectionMatrix*vec4(eye*((depth-2.02)/d),1.);
   }`,
  fragmentShader:`
   uniform float gain;
   varying vec2 disk;
   void main(){
    float r=length(disk);
    if(!(r<1.))discard;
    float flame=1.-smoothstep(.12,.34,r);
    float aura=.40*exp(-5.9*r*r)*(1.-smoothstep(.74,1.,r));
    vec3 amber=mix(vec3(1.28,.39,.032),vec3(4.1,2.05,.37),flame);
    gl_FragColor=vec4(amber,clamp(gain*(flame+aura),0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const lamps=new T.Mesh(g,mat),viewport=new T.Vector4();
 lamps.name='West lift · twin lanterns';lamps.renderOrder=-3;
 // Only the solid glass can be hit by survey rays.
 lamps.raycast=()=>{};
 let sky;
 lamps.onBeforeRender=(renderer,scene,camera)=>{
  // The voyage sky and water already share this frame's signed sun and
  // rain/fog bank. A paused helm or photo has no advancing game tick.
  sky??=scene.children.find(o=>o.material?.uniforms?.lunar&&o.material.uniforms.sunDir)?.material.uniforms;
  u.gain.value=0;
  if(!sky)return;
  const height=Math.asin(clamp(sky.sunDir.value.y,-1,1))*(sky.lunar.value?-1:1);
  const arc=sky.weatherArc?.value;
  let cloud;
  if(arc?.w>0){
   const range=sky.weatherShade.value.z,s=Math.sin(arc.z);
   cloud={kind:sky.weatherShape.value.x?'wind':'fog',range,bearing:Math.atan2(arc.y,arc.x),
    spread:arc.z,r:range*s/Math.max(.00001,1-s)};
  }
  u.gain.value=liftLightGain(camera.position,height,work.userData.weather,cloud);
  u.pixels.value=renderer.getCurrentViewport(viewport).w;
 };
 work.add(lamps);
 work.userData.releaseLights=()=>mat.dispose();
}

// The lift has run out of water. Its lowest platform is still bolted to the
// lowest white line; today's stevedores have put new flags on the old beams.
function strandedLift(b){
 const stone=0x987357;
 for(let j=0;j<27;j++){
  const y=8+j*1.1,x=-116+j*2.55,z=bed(y);
  const depth=Math.min(-z-.32,6.44);
  b.box(x,y-1.61,z+depth*.5-1.1,2.57,3.22,depth+2.2,shade(stone,b.R(.72,1.13)),STONE);
  if(j%5===0)b.cyl(x,y+1.45,z+depth*.65,.34,3.8,iron,IRON,6);
 }
 for(let i=0;i<3;i++){
  const y=[37,86,176][i],z=bed(y);
  const ends=i===0?[-57,48]:i===1?[-72,27]:[-32,-10];
  for(let x=ends[0];x<=ends[1];x+=9){
   if(i===1&&x>-35&&x<0)continue;
   const over=i===0?14:b.R(4,13);
   b.box(x,y-1.4,z+over*.41,8.93,2.8,over+2,timber,WOOD);
   b.box(x,y-.38,z+over*.41,8.99,.78,over+2,0xc0986c,WOOD);
   b.line([x,y-18,bed(y-18)-1],[x,y-2,z+over-1],1.03,iron,IRON);
   b.cyl(x,y+.7,z+over-1,.49,b.R(2,5.8),tar,IRON,7);
  }
 }
 for(const x of [-31,31]){
  b.box(x,76,-11,6,79,6,tar,IRON);
  b.box(x,76,-7.82,2.1,78,.5,rust,IRON);
  b.line([x,110,-11],[x,50,bed(50)-2],1.4,iron,IRON);
  b.line([x,109,-11],[x,108,bed(108)-1],1.4,iron,IRON);
  for(const y of [39,68,86,109]){
   b.box(x,y,-11,7.2,2.24,7.2,brass,GOLD);
   b.box(x,y-1.61,-11,7.2,.89,7.2,tar,IRON);
  }
  b.cyl(x,115,-11,5.8,5.2,rust,IRON,8,1.2);
 }
 for(const y of [99,109])b.box(0,y,-11,65,2.8,5,rust,IRON);
 for(let j=0;j<8;j++)b.line([-30+7.5*j,j%2?99:109,-10],[-22.5+7.5*j,j%2?109:99,-10],.84,brass,GOLD);
 for(const x of [-16,16]){
  b.line([x,103,-9],[x,48,-9],.48,rope,CORD);
  b.line([x,103,-9],[x,86,-46],.61,tar,CORD);
  b.tube([x,86,-51],[x,86,-44],1.46,iron,IRON,8);
  b.tube([x,86,-44],[x,86,-43],1.14,brass,GOLD,8);
  b.tube([x,105,-16],[x,105,-6],3,iron,IRON,10);
 }
 b.box(0,47,-10,38,4,9.6,tar,IRON);
 b.box(0,49.2,-10,40,.77,10,0xd4b486,WOOD);
 for(const x of [-15,-10,10,15]){
  b.cyl(x,51,-6,.42,3.6,timber,WOOD,6);
  b.cyl(x,52.5,-6,.52,.77,brass,GOLD,6);
 }
 b.sag([-15,52,-6],[15,52,-6],2,.32,rope);
 // Seized winding drum at one end. Two cut cables curl down the rock.
 b.box(-57,72,-32,17,28,20,0x734735,WOOD);
 for(const x of [-63,-51]){
  b.line([x,83,bed(83)-3],[x,83,-25],1.3,iron,IRON);
  b.line([x,70,bed(70)-3],[x,58,-23],1.4,iron,IRON);
 }
 pulley(b,-55,80,-19,13.8);
 b.sag([-55,92,-19],[-30,107,-10],6,.57,tar);
 b.sag([31,85,-10],[73,61,bed(61)],18,.65,tar);
 flag(b,-31,139,-11,18,11);
 flag(b,31,133,-11,18,11);
 bracketLights(b);
}

// Each course is keyed into the inclined face at both edges. A square
// backing block leaves daylight at its crown when viewed along the cliff.
function eyeSeat(b,x){
 const row=(y,w,z)=>{
  const rear=bed(y)-9;
  return [[x-w,y,rear],[x+w,y,rear],[x+w,y,z-3],
   [x+w-2.6,y,z],[x-w+2.6,y,z],[x-w,y,z-3]];
 };
 const course=(low,high,c)=>{
  for(let i=0;i<low.length;i++){
   const j=(i+1)%low.length;
   const color=shade(c,[.54,.77,1.03,.96,.93,.75][i]),dark=shade(color,.73);
   b.quad(low[i],high[i],high[j],low[j],dark,STONE,color,color,dark);
  }
  for(let j=1;j<low.length-1;j++){
   b.tri(low[0],low[j],low[j+1],shade(c,.5),STONE);
   b.tri(high[0],high[j+1],high[j],c,STONE);
  }
 };
 course(row(129,14,-66),row(140,12,-52),0x754633);
 course(row(140,11,-50),row(169,11,-50),0x956144);
 course(row(169,13,-48),row(176,12,-54),0x724433);
}

// A bronze shoe holds a single great forged eye. The dangling lower link is
// broken on one side, so the white bed can be seen through both openings.
function chainEye(b){
 const z=-29.2;
 for(const x of [-19,19]){
  eyeSeat(b,x);
  b.box(x,158,-49,12,28,6,tar,IRON);
  for(const y of [149,157,165])b.tube([x,y,-47],[x,y,-42],2.08,brass,GOLD,8,1.44);
  b.line([x,157,-48],[x*.46,159,z],3.3,iron,IRON);
  // Splayed braces show the load path even from dead ahead. The pin
  // stays clear of the hanging eye, with the rock visible through it.
  const side=Math.sign(x);
  const leg=t=>[side*lerp(49,24,t),lerp(125,159,t),lerp(bed(125)-8,z,t)];
  b.tube(leg(0),leg(1),5.7,0x613827,IRON,10,3.1);
  b.tube(leg(.1),leg(.24),7.9,iron,IRON,10,6.6);
  b.tube(leg(.24),leg(.29),6.6,0xb57d46,GOLD,10,5.7);
  b.tube([side*21,159,z],[side*27.5,159,z],6.35,0xa06538,GOLD,12);
  b.tube([side*24,159,z+5],[side*24,159,z+7],2.4,brass,GOLD,10,1.8);
 }
 b.tube([-27,159,z],[27,159,z],5.2,iron,IRON,12);
 b.tube([-13,159,z],[13,159,z],6.1,0xb77238,GOLD,12);
 link(b,0,155.45,z,11,12.9,3.25,Math.PI*.5,0x8d4b29);
 link(b,0,121,z,28,30,5.2,.12,0x603523);
 link(b,0,121,z+4.6,28,30,.94,.12,0xe5ac65);
 for(const side of [-1,1]){
  const x=side*28;
  b.tube([x,114,z+x*.12],[x,128,z+x*.12],6.2,0xac6635,GOLD,12,6.2);
  for(const y of [115,126])b.cyl(x,y,z+x*.12,6.5,.92,tar,IRON,12);
  b.tube([x,121,z+x*.12+5],[x,121,z+x*.12+7],1.8,0xefc988,GOLD,8);
 }
 // Pitch the broken link out along the slope so the low fracture sits
 // in front of the first white seam. The next link crosses it edge-on.
 link(b,0,86.04,z,10.4,13,2.86,1.69,0x743b2b);
 link(b,0,55.47,-23.8,9,13,2.48,-.18,rust,Math.PI*1.53,-.42,.33);
 // The second shoe has failed. One sheared strap and its twisted return
 // remain fastened to the slope. The lost side leaves only oxide in stone.
 const dark=0x543732;
 for(let i=0;i<3;i++){
  const y=142+i*6,x=-91-i*1.4;
  b.box(x,y,bed(y)-1,18-i*3.2,6,10,shade(0x89624b,.79+i*.11),STONE,.08);
 }
 b.line([-94,155,bed(155)-3],[-95,150,-67],2.66,dark,IRON);
 b.line([-95,150,-67],[-91,142,-62],2.64,rust,IRON);
 b.line([-91,142,-62],[-83,138,-60],1.83,rust,IRON);
 b.tube([-95,151,-71],[-95,151,-64],2.09,0xbd8554,GOLD,11,1.84);
 b.tube([-83.6,138.2,-60.1],[-82.4,137.6,-59.8],1.89,0xcc7f43,IRON,7,1.56);
}

// A genuine void between two quarry-like shoulders, not a patch painted sky
// blue. The deck, sunrise and storm variants see the actual sky behind it.
function stormWindow(b,site,profile){
 // The shoulders dive back into the solid cliff at both ends. A rolled lip
 // continues across the ceiling and around the rear, including on the two
 // edges seen when approaching from a glancing angle.
 // Read the same dry rock, cap colour and exposure samples as the
 // adjacent sections. The lip is lit from above, the soffit from below.
 const columns=profile.sections.filter(s=>s.mark===site);
 const pigment=([x,y],k)=>{
  const j=columns.findIndex(s=>s.local>=-x);
  const b=columns[j]||columns.at(-1),a=columns[j-1]||b;
  const t=a===b?0:(-x-a.local)/(b.local-a.local);
  const wall=blend(profile.rock,profile.crown,.055+.195*Math.min(1,y/211));
  return shade(wall,lerp(a.light,b.light,t)*light[k]);
 };
 const slices=[
  [-298,28,317],[-281,21,280],[-248,6,251],[-237,5,219],[-194,7,232],[-149,17,209],
  [-135,55,231],[-127,76,234],[-102,107,212],[-74,112,214],[-67,127,202],
  [-35,136,211],[-22,134,193],[4,141,216],[38,121,209],[56,123,232],[72,108,241],
  [98,94,260],[109,72,257],[121,61,215],[127,32,233],[155,13,260],[180,9,194],
  [219,6,225],[242,10,228],[261,18,262],[282,15,288],[297,27,309]
 ];
 let last,tones,n=0;
 const offset=b.k.length;
 const light=[.63,.47,.65,.93,1.06,.84,1.09,1.2,1.11,1.04,.64,.57];
 for(let j=0;j<slices.length;j++){
  const a=slices[Math.max(0,j-1)],d=slices[j],runs=Math.max(1,Math.ceil((d[0]-a[0])/13));
  for(let k=1;k<=runs;k++){
   const t=k/runs,x=lerp(a[0],d[0],t);
   const low=lerp(a[1],d[1],t)+b.R(-.77,1.71),high=lerp(a[2],d[2],t)+b.R(-4,4);
   const z=-17-b.R(2,11)-Math.max(0,low-5)*.19;
   const shell=Math.min(1,Math.max(0,(Math.abs(x)-200)/93))**1.12;
   const p=(f,depth)=>{
    const y=lerp(low,high,f);
    return [x,y,lerp(z+depth,-36-.89*y+Math.min(0,depth)*.43,shell)];
   };
   const line=[p(.041,-84),p(.007,-68),p(0,-12),p(.079,-2),p(.22,5),p(.39,-6),
    p(.43,-3),p(.61,1),p(.9,-12),p(1,-24),p(.92,-77),p(.71,-90)];
   const colors=line.map(pigment);
   if(last)for(let l=0;l<line.length;l++){
    const next=(l+1)%line.length;
    b.quad(last[l],line[l],line[next],last[next],tones[l],ROCK,colors[l],colors[next],tones[next]);
   }
   n++;last=line;tones=colors;
  }
 }
 b.patch(offset,n-1,light.length,{wrapV:true,reversed:true});
}

export function ancientWork(site,material,profile){
 const b=new Forge('shore-'+site.id);
 ({lift:strandedLift,eye:chainEye,window:stormWindow})[site.id](b,site,profile);
 const geo=b.geometry(),rock=site.id==='window';
 const codes=Float32Array.from(b.k,k=>rock?1:k===GOLD?-1:k===IRON?-2:-3);
 geo.setAttribute('chalk',new T.BufferAttribute(codes,1));
 const obj=new T.Mesh(geo,material);
 obj.name='Headmark '+site.id;
 obj.position.set(site.x,0,site.z);
 obj.rotation.y=Math.atan2(site.nx,site.nz);
 obj.renderOrder=-4;obj.visible=false;
 if(site.id==='lift')lightPair(obj);
 followLight(obj);
 return obj;
}
