import * as T from 'three';
import {clamp,lerp,smooth} from '../math.js';
import {submerged} from '../game/biometry.js';
import {STEP} from '../sim/world.js';
import {Forge,GOLD,WOOD,IRON,rgb} from './forge.js';

// Wide, square command flags and a forked green reply are separate from the
// narrow house pennants. A dark hem holds the outline against bright water.
const yellow=0xffcb16,red=0xf42e17,navy=0x102154,white=0xfff7dc,green=0x00c49b;
const bunting={
 screen:[navy,white,white,navy],wake:[yellow,red,yellow,red],wedge:[red,white,white,red],
 abreast:[white,white,red,red],custom:[yellow,navy,navy,yellow],
 guard:[navy,yellow,navy,yellow],strike:[red,red,yellow,yellow],
 rear:[white,navy,white,navy],focus:[yellow,red,red,yellow],answer:[green,white,white,green],
 canvas:[yellow,navy,white,navy]
};
// Sew panels together at coincident vertices. They flex as one surface but
// the dyes never interpolate across a seam. No atlas or per-flag texture.
function cloth(low){
 const cuts=[],index=[];
 function panel(x0,y0,x1,y1,n,m,dye){
  const start=cuts.length;
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   const a=start+i*(m+1)+j;
   cuts.push({u:lerp(x0,x1,i/n),v:lerp(y0,y1,j/m),dye});
   if(i<n&&j<m)index.push(a,a+1,a+m+2,a,a+m+2,a+m+1);
  }
 }
 const n=low?3:7,m=low?2:4;
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  panel(.06+i*.44,.05+j*.45,.5+i*.44,.5+j*.45,n,m,2*j+i);
 }
 panel(0,0,.06,1,1,m*2,4);
 panel(.94,0,1,1,1,m*2,5);
 panel(.06,0,.94,.05,n*2,1,5);
 panel(.06,.95,.94,1,n*2,1,5);
 const g=new T.BufferGeometry();
 for(const key of ['position','color'])g.setAttribute(key,
  new T.BufferAttribute(new Float32Array(cuts.length*3),3).setUsage(T.DynamicDrawUsage));
 g.setIndex(index);
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:true}));
 mesh.name='编队号旗';mesh.visible=false;
 return {mesh,cuts};
}

function install(view,ship){
 const {model,s}=ship,L=s.length,B=s.beam,low=!view.quality||ship.lod===2;
 const frame=new T.Group(),metal=new Forge('signal halyard',low?2:0,true);
 frame.name='传令桁与升旗索';
 // Splice a short topmast to the highest fixed pennant staff. A twin dock
 // carries her staff on the moving port hull. A hull without a pennant has
 // a purpose-built staff stepped through the after deck instead.
 let staff;
 for(const f of model.userData.flags||[]){
  if(f.parent&&s.frame!=='dock')continue;
  if(!staff||f.p[1]>staff.p[1])staff=f;
 }
 const [x,y,z]=staff?.p??[-.245*L,s.deck+.22*L,0];
 const k=clamp(L/65,.8,1.35);
 const foot=[x,s.deck+.22,-B*.335],head=[x,Math.max(y+.056*L,s.deck+.30*L),z];
 const block=[x,head[1]-.24*k,-Math.max(.79*B,.147*L)];
 const seat=[x,staff?y:s.deck-1,z];
 const brass=0xedb34b,oak=0x7c4530,tar=0x38291f;
 metal.tube(seat,head,.185*k,oak,WOOD,7,.117*k);
 metal.tube([x,seat[1]-.18*k,z],[x,seat[1]+.38*k,z],.242*k,brass,GOLD,7);
 metal.tube([x,head[1]-.62*k,z],block,.161*k,oak,WOOD,7,.109*k);
 metal.sag([x,head[1]-1.95*k,z],block,.115*k,.058*k,tar,undefined,6);
 metal.oval(...head,.26*k,.32*k,.26*k,brass,GOLD,7,4);
 metal.oval(...block,.27*k,.36*k,.24*k,brass,GOLD,7,4);
 metal.line(foot,block,.066*k,tar);
 metal.line([x+.33*k,foot[1],foot[2]],[x+.16*k,block[1],block[2]],.049*k,0xdcb477);
 metal.box(...foot,.86*k,.39*k,.41*k,tar,IRON);
 metal.tube([x-.62*k,foot[1]+.28*k,foot[2]],[x+.62*k,foot[1]+.28*k,foot[2]],.104*k,brass,GOLD,6);
 const pole=metal.mesh(model.userData.main?.material??view.material,false);
 const {mesh,cuts}=cloth(low);
 const width=clamp(L*.129,6.5,11.9);
 mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(x,(foot[1]+block[1])/2,foot[2]),(block[1]-foot[1])*.5+width*1.8);
 frame.add(pole,mesh);(staff?.parent??model).add(frame);
 return ship.hoist={frame,mesh,cuts,foot,block,width,low,lift:0,drop:null,orders:ship.v.officerLog?.orders||0};
}

function fly(view,ship,rig,t,code,lift){
 const {mesh,cuts,foot,block,width:W}=rig;
 mesh.visible=lift>0;
 if(!mesh.visible){rig.lift=0;return}
 if(rig.lift===lift&&rig.code===code&&t>=rig.last&&t-rig.last<(rig.low?.045:.001))return;
 rig.lift=lift;rig.code=code;rig.last=t;
 const dyes=bunting[code]||bunting.custom,answer=code==='answer',canvas=code==='canvas';
 const {position,color}=mesh.geometry.attributes;
 // Use the same apparent wind as this ship's ensign, including her own
 // speed under way. The two cringles stay on the actual sloping halyard.
 const wind=(view.wind??0)-(ship.h??0),force=view.windSpeed??7;
 const fx=ship.runningRig?.flagX??(Math.cos(wind)*force-(ship.speed??0));
 const fz=ship.runningRig?.flagZ??Math.sin(wind)*force;
 const speed=Math.hypot(fx,fz),dx=speed>.01?fx/speed:-1,dz=speed>.01?fz/speed:0;
 const filled=clamp(speed/6.35),open=smooth(lift*2.9);
 const span=W*(answer?1.04:canvas?.93:1)*(.16+.84*open);
 const height=W*(answer?.64:canvas?.68:.77)*(.11+.89*open);
 const top=lerp(foot[1]+height+.05,block[1]-.42,lift);
 const phase=t*(2.6+.12*Math.min(16,speed))+ship.v.id*1.81;
 for(let i=0;i<cuts.length;i++){
  const {u,v,dye}=cuts[i];
  const a=answer?u*(1-.36*(1-Math.abs(2*v-1))*u**3):u;
  const wave=8.76*a-phase+.87*v,fold=Math.sin(wave),curl=Math.cos(1.7*wave+.36*phase);
  const along=a*span*(.23+.74*filled+.027*curl);
  const cross=a*span*(.13*fold+.051*curl+.16*(v-.5)*Math.sin(wave*.71))*(.55+.45*filled);
  // The sail order is a small pointed pennant, not a square formation flag.
  const seam=canvas?.5+(v-.5)*(1-.91*u):v;
  const luff=top-seam*height,y=luff+a*span*(.075*curl*filled-.056-.57*(1-filled));
  const z=lerp(foot[2],block[2],(luff-foot[1])/(block[1]-foot[1]));
  position.setXYZ(i,foot[0]+dx*along-dz*cross,y,z+dz*along+dx*cross);
  const c=rgb(dye===4?white:dye===5?0x201d31:dyes[dye]),light=.99+.24*fold+.14*curl;
  color.setXYZ(i,c[0]*light,c[1]*light,c[2]*light);
 }
 position.needsUpdate=true;color.needsUpdate=true;
}

// Sea time is authoritative. A save opened halfway through an exchange
// already has all line positions, including replies still on their way up.
function raise(view,ship,r,t,code,lift){
 r.drop=null;
 fly(view,ship,r,t,code,lift);
}
function lower(view,ship,r,t,now){
 if(!r.lift)return;
 r.drop??={at:now,from:r.lift};
 fly(view,ship,r,t,r.code,r.drop.from*(1-smooth((now-r.drop.at)/.76)));
}
function voyage(view,ship,r,t,n,i){
 const f=n.signal,q=n.detail;
 if(q&&q.go==null&&(!i||!q.worker||i===q.worker)){
  const age=n.time-q.at;
  if(!i)raise(view,ship,r,t,q.kind==='lift'?'focus':q.kind==='press'?'canvas':'rear',smooth(age/.82));
  else raise(view,ship,r,t,'answer',smooth(1+(age-q.delay)/.64));
  return;
 }
 if(!f){
  if(i&&view.requestingPace===i){raise(view,ship,r,t,'rear',1);return}
  // A side sail can stay spread after the brief request and reply. The log carries the
  // remaining active time, so a reload shows the same rise and brief reply.
  const relays=n.sailSignals;
  if(relays?.length){
   if(!i&&relays.some(d=>d.delay>0)){
    raise(view,ship,r,t,'canvas',smooth((9-(n.deck?.active??0))/.52));return;
   }
   const reply=i&&relays.find(d=>d.id===ship.v.id);
   if(reply&&reply.delay===0&&reply.active>6){
    raise(view,ship,r,t,'answer',smooth((9-reply.active)/.43));return;
   }
  }
  lower(view,ship,r,t,n.time);return;
 }
 const age=n.time-f.at;
 if(i===0)raise(view,ship,r,t,f.form,smooth(age/.91));
 else{
  // Haul over the last part of the reply delay. Full hoist and the
  // corresponding check on the signal board happen at the same instant.
  const wait=f.replies[i-1];
  const up=Math.min(.74,wait*.45);
  raise(view,ship,r,t,'answer',up?smooth(1+(age-wait)/up):+(age>=wait));
 }
}

function battle(view,ship,r,t,w,dispatch){
 const u=ship.v,p=u.watch?.pending,orders=u.officerLog?.orders??0;
 if(u.id===w.officers.flag){
  if(dispatch){
   if(!r.sending||r.sending!==dispatch.tactic){
    r.sending=dispatch.tactic;
    r.start=t;
    // Rebuild a partially hoisted order after opening a battle record.
    const log=w.commands;
    for(let i=(log?.length??0)-1;i>=0;i--){
     if(log[i].key==='pennant'){r.start=log[i].tick*STEP;break}
    }
   }
   r.until=t+.79;
  }
  if(r.sending&&r.until>t){
   raise(view,ship,r,t,r.sending,smooth((t-r.start)/.49));
   return;
  }
  r.sending=null;
 }else{
  if(orders>r.orders)r.answered=t+.87;
  r.orders=orders;
  if(r.answered>t||p){
   raise(view,ship,r,t,'answer',r.answered>t?1:smooth(1+(t-p.due*STEP)/.46));
   return;
  }
 }
 lower(view,ship,r,t,t);
}

// All resources belong to the model and are released by SeaView.clearShip.
// No contact, simulation actor, command or archive record is modified.
export function updateSignalHoists(view,t){
 const w=view.picture?.w,n=w?null:view.hoistVoyage;
 if(!w&&!n)return;
 const enabled=!view.harbor&&(w?!!w.officers:n.underway&&n.fleet.length>1);
 let dispatch;
 if(enabled&&w)for(const u of w.ships){
  if(!u.team&&!u.disabled&&u.watch?.pending){dispatch=u.watch.pending;break}
 }
 for(const ship of view.ships.values()){
  const u=ship.v;
  if(u.team)continue;
  const i=n?n.fleet.findIndex(p=>p.id===u.id):0;
  if(!enabled||i<0||u.disabled||submerged(u)||!ship.model.visible){
   // A recalled or resurfaced vessel must not answer an old order again.
   const rig=ship.hoist;
   if(rig){
    rig.frame.visible=rig.mesh.visible=false;
    rig.lift=rig.answered=0;rig.drop=rig.sending=null;
    rig.orders=u.officerLog?.orders??0;
   }
   continue;
  }
  const rig=ship.hoist??install(view,ship);
  // Leave the instrument aperture clear, but keep the actual hoist moving
  // while the player observes a bearing through the glass.
  rig.frame.visible=!(view.eye?.observing&&view.eye.ship===ship);
  if(w)battle(view,ship,rig,t,w,dispatch);
  else voyage(view,ship,rig,t,n,i);
 }
}
