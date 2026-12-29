import { build } from 'esbuild';
import { basename, join } from 'node:path';
import { mkdir, copyFile } from 'node:fs/promises';
// Build.ps1 owns the release, the manifest and all external runtime assets.
if(!process.argv.includes('--desktop'))throw Error('请用 npm run desktop 编译 Windows 游戏。');
const check=process.argv.indexOf('--asset-study');
const study=check<0?null:await (await import('./desktop-study.mjs')).studyBuild(process.argv[check+1],process.argv[check+2],process.argv[check+3]);
// Only the publisher may update an installed game, after its lock checks.
if(!study&&!process.argv.includes('--prepare-release'))throw Error('请用 npm run desktop 构建独立版。');
const output=study?.output||'.npm-cache/desktop/prepare/Content/game';
await mkdir(output,{recursive:true});
await build({
 entryPoints:{brasswake:'src/main.js','ship-portraits':'src/view/portraitWorker.js'},
 // Loaded directly by the desktop renderer from the Content directory.
 external:['../assets/brass-*.svg'],
 outdir:output,
 plugins:[...(study?[study.plugin]:[]),{
  name:'external-game-art',
  setup(b){
   // CSS lives one directory deeper than inline scene art in the EXE.
   b.onResolve({filter:/^assets\/[-_a-zA-Z0-9]+\.png$/},({path,kind})=>
    kind==='url-token'?{path:'../'+path,external:true}:null);
   b.onLoad({filter:/\.png$/i},f=>({contents:'export default '+JSON.stringify('assets/'+basename(f.path)),loader:'js'}));
  }
 }],
 bundle:true,format:'iife',platform:'browser',target:'chrome110',
 define:{__DEV__:'false'},minify:true,sourcemap:false,
 legalComments:'inline',
 loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl','.mp3':'dataurl','.svg':'text','.woff2':'dataurl'},
 charset:'utf8',logLevel:'info'
});
if(!study)await copyFile('node_modules/three/LICENSE',join(output,'THREE-LICENSE.txt'));
