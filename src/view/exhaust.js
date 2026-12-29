import {Vector3} from 'three';
import {clamp,lerp} from '../math.js';

// Emissions are separated from the stack after release. Historical positions
// and velocities are in the world frame, including while the ship turns.
// Seventeen intervals put a hard bound on both work and memory per stack.
const PERIOD=.134,LIFE=PERIOD*17;
const point=new Vector3();
const tint=[0,0,0];

function createStack(index){
 return {index,age:0,next:0,step:0,count:0,slots:Array.from({length:18},()=>({}))};
}
function emit(stack,born,x,y,z,dx,dz,sa,ca,power,size){
 const puff=stack.slots[stack.next];
 puff.born=born;puff.x=x;puff.y=y;puff.z=z;puff.dx=dx;puff.dz=dz;
 puff.sa=sa;puff.ca=ca;puff.power=power;puff.size=size;
 puff.phase=stack.index*1.89+born*4.37;
 stack.next=(stack.next+1)%stack.slots.length;
 stack.count=Math.min(stack.count+1,stack.slots.length);
}
function draw(stack,mist,coarse){
 const {count,slots,next,age:clock}=stack;
 // Far ships draw every other wisp. Keep sampling the same history so a
 // camera move never restarts a plume.
 for(let k=count;k>0;k--){
  const i=(next-k+slots.length)%slots.length;
  if(coarse&&(i&1)&&k>1)continue;
  const p=slots[i],age=clock-p.born,u=age/LIFE;
  if(u>=1)continue;
  const a=p.phase+5.7*u,sqrt=Math.sqrt(u);
  const spread=p.size*(.72+6.34*sqrt)*(1+.089*Math.sin(7*a+clock*.613));
  const drift=age*(.63+.37*u),eddy=p.size*u*(.54*Math.sin(a+clock*.79)+.32*Math.cos(a*1.17));
  const x=p.x+p.dx*drift-p.sa*eddy,z=p.z+p.dz*drift+p.ca*eddy;
  const y=p.y+p.size*(u*6.14+sqrt*3.47+Math.cos(a*.61)*u*.48);
  const f=1-u;
  tint[0]=.261+.357*u-.102*p.power;
  tint[1]=.203+.379*u-.102*p.power;
  tint[2]=.167+.358*u-.097*p.power;
  const shear=clamp(Math.hypot(p.dx,p.dz)*.078);
  mist.put(x,y,z,spread,spread*(.93-.28*shear*u),a+clock*.312,0,tint,
   p.power*f*(.91-.39*u)*(1-.24*shear*u)*(coarse?1.31:1));
 }
}

export class Exhaust{
 constructor(){this.history=new WeakMap()}
 clear(ship){this.history.delete(ship)}
 shift(ship,x,z){
  const stacks=this.history.get(ship);
  if(!stacks)return;
  for(const stack of stacks){
   stack.x+=x;stack.z+=z;
   for(const p of stack.slots)if(p.born!=null){p.x+=x;p.z+=z}
  }
 }
 update(ship,dt,windX,windZ,mist,coarse=false,harbor=false){
  const {v,model,h,length:L,speed=0,runningRig}=ship;
  const {smokestacks}=model.userData;
  const forced=v.effect>0||v.active>0;
  if(model.userData.sailOnly||!smokestacks?.length||v.disabled||!model.visible||model.position.y<-9||
    (v.device??v.type)==='vigil'&&forced){this.clear(ship);return}
  let stacks=this.history.get(ship);
  if(!stacks||stacks.length!==smokestacks.length){
   stacks=smokestacks.map((p,i)=>createStack(i+(v.id%11||0)*.173));this.history.set(ship,stacks);
  }
  const ca=Math.cos(h),sa=Math.sin(h);
  const load=runningRig?.load??clamp(Math.abs(speed)/(ship.s?.speed||12));
  const size=(L*.017+.33)*(.79+.21*load)*(forced?1.212:1);
  const power=clamp(((harbor||v.moored) ? .21 : .353)+load*.533+(forced?.153:0));
  // Funnel rake and entrainment prevent an abrupt ahead plume when the
  // engine rings stop. A following wind can stand the smoke almost upright.
  const fore=Math.min(-.153,(ca*windX+sa*windZ)*.648-.71-load*1.23);
  const cross=(ca*windZ-sa*windX)*.671;
  const dx=ca*fore-sa*cross,dz=sa*fore+ca*cross;
  const elapsed=Math.max(0,dt);
  for(let i=0;i<smokestacks.length;i++){
   const stack=stacks[i],start=stack.age;
   const {x,y,z}=point.fromArray(smokestacks[i]).applyQuaternion(model.quaternion).add(model.position);
   const now=stack.age=start+elapsed;
   const expected=Math.max(1.55,(Math.abs(speed)+3)*elapsed*2.3);
   const jumped=stack.x!=null&&((x-stack.x)**2+(z-stack.z)**2>Math.min(L*.23,expected)**2||
      Math.abs(y-stack.y)>L*.123||elapsed>.63);
   if(!stack.count||jumped){
    // A map relocation or 256x travel spans hundreds of metres per frame.
    // Prime only a short, nearby column. Never draw a bridge across the sea.
    stack.count=stack.next=0;
    const offset=(now+stack.index*PERIOD)%PERIOD;
    const count=jumped?6:9;
    for(let j=count-1;j>=0;j--){
     const age=j*PERIOD+offset;
     emit(stack,now-age,x-ca*speed*age,y,z-sa*speed*age,dx,dz,sa,ca,power,size);
    }
    stack.step=now+PERIOD-offset;
   }else if(elapsed>0){
    for(;stack.step<=now;stack.step+=PERIOD){
     const f=clamp((stack.step-start)/elapsed);
     emit(stack,stack.step,lerp(stack.x,x,f),lerp(stack.y,y,f),lerp(stack.z,z,f),dx,dz,sa,ca,power,size);
    }
   }
   stack.x=x;stack.y=y;stack.z=z;
   draw(stack,mist,coarse);
  }
 }
}
