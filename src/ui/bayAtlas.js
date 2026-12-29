import {baySites} from '../game/world/baySites.js';

// Little elevations from the log. One surveyed point per find, including
// the white lamp: the two columns are a sighting puzzle, not chart pins.
function engraving(ctx,key){
 const line=(x,y,...rest)=>{
  ctx.moveTo(x,y);
  for(let i=0;i<rest.length;i+=2)ctx.lineTo(rest[i],rest[i+1]);
 };
 const arc=(x,y,r,a=0,b=Math.PI*2)=>{
  ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
  ctx.arc(x,y,r,a,b);
 };
 switch(key){
  case 'white':case 'yellow':
   line(-8,8,8,8);line(-5,7,-3,-3,3,-3,5,7);line(-3,-3,-3,-7,3,-7,3,-3);
   if(key==='white')arc(0,-7,4,Math.PI,2*Math.PI);
   else line(-4,-7,-4,-11,4,-11,4,-7);
   line(-10,-5,-7,-5);line(7,-5,10,-5);break;
  case 'vane':
   line(-4,10,-2,1);line(2,1,4,10);line(-7,10,7,10);
   for(let i=0;i<6;i++){
    const x=Math.cos(i*Math.PI/3),y=Math.sin(i*Math.PI/3);
    line(0,-3,x*10,y*10-3,x*7-y*2,y*7+x*2-3);
   }
   break;
  case 'station':
   line(-12,6,12,6);line(-8,10,-8,-1,3,-1,3,5);line(-11,-2,-3,-8,5,-2);
   line(9,10,9,-9,13,-7,9,-5);break;
  case 'belfry':
   line(-9,-5,0,-12,9,-5,-9,-5);line(-8,10,-8,-4);line(8,10,8,-4);
   line(-4,4,-2,-1,2,-1,4,4,-4,4);line(0,4,0,6);break;
  case 'salt':
   line(-11,6,-11,-9,-2,3,-11,3);line(11,6,11,-9,2,3,11,3);
   line(-12,8,12,8);break;
  case 'nets':
   for(const x of [-10,0,10])line(x,-7,x,8);
   line(-10,-5,-5,0,0,-5,5,0,10,-5);arc(-5,5,1);arc(5,5,1);break;
  case 'veil':
   line(-10,9,-10,-9);line(10,9,10,-9);
   line(-10,-6,0,-3,10,-6,7,5,0,9,-7,5,-10,-6);line(0,-3,0,8);break;
  case 'wreck':
   line(-12,3,11,-2,7,5,-6,9,-12,3);line(1,0,-4,-11,5,-9,-2,-6);break;
  case 'blow':
   line(-12,8,-7,2,-2,4,3,1,9,3,12,8,-12,8);
   line(0,-3,1,-11);line(-3,-3,-6,-8,-9,-7);line(4,-3,7,-7,10,-5);break;
  case 'dome':
   arc(0,3,10,Math.PI,2*Math.PI);
   line(-11,4,11,4);line(-8,4,-8,9,8,9,8,4);line(0,2,8,-9);break;
  case 'arch':
   line(-11,7,-11,-8,-7,-8,-7,4);line(11,7,11,-8,7,-8,7,4);
   line(-7,-5,-2,3);line(7,-5,2,3);line(-12,6,-5,8,4,6,12,8);break;
 }
}

const shadow='#0a2732';
const labelSide={white:[1,-.47],yellow:[1,.47],vane:[0,1],belfry:[0,-1],
 salt:[-1,0],nets:[0,1],wreck:[-1,0],blow:[0,1],arch:[0,1]};
function stamp(ctx,p,k,done){
 const lamp=p.key==='white'||p.key==='yellow';
 const colour=p.key==='white'?'#fffbe4':p.key==='yellow'?'#ffce54':done?'#fbd79b':'#b1efe1';
 // Regional ink occupies less than the 351 m gap between the two lights.
 ctx.beginPath();
 if(k<.045){
  const r=Math.min(4.3,1.5+k*82);
  ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath();
  ctx.lineWidth=2.6;ctx.strokeStyle=shadow;ctx.stroke();
  ctx.fillStyle=colour;ctx.fill();
  if(!done&&r>=3){ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2)}
  return;
 }
 const size=Math.min(1.1,k*(lamp?9.6:16));
 ctx.scale(size,size);
 engraving(ctx,p.key);
 ctx.strokeStyle=shadow;ctx.lineWidth=6.1;ctx.stroke();
 ctx.strokeStyle=colour;ctx.lineWidth=2.5;ctx.stroke();
 if(done){
  ctx.beginPath();ctx.moveTo(5,9);ctx.lineTo(9,13);ctx.lineTo(16,4);
  ctx.lineWidth=6;ctx.strokeStyle=shadow;ctx.stroke();
  ctx.lineWidth=2.7;ctx.strokeStyle='#ffda8f';ctx.stroke();
 }
}

// Always paint after the cached coast. Never append to the ruler's port
// labels, read a ship position or project a rumour to lay out the names.
export function drawBaySites(ctx,at,c,k){
 const t=c?.tide;
 if(!Array.isArray(t?.sites)||!t.sites.length||!(k>0))return;
 const {width:w,height:h}=ctx.canvas;
 ctx.save();
 ctx.setLineDash([]);ctx.lineJoin='round';ctx.lineCap='round';
 ctx.font='bold 23px "Microsoft YaHei"';ctx.textBaseline='middle';
 for(const p of baySites){
  if(!t.sites.includes(p.key))continue;
  const [x,y]=at(p);
  if(x<0||y<0||x>w||y>h)continue;
  const done=Array.isArray(t.solved)&&t.solved.includes(p.key);
  ctx.save();ctx.translate(x,y);stamp(ctx,p,k,done);ctx.restore();
  if(k<.072)continue;
  // Fixed preferred quadrants keep the twin lamps apart. Never shift
  // a name to make room for something the player has not found yet.
  const [dx,dy]=labelSide[p.key]||[1,0],half=ctx.measureText(p.name).width/2;
  const u=x+dx*(half+24),v=y+dy*34;
  if(u-half<4||u+half>w-4||v<16||v>h-16)continue;
  ctx.textAlign='center';ctx.strokeStyle=shadow;ctx.lineWidth=6;
  ctx.strokeText(p.name,u,v);
  ctx.fillStyle=done?'#ffe2b1':'#c1efdf';ctx.fillText(p.name,u,v);
 }
 ctx.restore();
}
