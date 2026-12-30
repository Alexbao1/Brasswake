import {guard} from './rays.js';

// Radius of the objective footprint at the out-of-focus mirror edge,
// in units of the apparent field radius. The stop is before the loupe.
export const footprint=.40;
export const fringe=.0037;

// Draw both sides through the overlap, allowing for the outer colour
// fringe and linear filtering. Never read a strip left by a previous view.
export function pupilSpan(size){
 return Math.min(size,Math.ceil(.5*size*(1+footprint*(1+fringe)/guard))+1);
}

export const pupilShader=/* glsl */`
// Fraction of a circular pupil covered by the silvered half. Integrate
// entrance area, not image samples: both objectives stay in focus.
float silverArea(float x){
 float s=x/${footprint};
 if(s<=-1.)return 0.;
 if(s>=1.)return 1.;
 return clamp(.5+(asin(s)+s*sqrt(max(0.,1.-s*s)))*.31830988618,0.,1.);
}
`;
