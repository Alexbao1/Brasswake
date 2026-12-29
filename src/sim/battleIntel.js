// What the bridge can report. This never changes target acquisition,
// firing authority, the AI's watch, random state, or a replay command.
import {sqdist} from '../math.js';
import {canSee,diver,sight} from './world.js';

export function intelLevel(w,t){
 if(!t)return 'unknown';
 if(!t.team)return 'identified';
 if(diver(t))return 'unknown';
 // A flash or a spotter's mark may be sufficient to fire on a bearing.
 // It cannot read a name through a reef, over the horizon or in smoke.
 let level=t.mark>0||t.flash>0?'silhouette':'unknown';
 const target=t.disabled?{...t,disabled:false}:t;
 for(const u of w.ships){
  if(u.team||u.disabled)continue;
  const limit=sight(w,u),d=sqdist(u,t);
  if(d>limit*limit*1.01||!canSee(w,u,target))continue;
  if(t.mark>0&&!canSee(w,u,target,true))continue;
  if(d<=Math.min(375,limit*.55)**2)return 'identified';
  if(d<=Math.min(635,limit*.86)**2)level='class';
  else if(level==='unknown')level='silhouette';
 }
 return level;
}

export const located=level=>level==='class'||level==='identified';
