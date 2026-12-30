import {BufferGeometry,BufferAttribute,DynamicDrawUsage,Mesh,MeshBasicMaterial,DoubleSide,Vector3,Quaternion} from 'three';
import {stations} from '../game/stations.js';
import {clamp,smooth} from '../math.js';

// Centreline stations between freight's gun ports (-.292,.156,.263).
// Each sill feeds a folded sheet and two separated threads, then a short
// broken fan at the local waterline. No per-frame spawning or textures.
const mouths=[-.224,-.142,-.031,.077,.207,.314];
const batch=new WeakMap();
const rows=14,cols=9,fan=72;
// Follow water parcels down the sheet. Keep the drift phase in the
// vertex attribute so the same draw can include different fall times.
function brokenWater(noise){
 const material=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,transparent:true,depthWrite:false});
 material.forceSinglePass=true;
 material.onBeforeCompile=shader=>{
  shader.uniforms.waterFibre={value:noise};
  shader.vertexShader='attribute vec4 parcel; varying vec4 vParcel;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vParcel=parcel;');
  shader.fragmentShader='uniform sampler2D waterFibre; varying vec4 vParcel;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float across=vParcel.x,fall=vParcel.y;
   float run=vParcel.z,seed=vParcel.w;
   if(seed<0.){
    // Separate soft-edged splinters and flecks, never a solid disk.
    float mist=texture2D(waterFibre,vParcel.xy*.43+vec2(seed,run)).b;
    diffuseColor.a*=1.-smoothstep(.09,.46+.81*mist,length(vParcel.xy));
   }else{
    // B is octave noise, RG are near-neutral finite differences. Two
    // advected scales give fine filaments and slower moving holes.
    vec2 parcelUV=vec2(across*.73+seed,run*.93+seed);
    vec3 curl=texture2D(waterFibre,parcelUV).rgb;
    vec3 fibre=texture2D(waterFibre,vec2(across*1.71+.36*curl.b+seed,run*1.27+seed)).rgb;
    float broken=.53*fibre.b+.47*curl.b;
    float edge=smoothstep(.49,1.2,abs(across));
    float breakup=smoothstep(.27,.97,fall);
    float tear=.245+.235*breakup+.112*edge;
    float veil=smoothstep(tear-.069,tear+.086,broken);
    float glint=smoothstep(.46,.70,broken+.35*abs(fibre.r-.5));
    // Negative fall spans the last planks and the lip. Break up the
    // leading edge before admitting white foam outside the rail.
    float over=smoothstep(-.17,.0,fall+.11*(broken-.5));
    float rim=(1.-smoothstep(.0,.23,fall))*over;
    diffuseColor.a*=min(1.,(.36+.69*glint+.19*rim)*veil+.09*rim);
    diffuseColor.rgb*=.47+.94*glint+.38*rim;
    diffuseColor.a*=mix(.16,1.,over)*smoothstep(-.48,-.16,fall+.12*(curl.b-.5));
   }`);
 };
 return material;
}
function makeDrain(ship,noise){
 const {s,model}=ship,profile=stations(s);
 const ports=[];
 for(const side of [-1,1])for(const [i,u] of mouths.entries()){
  if(i===1||i===4)continue;
  const stem=clamp((u-.305)/.195)**2.531;
  const x=s.length*(u+.071*stem*.479);
  const z=profile.beam(u)*(.936+.127*Math.sin(Math.PI*.891)-.071+.142*stem);
  ports.push({side,i,u,x,y:profile.sheer(u)+.16,z:z*side,seed:i*7.31+side*1.93,
   weight:[.83,0,0,1,0,.61][i]});
 }
 const size=ports.length*(rows*cols+3*fan);
 const geo=new BufferGeometry();
 const pos=new BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
 const color=new BufferAttribute(new Float32Array(size*4),4).setUsage(DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('color',color);
 const parcel=new BufferAttribute(new Float32Array(size*4),4).setUsage(DynamicDrawUsage);
 geo.setAttribute('parcel',parcel);
 const index=[];
 for(let m=0;m<ports.length;m++){
  const base=m*(rows*cols+3*fan);
  for(let j=0;j<rows-1;j++)for(const i of [0,2,3,4,5,7]){
   const a=base+j*cols+i;
   index.push(a,a+1,a+cols,a+1,a+cols+1,a+cols);
  }
  for(let j=0;j<fan;j++){
   const a=base+rows*cols+j*3;
   index.push(a,a+1,a+2);
  }
 }
 geo.setIndex(index);
 const material=brokenWater(noise);
 const mesh=new Mesh(geo,material);
 mesh.name='Scupper wash';mesh.frustumCulled=false;mesh.renderOrder=24;
 model.add(mesh);
 const data={profile,mesh,ports,pos,color,parcel,at:new Vector3(),p:new Vector3(),inv:new Quaternion()};
 batch.set(model,data);
 return data;
}
export function hideDrain(ship){
 const data=batch.get(ship?.model);
 if(data)data.mesh.visible=false;
}

function pulseAt(age,force,lag){
 const head=age-lag;
 return (force||0)*smooth(head/.39)*(1-smooth((head-.59)/2.09));
}
export function updateDrain(state,view,rain){
 const {ship}=state,{model,s}=ship;
 if(s.frame!=='freight'||!model.isObject3D)return;
 const high=view.quality>=2;
 const distance=view.camera?.position?.distanceTo(model.position)??0;
 const scale=1-smooth((distance-(high?190:95))/(high?170:85));
 if(!model.visible||!scale||!view.quality){hideDrain(ship);return}
 // Keep the crest's tail after the bow shader has faded. The stagger is
 // tied to impact age, so changing frame rate cannot alter the discharge.
 const age=state.age;
 if(age>4.6&&rain<.006){hideDrain(ship);return}
 const data=batch.get(model)??makeDrain(ship,view.noise);
 const {mesh,ports,pos,color,parcel,at,p,inv}=data;
 const sea=view.ocean.surface,time=view.ocean.waterTime?.(sea.t)??sea.t;
 const roll=Math.sin(model.rotation.x),c=Math.cos(ship.h),a=Math.sin(ship.h);
 const crosswind=Math.sin((view.wind??ship.h)-ship.h);
 const speed=clamp((ship.speed||0)/12),light=.26+.74*clamp((view.hemi?.intensity??2)*.55);
 inv.copy(model.quaternion).invert();
 let cursor=0,count=0;
 function write(dx,dy,dz,shine,opacity){
  p.set(c*dx-a*dz,dy,a*dx+c*dz).add(at).sub(model.position).applyQuaternion(inv);
  pos.setXYZ(cursor,p.x,p.y,p.z);
  const value=light*shine;
  color.setXYZW(cursor++,.68*value,.88*value,value,clamp(scale*opacity));
 }
 for(const port of ports){
  const {x,y,z,side,i,seed,u,weight}=port;
  const bias=clamp(roll*side*7,-1,1);
  const lag=.39+(.32-u)*1.98+.15*Math.sin(seed);
  const swell=Math.max(pulseAt(age,state.force,lag),pulseAt(state.tailAge||0,state.tail,lag));
  const pulse=.75+.17*Math.sin(time*2.31+seed)+.08*Math.sin(time*4.04-seed);
  // One narrow intermittent seam between larger scuppers.
  const seep=i===2?.65*smooth((Math.sin(time*1.29+seed)-.18)*2):0;
  const drip=rain*(weight+seep)*pulse*(.16+.085*bias)*(.57+.43*Math.sin(time*1.57+seed));
  const surge=clamp(swell*weight*(.71+.52*bias)*(.9+.1*Math.cos(seed+time*3.7)));
  const flow=clamp(drip+surge);
  if(flow<.013||(!high&&i!==0&&i!==3))continue;
  at.set(x,y,z).applyQuaternion(model.quaternion).add(model.position);
  const width=.041+.54*drip+2.36*Math.pow(surge,.8);
  // Leave enough clearance for the flared hull below the low rail.
  const push=(1.06+1.03*drip+4.1*Math.sqrt(surge)+.51*side*crosswind*surge+Math.max(0,roll*side)*y)*side;
  // Gravity in world Y, including when the ship heels towards the outlet.
  // Sample the landing after sternward travel during the fall.
  const drift=-speed*(.28+flow*(1.31+.52*Math.sin(seed)));
  const wx=at.x+c*drift-a*push,wz=at.z+a*drift+c*push;
  const fall=at.y-sea.height(wx,wz);
  if(fall<=.08)continue;
  const burst=smooth(surge/.57)*smooth(fall/2.6);
  const fade=smooth(fall/.72)*smooth((flow-.012)/.075);
  count++;
  for(let j=-1;j<rows-1;j++){
   const t=Math.max(0,(j-1)/(rows-3)),q=t*t;
   const dy=-(fall+.09)*q;
   const bend=.49+(Math.abs(push)-.49)*t;
   const parcelTime=t*Math.sqrt(fall*.204)-time;
   const stream=seed+parcelTime*7.1;
   const spread=width*(1-.19*t+.116*Math.sin(stream*.54)+(.2+.47*burst)*q)+t*.05;
   for(let k=0;k<cols;k++){
    const strand=k<2||k>6;
    const band=k<2?-1:k>6?1:0;
    const lane=strand?band*(1.02+.25*t+.16*Math.sin(stream+band))+(k===0||k===7?-.036:.036):.5*(k-4);
    const glint=Math.sin(stream+lane*9.33+seed);
    const lace=.5+.5*Math.cos(stream*1.4+lane*5.11);
    // Pin the centre to the sampled landing even in a steep trough.
    const ripple=flow*t*(1-q);
    const dx=lane*spread+drift*q+ripple*(.42*glint+.36*Math.sin(seed+stream*.37));
    if(j<=0){
     // Match admiralty's deck camber in ship space. Extending the
     // horizontal flight backwards would leave a floating edge in roll.
     const station=(x+dx)/s.length;
     const stem=clamp((station-.305)/.195)**2.531;
     const rail=data.profile.beam(station)*(.936+.127*Math.sin(Math.PI*.891)-.071+.142*stem)*.972;
     const inset=j<0?.34+flow*(.38+.19*glint):.026;
     const v=1-inset/rail;
     const floor=data.profile.sheer(station)+.103+(.113+.092*s.length/74)*(1-v*v);
     pos.setXYZ(cursor,x+dx,floor+.018,side*(rail-inset));
     parcel.setXYZW(cursor,lane,j<0?-.53:-.19,-(time%100)+j*.23,seed+3);
     color.setXYZW(cursor++,.31*light,.46*light,.51*light,j<0?0:scale*fade*(.18+.19*lace));
     continue;
    }
    const dz=side*(bend+burst*(.79*Math.sin(t*Math.PI)+.64*lane*t)+t*(1-t)*(.39*glint+.33*lane)+.13*flow*(1-q)*(1-Math.abs(lane)));
    const sheet=strand?.94*lace:(.49+.41*lace)*(1-.18*Math.abs(lane));
    parcel.setXYZW(cursor,lane,t,t*Math.sqrt(fall*.204)-(time%100),seed+3);
    const foam=.47+.43*lace+.24*(j===1||j===2?1:0);
    write(dx,dy,dz,foam,fade*sheet*(strand?smooth(flow/.23):1));
   }
  }
  // Project the impact footprint onto the local slope. Each broken
  // edge has its own flight, offset and lifetime. The rebound starts
  // just above the sampled surface, spreading into separate pale fans.
  const span=width*1.25+.17;
  const surface=at.y-fall;
  const sx=burst?sea.height(wx+c*span,wz+a*span)-surface:0;
  const nx=burst?sea.height(wx-c*span,wz-a*span)-surface:0;
  const outward=burst?sea.height(wx-a*side*1.5,wz+c*side*1.5)-surface:0;
  for(let k=0;k<fan;k++){
   const phase=seed+2.39996*k,air=k>=40,mist=k<12,jet=k>=12&&k<26;
   const life=(time*(air?.91+.14*(k%4):1.49+.19*(k%5))+k*.618+i*.27)%1;
   const arc=4*life*(1-life),edge=k%2?1:-1;
   const lane=Math.cos(phase),rand=.5+.5*Math.sin(phase*4.17);
   let dx,dy,dz,radius,stretch,alpha;
   if(air){
    // Torn-off flecks in the lower two thirds of the falling fan.
    const t=.34+.66*life,q=t*t;
    dx=drift*q+width*(.79*lane+edge*t*(.52+.51*rand));
    dz=push*(t+.19*q*lane)+side*t*(1-t)*(2.9+2.4*rand);
    dy=-fall*q;
    radius=.039+.113*rand;
    stretch=1.03+1.62*(1-rand);
    alpha=burst*arc*(.52+.4*rand);
   }else{
    const along=lane*(.56+.63*life),away=life*(.47+1.43*rand);
    dx=drift+along*span-speed*life*.46;
    dz=push+side*away;
    const seaY=-fall+Math.abs(along)*(along>0?sx:nx)+away*outward/1.5;
    dy=seaY+.07+arc*(mist?.21+.45*rand:jet?.42+.84*rand:.69+1.07*rand)*burst;
    radius=mist?.37+.59*burst:jet?.12+.25*rand:.046+.084*rand;
    stretch=mist?.62:jet?1.94:1.21;
    alpha=arc*(mist?.29:jet?.64:.88)*(k<3?.41+.59*burst:burst);
   }
   // Tilt spindrift off the vertical; keep width in both sight lines.
   for(let j=0;j<3;j++){
    const u=j===2?0:j===0?-1.75:1.75,v=j===2?2:-1;
    parcel.setXYZW(cursor,u,v,life,-3-k);
    write(dx+radius*(u+.43*lane*v),dy+radius*v*stretch,
     dz+side*radius*(air?-.4*v:jet?.83*v:.44*u),mist?1.04:1.52,fade*alpha);
   }
  }
 }
 mesh.visible=count>0;
 if(!count)return;
 mesh.geometry.setDrawRange(0,count*((rows-1)*6+fan*.5)*6);
 for(const attr of [pos,color,parcel]){
  attr.clearUpdateRanges();attr.addUpdateRange(0,cursor*attr.itemSize);attr.needsUpdate=true;
 }
}
