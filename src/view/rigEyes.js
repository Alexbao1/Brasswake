// Surveyed sight lines, in units of hull length above the waterline deck
// and beam across. Each triplet encodes (forward, above deck, starboard).
// Kept stable across crew motion, load-outs and changes of mesh resolution.
const stations={
 swift:[.091,.189,.178,.338,.162,.108],
 freight:[.104,.146,-.182,.324,.163,0],
 kite:[.115,.139,-.398,.404,.167,-.113],
 bastion:[.175,.163,.165,.308,.152,0],
 heron:[.08,.124,.262,.351,.179,.27],
 clipper:[.188,.102,-.416,.439,.146,.191],
 crown:[.075,.175,-.305,.348,.168,0],
 manta:[.065,.168,.22,.296,.125,0],
 ark:[.051,.254,.15,.342,.236,0],
 dawn:[.043,.233,.33,.317,.188,.055],
 regent:[.16,.177,.314,.333,.17,.145],
 vigil:[.09,.151,-.155,.332,.158,0],
 osprey:[.043,.16,.14,.324,.167,0],
 hive:[.065,.293,.165,.314,.24,.055],
 lantern:[.065,.185,.115,.324,.17,0],
 gull:[.043,.068,.165,.306,.081,.022],
 cyclone:[.236,.205,.356,.336,.16,.148],
 roost:[.145,.192,.264,.314,.178,.016],
 winch:[.081,.195,.113,.342,.179,.099],
 dock:[.021,.11,0,.265,.101,0],
 dredge:[.105,.252,.091,.309,.147,.276],
 weaver:[.047,.167,0,.316,.168,0],
 tug:[.043,.213,.33,.402,.145,.055],
 diver:[.263,.328,.165,.424,.15,.055],
 organ:[.073,.316,-.353,.335,.17,.031],
 raft:[.065,.235,.046,.305,.221,0],
 mortar:[.061,.235,.047,.33,.144,0],
 layer:[.078,.202,0,.304,.144,0],
 lance:[.04,.153,.163,.324,.072,.288],
 furnace:[.035,.287,.087,.324,.293,0],
 prism:[.275,.175,.23,.32,.155,0],
 choir:[.085,.218,.201,.305,.205,0],
 gyro:[.081,.149,.204,.326,.148,0],
 mirror:[.148,.142,.302,.355,.168,.247],
 fog:[.043,.209,.077,.314,.21,0],
 clock:[.263,.228,.165,.326,.18,.33],
 garden:[.045,.319,.15,.295,.277,.092],
 revel:[.063,.193,.177,.314,.202,.025],
 forge:[.175,.218,.33,.314,.247,0],
 mint:[.128,.272,.272,.326,.193,.229],
 skiff:[.076,.255,.192,.314,.245,.055],
 abbey:[.127,.257,-.365,.392,.287,-.233],
 nautilus:[.219,.223,.165,.303,.22,0],
 ray:[.051,.17,.039,.301,.157,.11],
 auger:[.087,.134,.242,.301,.122,.069],
 crab:[.263,.228,.165,.306,.214,.055],
 leviathan:[.053,.224,0,.307,.184,.055],
 citadel:[.056,.229,.082,.33,.232,0],
};
// The merchantman's two yardarms and the cutter's jib use different
// stations from the steam variants. Keep below the lower yards at full trim.
const sailing={
 kite:[.087,.213,-.414,.404,.167,-.113],
 freight:[.17,.151,-.361,.374,.132,.223],
 winch:[.153,.133,.33,.342,.179,.099],
 swift:[.236,.137,.217,.326,.136,.148]
};
export function installEyes(model,hull){
 const {length:L,deck:H,beam:B}=hull;
 const [x,y,z,u,v,w]=(model.userData.sailOnly&&sailing[hull.frame])||stations[hull.frame]||stations.freight;
 model.userData.pilotEye=model.userData.helmSeat?.eye?.slice()??[x*L,H+y*L,z*B];
 model.userData.bowEye=[u*L,H+v*L,w*B];
}
