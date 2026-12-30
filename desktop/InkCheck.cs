using System;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace Brasswake {
    // All input goes through production controls. The only save opened
    // by this diagnostic is the slot in the new --coast-test directory.
    internal static partial class SelfTest {
        private static Task WaterProbe(CoreWebView2 web,int x,int y,int button=-1) {
            return Check(web,"pointer on sea "+button,
                "(()=>{const c=document.getElementById('water'),r=c.getBoundingClientRect();"+
                "const x=r.left+r.width*"+x+"/1000,y=r.top+r.height*"+y+"/1000,b="+button+";"+
                "const el=document.elementFromPoint(x,y);if(el!==c)return false;"+
                "for(const type of b<0?['pointermove']:['pointermove','pointerdown','pointerup'])c.dispatchEvent("+
                "new PointerEvent(type,{isPrimary:true,pointerId:8,bubbles:true,button:type==='pointermove'?-1:b,buttons:type==='pointerdown'?b===2?2:1:0,clientX:x,clientY:y}));return true})()");
        }
        // An older campaign can start a new battle. Its first contact is at
        // a variable bearing. Search for the visible ready dot on open water,
        // never a hit-tested unit or a coordinate from the saved position.
        private static async Task FirstWaterShot(CoreWebView2 web) {
            if(await web.ExecuteScriptAsync("!!document.querySelector('[data-act=\"b:fire\"][aria-pressed]')")!="true")return;
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=true]");
            await Key(web,"KeyF");
            await web.ExecuteScriptAsync("for(let i=0;i<14;i++)document.getElementById('water').dispatchEvent(new WheelEvent('wheel',{deltaY:380,bubbles:true,cancelable:true}));");
            await Task.Delay(1550);
            foreach(int y in new[]{500,478,522,454,546,432,568}){
                foreach(int x in new[]{445,555,475,525,411,589}){
                    await WaterProbe(web,x,y);
                    await Task.Delay(190);
                    string visible=await web.ExecuteScriptAsync(
                        "(()=>{const c=document.getElementById('overlay'),g=c.getContext('2d'),"+
                        "a=g.getImageData(Math.round(c.width*"+x+"/1000)-3,Math.round(c.height*"+y+"/1000)-3,7,7).data;"+
                        "let dots=0;for(let j=0;j<a.length;j+=4)if(a[j+3]>215&&((Math.abs(a[j]-161)<8&&a[j+1]>245&&Math.abs(a[j+2]-223)<8)||"+
                        "(a[j]>245&&Math.abs(a[j+1]-219)<8&&Math.abs(a[j+2]-147)<8)))dots++;return dots>=2})()");
                    if(visible!="true")continue;
                    await Snapshot(web,"legacy-point-aim",70);
                    await WaterProbe(web,x,y,0);
                    await WaterProbe(web,x,y,2);
                    await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=false]");
                    return;
                }
            }
            await Snapshot(web,"legacy-point-miss",90);
            throw new Exception("两舷均未找到可射水面");
        }
        private static async Task InkBattle(CoreWebView2 web,string key) {
            await Click(web,"new");await WaitFor(web,"[data-act=start]");await Click(web,"start");
            if(await web.ExecuteScriptAsync("!!document.querySelector('#modal [data-act=confirm]')")=="true")
                await Click(web,"confirm");
            await WaitFor(web,".bellIntro");
            await Snapshot(web,key+"-dialogue",400);
            for(int i=0;i<3;i++)await Click(web,"bellNext");
            await WaitFor(web,".bridgeView[data-bell-state=wait]");
            await Task.Delay(1200);
            await Click(web,"b:fire");
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=true]");
            await WaterProbe(web,505,512);await Snapshot(web,key,510);
            await Check(web,"no shot when entering aim","document.querySelector('#bridgeTime').innerText.includes('00:00')");
            await Key(web,"Escape");
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=false]");
            await Key(web,"KeyQ");
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=true]");
            await WaterProbe(web,505,512,0);
            await WaitForCondition(web,"broadside releases the paused watch","!document.querySelector('#bridgeTime').innerText.includes('00:00')");
            await Snapshot(web,key+"-fire",100);
            await WaterProbe(web,505,512,2);
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=false]");
        }
        private static async Task InkShop(CoreWebView2 web,SaveSlots files,string key) {
            await WaitFor(web,".portIdentity");await Click(web,"go:market");
            await WaitFor(web,".marketHall");await Click(web,"go:market:local");
            await WaitFor(web,".localShop .shopBill");
            await Check(web,"local goods and five tabs","document.querySelectorAll('.marketHall [data-act^=\"go:market:\"]').length>=5");
            await Snapshot(web,key+"-spares",640);
            await Click(web,"counter:filter:supply");
            await WaitFor(web,".shopBill button[data-act^=\"counter:pay:\"]:not([disabled])");
            await Snapshot(web,key,280);
            await Check(web,"buy through supply counter","(()=>{const b=document.querySelector('.shopBill [data-act^=\"counter:pay:\"]');if(!b||b.disabled)return false;b.click();return true})()");
            await WaitForCondition(web,"receipt appeared","!!document.querySelector('#notices')?.innerText.trim()");
            await Snapshot(web,key+"-receipt",120);
            await Click(web,"go:market:auction");await WaitFor(web,".auctionRoom .lotCard");
            await Click(web,"lot:1");await Task.Delay(650);
            await TurnModel(web,"turn the auction preview");await Snapshot(web,key+"-auction",380);
            await Click(web,"viewSale:1");await WaitFor(web,".showroom");await Key(web,"Escape");
            await WaitFor(web,".auctionRoom .lotCard.on[data-act=\"lot:1\"]");
            await Click(web,"go:market:local");await Click(web,"counter:filter:raw");
            await Check(web,"switch to actual local stock","(()=>{const b=document.querySelector('[data-act^=\"counter:raw:\"]:not([disabled])');if(!b)return false;b.click();return true})()");
            await WaitFor(web,"cargo-sample.ready");
            await Snapshot(web,key+"-stock",490);
        }
        // Only read the visible dials, paper and clock. Position, optics
        // and the true angle on the exposed plate are private to the game.
        private static async Task InkMeasure(CoreWebView2 web,string key) {
            await Key(web,"KeyR");
            await WaitFor(web,".polGlass[data-view=sight]");
            await Check(web,"attach optical controls", @"(()=>{
              const $=s=>document.querySelector(s);
              const click=s=>{const b=$(s);if(!b||b.hidden||b.disabled||!b.getClientRects().length)throw Error(s);b.click()};
              function drag(dx,dy=0){
                const sc=Math.min(innerWidth/1536,innerHeight/876);
                const c=$('#water'),x=innerWidth*.5,y=innerHeight*.46;
                for(const type of ['pointerdown','pointermove','pointerup']){
                  const n=type==='pointerdown'?0:sc;
                  c.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:9,pointerType:'mouse',button:0,
                    buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:x+dx*n,clientY:y+dy*n}));
                }
              }
              const heading=()=>parseFloat($('[data-optic=heading]').textContent.split(' ')[1]);
              const write=(e,s)=>{if(e.hidden||e.disabled||!e.getClientRects().length)throw Error('input');e.focus();e.value=s;e.dispatchEvent(new Event('input',{bubbles:true}))};
              const paper=id=>click('[data-paper='+id+']');
              const numbers=t=>t.match(/\d+(?:\.\d+)?/g);
              function point(x,y,zoom=0){
                const c=$('#meridianSheet'),r=c.getBoundingClientRect();
                const position={clientX:r.x+r.width*x,clientY:r.y+r.height*y,bubbles:true,cancelable:true};
                if(zoom)for(let j=0;j<zoom;j++)c.dispatchEvent(new WheelEvent('wheel',{...position,deltaY:-110}));
                else for(const type of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(type,{...position,isPrimary:true,button:0,pointerId:9}));
              }
              if($('[data-polar=pause] span').textContent==='暂停')click('[data-polar=pause]');
              window.dials={$,click,drag,heading,write,paper,numbers,point};
              return $('[data-optic=count]').textContent.includes('3 / 3');
            })()");
            await Task.Delay(1400);
            await Key(web,"KeyV");
            await WaitForCondition(web,"back away from the real eyepiece","dials.$('[data-optic=mode]').textContent==='甲板座架'");
            await Snapshot(web,key+"-case",950);
            await Key(web,"KeyG");await Snapshot(web,key+"-loaded",900);
            await Check(web,"concentric membrane ready at the stand","dials.$('[data-polar=film] span').textContent==='卸膜'");
            await Key(web,"KeyG");await Task.Delay(750);
            await Check(web,"free trial without burning a film","dials.$('[data-optic=count]').textContent.includes('3 / 3')&&dials.$('[data-polar=film] span').textContent==='装膜'");
            await Key(web,"KeyV");await Task.Delay(1150);
            await Check(web,"slew stand independent of the helm", @"(()=>{
              const {heading,drag}=dials,h=heading(),dx=(h>180?360-h:-h)/.205;
              drag(dx/2);drag(dx/2);return Number.isFinite(h);
            })()");
            await WaitForCondition(web,"north graduation","dials.heading()<.25||dials.heading()>359.75");
            await Key(web,"KeyH");await Key(web,"KeyH");
            await Check(web,"index arm by wheel", @"(()=>{
              for(let i=0;i<5;i++)dials.$('#water').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-100}));
              return true;
            })()");
            await WaitForCondition(web,"35 degrees","dials.$('[data-optic=angle]').textContent.includes('35°')");
            await Key(web,"Digit3");
            for(int i=0;i<19;i++)await Key(web,"Comma");
            await Snapshot(web,key+"-clear",400);
            await Key(web,"KeyZ");await Key(web,"KeyZ");
            await Snapshot(web,key+"-micro",420);
            await Key(web,"KeyZ");await Key(web,"KeyG");
            await WaitFor(web,"[data-polar=expose]:enabled");
            await Snapshot(web,key+"-film",420);
            await Key(web,"Enter");
            await WaitFor(web,".polGlass[data-view=glow]");
            await Snapshot(web,key+"-burn",850);
            await Key(web,"KeyT");await WaitFor(web,".polGlass[data-view=plate]");
            await Snapshot(web,key+"-read",380);
            await Check(web,"rotate a radial hair by hand","(dials.drag(-86.07,132),true)");
            await WaitForCondition(web,"reading from the rim","dials.$('[data-polar=ink] span').textContent==='已记'&&dials.$('[data-optic=angle]').textContent.includes('146°')");
            await Snapshot(web,key+"-thread",400);
            await Key(web,"KeyZ");await Key(web,"KeyZ");await Snapshot(web,key+"-detail",330);
            await Key(web,"KeyB");await WaitFor(web,".meridianBook");
            await Check(web,"copy time and angle to a blank almanac", @"(()=>{
              const {$,click,numbers,write}=dials, p=$('.mbPlates button');
              const time=numbers(p.children[0].textContent), both=numbers(p.children[1].textContent);
              if(time.length!==4||both.length!==6||$('.mbDiff output').textContent!=='—')return false;
              dials.alt=both.slice(0,3);
              const inputs=Array.from(document.querySelectorAll('.mbDate input,.mbInk input'));
              if(inputs.length!==7||inputs.some(e=>e.closest('.mbInk')&&e.value))return false;
              [...document.querySelectorAll('.mbDate input')].forEach((f,j)=>write(f,time[j]));
              [...document.querySelectorAll('.mbInk input')].forEach((f,j)=>write(f,both[j+3]));
              if($('.mbDiff output').textContent!=='—')return false;
              click('.mbRows button');
              const delta=$('.mbDiff output').textContent;
              dials.mer=numbers(delta);dials.west=delta.startsWith('−');
              return dials.mer?.length===3&&dials.west;
            })()");
            await Snapshot(web,key+"-book",390);
            await Check(web,"open atlas from the log","(dials.click('[data-book=chart]'),true)");
            await WaitFor(web,"#meridianSheet");await Snapshot(web,key+"-blank",420);
            foreach(string tool in new string[]{"mer","lat"}){
                await Check(web,"select "+tool+" scale","(dials.paper('"+tool+"'),true)");
                await WaitForCondition(web,"separate, blank inputs for "+tool,
                    "dials.$('[data-paper="+tool+"]').getAttribute('aria-pressed')==='true'&&['deg','min','sec'].every(id=>{const f=dials.$('[data-paper='+id+']');return !f.hidden&&f.value===''})");
                await Check(web,"transfer "+tool+" through the three dials", @"(()=>{
                    const {$,paper,write,alt,mer,west}=dials;
                    const vertical=$('[data-paper=mer]').getAttribute('aria-pressed')==='true';
                    if(vertical)paper(west?'west':'east');
                    const digits=vertical?mer:alt;
                    for(const [j,name] of ['deg','min','sec'].entries())write($('[data-paper='+name+']'),digits[j]);
                    return true;
                })()");
                await WaitFor(web,"[data-paper=apply]:not([hidden]):enabled");
                await Check(web,"rule the "+tool+" line","(dials.paper('apply'),true)");
                await WaitFor(web,"[data-paper=apply][aria-label=改线]");
            }
            await Snapshot(web,key,430);
            await Check(web,"strokes alone are not a fix","(dials.paper('legacy'),true)");
            await WaitFor(web,"#navPanel #navMap");
            await WaitForCondition(web,"one film for both readings, no automatic position","document.getElementById('navSky').innerText.includes('2 / 3')&&dials.$('[data-paper-source]')?.innerText.includes('未标纸位')");
            await Click(web,"nav:atlas");await WaitFor(web,"#meridianSheet");
            await Check(web,"mark deliberately off the lines","(dials.paper('pin'),dials.point(.55,.51),true)");
            await Snapshot(web,key+"-mark",320);
            await Check(web,"check pencil point on harbour chart","(dials.paper('legacy'),true)");
            await WaitFor(web,"#navMap");
            await WaitForCondition(web,"read back deliberate hand mark","(window.oldMark=dials.$('[data-paper-source]')?.innerText,!!oldMark?.includes('手标'))");
            await Click(web,"nav:atlas");await WaitFor(web,"#meridianSheet");
            await Check(web,"zoom in on the pencil drawing","(dials.point(.42,.48,5),true)");
            await Snapshot(web,key+"-zoom",460);
            await Check(web,"mark by eye without a second exposure","(dials.paper('pin'),dials.point(.472,.428),true)");
            await Snapshot(web,key+"-replot",440);
            await Check(web,"return to the detailed chart","(dials.paper('legacy'),true)");
            await WaitFor(web,"#navMap");
            await WaitForCondition(web,"new mark and same two films","dials.$('[data-paper-source]')?.innerText.includes('手标')&&dials.$('[data-paper-source]').innerText!==window.oldMark&&document.getElementById('navSky').innerText.includes('2 / 3')");
        }
        private static async Task InkWatch(CoreWebView2 web,string key) {
            await WaitFor(web,".bridgeView #bridgeTime");
            await WaitForCondition(web,"actual first encounter", "document.getElementById('bridgeGoal').innerText.includes('日志')&&document.getElementById('bridgeTime').textContent.trim()==='00:00'");
            await Check(web,"remember visible time before lowering bridge","(window.qaFrozen=document.getElementById('bridgeTime').textContent.trim(),qaFrozen==='00:00')");
            await Key(web,"KeyR");await WaitFor(web,".polGlass[data-view=sight]");
            await Task.Delay(1150);
            await Check(web,"use the stand during the action", @"(()=>{
              const $=s=>document.querySelector(s),c=$('#water');
              const h=parseFloat($('[data-optic=heading]').textContent.split(' ')[1]);
              if(!Number.isFinite(h)||!$('[data-polar=pause]').hidden)return false;
              const dx=(h>180?360-h:-h)*Math.min(innerWidth/1536,innerHeight/876)/.205/2;
              for(let j=0;j<2;j++)for(const type of ['pointerdown','pointermove','pointerup'])
                c.dispatchEvent(new PointerEvent(type,{isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pointerId:11,
                  bubbles:true,cancelable:true,clientX:innerWidth*.5+(type==='pointerdown'?0:dx),clientY:innerHeight*.46}));
              for(let j=0;j<5;j++)c.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-100}));
              return true;
            })()");
            await WaitForCondition(web,"broad altitude by wheel","document.querySelector('[data-optic=angle]').innerText.includes('35°')");
            await Key(web,"KeyG");await WaitFor(web,"[data-polar=expose]:enabled");
            await Snapshot(web,key+"-glass",360);
            await Key(web,"Enter");await WaitFor(web,".polGlass[data-view=glow]");
            await Key(web,"KeyT");await WaitFor(web,".polGlass[data-view=plate]");
            await Key(web,"Period");await Key(web,"KeyM");await WaitFor(web,"#meridianSheet");
            await Check(web,"a tactical sketch does not issue orders", @"(()=>{
              if(document.querySelector('[data-paper=steer],[data-paper=glass]'))return false;
              const c=document.querySelector('#meridianSheet'),r=c.getBoundingClientRect();
              for(const type of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(type,{isPrimary:true,button:0,
                pointerId:11,bubbles:true,clientX:r.left+r.width*.48,clientY:r.top+r.height*.45}));
              return document.querySelector('#bridgeTime').textContent.trim()===qaFrozen;
            })()");
            await Snapshot(web,key,510);
            await Check(web,"consult the wartime log","(document.querySelector('[data-paper=book]').click(),true)");
            await WaitFor(web,".mbPlates button");
            await Check(web,"a photo taken in combat","document.querySelector('.mbPlates button').innerText.includes('战时')");
            await Snapshot(web,key+"-record",430);
            await Check(web,"review the same impression","(document.querySelector('.mbPlates button').click(),true)");
            await WaitFor(web,".polGlass[data-view=plate]");await Task.Delay(1250);
            await Key(web,"KeyT");await WaitFor(web,".polGlass[data-view=sight]");
            await WaitForCondition(web,"one deduction across two views","document.querySelector('[data-optic=count]').innerText.includes('2 / 3')");
            await Key(web,"Escape");
            await Task.Delay(340);
            Program.Log(await web.ExecuteScriptAsync("JSON.stringify([qaFrozen,document.querySelector('#bridgeTime')?.textContent,!!document.querySelector('.polGlass')])"));
            await WaitForCondition(web,"return to the same paused fight","!document.querySelector('.polGlass')&&document.querySelector('#bridgeTime').textContent.trim()===qaFrozen");
            await Snapshot(web,key+"-closed",520);
        }
        private static async Task InkCoast(CoreWebView2 web) {
            await Key(web,"KeyR");
            await WaitFor(web,".polGlass [data-polar=coast]:not([hidden])");
            await Check(web,"switch to lamp optics","(document.querySelector('[data-polar=coast]').click(),true)");
            await WaitFor(web,"#glassDesk[data-stage=search]");
        }
        private static async Task InkArchive(CoreWebView2 web,string key) {
            await Check(web,"retained pair on a replenished voyage", @"(()=>{
              window.qaAngles=[...document.querySelectorAll('.emberSlip .slipValues span')].map(e=>e.textContent.match(/\d+/g));
              return qaAngles.length===2&&qaAngles.every(a=>a.length===3);
            })()");
            await Click(web,"nav:cross");await WaitFor(web,"#crossSheet");
            await Snapshot(web,key+"-blank",340);
            await Check(web,"copy the visible angles through the six inputs",
                "(()=>{const fields=[...document.querySelectorAll('#crossDesk input')];if(fields.length!==6||fields.some(e=>e.value))return false;"+
                "for(const f of fields){const a=f.dataset.star.slice(-2);f.focus();f.value=qaAngles[+a[0]][+a[1]].padStart(2,'0');"+
                "f.dispatchEvent(new Event('input',{bubbles:true}))}return true})()");
            await Snapshot(web,key,460);
            await Check(web,"place an intentionally manual cross on paper",
                "(()=>{const c=document.querySelector('#crossSheet'),r=c.getBoundingClientRect();"+
                "for(const type of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(type,{isPrimary:true,bubbles:true,button:0,pointerId:9,clientX:r.left+r.width*.57,clientY:r.top+r.height*.56}));return true})()");
            await WaitFor(web,"#navPanel #navMap");
            await WaitForCondition(web,"only the hand mark sets the origin","document.querySelector('[data-paper-source]')?.textContent.includes('手标')");
            await Snapshot(web,key+"-mark",360);
            await Click(web,"nav:cross");await WaitFor(web,"#crossDesk");
            await Check(web,"return via focused desk","(()=>{const e=document.activeElement;if(!e.closest('#crossDesk'))return false;e.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));return true})()");
            await WaitFor(web,"#navPanel #navMap");
            await Check(web,"the inaccurate pencil point survives",
                "(window.oldMark=document.querySelector('[data-paper-source]').innerText,!!window.oldMark)");
            await Click(web,"nav:cross");await WaitFor(web,"#crossDesk");
            // Calibrated by eye in the 1280 x 720 view. No access to the
            // simulator's position, celestial solver or renderer state.
            await Check(web,"magnify the crossing on the same impression",
                "(()=>{const c=document.getElementById('crossSheet'),r=c.getBoundingClientRect();"+
                "if([...document.querySelectorAll('#crossDesk input')].some(i=>!i.value))return false;"+
                "for(let j=0;j<8;j++)c.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-110,"+
                "clientX:r.left+r.width*.3615,clientY:r.top+r.height*.565}));return true})()");
            await Snapshot(web,key+"-zoom",520);
            await Check(web,"mark by the two ink strokes",
                "(()=>{const c=document.getElementById('crossSheet'),r=c.getBoundingClientRect();"+
                "for(const type of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(type,{isPrimary:true,bubbles:true,button:0,pointerId:9,"+
                "clientX:r.left+r.width*.3615,clientY:r.top+r.height*.565}));return true})()");
            await WaitFor(web,"#navPanel #navMap");
            await Check(web,"different pencil fix, film not charged twice",
                "document.querySelector('[data-paper-source]')?.innerText!==window.oldMark&&document.getElementById('navSky').innerText.includes('3 / 3')");
            await Snapshot(web,key+"-replot",410);
        }
        // Wait in presentation frames. The static masonry and tree batches
        // are deliberately streamed across frames even while sailing is paused.
        private static async Task BayFrames(CoreWebView2 web,int frames) {
            int minMs = frames >= 200 ? 4200 : 0;
            await web.ExecuteScriptAsync("window.bayCount=0;window.bayTicks=[performance.now()];window.bayDone=false;"+
                "requestAnimationFrame(function tick(t){bayTicks.push(t);if(++bayCount<"+frames+"||t-bayTicks[0]<"+minMs+")"+
                "requestAnimationFrame(tick);else window.bayDone=true})");
            await WaitForCondition(web,"stream home port","window.bayDone");
            Program.Log("Bay timing "+await web.ExecuteScriptAsync("JSON.stringify({frames:bayCount,ms:bayTicks.at(-1)-bayTicks[0],"+
                "longest:Math.max(...bayTicks.slice(1).map((x,i)=>x-bayTicks[i])),width:document.getElementById('water').width,height:document.getElementById('water').height})"));
        }
        private static async Task BayQuality(CoreWebView2 web,int quality) {
            await Click(web,"menu");await Click(web,"options");
            await WaitFor(web,"select[data-change=quality]");
            await Check(web,"select display quality "+quality,
                "(()=>{const el=document.querySelector('select[data-change=quality]');el.value='"+quality+"';"+
                "el.dispatchEvent(new Event('change',{bubbles:true}));return document.querySelector('select[data-change=quality]').value==='"+quality+"'})()");
            await Click(web,"back");await Click(web,"back");
            await WaitFor(web,"#voyage .woodwheel");
        }
        // The same anchored water and the same zoom. Only drag the orbit.
        // Stay inside the tilt limits so the inverse drag restores the view.
        private static async Task BayOverhead(CoreWebView2 web,string key) {
            await DragWater(web,0,270);
            await Snapshot(web,key+"-high",650);
            await DragWater(web,0,-270);
            await Check(web,"orbit preserves pause","!!document.querySelector('#navPaused button')");
            await Task.Delay(520);
        }
        private static async Task FirstAnchorage(CoreWebView2 web,string key) {
            await Check(web,"pause at the first berth","(()=>{if(!document.querySelector('#navPaused button'))document.querySelector('#navPause').click();return true})()");
            await WaitFor(web,"#navPaused button");
            await Check(web,"bring the broadside closer","(()=>{const el=document.getElementById('water');"+
                "el.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-339}));return true})()");
            await DragWater(web,-638,-81);
            await BayFrames(web,215);
            await Snapshot(web,key);
            await BayOverhead(web,key);
            await BayQuality(web,0);
            await BayFrames(web,35);await Snapshot(web,key+"-low");
            await BayOverhead(web,key+"-low");
            await BayQuality(web,1);
            await BayFrames(web,35);await Snapshot(web,key+"-balanced");
            await BayOverhead(web,key+"-balanced");
            await BayQuality(web,3);
            await BayFrames(web,215);await Snapshot(web,key+"-ultra");
            await BayOverhead(web,key+"-ultra");
            await BayQuality(web,2);
            await BayFrames(web,215);await Snapshot(web,key+"-back");
            await BayOverhead(web,key+"-back");
            await Snapshot(web,key+"-level",420);
            await Check(web,"quality change retains pause","!!document.querySelector('#navPaused button')");
            await DragWater(web,-665,-19);
            await BayFrames(web,65);await Snapshot(web,key+"-stays");
        }
        // Follow an actual run in the rain, then inspect a frozen wave from both sides.
        private static async Task RainPass(CoreWebView2 web,string key) {
            await Check(web,"watch under way","(()=>{const b=document.querySelector('#navPaused button');if(b)b.click();return true})()");
            await WaitForCondition(web,"time is running","!document.querySelector('#navPaused button')");
            await Check(web,"stern quarter at minimum chart distance","(()=>{const el=document.getElementById('water');"+
                "for(const deltaY of [-375,-120])el.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY}));return true})()");
            await DragWater(web,154,-41);
            await BayFrames(web,120);
            await Snapshot(web,key);
            await Snapshot(web,key+"-next",950);
            await Snapshot(web,key+"-run",1350);
            await Click(web,"nav:pause");await WaitFor(web,"#navPaused button");
            await Snapshot(web,key+"-pause",330);
            await BayOverhead(web,key);
            await DragWater(web,-545,0);
            await Snapshot(web,key+"-other",610);
            await BayQuality(web,1);await BayFrames(web,40);
            await Snapshot(web,key+"-balanced");
            await BayQuality(web,2);await BayFrames(web,40);
            await Check(web,"rain inspection remains paused","!!document.querySelector('#navPaused button')");
            await Click(web,"nav:pause");
            await WaitForCondition(web,"rain inspection resumes","!document.querySelector('#navPaused button')");
            await Snapshot(web,key+"-resume",1240);
        }
        private static async Task InkScene(CoreWebView2 web,SaveSlots files,Action<int,int> resize,string key) {
            bool small=key=="m19-ink-shop"||key=="m19-ink-lens"||key=="m19-ink-south";
            if(key=="m19-ink-bay")resize(2504,1360);
            if(small)resize(1280,720);
            await web.ExecuteScriptAsync("window.inkErrors=[];window.addEventListener('error',e=>inkErrors.push(e.message));"+
                "window.addEventListener('unhandledrejection',e=>inkErrors.push(String(e.reason)));"+
                "{const old=console.error;console.error=(...a)=>{inkErrors.push(a.join(' ').slice(0,900));old(...a)}}");
            Exception error=null;
            try{
                if(key!="m19-ink-bell")await Click(web,"load:0");
                if(key=="m19-ink-shop")await InkShop(web,files,key);
                else if(key=="m19-ink-pier"){
                    await WaitFor(web,".portIdentity");
                    await BayFrames(web,220);await Snapshot(web,key);
                    await DragWater(web,12,115);
                    await Snapshot(web,key+"-high",720);
                }
                else if(key=="m19-ink-bell")await InkBattle(web,key);
                else if(key=="m19-ink-watch")await InkWatch(web,key);
                else {
                    await WaitFor(web,"#voyage .woodwheel");await Task.Delay(1250);
                    if(key=="m19-ink-bay")await FirstAnchorage(web,key);
                    else if(key=="m19-ink-wash")await RainPass(web,key);
                    else if(key=="m19-ink-room"){
                        await Click(web,"nav:walk");await WaitFor(web,"#voyage[data-walk=yes]");
                        await Snapshot(web,key,680);
                        await DragWater(web,0,84);await Snapshot(web,key+"-rise",520);
                        await Check(web,"walk up ladder","(window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'})),true)");
                        await Task.Delay(2500);
                        await Check(web,"stop at upper step","(window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'})),true)");
                        await DragWater(web,0,-256);await Snapshot(web,key+"-steps",680);
                    }else if(key=="m19-ink-lens")await InkMeasure(web,key);
                    else if(key=="m19-ink-aim"){
                        await Click(web,"nav:volley");await WaitFor(web,"#trialBattery[aria-pressed=true]");
                        await WaterProbe(web,685,500);await Snapshot(web,key,320);
                        await WaterProbe(web,685,500,2);await WaitFor(web,"#trialBattery[aria-pressed=false]");
                        await Click(web,"nav:battery");
                        await Check(web,"cancel leaves both guns ready","!document.querySelector('#starGun').disabled&&!document.querySelector('#portGun').disabled");
                        await Click(web,"nav:volley:star");await WaitFor(web,"#trialBattery[aria-pressed=true]");
                        await WaterProbe(web,685,500,0);await Snapshot(web,key+"-shot",175);
                        await Key(web,"Escape");await WaitFor(web,"#trialBattery[aria-pressed=false]");
                        await Click(web,"nav:battery");await WaitFor(web,"#watchOrders:not([hidden]) #starGun:disabled");
                        await Check(web,"only starboard reloading","!document.getElementById('portGun').disabled");
                    }else if(key=="m19-ink-cruise"){
                        await Snapshot(web,key+"-start",3800);
                        await Check(web,"short time still 1x","document.getElementById('navRate').innerText==='1×'");
                        await WaitForCondition(web,"long watch gains speed","document.getElementById('navRate').innerText==='2×'",true);
                        await DragWater(web,160,-8);
                        await Snapshot(web,key,750);
                        await Check(web,"orbit keeps rate","document.getElementById('navRate').innerText!=='1×'");
                        await Key(web,"KeyS");await WaitForCondition(web,"sail control cancels high speed","document.getElementById('navRate').innerText==='1×'");
                    }else {
                        await Snapshot(web,key,1100);
                        if(key=="m19-ink-far"||key=="m19-ink-bellport"){
                            await Key(web,"KeyO");await WaitFor(web,"#fieldGlass:not([hidden])");
                            await Task.Delay(1150);
                            await Check(web,"inspect the real shore through the lens",
                                "(document.getElementById('water').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-275})),true)");
                            await WaitForCondition(web,"shore zoom","parseFloat(document.getElementById('scopeZoom').innerText)>4");
                            await Snapshot(web,key+"-scope",710);
                            await Key(web,"Escape");await WaitForCondition(web,"stow the telescope","!document.querySelector('#fieldGlass:not([hidden])')");
                        }
                        if(key=="m19-ink-far"){
                            await InkCoast(web);
                            await Check(web,"a distant light without film","document.querySelector('#glassDesk').innerText.includes('望灯')");
                            await Snapshot(web,key+"-finder",720);
                            await Key(web,"Escape");
                        }else{
                            await WaitFor(web,"#actionAtSea [data-act^=\"nav:supply:\"]");
                            await InkCoast(web);
                            await Check(web,"lamp without a film","document.querySelector('#glassDesk').innerText.includes('望灯')");
                            await Snapshot(web,key+"-lamp",460);
                            await Key(web,"Escape");await WaitForCondition(web,"lens stowed","!document.querySelector('.glassBoard')");
                            await Key(web,"KeyF");await WaitForCondition(web,"restocked at anchor","document.querySelector('#navSky').innerText.includes('3 / 3')");
                            await Snapshot(web,key+"-call",430);
                            await Key(web,"KeyM");await WaitFor(web,"#meridianSheet");await Snapshot(web,key+"-atlas",410);
                            await Check(web,"open detail sheet","(document.querySelector('[data-paper=legacy]').click(),true)");
                            await WaitFor(web,"#navMap");await Snapshot(web,key+"-chart",530);
                            if(key=="m19-ink-south")await InkArchive(web,key);
                        }
                    }
                }
                await Check(web,"checkpoint","window.brasswakeClosing()");
                if(key=="m19-ink-watch"||key=="m19-ink-lens"){
                    // A sounding chart also has plot.pencil, a bitmask of
                    // surveyed cells. Only ember.pencil is a navigator's mark.
                    string b64=Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(files.Read("slot.0",false)));
                    await Check(web,"exact persisted observation and pencil", @"(()=>{
                      const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('"+b64+@"'),ch=>ch.charCodeAt(0))));
                      const {ember:e}=data.c.cruise, p=e.prints[0];
                      if(e.left!==2||e.prints.length!==1||p.kind!=='ring'||!Number.isFinite(p.thread))return false;
                      return "+(key=="m19-ink-watch"?"p.combat===true&&!Object.hasOwn(e,'pencil')&&data.c.battle.record.at===0":"!p.combat&&Number.isFinite(e.pencil?.x)&&Number.isFinite(e.pencil?.z)")+@";
                    })()");
                }
                if(await web.ExecuteScriptAsync("inkErrors.length===0")!="true")throw new Exception(await web.ExecuteScriptAsync("JSON.stringify(inkErrors.slice(0,3))"));
            }catch(Exception problem){ error=problem; }
            if(error!=null){
                Program.Log(await web.ExecuteScriptAsync("JSON.stringify(inkErrors)"));
                await Snapshot(web,key+"-failure",70);throw new Exception("自检失败 "+key+" "+error.Message,error);
            }
            await Check(web,"reload isolated menu","(window.qaLeaving=true)");
            web.Reload();
            await WaitForCondition(web,"next diagnostic menu","!window.qaLeaving&&!!document.querySelector('[data-act=\"load:0\"]')");
            if(small||key=="m19-ink-bay")resize(1440,900);
        }
    }
}
