import {HULLS,vessel} from './hulls.js';
import {typeName} from './shipNames.js';

// Only for a shipyard or catalogue sea trial. Keep the borrowed boats
// fully fitted like the usual practice defaults. No career order is issued.
export function yardTrial(v,weather,preview=false){
 const lead={...v,health:1,name:v.name||HULLS[v.type].first,division:1};
 // Reserve the player's name, even if they picked one of the escort names.
 const partner=(type,id,name)=>vessel(type,id===lead.id?1:id,name===lead.name?'南灯':name);
 return {
  id:'trial',name:'试航 · '+(preview?typeName(v):lead.name),setup:'cross',weather:weather||'fair',
  // Keep the escort out from under the wheel on the opening rear view.
  form:'abreast',friends:[lead,partner('swift',2,'伴潮')],
  enemies:[partner('swift',3,'剪浪'),partner('freight',4,'满仓')],
  tip:'试航不花费银铢。右舷的雨燕型会陪你一起出海。'
 };
}
