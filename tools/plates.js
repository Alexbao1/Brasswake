import {pigments} from '../src/view/pigments.js';
import {painter} from '../src/view/portraits.js';
import {noiseTexture,craftMaterial} from '../src/view/forge.js';
import {vessel,HULLS,TYPES} from '../src/game/hulls.js';
window.enamel=pigments();
const studio=painter(craftMaterial(noiseTexture(),window.enamel),960);
window.types=TYPES.map(type=>HULLS[type]);
window.plate=(type,a=1.09,p=.24,scale=1,active=false)=>studio.draw(vessel(type,1),{level:0,a,p,scale,active});
