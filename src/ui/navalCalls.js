// Transient voice only. Never append to the simulation's event queue or
// pause it. A restored watch starts with its *current* receipt count.
import {crewLine} from '../game/crewVoices.js';
import {TACTICS} from '../game/captains.js';
import {clamp,coords} from '../math.js';
import {live} from '../sim/world.js';
import {trafficAlert} from '../sim/navalTraffic.js';

export class NavalCalls{
 constructor(speak){
  this.speak=speak;
  this.crew=new Map();this.clock=0;this.tick=null;this.next=0;this.active=null;
 }
 sample(w,flag,rate=1){
  if(w.rules<7||!flag)return null;
  if(w.tick===this.tick&&this.flag===flag.id)return this.active;
  const restored=this.tick===null&&w.tick>0;
  this.clock+=Math.max(0,w.time-(this.time??w.time))/Math.max(.25,rate);
  this.tick=w.tick;this.time=w.time;
  if(this.flag!==flag.id||this.active&&(this.active.until<=this.clock||!live(w,this.active.id)))this.active=null;
  this.flag=flag.id;
  const risk=trafficAlert(w,flag);
  let offer;
  for(const v of w.ships){
   if(v.team||v.disabled||v===flag)continue;
   const last=this.crew.get(v.id),count=v.officerLog?.orders||0;
   const yielding=v.intent==='避让友舰';
   const prev=last||{count,yielding:false,next:0};
   const call=prev.count<count&&TACTICS[v.watch?.tactic];
   const message=risk?.ship===v?{priority:3,kind:'crossing',text:crewLine(v.watch?.captain,'crossing')}:
    yielding&&!prev.yielding?{priority:2,kind:'yield',text:crewLine(v.watch?.captain,'yield')}:
    call?{priority:1,kind:'signal',text:crewLine(v.watch.captain,v.watch.tactic)||call.short+'，明白。'}:null;
   prev.yielding=yielding;prev.count=count;
   this.crew.set(v.id,prev);
   // One escalation after a routine reply. A captain who just offered
   // to yield must still be able to warn that a collision is imminent.
   const urgent=message?.kind==='crossing'&&prev.kind!=='crossing'&&this.clock-prev.at>=1.5;
   if(message&&(prev.next<=this.clock||urgent)&&(!offer||offer.priority<message.priority)){
    offer={...message,id:v.id};
   }
  }
  if(offer&&(offer.kind==='crossing'&&this.active?.kind!=='crossing'||!this.active&&this.clock>=this.next)){
   Object.assign(this.crew.get(offer.id),{kind:offer.kind,at:this.clock,next:this.clock+12});
   this.next=this.clock+4.5;
   this.active={...offer,until:this.clock+2.8};
   // Speak once at admission, never on a redraw, reticle change or save
   // restoration. A crossing notice softening to "yield" is one utterance.
   if(!restored&&this.speak){
    const captain=live(w,offer.id)?.watch?.captain;
    const key=['battle',w.battleId||w.scenarioId,w.tick,offer.id,offer.kind].join(':');
    this.speak(offer.text,{speaker:captain||'wing',mood:'urgent',key});
   }
  }
  if(this.active?.kind==='crossing'&&risk?.ship.id!==this.active.id){
   this.active=this.crew.get(this.active.id)?.yielding?{...this.active,kind:'yield',text:crewLine(live(w,this.active.id)?.watch?.captain,'yield')}:null;
  }
  return this.active;
 }
}

// Keep the speech close to the speaker. When the view is crowded, an
// unimportant on-screen remark may be omitted. Only off-screen speakers
// get a line in the existing bridge summary.
export function hailPosition(call,flag,ship,item,areas,W,H,width){
 const p=item?.q;
 if(!p||!p.visible||p.x<0||p.x>W||p.y<0||p.y>H){
  const name=Array.from(ship.name||ship.id+' 号');
  const part=name.length>6?name.slice(0,3).join('')+'…'+name.slice(-2).join(''):name.join('');
  const {f,r}=coords(flag,ship),where=Math.abs(r)<.5*Math.abs(f)?(f>0?'前方':'后方'):(r>0?'右舷':'左舷');
  return {brief:{text:where+'「'+part+'」'+call.text,tone:call.kind==='crossing'?'warning':'info'}};
 }
 const w=Math.ceil(width+28),h=42;
 const up=Math.min(p.y-item.lift,item.a.y,item.b.y),down=Math.max(p.y,item.a.y,item.b.y);
 for(const lift of [35,68,100])for(const dx of [0,-w*.48,w*.48,-w*.84,w*.84]){
  const x=clamp(p.x+dx,w/2+9,W-w/2-9);
  for(const y of [up-lift,down+lift]){
   if(y<32||y>H-32)continue;
   if(areas.some(q=>Math.abs(x-q.x)<(w+q.w)*.5+5&&Math.abs(y-q.y)<(h+q.h)*.5+5))continue;
   return {box:{x,y,w,h,tip:clamp(p.x-x,13-w/2,w/2-13),below:y>p.y}};
  }
 }
 return null;
}
