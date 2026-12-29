// Pencil estimates relayed at Red Furnace. These half-mile figures are
// public even if nobody aboard has been to the boat. Never use mealSite,
// the flagship, weather or a private pilot leg as the centre of the sketch.
import {berths} from './archipelago.js';
import {dist} from '../math.js';
import {recordBargeTip} from './coastJournal.js';

// Save what the crew heard on the quay, even when the speaking channel is
// busy. The optional spoken reminder is owned by the current voyage view.
export function keepDepartureTip(c){
 const n=c?.cruise;
 if(c?.at!==1||!n?.underway||n.home!==1||n.coastBook?.bargeTip||
    n.exerciseFront||n.practiceShift!=null||c.battle||c.encounter)return null;
 // A previous version could remember hearing the call but lack the page.
 if(!n.mess?.tip&&(n.anchor!=='up'||!(n.legMiles>250)||dist(n.fleet[0],berths[1])>=2000))return null;
 const page=recordBargeTip(c);
 if(page)(n.mess??={}).tip=true;
 return page;
}

const mile=1852;
const onPaper=(west,south)=>({x:berths[1].x-west*mile,z:berths[1].z+south*mile});
export function bargeSearch(c){
 const n=c?.cruise;
 if(!n?.underway||!n.coastBook?.bargeTip||n.job||n.report||n.approach||c.battle||c.encounter||
    n.exerciseFront||n.practiceShift!=null||n.mess?.packed)return null;
 return {center:onPaper(19.5,7.5),radius:mile,gate:onPaper(18.75,12)};
}
