import {bayBodies} from './world/bayBodies.js';
// World-space shorelines for the island renderer, nautical chart and helm.
// A chain of intersecting land masses gives headlands, coves and narrow straits.
import {PORTS} from './atlas.js';
import {mealSite} from './mealSite.js';
import {xy,clamp,dist,smooth} from '../math.js';

// Thirty-two times the original chart distances. Hulls, quays and pilotage clearances
// stay in metres, as do the individual islands and their landmarks.
export const SEA_SCALE=32;
export const berths=PORTS.map(p=>({x:(p.x-405)*8*SEA_SCALE,z:(p.z-353)*8*SEA_SCALE,kind:'port',id:p.id,key:'p'+p.id,name:p.name}));
export const bounds={left:-2260*SEA_SCALE,right:4650*SEA_SCALE,top:-3220*SEA_SCALE,bottom:2490*SEA_SCALE};
export const QUAY_EDGE=43.5;
// radius, quay orientation, peaks, capes [x, z, radius, height]
const districts=[
 [240,.03,116,[[-204,-48,179,145],[179,-132,162,87],[-224,113,115,65],[8,-201,152,138]]],
 [235,.75,142,[[-190,-98,161,112],[65,-230,162,170],[190,-52,141,81],[268,58,70,73]]],
 [210,-.63,112,[[-120,-151,137,98],[166,-45,126,76],[-240,-65,89,126]]],
 [251,-.39,94,[[-180,43,120,69],[126,-202,186,103],[230,-29,111,76],[-134,-198,162,82]]],
 [254,-.96,147,[[182,-165,156,111],[245,37,105,86],[-193,-111,145,106],[-201,45,108,93]]],
 [214,.19,115,[[-170,6,102,104],[79,-164,145,116],[219,-100,102,78]]],
 [231,.69,81,[[-229,-31,163,84],[-101,-176,123,76],[192,29,105,35]]],
 [235,-.43,127,[[183,-156,122,91],[-233,49,148,75],[-148,-141,164,148],[306,-154,99,124]]]
];
export function globalPoint(land,x,z){return xy(land,x,z,land.yaw)}
export function localPoint(land,p){
 const u=p.x-land.x,v=p.z-land.z,C=Math.cos(land.yaw),S=Math.sin(land.yaw);
 return {x:u*C+v*S,z:v*C-u*S};
}
export const shores=districts.map(([r,yaw,peak,capes],port)=>{
 const center=xy(berths[port],-93,-r-148,yaw);
 const land={...center,port,yaw,r,peak,parts:[{x:0,z:0,r,h:peak},...capes.map(([x,z,r,h])=>({x,z,r,h}))]};
 land.quay=globalPoint(land,0,r-18);
 return land;
});
const rocks=[
 [-523,245,83],[305,262,79],[-875,-614,140],[505,-595,101],[1038,-284,128],[1489,-612,83],
 [708,717,134],[825,165,78],[-1288,304,112],[-1799,909,141],[-225,1150,123],[414,-1489,75],
 [-301,-1998,127],[1993,-2051,135],[2518,-1261,96],[2498,-325,159],[3013,-1326,105],[3434,456,139],
 [2414,754,119],[1139,1650,74],[105,2131,138],[-1581,-486,74],[4205,-1120,148],[-841,-1173,69],
 [2617,1788,140],[3840,1395,139],[3257,-2724,90],[92,-2450,115],
 [-1523,1640,110],[-502,2016,153],[-1023,-2217,118],[2114,1580,126],[145,644,72],
 [1773,116,64],[4250,-181,95],[3078,1087,141],[2254,-652,91],[-776,120,73],[-531,-1426,89],
 [2510,-2500,185],[2962,-2109,94],[3210,2246,131],[4085,1805,185],[-1617,2011,132],
 [1379,-2385,79],[815,1991,97],[-1246,-162,46],[-425,595,80],[3660,1015,77]
].map(([x,z,r],i)=>({x:x*SEA_SCALE,z:z*SEA_SCALE,r,id:i,beacon:i%6===3}));
// Dock tips have independent clearances and don't double the surf effect.
export const islands=[...shores.flatMap(land=>[
 ...land.parts.map(p=>({...globalPoint(land,p.x,p.z),r:p.r,port:land.port})),
 ...[-96,96].map(x=>({...globalPoint(land,x,land.r+9),r:13,jetty:true,port:land.port})),
 ...[-58,-34,-11,11,34,58].map(x=>({...globalPoint(land,x,land.r+QUAY_EDGE-14),r:14,jetty:true,quay:true,port:land.port}))
]),...rocks];
// A moored vessel blocks a hull but has no seabed, reef shading or chart
// footprint. Keep drawing and bathymetry consumers on the land-only set.
export const obstacleGroups=[islands,[mealSite],bayBodies];
export const islets=rocks;
export function groundSample(land,x,z){
 let margin=-1000,maximum=0;
 const t=land.port*4.53;
 const noise=Math.sin(.11*x+.077*z+t)+Math.sin(.051*x-.094*z)+.62*Math.sin(.31*x+.17*z);
 for(const b of land.parts){
  const d=Math.hypot(x-b.x,z-b.z);
  const s=b.r-d;
  margin=Math.max(margin,s);
  if(s>0)maximum=Math.max(maximum,b.h*smooth(clamp(1-d/(b.r*.98))));
 }
 const delta=margin+noise*2.95+3.4*Math.sin(x*.05+z*.022);
 const plain=smooth(clamp((z-land.r+207)/83))*smooth(clamp((176-Math.abs(x))/52));
 const ridge=maximum*clamp(1+.23*Math.sin(x*.029-z*.01)+.057*noise,.58,1.23);
 const valley=9+Math.max(0,land.r-z-52)*.052;
 const alt=delta<0?Math.max(-28,delta*.71):smooth(clamp(delta/43))*8+ridge*(1-plain)+noise*.8*clamp(delta/20);
 const height=alt*(1-plain*smooth(clamp(delta/26)))+valley*plain*smooth(clamp(delta/26));
 return {height,margin:delta,plain,noise};
}
