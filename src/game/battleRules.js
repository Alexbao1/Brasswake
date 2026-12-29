import {patrolPose,raidersFor} from './pilotage.js';

// Versions travel with the battle request, independent of campaign format.
// Keep v1 formations/obstruction and v2 helm choices for already saved fights.
// Version 4 requires a spotter for indirect attacks and checks each
// gun's lead before accepting a manual volley.
// Version 5 checks a rescue flagship by the same range, obstruction and
// hull rules as every other hospital ship. Saves replay their own rule set.
// Version 6 uses physical telegraph/helm orders, measured chart positions,
// finite traverse and withdrawal under way. Do not infer it from a v3 save.
// Version 7 reads the fitted drive. A pure sail order is an amount of
// canvas, not a signed engine speed. Old battles keep their original helm.
// Version 8 models after-sail trim by true wind angle, propeller wash
// and the drag of steering fins while a swimming hull coasts.
// An existing engagement always replays its own drive, even after refit.
// Version 9 adds impact damage for hard contact with friendly hulls and
// wrecks. Keep the old pair resolution for encounters already underway.
// v10 shares inertia and elapsed deck work with an actual voyage. Crew
// drill and ramming are resolved by the rule set stored in the request.
// v11 delegates station keeping and delayed formation signals to the
// commissioned captains. Manual battles keep the original helm behaviour.
// v12 preserves the selected addresses and fire correction in the order
// stream. The wider battle lines and screening pilots start with v12.
// v13 adds water coordinates. A recorded target order still uses the
// director and its original random draws, even in a mixed command log.
export const BATTLE_RULES=13;
export function deckSnapshot(deck,id){
 if(!Number.isSafeInteger(id)||id<=0||deck?.id!==id)return null;
 const seconds=k=>Number.isFinite(deck[k])?Math.min(240,Math.max(0,deck[k])):0;
 const active=seconds('active');
 const snapshot={id,port:seconds('port'),star:seconds('star'),skill:seconds('skill'),active};
 // This field is the deployed fraction still to fold, not a countdown.
 if(!active&&Number.isFinite(deck.retract)&&deck.retract>0)snapshot.retract=Math.min(1,deck.retract);
 return snapshot;
}
export const firstLesson=(c,id)=>id===0&&!!c.cruise?.guide&&!c.trips&&!c.cruise.lessonUsed;
// Only the explicitly chosen first lesson gets a staged opening. Persist the
// range in the request: later tuning must not move ships in a saved battle.
export const lessonRange=type=>({manta:320,lance:440,mortar:460,winch:270,prism:275,furnace:154,leviathan:136,bastion:160,auger:160})[type]||0;
export function contactSnapshot(c,p,teach){
 const u=c.cruise.fleet[0],lesson=!!teach&&firstLesson(c,p.id);
 const a={lesson,dx:p.x-u.x,dz:p.z-u.z,heading:u.h,enemyHeading:p.h,speed:u.speed};
 const deck=deckSnapshot(c.cruise.deck,u.id);
 if(deck)a.deck=deck;
 if(Array.isArray(c.cruise.sailSignals)){
  const wing=[];
  for(const escort of c.cruise.fleet.slice(1)){
   if(escort.id===u.id||wing.some(q=>q.id===escort.id))continue;
   const signal=c.cruise.sailSignals.find(q=>q?.id===escort.id);
   if(!signal)continue;
   const state=deckSnapshot({id:escort.id,skill:signal.cool,active:signal.active},escort.id);
   if(state&&(state.skill||state.active))wing.push({id:state.id,active:state.active,skill:state.skill});
  }
  if(wing.length)a.wingDeck=wing;
 }
 if(c.cruise.v===2){
  a.marine=true;
  a.stations=c.cruise.fleet.map(({id,x,z,h,speed})=>({serial:id,dx:x-u.x,dz:z-u.z,h,speed}));
  // Keep the shaft's direction while a reversing ship is still coasting.
  // The shell of a v3 save stays unchanged; these belong to the request.
  a.engines=c.cruise.fleet.map(({drive,shaft,wheel,rudder,canvas,trim,leeway,pivot,transverse,sheet,sheetSet})=>({
   shaft,wheel,rudder,
   ...(Number.isFinite(canvas)?{canvas}:{}),...(Number.isFinite(trim)?{trim}:{}),
   // The line may still be travelling, or the order may be younger
   // than a single physics step. Keep actual travel and notch together.
   ...(drive==='sail'&&(sheet!=null||sheetSet!=null)?{sheet:sheet??0,sheetSet:sheetSet??0}:{}),
   ...(Number.isFinite(leeway)?{leeway}:{}),...(Number.isFinite(pivot)?{pivot}:{}),
   ...(Number.isFinite(transverse)?{transverse}:{})
  }));
  if(c.cruise.legMiles>0)a.underWay=true;
  // An escort, on either side, can be the first ship to make contact.
  // Store geometry now, not a dependency on a later revision of the chart.
  if(p.kind==='enemy'&&Array.isArray(p.types)&&raidersFor(c.cruise)[p.id]?.types.length===p.types.length){
   a.patrol=p.types.map((type,i)=>{
    const q=patrolPose(p,i);
    return {type,dx:q.x-p.x,dz:q.z-p.z,h:q.h,speed:q.speed};
   });
  }
  const {gear}=c.cruise;
  if(Number.isInteger(gear)&&gear>=-1&&gear<=3)a.gear=gear;
 }
 const range=lesson&&lessonRange(c.ships.find(s=>s.id===c.fleet[0])?.type);
 if(range)a.trainingRange=range;
 return a;
}

// Reuse the contact projection for a repeatable drill without a campaign,
// rewards or special combat rules. Change bearing, keep distance/seed fixed.
export const DRILL_BEARINGS=[['bow','迎头相遇'],['line','并行交火'],['cross','横过敌艏'],['exposed','迎向敌舷']];
export function practiceSpec(spec){
 if(spec.id!=='training')return spec;
 const bearing=spec.bearing||'bow',abeam=bearing==='line'||bearing==='cross';
 const gap=320/1.7;
 return {...spec,gunneryDrill:true,approach:{lesson:false,heading:0,speed:29,
  dx:abeam?0:gap,dz:abeam?-gap:0,enemyHeading:({line:0,cross:Math.PI/2,exposed:-Math.PI/2})[bearing]??Math.PI}};
}
