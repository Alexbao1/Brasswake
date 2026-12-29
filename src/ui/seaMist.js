// Made at chart-open time. This ink texture is generated once; revealing a
// crossed channel does not allocate a texture per region or touch the GPU sea.
let clouds;
function makeClouds(){
 if(clouds)return clouds;
 const tex=clouds=document.createElement('canvas');
 const w=tex.width=506,h=tex.height=396,ctx=tex.getContext('2d'),img=ctx.createImageData(w,h);
 const noise=(x,y)=>{
  const m=Math.imul(x,374761393)+Math.imul(y,668265263);
  return ((Math.imul(m^(m>>>13),1274126177)>>>0)/4294967296);
 };
 const smooth=x=>x*x*(3-2*x);
 function field(x,y){
  const z=Math.floor(x),q=Math.floor(y),a=smooth(x-z),b=smooth(y-q);
  return (noise(z,q)*(1-a)+noise(z+1,q)*a)*(1-b)+(noise(z,q+1)*(1-a)+noise(z+1,q+1)*a)*b;
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const j=(x+y*w)*4;
  const u=x*.018,v=y*.026,roll=field(u,v);
  const grey=roll*.52+.29*field(u*2.6+roll,v*3.2)+.15*field(u*6,v*8+roll)+.04*noise(x,y);
  const band=(x+y)%6===0?1.8:0;
  img.data[j]=5+grey*25+band;img.data[j+1]=16+grey*48+band;img.data[j+2]=28+grey*47+band;
  img.data[j+3]=210;
 }
 ctx.putImageData(img,0,0);return tex;
}
// The atlas is a published sheet. A survey-shaped opening in the
// paper would reveal the track just as surely as a ship symbol.
export function paperMist(ctx){
 const {width:w,height:h}=ctx.canvas;
 ctx.save();
 ctx.fillStyle='#23878f8e';ctx.fillRect(0,0,w,h);
 ctx.drawImage(makeClouds(),0,0,w,h);ctx.restore();
}
