// Use the same ship bounds for avoiding a hull and placing her own pennant.
// The label's 7 px pointer and 9 px exclusion zone must clear that box.
export function shipFootprint(center,bow){
 const {x,y}=center,dx=Math.abs(x-bow.x)+15,dy=Math.abs(y-bow.y)+15;
 const box={left:x-dx,right:x+dx,top:y-dy,bottom:y+dy};
 return {x,y,dy,box,above:box.top-19,below:box.bottom+19};
}

// Coordinates are in the unscaled HUD frame. Keep the pointer on the true
// world contact, even if the text plate has to slide in from a screen edge.
export function contactLayout(pin,width,height,blocked){
 const {x,above,below,w,h}=pin;
 if(w<1||h<1||w+24>width)return null;
 const left=Math.round(Math.max(12,Math.min(width-w-12,x-w/2)));
 const tip=Math.round(x-left);
 if(tip<14||tip>w-14)return null;
 for(const flipped of [false,true]){
  const top=Math.round(flipped?below:above-h);
  const box={left,right:left+w,top:top-(flipped?7:0),bottom:top+h+(flipped?0:7)};
  if(box.top<10||box.bottom>height-10)continue;
  if(blocked.some(b=>box.left<b.right+9&&box.right>b.left-9&&box.top<b.bottom+9&&box.bottom>b.top-9))continue;
  return {left,top,tip,flipped,box};
 }
 // This item is still present on the chart and can be interacted with by
 // sailing up to it. Removing its plate here protects the helm and the log.
 return null;
}
