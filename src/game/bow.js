import {D,clamp,smooth} from '../math.js';
import {loft} from './lofts.js';

// Fixed casemates. Limited-angle training rides on the common keel girder.
// Both shipyard and battle solve the barrel's local reference frame here.
export const bowArc=type=>type==='manta'?24:12;
export function bowSeat(s,i){
 const {length:L,beam:B,frame:key}=s;
 const twin=key==='manta';
 const f=twin?(i===1?1:-1):0;
 const travel=twin?1.539:4.581;
 const pivot=[L*(twin?.372:.114),loft(s).H+L*(twin?.043:.06),B*f*.261];
 return {twin,f,travel,pivot,delay:twin?.52+i*.481:1.212,
  arc:bowArc(key)*D,radius:L*(twin?.02089:.0246),length:L*(twin?.164:.539),
  speed:twin?203:312,rest:twin?0:.014};
}
export function bowTip(seat,yaw,pitch,kick=0){
 const {pivot:[x,y,z],length,travel}=seat;
 const n=length-kick*travel;
 return [x+n*Math.cos(pitch)*Math.cos(yaw),y+n*Math.sin(pitch),z+n*Math.cos(pitch)*Math.sin(yaw)];
}
export function bowPose(seat,yaw,pitch,age){
 const {delay,rest,twin}=seat;
 const t=age-delay;
 const phase=smooth(age/delay)*smooth((2.32-t)/.98);
 const recoil=twin?.714:1.21;
 const kick=t<0?0:clamp(1-t/recoil)**3;
 return {yaw:phase*yaw,pitch:rest+phase*(pitch-rest),kick,t};
}
