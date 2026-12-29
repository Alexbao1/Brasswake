import { PAINTS } from './hulls.js';

// The working finish belongs to the original hull. A refit changes her
// machinery, not her identity. A collector's skin intentionally overrides it.
export const isWorkboat=v=>v?.drivetrain==='sail'&&!v.skin&&['kite','freight','winch','swift'].includes(v.type);

const colors=[
 ['靛青舷边',0x3f6266,0x61422f,0xd6c4a1],
 ['砖红舷边',0x844535,0x5c4030,0xceb78e],
 ['白帆蓝边',0x3e5568,0x71543f,0xe0d7bf],
 ['松绿舷边',0x465f50,0x604839,0xd4c19e],
 ['褪红舷边',0x864d4c,0x664635,0xcfb498],
 ['炭灰橙旗',0x3e4141,0x503c30,0xd3bd95]
].map(([name,trim,hull,canvas],i)=>({...PAINTS[i],name,hull,trim,canvas,stripe:0xa47c50,accent:0x795a3a}));
export const workPaint=v=>(isWorkboat(v)?colors[v.paint]:PAINTS[v.paint])||PAINTS[0];
