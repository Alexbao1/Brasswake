// Run once on a local HYG v4.1 CSV. Offline builds only use the resulting
// independent, attributed catalogue. A second checkout needs no network.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const source=await readFile(process.argv[2]||'.npm-cache/hygdata_v41.csv');
const hash=createHash('sha256').update(source).digest('hex');
if(hash!=='d9f69fd86bbf90a4e4d52b4c5c53eacfa6dfc0bfdef85bfd94f095e0bebe4ebd')throw Error('Expected the original HYG v4.1 CSV');
const stars=[];
let polaris;
const bear=new Map();
for(const line of source.toString('utf8').split(/\r?\n/).slice(1)){
 if(!line)continue;
 const row=line.match(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g).map(s=>s.replace(/,$/,'').replace(/^"|"$/g,''));
 const [id,hip]=row;
 if(!+id||!row[13]||+row[13]>6.5)continue;
 const star=[+row[23],+row[24],+row[13],row[16]!==''?+row[16]:null];
 if(!star.slice(0,3).every(Number.isFinite)||Math.abs(star[1])>Math.PI/2)throw Error('Bad row '+id);
 if(+hip===11767)polaris=star;
 if(row[29]==='UMi')bear.set(row[27],star);
 stars.push(star);
}
if(!polaris||stars.length<8000)throw Error('Incomplete catalogue');
stars.sort((a,b)=>a[2]-b[2]);
const notice={
 title:'Brasswake visible stars, J2000.0',
 attribution:'Adapted from HYG Database v4.1 by David Nash, Astronexus. Stars through visual magnitude 6.5. Sun omitted, four columns selected, sorted by magnitude. Catalogue only, CC BY-SA 4.0.',
 source:'https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT',
 license:'https://creativecommons.org/licenses/by-sa/4.0/',
 columns:['RA radians','Dec radians','V magnitude','B-V or null'],
 polaris:stars.indexOf(polaris),
  // Handle, inner shoulder, bowl and back to the shoulder.
  littleDipper:['Alp','Del','Eps','Zet','Bet','Gam','Eta'].map(key=>stars.indexOf(bear.get(key)))
};
const output=JSON.stringify(notice,null,2).slice(0,-2)+',\n  "stars": [\n    '+stars.map(s=>JSON.stringify(s)).join(',\n    ')+'\n  ]\n}\n';
await writeFile('assets/night-sky.json',output);
console.log({count:stars.length,polaris,first:stars[0],bytes:output.length});
