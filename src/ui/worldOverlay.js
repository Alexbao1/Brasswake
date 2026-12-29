// Both water charts share the actual rendered camera, including lens changes
// and camera roll. Clip before the perspective divide: a point behind the
// eye has negative w, so its projected bearing would otherwise be reversed.
import {Matrix4} from 'three';

const sides=[p=>p.z+p.w,p=>p.w-p.z,p=>p.x+p.w,p=>p.w-p.x,p=>p.y+p.w,p=>p.w-p.y,p=>p.clear];
function cut(a,b,u,v){
 const t=u/(u-v);
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,w:a.w+(b.w-a.w)*t,
  clear:a.clear+(b.clear-a.clear)*t};
}
function polygon(path,planes){
 for(let i=0;planes&&i<sides.length;i++){
  if(!(planes&(1<<i)))continue;
  const side=sides[i],out=[];
  let a=path.at(-1),u=side(a);
  for(const b of path){
   const v=side(b);
   if((u<0)!==(v<0))out.push(cut(a,b,u,v));
   if(v>=0)out.push(b);
   a=b;u=v;
  }
  if(out.length<3)return [];
  path=out;
 }
 return path;
}
// Clip each real edge separately. The cut across a polygon is a fill
// boundary, never an extra gun-range line or a course to the next leg.
function edge(g,a,b,W,H,connected){
 const planes=a.mask|b.mask;
 if(a.mask&b.mask)return false;
 for(let i=0;planes&&i<sides.length;i++){
  if(!(planes&(1<<i)))continue;
  const side=sides[i],u=side(a),v=side(b);
  if(u<0&&v<0)return false;
  if(u<0)a=cut(a,b,u,v);
  else if(v<0)b=cut(a,b,u,v);
 }
 if(!connected)g.moveTo(W*(1+a.x/a.w),H*(1-a.y/a.w));
 g.lineTo(W*(1+b.x/b.w),H*(1-b.y/b.w));
 return b.mask===0;
}

export function waterLayer(camera,width,height,y=1,clearance=0){
 if(!camera?.projectionMatrix||!camera.matrixWorldInverse)return null;
 const m=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
 const W=width/2,H=height/2;
 function clip({x,z},h=y){
  const p={x:m[0]*x+m[4]*h+m[8]*z+m[12],y:m[1]*x+m[5]*h+m[9]*z+m[13],
   z:m[2]*x+m[6]*h+m[10]*z+m[14],w:m[3]*x+m[7]*h+m[11]*z+m[15]};
  p.clear=p.w-clearance;
  p.mask=(p.z < -p.w?1:0)|(p.z>p.w?2:0)|(p.x < -p.w?4:0)|(p.x>p.w?8:0)|(p.y < -p.w?16:0)|(p.y>p.w?32:0)|(p.clear<0?64:0);
  return p;
 }
 function point(p,h=y){
  const q=clip(p,h);
  return q.mask?null:{x:W*(1+q.x/q.w),y:H*(1-q.y/q.w)};
 }
 function bearing(p,h=y){
  const q=clip(p,h);
  // Behind the camera use the same left/right axis and the lower rim.
  return {dx:W*q.x,dy:H*(q.w<=0?Math.max(-q.w,-q.y): -q.y)};
 }
 function draw(g,points,stroke,line=1.6,fill='',dash=[],ink=false){
  if(points.length<2)return;
  let planes=0,common=127;
  const path=points.map(p=>{
   const q=clip(p);planes|=q.mask;common&=q.mask;return q;
  });
  if(common)return;
  if(fill){
   const shape=polygon(path,planes);
   if(shape.length>=3){
    g.beginPath();
    for(let i=0;i<shape.length;i++){
     const p=shape[i],x=W*(1+p.x/p.w),z=H*(1-p.y/p.w);
     if(i)g.lineTo(x,z);else g.moveTo(x,z);
    }
    g.closePath();g.fillStyle=fill;g.fill();
   }
  }
  if(!stroke)return;
  g.beginPath();let connected=false;
  for(let i=1;i<path.length;i++)connected=edge(g,path[i-1],path[i],W,H,connected);
  if(fill)edge(g,path.at(-1),path[0],W,H,connected);
  g.setLineDash(dash);
  if(ink){g.strokeStyle='#041725a3';g.lineWidth=line+2.2;g.stroke()}
  g.strokeStyle=stroke;g.lineWidth=line;g.stroke();g.setLineDash([]);
 }
 return {draw,point,bearing};
}

// Local course corrections are hints, not long ribbons across the screen.
// An off-screen or hidden end cannot supply a direction for a wingman.
export function localGuide(g,a,b,limit,min=0){
 if(!a||!b)return;
 const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y);
 if(d<=min)return;
 const f=Math.min(1,limit/d);
 g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.x+f*x,a.y+f*y);g.stroke();
}
