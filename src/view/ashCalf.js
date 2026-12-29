import {mod,smooth,TAU} from '../math.js';

// The two feeding grounds, including their phase, belong to the inlet.
// Use the normal dolphin school solver but keep only three animals here.
export const bayPod={
 kind:'dolphin',inlet:true,x:786,z:435,radius:38,reach:232,speed:8.9,c:.907,s:.421,base:0,
 pod:[0,1,2].map(i=>({length:4.56-i*.29,lane:[0,5,-4][i],lag:i*7,phase:i*2.3,delay:i*.59,duration:1.63-i*.063}))
};
export const calfGround={kind:'whale',calf:true,x:1281,z:546,radius:39,reach:394};

// The calf comes up for air before gliding. A shallow dip at takeoff
// and a deeper one on re-entry blend the arc into the waterborne track.
export function calfPose(time,p,pace=1){
 const a=time*.161,age=mod(time,13.6);
 p.x=calfGround.x+39*Math.cos(a);
 p.z=calfGround.z+32*Math.sin(a);
 p.h=Math.atan2(32*Math.cos(a),-39*Math.sin(a));
 p.length=15.8;
 const flight=1.68,t=age-5.6,u=t/flight;
 const air=Math.max(0,4*u*(1-u));
 const kick=smooth((t+.8)/.8)*(1-smooth((t-flight)/.86));
 const dive=smooth((t-flight+.18)/.68)*(1-smooth((t-flight-.51)/1.57));
 p.y=-.29+.108*Math.cos(age*TAU/13.6)+pace*(3.34*air-1.41*dive);
 p.pitch=.035*Math.cos(a*3)+pace*kick*(.29-.58*Math.max(0,Math.min(1,u)));
 p.roll=.09*Math.sin(a*4)+.24*pace*air;
 p.swing=.102+.078*kick;p.beat=mod(time*2.27,TAU);p.bend=-.12*kick;
 p.tail=0;p.age=age;p.breath=age;
 p.entering=t>=flight;p.impact=p.entering?t-flight:t;
 p.phase=air>.12?'glide':p.entering&&p.impact<1?'splash':age<3?'breathe':'surface';
 return p;
}
