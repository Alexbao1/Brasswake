import {horizontal} from '../game/almanac.js';

// A paper finder beside the instrument, with no marks in the 3-D sky.
// Project on the tangent plane of the sight. Right is increasing bearing,
// just as when looking out over the bow. The pointer and sight use the
// same seven original catalogue entries the star material received.
export function dipperChart(sky,stars){
 const north=sky.star,a=north.altitude;
 const points=stars.map(([ra,dec,mag])=>{
  const p=horizontal(sky.lat,sky.sidereal,ra,dec);
  const edge=p.bearing-north.bearing;
  const left=Math.sin(edge)*Math.cos(p.altitude);
  const toward=Math.cos(edge)*Math.cos(p.altitude);
  const up=Math.sin(p.altitude);
  const perspective=up*Math.sin(a)+toward*Math.cos(a);
  return {x:left/perspective,y:(toward*Math.sin(a)-up*Math.cos(a))/perspective,mag};
 });
 const box=key=>[Math.min(...points.map(p=>p[key])),Math.max(...points.map(p=>p[key]))];
 const [l,r]=box('x'),[t,b]=box('y');
 const scale=Math.min(206/(r-l),89/(b-t));
 const at=points.map(({x,y,mag})=>({x:+(140+(x-(l+r)*.5)*scale).toFixed(2),y:+(60+(y-(b+t)*.5)*scale).toFixed(2),mag}));
 const track=[0,1,2,3,4,5,6,3].map(i=>at[i].x+','+at[i].y).join(' ');
 const p=at[0],toLeft=p.x>140;
 return `<svg viewBox="0 0 280 120" aria-label="小熊座，弯柄末端是北辰" role="img">
  <path d="M8 24V7h17M255 7h17v17M8 96v17h17M255 113h17V96" stroke="#d6bb80" fill="none" opacity=".6"/>
  <polyline points="${track}" fill="none" stroke="#89c6bf" stroke-dasharray="3 3" stroke-width="1.1"/>
  ${at.map(t=>`<circle cx="${t.x}" cy="${t.y}" r="${(4.9-.56*t.mag).toFixed(2)}" fill="#ffe9ae"/>`).join('')}
  <circle cx="${p.x}" cy="${p.y}" r="7.6" fill="none" stroke="#f1cd80"/>
  <text x="${p.x+(toLeft?12:-12)}" y="${p.y+4}" text-anchor="${toLeft?'start':'end'}" font-size="12" fill="#f1cd80">北辰</text>
 </svg>`;
}
export function watchCard(v,q){
 const host=document.getElementById('northCard');
 if(!host)return;
 const bear=v.view.ocean?.stars?.geometry.userData.bear;
 const show=q.kind==='star'&&q.inspect&&bear?.length===7;
 host.closest('.glassBoard').classList.toggle('findingNorth',!!show);
 if(!show||q.cardAt!=null&&Math.abs(q.cardAt-v.n.time)<2)return;
 q.cardAt=v.n.time;
 host.innerHTML=dipperChart(q.line.sky,bear);
}
