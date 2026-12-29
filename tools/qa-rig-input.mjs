import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

// QA snapshots are local. Prefer a freshly built script when one exists.
export async function loadRigBundle(page,path){
 if(existsSync(path))await page.addScriptTag({path});
 else await page.addScriptTag({content:gunzipSync(readFileSync(path+'.gz')).toString('utf8')});
}
