import { blend } from './forge.js';
import { FOLIO } from './inlay.js';
import { PAINTS } from '../game/hulls.js';
import { isWorkboat,workPaint } from '../game/workboat.js';

// Split between the yard's paint and the owner’s metalwork. A new release can change
// relief, base metal, sail trim, glass and edge light without touching the collision model.
const enamels=[
 null,
 [0x167681,0xc1feee,0xdefff2,0x2ebfae,FOLIO.storm],
 [0x722624,0xffa55b,0xf2c37e,0xcb3025,FOLIO.feather],
 [0x31205c,0xcdb8fb,0xf3d2f9,0x9260e2,FOLIO.solar],
 [0x774221,0xffc33d,0xffe489,0xed9a2d,FOLIO.sun],
 [0x176782,0x88f0fa,0xe8fafa,0x267992,FOLIO.wave],
 [0x311f52,0xffcf94,0xffe8ee,0xab46a1,FOLIO.wreath]
];
const finishPalette=[
 [0x1545a2,0x46a5ca,0xf3c765],[0x68311d,0xeca048,0xfaba32],
 [0x345579,0xf6e8c7,0xe9dbc6],[0x066253,0x1bba9b,0xfab677],
 [0x751e34,0xde3535,0xff986b],[0x121938,0x352766,0xdfb8a3]
];
const crests=[FOLIO.ginkgo,FOLIO.lily,FOLIO.wings,FOLIO.bouquet,FOLIO.storm,FOLIO.solar,FOLIO.wave,FOLIO.wreath];
export function millwork(v,base,layer=0){
 if(!v.keel||v.skin)return base;
 const color=finishPalette[v.keel.tone][layer];
 const strength=v.keel.source==='founder'?.33:v.keel.source==='legacy'?.13:1;
 return blend(base,color,strength*[.13,.247,.26][layer]);
}
export function regalia(v){
 if(isWorkboat(v))return {...workPaint(v),working:true,motif:0};
 const p=PAINTS[v.paint]||PAINTS[0],colors=enamels[v.skin];
 if(!colors)return {...p,hull:millwork(v,p.hull),trim:millwork(v,p.trim,1),accent:millwork(v,p.accent,2),
  flag:millwork(v,p.flag,1),motif:v.keel&&!['founder','legacy'].includes(v.keel.source)?crests[v.keel.yard]:0};
 const [tone,metal,edge,vane,motif]=colors;
 return {...p,hull:blend(p.hull,tone,.27),trim:blend(p.trim,vane,.39),canvas:blend(p.canvas,edge,.38),
  accent:blend(p.accent,metal,.811),stripe:blend(p.stripe,edge,.66),flag:blend(p.flag,vane,.69),motif};
}
export function liveryOf(v){
 const colors=enamels[v.skin];
 if(!colors)return null;
 const [dark,metal,edge,vane,motif]=colors;
 return {dark,metal,edge,vane,motif};
}
