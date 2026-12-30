export const navy='#173e50',blue='#176887',rust='#a14029',ivory='#fbf3df',brass='#a7824c';
export const serif='"Georgia","STZhongsong","Noto Serif SC","SimSun",serif';
export const sans='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
export const tau=Math.PI*2;
export function line(c,x,y,u,v,colour,width=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=colour;c.lineWidth=width;c.stroke();
}
export function shape(c,points,fill,stroke,width=1){
 c.beginPath();
 points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.closePath();paint(c,fill,stroke,width);
}
export function paint(c,fill,stroke,width=1){
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function box(c,x,y,w,h,fill,stroke,r=5,width=1){
 c.beginPath();c.roundRect(x,y,w,h,r);paint(c,fill,stroke,width);
}
export function dot(c,x,y,r,fill,stroke,width=1){
 c.beginPath();c.arc(x,y,r,0,tau);paint(c,fill,stroke,width);
}
export function label(c,text,x,y,size,colour=navy,align='center',halo=0,weight=600,font=serif){
 c.font=weight+' '+size+'px '+font;
 c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
 if(halo){c.strokeStyle='#f9f3e4ef';c.lineWidth=halo;c.strokeText(text,x,y)}
 c.fillStyle=colour;c.fillText(text,x,y);
}
export function wash(c,x,y,u,v,colours){
 const g=c.createLinearGradient(x,y,u,v);
 colours.forEach((colour,i)=>g.addColorStop(i/(colours.length-1),colour));
 return g;
}
// Isolated from the simulation's generators. The same headland retains
// its printed hatch marks when a different part of the map comes into view.
export function sequence(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
