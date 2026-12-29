// The deck, launches and instruments can sample the surface before the sea
// renderer runs. Publish the accepted simulation interval first. A lookout
// report can interrupt advance() halfway through a fast frame.
export function voyageFrame(view,n,from,metres){
 view.hoistVoyage=n;
 const delta=Math.max(0,n.time-from);
 view.ocean.syncVoyage(n,n.time,delta,from,metres);
 return view.ocean.travel;
}

// Rebase only moving visual history. Dry land, distant lights, patrols,
// the depth atlas and chart marks stay fixed in geographic space.
export function moveWaterFrame(view,ships,x,z){
 if(!x&&!z)return;
 const translate=p=>{if(p){p.x+=x;p.z+=z}};
 translate(view.center);
 view.ocean.surface.shiftFrame(x,z);
 // Exhaust and airborne spray are already loose from the hull. Keep
 // their history attached to local water, not to a distant chart point.
 const fx=view.effects;
 if(fx)for(const group of [fx.queue,fx.sparks])if(group)for(const p of group)translate(p);
 for(const s of ships){
  fx?.exhaust?.shift?.(s,x,z);
  translate(s);translate(s.wake);
  for(const p of s.trail??[])translate(p);
 }
}
