import {ico} from './kit.js';

// Square close-ups in poster-width units [center x, center y, side].
// Retain a piece of each captain's larger design at watch-list size. For
// example Remy needs the flag; Luis, who shares his face, needs the red sail.
const shoulders={
 lin:[.506,.493,.441],
 kestrel:[.419,.363,.451],
 ember:[.48,.397,.452],
 brann:[.54,.619,.476],
 aziz:[.313,.569,.426],
 zhu:[.455,.495,.49],
 shi:[.489,.519,.418],
 indigo:[.389,.563,.44],
 winter:[.531,.559,.457],
 sable:[.561,.414,.436],
 kiran:[.429,.578,.453],
 tide:[.519,.45,.439],
 yan:[.49,.302,.532],
 maeve:[.516,.33,.514],
 luis:[.445,.306,.45],
 sue:[.484,.33,.51],
 wu:[.478,.39,.586],
 mira:[.54,.399,.667],
 remy:[.506,.368,.718],
 fan:[.47,.35,.561]
};
export function artFrame(p,full=false){
 const cols=p.rare?3:4,col=p.portrait%cols;
 const sheet='officers-'+((p.rare?1:5)+Math.floor(p.portrait/cols));
 if(full)return {sheet,size:cols,rows:1,x:100*col/(cols-1),y:0};
 const [cx,cy,side]=shoulders[p.key]||[.5,.45,.8];
 return {sheet,size:cols/side,rows:2/side,
  x:100*(col+cx-side/2)/(cols-side),y:100*(cy-side/2)/(2-side)};
}
export function likenessOf(p,full=false){
 if(!p.key)return `<i class="marinerFace reliefFace">${ico('person',26)}</i>`;
 const {sheet,size,rows,x,y}=artFrame(p,full);
 return `<i class="${full?'marinerPoster':'marinerFace'}" role="img" aria-label="${p.name}${full?'全身像':'头像'}"><i style="background-image:url('assets/${sheet}.png');background-size:${size*100}% ${rows*100}%;background-position:${x}% ${y}%"></i></i>`;
}
