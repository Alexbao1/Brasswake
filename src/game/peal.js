import {PI,clamp,smooth} from '../math.js';
export const PEAL={timing:[.84,2.243,4.108],span:280,speed:104,duration:7.94};
export const pealRadius=age=>clamp(age*PEAL.speed,0,PEAL.span);
export function bell(s,i){
 const L=s.length;
 const x=[.258,-.031,-.298][i]*L,h=[.291,.372,.307][i]*L;
 const r=L*[.041,.061,.047][i];
 return {x,h,r,y:h+s.deck+1.821,cap:h*.103};
}
export const clapper=(t,i)=>{
 const elapsed=t-PEAL.timing[i];
 const wind=smooth(1+elapsed/.661);
 return Math.sin((elapsed*(i===1?4.819:6.334))-(i===1?.577:.377))*wind*.599*Math.exp(-Math.max(elapsed,0)*1.081);
};
export function sway(t,i){
 const age=t-PEAL.timing[i];
 return (i===1?-1:1)*(.528*Math.cos(age*3.81)*smooth(1+age/.823)*Math.exp(-Math.max(age,0)*.713));
}
