// Only built in a fresh, verified, isolated desktop QA unpack. The shipping
// build has no asset switches, camera probe or mutable game object.
import {readFile,copyFile,realpath,stat} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export async function studyBuild(work,mode,trial){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const scratch=await realpath(join(root,'qa/desktop'));
 const dir=await realpath(work),content=await realpath(join(dir,'Content'));
 const output=await realpath(join(content,'game')),art=await realpath(join(content,'assets'));
 if(!['A','C','P'].includes(mode)||dirname(dir)!==scratch||!/^解压 试航 [a-f0-9]{32}$/.test(basename(dir))||
    content!==join(dir,'Content')||art!==join(content,'assets')||output!==join(content,'game')||
    !(await stat(join(dir,'烬潮.exe'))).isFile())throw Error('只能使用独立桌面测试副本');
 if(mode==='P')return {output,plugin:(await import('./battle-study.mjs')).battleProbe(root,trial)};
 if(mode==='C')await copyFile(join(root,'qa/modelling/bollard.glb'),join(art,'bollard.glb'),1);
 return {output,plugin:{
  name:'desktop-asset-study',
  setup(build){
   build.onLoad({filter:/[/\\](main|harbourWorks|archipelago)\.js$/},async({path})=>{
    const dir=dirname(path),entry=path===resolve(root,'src/main.js');
    if(!entry&&dir!==resolve(root,'src/view'))return;
    let contents=await readFile(path,'utf8');
    const include=(name)=>{contents=`import {${name}} from '${entry?'../':'../../'}tools/modelling/study.js';\n`+contents};
    function insert(from,to){
     if(contents.split(from).length!==2)throw Error('请检查实验接入点 '+from);
     contents=contents.replace(from,to);
    }
    if(entry){
     include('prepareAsset,installViewProbe');
     insert('const sky=await this.view.ocean.skyReady;',`await prepareAsset('${mode}');const sky=await this.view.ocean.skyReady;`);
     insert('const game=new Brasswake();','const game=new Brasswake();installViewProbe(game);');
    }else if(basename(path)==='archipelago.js'){
     include('addBollard');
     insert('harborLife(port,land,material);','addBollard(port,land);harborLife(port,land,material);');
    }else{
     include('replaceBollard');
     insert('for(const x of cleats)bollard(b,x,r+41,y);','for(const x of cleats)if(!replaceBollard(id,x))bollard(b,x,r+41,y);');
    }
    return {contents,loader:'js'};
   });
  }
 }};
}
