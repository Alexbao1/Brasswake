// Navigation and player-facing scale use overall hull length, independently
// of armament, market access or scarcity. Model packs provide the same units.
export const shipSize=s=>s.length<=55?'小型':s.length<80?'中型':'大型';

// Length sets the response time of the helm and the sail/engine controls.
// Beam separates a narrow courier and a full-bodied hauler of equal length.
// No discontinuity at a size label. Cargo affects forward and angular inertia
// separately so a full hold never slows the crew's wheel or canvas animation.
export function hullResponse(s){
 const l=s.length||70,b=s.beam||l*.18;
 return Math.min(1.56,Math.max(.66,.892+(l-64)*.011+(b-11.5)*.016));
}
export const responseHint=s=>hullResponse(s)<.817?'起步轻快，转弯灵活':hullResponse(s)>=1.085?'滑得远，提前回舵':s.turn<5?'转弯较慢，进港早减速':'收帆后还会滑一段';
