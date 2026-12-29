import {SLIPWAY} from './slipway.js';
import {PI,lerp,clamp} from '../math.js';

// Dimensions in metres. Only the ship in a cradle may fit between these centres.
// Default beam when stowed 32.89 m, fully spread 48.07 m. The submerged crosshead
// stays below the keel. One definition for physics, gun crews and the yard.
export const WHEEL={radius:.202,centre:.254,flange:1.113};
export const CRADLE=Object.freeze({beam:.56,center:.435,stroke:.33});
export function opening(s,deployment){
 const {center,stroke,beam}=CRADLE;
 return s.beam*(2*(center+deployment*stroke)-beam);
}
export function span(s,deployment=0){
 if(s.frame==='dock')return opening(s,deployment)+2*CRADLE.beam*s.beam;
 if(s.frame==='gyro')return 2*s.length*WHEEL.radius*WHEEL.flange;
 if(s.frame==='gull')return s.beam*1.67;
 if(s.frame==='skiff')return s.beam*(1.29+deployment*.364);
 return s.beam;
}

// Continuous hull lines in a local keel frame. A socket is drilled at the actual
// height of a port in this shell, even when the whole buoy moves sideways.
const cuts={
 furnace:{free:1.591,rise:[.043,.062],rake:[.103,.123],ends:[.121,.047],full:[3.371,3.206],round:.206,sites:[-.313,.319],sill:2.079,lip:.118},
 mint:{free:2.068,rise:[.065,.079],rake:[.081,.117],ends:[.328,.039],full:[4.966,4.214],round:.107,sites:[-.353,-.254,-.151,.15,.244,.333],lip:.126},
 forge:{free:2.094,rise:[.119,.116],rake:[.116,.142],ends:[.351,.056],full:[4.174,3.649],round:.103,sites:[-.333,.32],lip:.147},
 ark:{free:1.82,rise:[.061,.099],rake:[.089,.121],ends:[.364,.041],full:[4.61,3.899],round:.146,sites:[-.301,.29],lip:.123},
 skiff:{free:1.926,rise:[.062,.093],rake:[.113,.1],ends:[.194,.078],full:[4.133,4.912],round:.196,sites:[-.341,-.25,-.161,-.072,.302,.388],lip:.113},
 abbey:{free:1.821,rise:[.062,.143],rake:[.147,.161],ends:[.216,.019],full:[4.864,3.826],round:.264,sites:[-.302,.289],lip:.161},
 mirror:{free:1.316,rise:[.069,.099],rake:[.126,.164],ends:[.268,.034],full:[4.352,3.522],round:.188,sites:[-.319,.247],lip:.111},
 citadel:{free:2.122,rise:[.096,.119],rake:[.069,.112],ends:[.513,.061],full:[5.532,4.262],round:.144,sites:[-.308,-.123,-.041,.041,.123,.308],space:2.55,stagger:.007,lip:.118,sill:2.25},
 prism:{free:1.341,rise:[.083,.092],rake:[.116,.174],ends:[.286,.014],full:[4.076,3.579],round:.183,sites:[-.248,.215],lip:.209},
 clock:{free:1.981,rise:[.091,.114],rake:[.076,.162],ends:[.366,.021],full:[4.33,3.784],round:.212,sites:[-.262,-.159,-.048,.094,.221],lip:.206,space:2.393,stagger:.026},
 gyro:{free:1.174,rise:[.031,.033],rake:[.073,.081],ends:[.197,.191],full:[5.459,5.431],round:.196,sites:[-.279,.288],lip:.104},
 fog:{free:1.057,rise:[.069,.123],rake:[.107,.171],ends:[.311,.027],full:[3.793,3.298],round:.212,sites:[-.226,-.12,.012,.154,.277],lip:.096},
 manta:{free:.321,rise:[.046,.002],rake:[.036,.022],ends:[.617,.417],full:[4.02,5.33],round:.182,sites:[-.242,.124],lip:.117,sill:1.761},
 lance:{free:1.218,rise:[.071,.006],rake:[.043,.114],ends:[.432,.061],full:[4.54,3.106],round:.194,sites:[-.251,.247],lip:.151},
 bastion:{free:1.097,rise:[.041,.001],rake:[.087,.006],ends:[.499,.027],full:[4.166,3.722],round:.073,sites:[-.258,.145],lip:.114},
 auger:{free:1.426,rise:[.066,.011],rake:[.037,.015],ends:[.517,.734],full:[4.494,6.167],round:.15,sites:[-.304,.119],lip:.122},
 weaver:{free:1.171,rise:[.051,.089],rake:[.084,.179],ends:[.639,.022],full:[4.723,3.411],round:.221,sites:[-.22,-.111,.028,.154,.274],lip:.131},
 cyclone:{free:1.633,rise:[.047,.092],rake:[.055,.163],ends:[.414,.026],full:[4.012,3.676],round:.201,sites:[-.245,.274],lip:.162},
 organ:{free:1.613,rise:[.068,.098],rake:[.059,.139],ends:[.296,.023],full:[4.423,3.843],round:.27,sites:[-.244,.233],lip:.133},
 mortar:{free:1.879,rise:[.081,.055],rake:[.071,.122],ends:[.434,.127],full:[4.315,4.531],round:.164,sites:[-.296,.284],lip:.151},
 layer:{free:1.041,rise:[.016,.039],rake:[.032,.122],ends:[.639,.041],full:[5.31,3.719],round:.171,sites:[-.302,-.139,.105,.247],lip:.184},
 raft:{free:1.767,rise:[.061,.119],rake:[.114,.158],ends:[.249,.029],full:[3.84,3.971],round:.211,sites:[-.254,-.131,.029,.141,.259],lip:.144},
 osprey:{free:1.621,rise:[.036,.061],rake:[.045,.115],ends:[.611,.096],full:[4.88,4.238],round:.217,sites:[-.254,-.126,.042,.161,.264],lip:.146},
 gull:  {free:1.048,rise:[.041,.047],rake:[.056,.109],ends:[.492,.261],full:[4.97,5.17],round:.164,sites:[-.291,.274],lip:.136},
 lantern:{free:1.342,rise:[.068,.103],rake:[.116,.139],ends:[.234,.021],full:[3.98,3.262],round:.206,sites:[-.246,-.139,.133,.227],lip:.127},
 roost:{free:2.421,rise:[.047,.124],rake:[.039,.112],ends:[.629,.039],full:[4.31,3.71],round:.081,sites:[-.307,.227],lip:.118},
 // offset above freeboard, rise at ends, rake, end radii, fullness, roundness,
 // normalized station(s), optional upper tumblehome and flare.
 winch: {free:1.33,rise:[.083,.127],rake:[.069,.151],ends:[.351,.017],full:[4.16,3.27],round:.179,sites:[-.291,-.197,.129,.226],lip:.044},
 dock:  {free:1.94,rise:[.042,.079],rake:[.048,.092],ends:[.663,.186],full:[6.97,4.51],round:.108,sites:[-.296,-.177,.131,.257],lip:.196},
 dredge:{free:1.31,rise:[.027,.039],rake:[.061,.048],ends:[.697,.742],full:[6.51,4.44],round:.163,sites:[-.282,-.118,.017,.152],lip:.082},
 tug:   {free:1.63,rise:[.031,.073],rake:[.023,.083],ends:[.592,.109],full:[4.47,3.46],round:.252,sites:[-.349,-.182,.133,.26],lip:.082}
};
export const designed=key=>Object.hasOwn(cuts,key);
export function loft(s){
 const {frame:key,length:L}=s,c=cuts[key];
 if(!c)throw new Error('未定义型线 '+key);
 const {rise,rake,ends,full,round,sites,lip=.094,free}=c;
 const pontoon=key==='skiff',split=pontoon||key==='dock'||key==='gull',B=s.beam*(pontoon?SLIPWAY.beam:key==='gull'?.397:split?CRADLE.beam:1);
 const base=split?s.beam*(pontoon?SLIPWAY.offset:key==='gull'?.6365:CRADLE.center):0,extension=key==='dock'?s.beam*CRADLE.stroke:pontoon?s.beam*SLIPWAY.stroke:0;
 const H=s.deck+free,spacing=c.space||2.31,draft=B*.287;
 const sheer=x=>H+L*rise[x<0?0:1]*Math.pow(Math.min(1,Math.abs(2*x)),x<0?4.194:4.112);
 const beam=x=>{
  const f=x<0?0:1,dist=clamp(Math.abs(2*x));
  return B*.5*(1-(1-ends[f])*dist**full[f]);
 };
 const section=(x,f,t,q=0)=>{
  const i=x<0?0:1;
  const a=clamp((Math.abs(x)-.322)/.178)**2.07;
  const nose=i?a:0;
  const u=x+rake[i]*a*(i?1:-1)*(t**3*.742+t*.607-.76);
  const dist=beam(x)*(1-round*(1-t)**3+.073*Math.sin(PI*(t+.124))+(lip+.247*nose)*t**5);
  return [u*L,lerp(-.632,sheer(x),t),f*(q+(split?Math.min(dist,B*.5):dist))];
 };
 const rim=(x,f,q=0)=>section(x,f,1,q);
 const skin=(x,f,y,q=0)=>section(x,f,clamp((y+.632)/(sheer(x)+.632)),q);
 const deck=(x,f=0,q=0)=>{
  const p=rim(x,1);
  return [p[0],p[1]+.072+q+L*.0034*(1-f*f),f*p[2]];
 };
 // Permit per-row spacing for a broadside without exposing any render-only offset.
 const port=(row,i,reach)=>{
  const count=s.guns/s.rows;
  const x=(sites.length===2?lerp(sites[0],sites[1],i/(count-1||1)):sites[i])+(row%2)*(c.stagger||0);
  const station=sheer(x)-(c.sill||1.913)-row*spacing,p=skin(x,1,station);
  const side=p[2]+.29+L*.0038,barrel=reach*(c.bore||.837);
  return {x:p[0],station:x,y:station,row,base,extension,barrel,side,lateral:base+side+barrel};
 };
 return {L,B,H,A:L/74,split,base,extension,spacing,draft,beam,section,deck,skin,rim,sheer,port,cut:c};
}
