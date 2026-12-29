import {lerp,clamp,smooth} from '../math.js';
import {loft} from './lofts.js';

// A pleated gas cell stored in a longitudinal hatch. A crew capsule and
// top valve ride the cell but are rigid; only the envelope changes shape.
export const LIFT=Object.freeze({rise:3.31,watch:22,reach:650,r:.212,h:.162,x:.037});
export const skyTime=LIFT.rise*2+LIFT.watch;
export function skyProgress(u){
 if((u.device??u.type)!=='lantern'||u.disabled||!(u.effect>0))return 0;
 return clamp(Math.min(u.castAge??0,u.effect)/LIFT.rise);
}
export function aerostat(s,k){
 const L=s.length,H=loft(s).H;
 const gate=smooth(k/.213);
 const hoist=smooth((k-.182)/.793);
 const fabric=smooth((k-.256)/.59);
 const neck=H+L*(.018+.422*hoist);
 const width=lerp(.243,1,fabric),height=lerp(.081,1,smooth((k-.221)/.633));
 const mast=height*L*LIFT.h;
 const at=y=>[L*LIFT.x,y,0];
 return {valve:at(neck+2*mast),cell:at(neck+mast),basket:at(neck),width,height,gate,
  anchor:([x,y,z])=>[L*LIFT.x+width*x,neck+mast+height*y,width*z],
  reach:LIFT.reach*smooth((k-.61)/.361)};
}
export const skyReach=u=>LIFT.reach*smooth((skyProgress(u)-.61)/.361);
