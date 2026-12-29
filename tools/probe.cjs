const {chromium}=require('playwright-core');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-first-run','--disable-background-networking','--disable-component-update','--enable-webgl','--ignore-gpu-blocklist','--enable-gpu']});
try{
const page=await browser.newPage();
console.log(await page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2');
return gl && [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getSupportedExtensions()]}));
}finally{await browser.close()}
})();
