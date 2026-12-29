import {waterSpeed} from './world.js';
import {beginCharge} from './battleTactics.js';

// Every boat starts in motion. The interceptor has a single, ordinary
// ramming order. Its captain must still see the ferry, turn, and catch it.
export function bellOpening(w){
 const [carrier,cargo,escort,ram,gunner,scout]=w.ships;
 w.bell={cargo:cargo.id,interceptor:ram.id,nets:0};
 w.gate={x:310,z:-66,r:152};
 function place(u,x,z,h,fraction=1){
  const speed=waterSpeed(w,u,h)*fraction;
  Object.assign(u,{x,z,h,holdHeading:h,speed,vx:Math.cos(h)*speed,vz:Math.sin(h)*speed,
   trail:[{x,z,h,d:0}],guide:0,slot:0,focus:0,protected:false,auto:!!u.team,autoOrders:u!==carrier,path:[]});
 }
 place(carrier,-220,54,0,.8);
 carrier.fireAtWill=false;carrier.focus=ram.id;
 place(cargo,-318,-66,0);
 cargo.protected=true;cargo.path=[{x:w.gate.x+240,z:w.gate.z}];
 place(escort,-396,152,0,.64);
 place(ram,-184,-251,1.42);
 beginCharge(w,ram,cargo);
 // The chase ship comes up astern; the picket guards the far side.
 // Neither spawns on the ferry's course to force a second collision.
 place(gunner,-612,391,-.4,.7);
 place(scout,625,502,-2.48,.73);
}
