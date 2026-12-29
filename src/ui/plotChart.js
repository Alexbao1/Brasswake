import {plotCell} from '../game/paperLog.js';

// Numerals are always counts of the same 1/20-mile cell. When the sheet is
// reduced, print only the fifth, tenth, etc. line, not a different unit.
const strides=[1,2,5,10,20,50,100,200,500,1000,2000];
export function countGrid(ctx,canvas,{at,k},base,rulerOnly=false){
 const {width:w,height:h}=canvas,[x,y]=at(base);
 const unit=plotCell*k;
 const major=strides.find(q=>q*unit>=102)??strides.at(-1);
 const minor=strides.find(q=>!(major%q)&&q*unit>=11)??major;
 ctx.save();ctx.lineJoin='round';ctx.setLineDash([]);
 ctx.font='bold 25px "Microsoft YaHei"';ctx.textBaseline='middle';ctx.textAlign='center';
 for(const vertical of [true,false]){
  const edge=vertical?w:h,zero=vertical?x:y,step=minor*unit;
  const label=vertical?'#ffdf9e':'#a0f8e6';
  for(let j=Math.ceil(-zero/step);j<=(edge-zero)/step;j++){
   const pos=zero+j*step,index=j*minor,display=index%major===0;
   ctx.beginPath();
   ctx.lineWidth=!index?2.5:display?1.8:1;
   ctx.strokeStyle=!index?label+'a1':display?label+'66':'#c3e0db34';
   // Holding Shift on the atlas borrows only the log's two rulers.
   // A second full grid would fight the printed metre intervals.
   const tick=display?52:15;
   if(vertical){ctx.moveTo(pos,0);ctx.lineTo(pos,rulerOnly?tick:h)}
   else{ctx.moveTo(rulerOnly?w-(display?103:tick):0,pos);ctx.lineTo(w,pos)}
   ctx.stroke();
   if(!display)continue;
   if(vertical?(pos<54||pos>w-118):(pos<66||pos>h-33))continue;
   const s=!index?'0':(vertical?(index>0?'东':'西'):(index>0?'南':'北'))+Math.abs(index);
   const u=vertical?pos:w-54,v=vertical?30:pos;
   ctx.strokeStyle='#072431';ctx.lineWidth=7;
   ctx.strokeText(s,u,v);ctx.fillStyle=label;ctx.fillText(s,u,v);
  }
 }
 ctx.restore();
 return major;
}

export function pencilCross(ctx,x,y,ghost=false){
 ctx.save();ctx.strokeStyle=ghost?'#ffebb8':'#ffcf77';ctx.lineCap='round';
 ctx.setLineDash([]);ctx.beginPath();
 ctx.arc(x,y,12,0,Math.PI*2);ctx.moveTo(x-17,y+17);ctx.lineTo(x+17,y-17);
 ctx.lineWidth=7;const colour=ctx.strokeStyle;ctx.strokeStyle='#0a1e2d';ctx.stroke();
 ctx.lineWidth=3.5;ctx.strokeStyle=colour;ctx.stroke();ctx.restore();
}

// Both ruler legs follow the cursor, with no comparison to the receipt.
export function guideCross(ctx,canvas,at,p,put){
 const [x,y]=at(p);
 ctx.save();ctx.lineWidth=2.5;ctx.setLineDash([7,6]);
 ctx.strokeStyle='#ffdc92';ctx.beginPath();ctx.moveTo(x,48);ctx.lineTo(x,y);ctx.stroke();
 ctx.strokeStyle='#a1f3de';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(canvas.width-106,y);ctx.stroke();
 ctx.restore();
 if(put)pencilCross(ctx,x,y,true);
}
