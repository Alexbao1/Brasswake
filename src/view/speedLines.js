import {smooth} from '../math.js';

// Optical flow of stationary spray relative to a moving eye. No camera
// deltas: orbiting a stationary vessel cannot produce a speed cue.
export function drawSpeedLines(ctx,view,lead,width,height,enabled){
 const track=view.ocean?.travel;
 if(!enabled||!track?.owner||!track.delta||lead?.anchored||!width||!height)return 0;
 const speed=Math.abs(lead?.speed||0),gain=smooth((speed-7.4)/6.8);
 if(!gain)return 0;
 const vx=lead.vx??lead.speed*Math.cos(lead.h),vz=lead.vz??lead.speed*Math.sin(lead.h);
 const length=Math.hypot(vx,vz);
 if(!(length>.5))return 0;
 const m=view.camera.matrixWorldInverse.elements;
 const right=(vx*m[0]+vz*m[8])/length,up=(vx*m[1]+vz*m[9])/length;
 const ahead=-(vx*m[2]+vz*m[10])/length;
 const focal=view.camera.projectionMatrix.elements[5]*height*.5;
 const count=view.quality===0?10:18,phase=track.distance/16;
 const strength=gain*(1-.55*track.blur)*(1-smooth(((track.span||0)-2.4)/5.6));
 if(strength<=.001)return 0;
 ctx.save();
 ctx.strokeStyle='#dcf5ff';ctx.lineCap='round';
 let drawn=0;
 for(let i=0;i<count;i++){
  const age=(phase+i*.618034)%1;
  const a=(i+.36)*2.39996,c=Math.cos(a),s=Math.sin(a);
  const radius=(.37+.069*((i*.414)%1))/Math.max(Math.abs(c),Math.abs(s));
  const x=width*radius*c,y=height*radius*s;
  const dx=x*ahead-focal*right,dy=y*ahead+focal*up;
  const mag=Math.hypot(dx,dy);
  if(mag<1)continue;
  const extent=Math.min(width,height)*(.032+.039*strength);
  const offset=(age-.54)*extent*1.78/mag;
  const streak=extent*(.24+.38*((i*.732)%1))/mag;
  ctx.globalAlpha=strength*(.10+.11*(i%3)/2)*4*age*(1-age);
  ctx.lineWidth=.73+.47*(i%2);
  ctx.beginPath();ctx.moveTo(width*.5+x+dx*offset,height*.5+y+dy*offset);
  ctx.lineTo(width*.5+x+dx*(offset+streak),height*.5+y+dy*(offset+streak));ctx.stroke();
  drawn++;
 }
 ctx.restore();
 return drawn;
}
