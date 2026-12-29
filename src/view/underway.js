import {approach,clamp,ease,lerp,smooth} from '../math.js';
import {canPivot} from '../game/propulsion.js';
import {clothState,finSpread} from '../game/handling.js';
import {stats} from '../game/hulls.js';
import {canSplitDrive,pivotFraction} from '../sim/navalMotion.js';

function clothWeight(previous,state,kind,dt){
 if(state==='idle'||state==='irons')return undefined;
 const target=Number(state===kind);
 return ease(previous??target,target,9,dt);
}

// Ship frame: bow +X, starboard +Z. Heading and wind-to are clockwise in XZ.
// Rig motion lives on the drawable. A view never advances a simulation unit.
export function underway(item,t,dt,windHeading=-2.74,windSpeed=7){
 const a=item.v,s=item.s??a.s,sail=!!item.model.userData.sailOnly;
 const speed=a.speed??item.speed??0,top=s?.speed||12;
 const idle=!!(a.moored||a.anchor===true||a.anchor===1);
 const preview=a.x===undefined&&!idle&&a.canvas==null;
 const shaftGoal=a.disabled||a.moored||sail?0:preview?2.477:a.shaft??(
   idle?0:a.telegraph!=null?top*clamp(a.telegraph/4,-.46,1):speed);
 const d=item.runningRig??={};
 d.shaft=a.shaft!=null||a.disabled||sail?shaftGoal:
   approach(d.shaft??shaftGoal,shaftGoal,top*dt*.54);
 d.load=clamp(Math.abs(d.shaft)/top);
 const drive=item.model.userData.drive;
 const commanded=!(idle||a.disabled||preview);
 d.pivot=commanded&&canPivot(drive)?clamp(a.pivot||0,-1,1):0;
 d.transverse=commanded&&drive==='vector'?clamp(a.transverse||0,-1,1):0;
 const split=d.pivot*top*pivotFraction;
 if(!a.disabled&&!a.moored&&canSplitDrive(drive)&&a.portShaft!=null&&a.starboardShaft!=null){
  d.port=a.portShaft;d.starboard=a.starboardShaft;
  d.load=clamp((Math.abs(d.port)+Math.abs(d.starboard))*.5/top);
 }else{
  d.port=d.shaft+split;d.starboard=d.shaft-split;
 }
 d.preview=preview;

 // The heave-to command requests a stop. The actual wheel and shaft can
 // still be in transit, in particular when a coasting vessel rings astern.
 const helm=(a.wheel??a.rudder??0)*(speed<-.18?-1:1);
 d.wheel=a.disabled?0:preview?.43*Math.sin(t*.817):clamp(helm,-1,1);
 const ref=a.h??item.h??0,relative=windHeading-ref;
 const flowX=Math.cos(relative)*windSpeed-speed,flowZ=Math.sin(relative)*windSpeed;
 const pressure=Math.sqrt(flowX*flowX+flowZ*flowZ);
 const auto=flowZ/(Math.abs(flowZ)+Math.abs(flowX)*.54+1.86);
 const trim=preview?(sail?.29:0):sail&&Number.isFinite(a.trim)?clamp(a.trim,-1,1):auto;
 d.trim=sail&&a.trim!=null?trim:ease(d.trim??trim,trim,1.81,dt);
 const luff=sail&&!preview?clamp((-Math.cos(relative)-.66)*5.71):0;
 d.pressure=preview?1:clamp(pressure/9)*(1-luff*.72);
 // Let the sheets pass through neutral on the first windward frame.
 // The clew starts flogging only after the cloth has lost its pressure.
 d.slackTime=luff>0?(d.luff===0?0:Math.min(.4,(d.slackTime??.4)+dt)):null;
 d.luff=luff;
 d.sheet=sail&&!idle?clamp(a.sheet||0,-1,2):0;
 // Read the paid-out sheet, never the requested detent. Keep old portraits
 // and the in-irons flutter on their original path, including on entry.
 // A new voyage omits sheet until the first order. clothState reads it
 // as the neutral mark, exactly as the watch panel does.
 d.cloth=sail&&commanded&&Number.isFinite(a.h)?
  clothState(a,windHeading):'idle';
 d.loose=clothWeight(d.loose,d.cloth,'loose',dt);
 d.tight=clothWeight(d.tight,d.cloth,'tight',dt);
 d.drawing=clothWeight(d.drawing,d.cloth,'drawing',dt);
 // SeaView.s is the bare hull. Cache the fitted speed once per drawable.
 if(commanded&&!a.anchored&&drive==='living'){
  const spec=a.s?.drive?a.s:s;
  const fitted=spec?.drive?spec:(d.finSpec??=a.type?stats(a):{drive,speed:top});
  d.spread=finSpread(a,fitted);
 }else d.spread=0;
 d.billow=clamp(d.trim*3.47,-1,1)*(.394+.606*d.pressure);
 // Voyage supplies actual paid-out sail. Older saves and battle units may
 // only expose drive state. Cut windage before a reverse and ease into sail.
 const fallback=preview||sail?1:a.shaft!=null?clamp((Math.max(d.shaft,speed)-.25)/(.47*top)):1;
 const target=(a.disabled||idle?0:clamp(a.canvas??fallback))*clamp(a.rig??1);
 const before=d.canvas??target;
 d.canvas=sail&&a.canvas!=null?target:approach(before,target,dt*(target>before?.52:.68));
 // Voyage orders live on the drawable. Battle ships hold their own timers.
 // A signed extension retracts through the mast before changing tack.
 if(sail){
  const order=item.sailAction;
  const key=order?.remaining>0?order.key:a.effect>0?a.device:null;
  const on=commanded&&key===a.type&&d.canvas>0;
  if(a.type==='kite'){
   d.side=approach(d.side??0,on?Math.sin(relative):0,dt*2);
  }
  {
   // Hold the chosen sheet inside the headwind dead band, even if
   // small heading corrections put the wind on alternate bows.
   const tack=Math.abs(d.wheel)>.06?Math.sign(d.wheel):
    Math.abs(flowZ)>.4?-Math.sign(flowZ):Math.sign(d.backed||1);
   const jib=on&&a.type==='swift'?tack:commanded?clamp(a.payOff||0,-1,1):0;
   d.backed=approach(d.backed??0,jib,dt*3);
  }
 }
 d.anchor=a.anchorDepth!=null?clamp(a.anchorDepth):approach(d.anchor??+idle,+idle,dt/(idle?2.4:3.2));
 const {flags,wheels}=item.model.userData;
 for(const w of wheels??[])w.rotation.z-=d.shaft*dt/Math.max(.3,w.scale.y*1.97);
 if(item.flags&&item.model.visible){
  d.flagX=ease(d.flagX??flowX,flowX,5.8,dt);
  d.flagZ=ease(d.flagZ??flowZ,flowZ,5.8,dt);
  const interval=item.lod===2?.068:item.lod===1?.034:0;
  if(!interval||d.flagTime==null||t<d.flagTime||t-d.flagTime+1e-6>=interval){
   for(let i=0;i<item.flags.length;i++)updateFlag(flags[i],item.flags[i],t+i*.373,d.flagX,d.flagZ);
   d.flagTime=t;
  }
 }
 return d;
}

// Update a single sub-range rather than rewriting the hull for each brace.
// The end of a line belongs to the moving sail, but its fairlead is fixed.
function setBraces(rig,mesh,lines,reef,lee){
 const attr=rig.geometry.attributes.position,xyz=attr.array;
 mesh.updateMatrix();
 const e=mesh.matrix.elements;
 for(const {start,rest,weights,origin,local,bunt,travel} of lines){
  const x=lerp(local[0],bunt[0],reef)+(travel?travel[0]*lee:0);
  const y=lerp(local[1],bunt[1],reef)+(travel?travel[1]*lee:0);
  const z=lerp(local[2],bunt[2],reef)+(travel?travel[2]*lee:0);
  const dx=e[0]*x+e[4]*y+e[8]*z+e[12]-origin[0];
  const dy=e[1]*x+e[5]*y+e[9]*z+e[13]-origin[1];
  const dz=e[2]*x+e[6]*y+e[10]*z+e[14]-origin[2];
  for(let i=0,j=0;i<rest.length;i+=3,j++){
   const f=weights[j];
   xyz[start+i]=rest[i]+dx*f;
   xyz[start+i+1]=rest[i+1]+dy*f;
   xyz[start+i+2]=rest[i+2]+dz*f;
  }

 }
 attr.needsUpdate=true;
}
export function setCanvas(item,part,d,t,k){
 const {mesh,action:p,p:pos}=part;
 const u=d.canvas,reef=1-u;
 const backed=p.style==='jib'?d.backed||0:0;
 // Flutter the cloth between the two existing sewn poses. Keep the
 // overlapping iris panels on opposite tacks instead of crossing flat.
 const luff=d.preview?0:(d.luff||0)*smooth((d.slackTime||0)/.32),irisPanel=p.style==='iris';
 const flap=.22*Math.sin(t*9.7+p.phase)+.12*Math.sin(t*16.3-p.phase);
 const looseSide=irisPanel?p.tack*(.44+flap):flap*1.46;
 const billow=lerp(lerp(d.billow,looseSide,luff),Math.sign(backed),Math.abs(backed));
 const lee=p.back&&!d.preview?u*(.5-.5*p.tack*billow):0;
 const breath=u*(d.pressure*Math.sin(1.621*t+p.phase)+d.luff*.624*Math.sin(7.913*t+p.phase));
 const surge=p.splay*k*p.tack;
 // Unlike the fabric, the gilded vanes of the swallow and the stack fins
 // hinge at a cast socket. They fold as a unit, keeping the bearings seated.
 if(p.style==='swallow'){
  mesh.rotation.set(p.tack*(reef*.31+p.ripple*breath),d.trim*.132*u+surge*.61,reef*.317,'YXZ');
  return;
 }
 if(p.style==='fin'){
  mesh.rotation.set(p.tack*p.ripple*breath,d.trim*.189*u+surge,reef*.441,'YXZ');
  mesh.scale.y=1-reef*.207;
 }else{
  // Luff and clew are reeved at different rates. The mast collar is lowered
  // late in a reef, after the loose canvas has largely reached the yard.
  const down=smooth(reef),fwd=p.style==='plume',iris=p.style==='iris';
  // Ease the after sail, leaving the forestay and forward yard alone.
  const worked=p.style==='gaff'||p.style==='square'&&pos[0]<0;
  const after=worked||iris&&pos[0]<0&&d.drawing!=null;
  const paid=after?(d.sheet||0):0;
  const slack=after?d.loose||0:0,stiff=after?d.tight||0:0;
  const draw=after?d.drawing||0:0;
  const flutter=slack*d.pressure*u*(Math.sin(12.7*t+p.phase)+.42*Math.sin(19.3*t-p.phase));
  const pulse=breath*(1-.91*stiff)+2.1*flutter;
  const yaw=(p.sweep??(fwd?-.291:iris?.317:.432))*d.trim*u*(1+.181*paid)*(iris?1-luff*.9:1);
  mesh.rotation.set(.45*p.ripple*p.tack*pulse,
    yaw+(p.ripple*pulse*p.tack+surge)*.77*u,
    down*(p.furlTilt??(fwd?.035:iris?.199:.124)),'YXZ');
  const shift=p.slide;
  mesh.position.set(pos[0]+shift[0]*down,pos[1]+shift[1]*down,pos[2]+shift[2]*down);
  const fullness=.145*draw*d.pressure-.33*stiff-.12*slack+.077*flutter;
  const fill=1+u*(.219*(d.pressure-1)+.042*pulse+k*.144-.085*paid+fullness);
  if(p.crossyard)mesh.scale.x=fill;
  else mesh.scale.z=fill;
  if(mesh.morphTargetInfluences?.length){
   mesh.morphTargetInfluences[0]=reef;
   if(p.back)mesh.morphTargetInfluences[1]=lee;
  }else if((part.gather??0)!==reef||(part.lee??0)!==lee){
   const position=mesh.geometry.attributes.position,a=position.array;
   const rest=part.rest??=a.slice(),packed=p.reef;
   if(reef===1)a.set(packed);
   else if(lee>0){
    const inverse=p.back;
    for(let i=0;i<a.length;i++)a[i]=rest[i]*(u-lee)+packed[i]*reef+inverse[i]*lee;
   }else if(reef===0)a.set(rest);
   else for(let i=0;i<a.length;i++)a[i]=rest[i]+(packed[i]-rest[i])*reef;
   position.needsUpdate=true;
   part.gather=reef;part.lee=lee;
  }
 }
 if(p.ties?.length&&(part.lastReef!==reef||part.lastLee!==lee||part.roll!==mesh.rotation.x||
   part.trim!==mesh.rotation.y||part.fill!==(p.crossyard?mesh.scale.x:mesh.scale.z))){
  setBraces(item.model.userData.runningLines,mesh,p.ties,reef,lee);
  part.lastLee=lee;
  part.lastReef=reef;part.roll=mesh.rotation.x;part.trim=mesh.rotation.y;part.fill=p.crossyard?mesh.scale.x:mesh.scale.z;
 }
}

// A calm pennant hangs from its staff. At speed it points along apparent wind.
// The preview and the sailing view use exactly the same cloth mesh.
export function updateFlag(flag,mesh,time,windX,windZ){
 const {n,m}=mesh.userData,pos=mesh.geometry.attributes.position,w=flag.wide;
 const sp=Math.max(.001,Math.hypot(windX,windZ)),dx=sp<.002?-1:windX/sp,dz=sp<.002?0:windZ/sp;
 const lift=Math.min(1,sp/6.35),len=flag.len*(.58+.42*lift);
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const t=i/n,u=j/m;
  const k=flag.fork?1-Math.abs(2*u-1):0;
  const s=t*(1-(flag.cut===2?.277:.178)*k*t**7);
  const phase=11*s-3.61*time+flag.p[1]*.326;
  const sway=(Math.sin(phase)+.51*Math.sin(phase*1.67-.21*time+u*.321))*s;
  const rise=(Math.cos(phase-.831)*.539+.449*Math.sin(s*5-time*3.117+u*.643))*s;
  const d=s*len*(.143+.841*lift+.021*Math.cos(phase));
  const off=w*(.08+.92*lift)*(sway*.51+s*(u-.5)*.257*Math.sin(time*2.1+s*11));
  pos.setXYZ(i*(m+1)+j,dx*d-dz*off,w*(rise*.84*lift-u*(1-(flag.cut===1?.896:flag.cut===2?.367:flag.cut===3?.018:.219)*t))-s*len*(.047+.523*(1-lift)),dz*d+dx*off);
 }
 pos.needsUpdate=true;
}
