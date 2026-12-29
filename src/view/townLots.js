import {rng} from '../math.js';
import {groundSample} from '../game/archipelago.js';
import {ridgeFloor} from './ridge.js';

// A port keeps the same roof lines, breaks between houses and shop doors
// when the ship comes in from the horizon. No shared terrain/prop RNG.
export const trades=[
 // Painted walls, timber, tile colours, main and secondary roof profiles.
 {wall:0xf2deb2,trim:0x345955,tile:[0x175869,0xad4d30,0x307f78],forms:['loft','pitch']},
 {wall:0xbb7147,trim:0x563832,tile:[0x73382e,0x425261,0x995032],forms:['works','loft']},
 {wall:0xe6ddc7,trim:0x35566a,tile:[0x395768,0x508588,0x486071],forms:['salt','pitch']},
 {wall:0xe0bc7a,trim:0x614530,tile:[0xd16a34,0x56915d,0x366853],forms:['pavilion','pitch']},
 {wall:0x928675,trim:0x373b40,tile:[0x543635,0x334350,0x893d32],forms:['fort','loft']},
 {wall:0xf2e5cd,trim:0x435879,tile:[0x3c818d,0x436599,0x6896a7],forms:['mirror','pitch']},
 {wall:0xe8cc91,trim:0x824034,tile:[0x9d3331,0xce6a31,0x298185],forms:['tent','pavilion']},
 {wall:0xc0afa3,trim:0x3b4149,tile:[0x45496b,0xb27634,0x407474],forms:['ribs','loft']}
];

// Lime wash, ochre, dark timbers. A neighbouring workshop may have a
// different trade and age without introducing another unrelated hue.
const renders=[
 [0xffecc3,0xd49763,0x9c5641,0x658c86],
 [0xd79d73,0xb06a43,0x765048,0x8d6d53],
 [0xeae4ce,0xb6c7c2,0x7b9092,0x9d765b],
 [0xffcf88,0xd58a58,0x986443,0x818650],
 [0xb49b7e,0x916558,0x655762,0x63727b],
 [0xf5e4c6,0xa9c7ca,0x5b7294,0xd1a580],
 [0xf8daa1,0xd6844b,0xad4d36,0x698881],
 [0xdbcdb7,0xb78965,0x70667c,0x758f8d]
];

// Read a street from the square towards the outer wall. Each side has a
// broad hall, a narrow raised house and a gap in the roof line. Values are
// relative bay width, wall height, use, roof form, render and tile colour.
// Primary and local use the regional styles, while inns and signal stations
// share building techniques along the shipping routes.
const west=[
 [[.86,12,'flats','local',1,1],[1.26,19,'cloth','primary',0,0],[.78,23,'flats','hip',3,1],[1.1,15,'work','local',0,0]],
 [[.97,26,'watch','turret',0,0],[.79,14,'flats','local',2,2],[1.27,20,'work','primary',1,1],[.97,26,'flats','hip',0,0]]
];
const east=[
 [[1.24,18,'gallery','hip',2,1],[.83,12,'flats','local',0,0],[1.09,17,'work','primary',0,2],[.84,21,'flats','primary',1,0]],
 [[.83,14,'flats','local',3,0],[1.21,24,'cloth','primary',0,1],[.92,27,'watch','turret',1,0],[1.04,12,'work','local',0,2]]
];

const plots=new WeakMap();
export function townLots(land){
 if(plots.has(land))return plots.get(land);
 const {r,port:id}=land,style=trades[id],R=rng('street'+id);
 const streets=[58,89,121].map((offset,row)=>{
  const z=r-offset,y=groundSample(land,0,z).height+1.61;
  return {row,z,y,homes:[]};
 });
 streets.push({row:3,z:r-149.8,y:ridgeFloor,homes:[]});
 function lot(row,x,offset,w,d,h,use,roof,paint,colour){
  const street=streets[row],z=street.z+offset;
  const form=roof==='primary'?style.forms[0]:roof==='local'?style.forms[1]:roof;
  const tile=style.tile[colour],render=renders[id][paint];
  const rise=form==='salt'||form==='mirror'||form==='fort'?1.4:
   form==='turret'?(x<0?12.1:9.2):form==='hip'?d*.38:
   form==='works'?d*.34:form==='tent'?w*.41:form==='ribs'?w*.42:
   form==='loft'?w*R(.29,.38):d*R(.34,.45);
  street.homes.push({id,row,x,y:street.y,z,w,d,h,form,tile,rise,use,render,
   tint:R(.92,1.05),lit:R(),door:row===0?0:(R()<.5?-1:1),shop:row===0});
 }

 // The sail loft needs a tall open bay. Its neighbour across the steps
 // sells provisions from a lower shaded counter, opening a view uphill.
 lot(0,-20,-.6,15.6,12.4,19.6,'loft','primary',1,0);
 lot(0,-96,-1.4,17.7,13.8,9.6,'kiln','pitch',2,1);
 lot(0,20,1.2,14.8,12.3,10.4,'supplies','local',0,2);
 lot(0,96,-.6,16.9,13.4,16.4,'inn','hip',3,1);
 for(const sign of [-1,1]){
  const order=(id===2||id===4||id===7)?-sign:sign;
  const street=order<0?west:east;
  for(const row of [1,2]){
   const start=row===1?27:31;
   const gaps=[R(3.8,5),R(4.4,5.8),R(3.7,5.3)];
   const unit=(109-start-gaps.reduce((a,b)=>a+b))/4;
   let edge=start;
   for(const [i,[size,h,use,form,paint,colour]] of street[row-1].entries()){
    const w=size*unit,D=use==='watch'?13.1:R(10.4,14.2);
    const shift=i%2?R(-3.6,-1.6):R(.4,2.2);
    lot(row,sign*(edge+w*.5),shift,w,D,h+R(-.65,.77),use,form,paint,colour);
    edge+=w+(gaps[i]||0);
   }
  }
  // Low cottages and one high workroom share the ridge. The gap between
  // each pair remains a garden, clear of both eaves and door approaches.
  for(const [i,x] of [19,52,84,120].entries()){
   const hall=i===(order<0?1:2);
   lot(3,sign*(x+R(-1.7,1.7)),R(-.47,.47),R(11.8,14.1),R(8.1,9.1),
    hall?22.3:R(9.1,14.5),hall?'work':'flats',hall||i===0?'primary':'local',hall?2:i%2,(i+id)%3);
  }
 }
 plots.set(land,streets);
 return streets;
}
