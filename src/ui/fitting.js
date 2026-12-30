import {hasCabin} from '../view/helmFittings.js';
import {coveAct} from '../game/coveEvents.js';
import {returnToShip} from './walkDeck.js';
import {setGlass} from './watchTools.js';
import {closeGlass} from './skyGlass.js';

const verbs=Object.freeze({log:'letter',chart:'map',hold:'fleet',glass:'sight',book:'book',spy:'spy'});
export const realCabin=v=>hasCabin(v.friends?.[0]?.model?.userData?.helmSeat?.walk);
// Only the story's walkable cargo ship starts from a physical wheel. The
// saved preference wins even when a commander has since changed the flagship.
export function sailingView(v,requested=v.n.viewMode){
 const cabin=realCabin(v);
 if(cabin&&requested==='bow')return 'pilot';
 if(requested==='pilot'||requested==='chart'||requested==='bow')return requested;
 return cabin&&v.c?.tide&&!v.drill?'pilot':'chart';
}
// A log opened at the desk belongs to that desk. Don't let a queued helm
// shortcut change course while the player's body is still on the other deck.
export function useFitting(v,key){
 if(!v.foot||v.deckFocus!==key||v.n.report)return;
 if(key==='glass'){
  if(!v.foot.walk.tools?.some(t=>t.key==='glass'))return;
 }else if(!realCabin(v))return;
 if(key==='lamp'){
  v.n.cabinLit=!(v.n.cabinLit??true);
  v.a.audio.play('order',.4);v.a.persist();return;
 }
 if(key==='bell'){
  v.a.audio.play('bell',.9);
  const reply=v.convoy&&coveAct(v.convoy,'belfry');
  if(reply?.body){v.a.say(reply.body);v.refresh=0;v.a.persist()}
  return;
 }
 if(!Object.hasOwn(verbs,key))return;
 v.awayStep=v.foot;v.foot=null;v.deckFocus='';v.resetInput();
 if(key==='log')v.openLetter();
 else if(key==='chart'&&v.a.meridian&&v.n.ember)v.openMeridian('atlas');
 else if(key==='chart'){v.panel='map';v.letter=false;v.renderPanel()}
 else v.action(verbs[key]);
 resumeFitting(v);
}
export function resumeFitting(v,emergency=false){
 if(!v.awayStep)return;
 if(emergency){
  if(v.scope)setGlass(v);
  if(v.instrument)closeGlass(v);
 }else if(v.panel||v.instrument||v.scope)return;
 v.foot=v.awayStep;v.awayStep=null;
 v.resetInput();v.refresh=0;
 if(emergency)returnToShip(v);
}
const remote=new Set(['close','atlas','map','cross','letter','book','fleet','spy','stamp','lens','nudge','ports','zoom','pause','foldGlass','sight','lookGlass','nextGlass','trimGlass','glassPen','remeasure','horn']);
export function forbiddenAtDesk(v,key){
 if(!v.awayStep||v.n.report||remote.has(key))return false;
 v.a.say('离舵中 · 无法转向');return true;
}
