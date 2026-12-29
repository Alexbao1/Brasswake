import {clamp,rng} from '../math.js';
import {SquallSound} from './squallSound.js';

function target(param,value,t,seconds){
 param.setTargetAtTime(value,t,seconds);
}
function stream(a,hz,depth,speed,level,offset){
 const c=a.ctx,source=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain();
 const cycle=c.createOscillator(),pulse=c.createGain(),bus=c.createGain();
 source.buffer=a.buf;source.loop=true;source.playbackRate.value=level;
 filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.79;
 cycle.frequency.value=speed;pulse.gain.value=depth;amp.gain.value=1;bus.gain.value=0;
 source.connect(filter);filter.connect(amp);amp.connect(bus);bus.connect(a.ambience);
 cycle.connect(pulse);pulse.connect(amp.gain);
 source.start(c.currentTime,offset);cycle.start();
 return {filter,bus};
}
function engine(a){
 const c=a.ctx,bus=c.createGain(),thump=c.createGain(),pulse=c.createOscillator(),mod=c.createGain();
 bus.gain.value=0;thump.gain.value=.6;thump.connect(bus);bus.connect(a.fx);
 pulse.frequency.value=1;mod.gain.value=.16;pulse.connect(mod);mod.connect(thump.gain);pulse.start();
 const pipes=[1,1.498,2.007,3.012].map((ratio,i)=>{
  const o=c.createOscillator(),amp=c.createGain();o.type=i?'sine':'triangle';
  amp.gain.value=[.081,.049,.036,.014][i];o.connect(amp);amp.connect(thump);o.start();return {o,ratio};
 });
 return {pipes,bus,pulse};
}

// Low-level continuous sound, plus irregular events independent of the
// campaign RNG. World time compression never changes pitch or pulse rate.
export class MaritimeBed{
 constructor(a){
  this.a=a;this.random=rng(148637);
  this.squall=new SquallSound(a);
  this.air=stream(a,386,.61,.092,.918,.2);
  this.sea=stream(a,199,.67,.143,.723,1.17);
  this.foam=stream(a,1631,.52,.106,.946,2.94);
  this.halyard=stream(a,978,.46,.331,.78,1.94);
  this.wake=stream(a,723,.22,.43,.916,3.64);
  a.wind=this.air.bus;
  this.next={};this.change(a.mode);
 }
 change(mode){
  const t=this.a.ctx.currentTime;
  this.squall.clear(t);this.bankKind='';
  this.mode=mode;this.active=false;this.close=false;this.weather='';this.windy=0;
  this.port=mode==='port'?1:0;this.flow=0;this.cloth=0;this.pull=false;this.paused=false;
  this.next={gull:t+1.67,handling:t+2.72,voices:t+.55,creak:t+1.23,swell:t+.76,oars:t};
  this.nextMovement=0;this.stopMotor(t);this.mix(t);
 }
 stopMotor(t){
  if(!this.a.motor)return;
  const g=this.a.motor.bus.gain;
  g.cancelScheduledValues(t);g.setValueAtTime(0,t);
 }
 mix(t){
  const sea=this.mode==='ocean'||this.mode==='battle',harbour=this.mode==='port';
  const open=sea?1:harbour?.749:this.mode==='story'?.22:.416;
  const height=(this.close?1.23:1)*(this.paused?.43:1);
  const exposed=open*height*(1-.33*this.port);
  const {veil,rig}=this.squall.field;
  target(this.air.bus.gain,.199*exposed*(1+.73*this.windy),t,.48);
  target(this.air.filter.frequency,(298+389*this.windy)*(1-.32*veil),t,.49);
  target(this.sea.bus.gain,.272*open*height*(1+.31*this.windy),t,.44);
  target(this.foam.bus.gain,.074*exposed*(1-.53*veil),t,.38);
  target(this.halyard.bus.gain,(.151*this.cloth+.092*rig)*height,t,.21);
  target(this.halyard.filter.frequency,(917+578*this.cloth+193*this.windy+447*rig)*(1-.44*veil),t,.23);
  target(this.wake.bus.gain,.309*this.flow*height,t,.23);
  target(this.wake.filter.frequency,(449+1159*this.flow)*(1-.32*veil),t,.21);
 }
 machinery(u,s,close=false,paused=false,env={}){
  const a=this.a,t=a.ctx.currentTime,active=!!(u&&s&&!paused);
  const drive=s?.drive??u?.drive;
  const sail=drive==='sail'||u?.drive==='sail'||u?.drivetrain==='sail';
  const mechanical=active&&!sail&&drive!=='living'&&u?.drive!=='living';
  const bank=this.mode==='ocean'&&active&&a.gains.ambience>0&&!a.settings.mute&&!globalThis.document?.hidden?env?.bank:null;
  const kind=bank?.kind??'';
  if(t<this.nextMovement&&kind===this.bankKind&&active===this.active&&mechanical===this.mechanical&&close===this.close&&this.paused===paused)return;
  this.bankKind=kind;
  this.nextMovement=t+.088;
  this.active=active;this.close=close;this.paused=paused;
  this.port=clamp(env?.port??(this.mode==='port'?1:0));
  this.weather=env?.weather;
  this.flow=active?clamp(Math.abs(u.speed||0)/Math.max(1,s.speed||10)):0;
  this.cloth=active&&sail?clamp(u.canvas||0):0;
  const ear=Number.isFinite(env?.listenerHeading)?env.listenerHeading:close?u?.h||0:-Math.PI/2;
  this.squall.update(t,bank,ear,close,this.cloth,env?.skyFlash);
  const front=this.squall.field;
  this.windy=front.kind==='wind'?.125+.957*front.wind:
   this.weather==='wind'||this.weather==='squall'?1:clamp(((env?.windSpeed??7)-6)/8);
  this.pull=active&&!!(u.towing||u.warp>0);
  this.mix(t);
  if(!mechanical){
   if(this.mechanical)this.stopMotor(t);
   this.mechanical=false;return;
  }
  this.mechanical=true;
  a.motor??=engine(a);
  const {pipes,bus,pulse}=a.motor,load=clamp(Math.abs(u.shaft||0)/Math.max(1,s.speed||10));
  target(bus.gain,(close?1:.54)*(load*.82+.16*this.flow),t,.19);
  target(pulse.frequency,.83+load*3.36,t,.22);
  const fundamental=43+Math.max(0,100-(s.length||64))*.19+load*32;
  for(const {o,ratio} of pipes)target(o.frequency,fundamental*ratio,t,.23);
 }
 tick(){
  const a=this.a,t=a.ctx.currentTime;
  if(this.mode==='story'||this.mode==='home'||this.paused||a.gains.ambience<=0)return;
  const R=this.random,near=this.port,view=this.close?1.17:.91;
  const play=(name,amp,min,max,pan=.59)=>{
   if(this.next[name]>t)return;
   this.next[name]=t+R(min,max);
   a.emit(name,a.ambience,amp*view,{pan:R(-pan,pan),rate:R(.893,1.114),scope:'bed'});
  };
  play('swell',.108*(1+.477*this.windy),4.89,9.64);
  if(this.pull)play('oars',.187,.694,.756,.209);
  if((this.cloth>.06||near>.22)&&this.squall.field.rig<=.21&&t>=this.squall.nextRope)
   play('creak',.067+this.cloth*.051,5.18,14.61);
  if(near>.037&&this.mode!=='battle'){
   play('gull',.142*near,8.72,23.1,.77);
   play('handling',.212*near,5.71,13.64);
   play('voices',.109*near,4.29,9.68);
  }
 }
}
