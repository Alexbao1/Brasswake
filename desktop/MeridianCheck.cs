using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace Brasswake {
    // Runs only in an isolated QA profile. Exercise the published key and
    // button routes, including actual game time while the carrier is moving.
    internal static partial class SelfTest {
        // Use the normal new-game confirmation, then let the two wings
        // share the deck. No writes to the battle clock or internal game state.
        private static async Task DragWater(CoreWebView2 web,int dx,int dy) {
            await Check(web,"drag across visible sea",
                "(()=>{const canvas=document.getElementById('water');if(!canvas)return false;"+
                "for(const type of ['pointerdown','pointermove','pointerup'])canvas.dispatchEvent(new PointerEvent(type,{"+
                "pointerId:5,bubbles:true,button:0,buttons:type==='pointerup'?0:1,clientX:620+(type==='pointerdown'?0:"+dx+"),clientY:340+(type==='pointerdown'?0:"+dy+")}));return true})()");
        }

        private static async Task UseLampAndNotes(CoreWebView2 web, SaveSlots files) {
            // Start behind the wheel. Only focus indicated by the game accepts F.
            await DragWater(web,544,73);
            await WaitFor(web,"[data-act=\"nav:fit-lamp\"]");
            await Snapshot(web,"m19-walk-lamp",280);
            await Key(web,"KeyF");
            await Check(web,"lamp off persists","window.brasswakeClosing()");
            if(!files.Read("slot.0",false).Contains("\"cabinLit\":false"))throw new Exception("熄灯未保存");
            await Click(web,"nav:fit-lamp");
            await Key(web,"KeyV");
            await DragWater(web,171,-44);
            await WaitFor(web,"[data-act=\"nav:fit-book\"]");
            await Snapshot(web,"m19-walk-book",290);
            await Click(web,"nav:fit-book");
            await WaitFor(web,"#shipNotebook");
            await Check(web,"close the notebook where it was found",
                "(()=>{document.querySelector('#shipNotebook').dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}));return !document.getElementById('shipNotebook')})()");
            await WaitFor(web,"#voyage[data-walk=yes] [data-act=\"nav:fit-book\"]");
            await Key(web,"KeyV");
            await WaitFor(web,"#voyage[data-walk=yes] [data-act=\"nav:takeWheel\"]");
        }

        private static async Task TakePaperSight(CoreWebView2 web) {
            await Key(web,"KeyR");
            await TakeReading(web,false,"m19-");
            await DrawFix(web);
            await Check(web,"reference only, no automatic helm setting",
                "document.querySelector('.glassBoard.receipt').innerText.includes('外锚地')&&"+
                "document.querySelector('.glassBoard.receipt').innerText.includes('误差约')&&!document.querySelector('[data-act=\"nav:adoptGlass\"]')");
            await Snapshot(web,"m19-sight",310);
            await Click(web,"nav:foldGlass");
            await Key(web,"KeyM");
            await WaitFor(web,"[data-act=\"nav:letter\"]");
            await Click(web,"nav:letter");
            await WaitFor(web,".letterGrid [data-clear-origin]");
            await Check(web,"pencil on paper, no hidden mark",
                "(()=>{const x=document.querySelector('#navMap'),r=x.getBoundingClientRect(),clear=document.querySelector('.letterGrid [data-clear-origin]');"+
                "if(!clear.disabled||x._ink)return false;x.dispatchEvent(new MouseEvent('click',{bubbles:true,button:0,clientX:r.x+.64*r.width,clientY:r.y+.45*r.height,shiftKey:true}));"+
                "return !x._ink&&!clear.disabled})()");
            await Snapshot(web,"m19-sight-pin",290);
            await Check(web,"remove pencil mark only",
                "(()=>{const b=document.querySelector('.letterGrid [data-clear-origin]');b.click();return b.disabled})()");
        }

        private static async Task StrikeScene(CoreWebView2 web) {
            await Click(web,"new");
            await WaitFor(web,"[data-act=start]");
            await Click(web,"start");
            if (await web.ExecuteScriptAsync("Boolean(document.querySelector('#modal [data-act=confirm]'))")=="true")
                await Click(web,"confirm");
            await WaitFor(web,".bellIntro");
            for(int i=0;i<3;i++)await Click(web,"bellNext");
            await WaitFor(web,".bridgeView[data-bell-state=wait]");
            await Task.Delay(1150);
            await Key(web,"KeyJ");
            await WaitForCondition(web,"strike committed once",
                "!!document.querySelector('[data-act=\"b:ultimate\"]:disabled')",false,true);
            await Snapshot(web,"m19-strike",1750);
            await WaitForCondition(web,"flight deck cleared for next unit",
                "document.querySelector('#bridgeTime').textContent>='00:04'",false,true);
            await Key(web,"KeyG");
            await Snapshot(web,"m19-strike-dual",700);
            await WaitForCondition(web,"second formation in action",
                "document.querySelector('#bridgeTime').textContent>='00:11'",false,true);
            await Check(web,"both orders on the same carrier",
                "document.querySelector('[data-act=\"b:ultimate\"]').disabled&&document.querySelector('#fireSolution').innerText.includes('冷却')");
            await Snapshot(web,"m19-strike-after",240);
        }

        // The old point-and-fire control remains available to archived rule 12
        // battles. For rule 13 use a fixed, reproducible 1440 x 900 camera and
        // two manual leads for each of the two documented QA crossings.
        private static async Task SkiffVolley(CoreWebView2 web,bool early,int round) {
            const string ready="document.querySelector('#fireSolution')?.innerText";
            await WaitForCondition(web,"an actual opening",ready+".includes('Q 瞄准')||"+ready+".includes('左击 / Q')",false,true);
            if(await web.ExecuteScriptAsync(ready+".includes('左击 / Q')")=="true"){
                await Key(web,"KeyQ");return;
            }
            int seconds=(early?15:17)+9*round;
            await WaitForCondition(web,"hold fire until 00:"+seconds,"document.querySelector('#bridgeTime').innerText>='00:"+seconds+"'",false,true);
            await Key(web,"Space");
            await Key(web,"KeyF");
            await web.ExecuteScriptAsync("for(let i=0;i<14;i++)document.getElementById('water').dispatchEvent(new WheelEvent('wheel',{deltaY:380,bubbles:true,cancelable:true}));");
            await Task.Delay(1650);
            await Key(web,"KeyQ");
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=true]");
            int x=early?(round==0?444:450):(round==0?482:480);
            int y=early?(round==0?463:482):(round==0?509:500);
            await WaterProbe(web,x,y);
            await Snapshot(web,(early?"qa-pre-log-":"qa-skiff-")+"lead-"+(round+1),330);
            await WaterProbe(web,x,y,0);
            await WaterProbe(web,x,y,2);
            await WaitFor(web,"[data-act=\"b:fire\"][aria-pressed=false]");
            await WaitForCondition(web,"a shot restarted time","document.querySelector('#bridgeTime').innerText>'00:"+seconds+"'");
        }

        private static async Task TryBayGuns(CoreWebView2 web) {
            await Check(web,"real skiff objective","document.querySelector('#bridgeGoal').textContent.includes('日志')");
            await Key(web,"KeyV");
            await WaitForCondition(web,"physical helm","document.querySelector('[data-act=\"b:view\"]').textContent.includes('外景')");
            await Snapshot(web,"m19-fight-helm",1550);
            await Key(web,"KeyV");
            await Key(web,"Space");
            await SkiffVolley(web,false,0);
            await WaitForCondition(web,"first broadside hit","document.getElementById('bridgeGoal').innerText.includes('1/2')",false,true);
            await Snapshot(web,"m19-fight-hit",70);
            await SkiffVolley(web,false,1);
            await WaitForCondition(web,"turning under its own power","document.getElementById('bridgeGoal').innerText.includes('快艇正在撤离')",false,true);
            await Snapshot(web,"m19-fight-break",90);
            await Key(web,"BracketRight");
            await Key(web,"BracketRight");
            await WaitForCondition(web,"a report after pulling away","document.body.innerText.includes('快艇已退走')",false,true);
            await Snapshot(web,"m19-fight-report",270);
        }

        // The opening F-button can precede the lookout by less than half a
        // second. Observe the actual UI in this QA process and use the same
        // key events as other diagnostics. Do not call the game directly.
        private static async Task EarlyContact(CoreWebView2 web,SaveSlots files,string key) {
            bool watch=key=="m19-early-watch", fromSea=watch||key=="m19-early-enter"||
                key=="m19-early-sail"||key=="m19-early-withdraw";
            bool resume=key=="m19-early-enter", retreat=key=="m19-early-withdraw";
            await web.ExecuteScriptAsync(
                "window.contactErrors=[];const errorBefore=console.error;console.error=(...a)=>{contactErrors.push(String(a[0]));errorBefore(...a)};" +
                "window.addEventListener('error',e=>contactErrors.push(e.message));" +
                "window.addEventListener('unhandledrejection',e=>contactErrors.push(String(e.reason)))");
            if(fromSea){
                await web.ExecuteScriptAsync(
                    "window.contactEdge=false;const meet=new MutationObserver(()=>{" +
                    "const f=document.querySelector('#actionAtSea [data-act=\"nav:contact:e0\"]');" +
                    "if(!f||f.disabled||document.querySelector('[data-act=\"nav:report:resume\"]'))return;" +
                    "meet.disconnect();window.contactEdge=true;" +
                    (watch?"":"for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyF',bubbles:true,cancelable:true}));") +
                    "});meet.observe(document.body,{childList:true,subtree:true})");
            }
            await Click(web,"load:0");
            if(fromSea){
                await WaitForCondition(web,"active contact or script error","!!(window.contactEdge||contactErrors.length)");
                await Check(web,"F available before lookout","window.contactEdge&&contactErrors.length===0");
            }
            if(watch) {
                await WaitFor(web,"[data-act=\"nav:report:resume\"]");
                await Check(web,"lookout without forced battle","!document.querySelector('#bridgeTime')&&contactErrors.length===0");
                await Snapshot(web,key);
                await Click(web,"nav:report:resume");
                await WaitForCondition(web,"report cleared","!document.querySelector('[data-act=\"nav:report:resume\"]')");
                await Check(web,"continue sailing","!!document.querySelector('#voyage .pedestal')&&contactErrors.length===0&&window.brasswakeClosing()");
                return;
            }
            await WaitFor(web,".bridgeView #bridgeTime");
            // The original zero-tick autosave already contains a withdrawal
            // order. Its previous backup was saved before that order.
            const string withdrawal="撤离 · ";
            string goal=key=="m19-early-save"?withdrawal:"击退快艇";
            await WaitForCondition(web,"unladen skiff objective","document.querySelector('#bridgeGoal')?.innerText.startsWith('"+goal+"')");
            Program.Log("Objective: "+goal);
            await Check(web,"start at zero","document.querySelector('#bridgeTime').innerText.trim()==='00:00'&&contactErrors.length===0");
            await Key(web,"Space");
            await WaitForCondition(web,"clock after Space","document.querySelector('#bridgeTime').innerText>='00:01'");
            await Check(web,"moving checkpoint","window.brasswakeClosing()&&contactErrors.length===0");
            File.WriteAllText(Path.Combine(Program.Data,"running.json"),files.Read("slot.0",false));
            await Snapshot(web,key,40);
            if(resume){
                await Click(web,"b:menu");
                await Click(web,"mainMenu");
                await WaitFor(web,"[data-act=\"load:0\"]");
                await Click(web,"load:0");
                await WaitFor(web,".bridgeView #bridgeTime");
                await WaitForCondition(web,"same document resumed","document.querySelector('#bridgeGoal')?.innerText.includes('击退快艇')&&document.querySelector('#bridgeTime').innerText>='00:01'&&!!window.contactEdge");
                await web.ExecuteScriptAsync("window.resumeClock=document.querySelector('#bridgeTime').innerText");
                await Key(web,"Space");
                await WaitForCondition(web,"clock after same-process load","document.querySelector('#bridgeTime').innerText>window.resumeClock");
                for(int i=0;i<2;i++){
                    await SkiffVolley(web,true,i);
                    await WaitForCondition(web,"hit confirmed","document.getElementById('bridgeGoal')?.innerText.includes('"+(i==0?"1/2":"快艇正在撤离")+"')",false,true);
                    Program.Log("confirmed broadside "+(i+1));
                }
                await Snapshot(web,key+"-hits",50);
            } else if(retreat){
                await Click(web,"b:wing:retreat");
                await WaitForCondition(web,"order to withdraw",
                    "document.querySelector('#bridgeGoal')?.innerText.startsWith('"+withdrawal+"')&&"+
                    "!!document.querySelector('.wingPanel[data-leaving=\"true\"] [data-act=\"b:wing:cancel\"]')");
            }
            await Click(web,"b:rate:4");
            await WaitForCondition(web,"back to sea available","!!document.querySelector('[data-act=\"returnPort:sea\"]')",false,true);
            await Check(web,"report points to the box","document.querySelector('#modal').innerText.includes('继续寻找白布箱')&&contactErrors.length===0");
            await Snapshot(web,key+"-report");
            await Click(web,"returnPort:sea");
            await WaitFor(web,"#voyage .pedestal");
            await Snapshot(web,key+"-sea",950);
            await Check(web,"no script errors on return","window.brasswakeClosing()&&contactErrors.length===0");
        }

        private static async Task MeridianScene(CoreWebView2 web, SaveSlots files, Action<int,int> resize, string key) {
            if(key.StartsWith("m19-early-")){await EarlyContact(web,files,key);return;}
            bool battle=key=="m19-fight"||key=="m19-tab";
            bool small=key=="m19-tab"||key=="m19-album"||key=="m19-bridge";
            if(small)resize(1280,720);
            if(key!="m19-strike")await Click(web,"load:0");
            if (key=="m19-strike") {
                await StrikeScene(web);
            } else if (battle) {
                await WaitFor(web,".bridgeView #bridgeGoal");
                if(key=="m19-tab"){
                    await Key(web,"Tab");
                    await WaitFor(web,".signalBoard .signalChart");
                    await Click(web,"pennant:clear");
                    await Click(web,"pennant:pick:2");
                    await Click(web,"pennant:pick:3");
                    await Check(web,"multiple wingmen","document.querySelector('.signalBoard header').textContent.includes('已选 2 / 2')");
                }
                await Snapshot(web,key,910);
                if(key=="m19-tab"){
                    await Check(web,"crew identity","document.querySelectorAll('.boardShip .signalRecipient').length===2");
                    // This pair is already escorting. Retain the "already executing"
                    // guard, then issue one real change to BOTH escorts.
                    await Check(web,"no repeat escort order",
                        "document.querySelector('[data-act=\"pennant:send:guard:0\"]').disabled");
                    await Click(web,"pennant:send:strike:0");
                    await WaitForCondition(web,"one order to both escorts","!document.querySelector('.signalBoard')");
                    await Check(web,"preserve order","window.brasswakeClosing()");
                    var saved=files.Read("slot.0",false);
                    if(!saved.Contains("\"ships\":[2,3]")||!saved.Contains("\"pennant\"")||!saved.Contains("\"tactic\":\"strike\""))throw new Exception("分队指令未保存");
                }else await TryBayGuns(web);
            } else if (key=="m19-dock"||key=="m19-album") {
                await WaitFor(web,".portIdentity");
                await Snapshot(web,key+"-pier",750);
                if(key=="m19-dock"){
                    await Click(web,"go:dock");
                    await WaitFor(web,".dockCard.on");
                }else{
                    await Click(web,"portServices");
                    await Click(web,"go:album");
                    await WaitFor(web,".albumHull");
                    await Click(web,"viewType:freight");
                    await WaitFor(web,".showroom.gallery");
                }
                await WaitFor(web,"[data-hull-art=freight]:not([hidden]) .hullSwitch");
                await Snapshot(web,key+"-hull",730);
                await Check(web,"original plate for this hull",
                    "(()=>{const a=document.querySelector('[data-hull-art=freight]');a.querySelector('[data-print-mode=art]').click();"+
                    "return a.dataset.mode==='art'&&!a.querySelector('.hullPrint').hidden&&a.querySelector('img').naturalWidth>800&&"+
                    "a.querySelector('img').src.includes('origin-shipyard.png')&&a.querySelector('.hullCaption').textContent.includes('双吊杆')})()");
                await Snapshot(web,key,480);
                await Check(web,"return to living model","(document.querySelector('.hullSwitch [data-print-mode=model]').click(),document.querySelector('.hullCanvas .hullPrint').hidden)");
            } else if(key=="m19-choice"){
                await WaitFor(web,".vnStage [data-act=skipScene]");
                await Click(web,"skipScene");
                await WaitFor(web,".portIdentity");
                var postponed=files.Read("slot.0",false);
                if(!postponed.Contains("\"at\":\"t_bill\"")||postponed.Contains("\"printed\":true")||postponed.Contains("\"filed\":true"))
                    throw new Exception("跳过对白不能代选分支");
                await Click(web,"story");
                await WaitFor(web,".vnStage");
                await Key(web,"End");
                await WaitForCondition(web,"two actions","document.querySelectorAll('.vnStage .answers .answer').length===2");
                await Snapshot(web,key,510);
                await Click(web,"answer:1");
                await FinishPage(web);
                await Snapshot(web,key+"-ending",740);
            } else {
                await WaitFor(web,"#voyage .woodwheel");
                if(key=="m19-walk"){
                    await WaitFor(web,"#voyage[data-mode=pilot]");
                    await Snapshot(web,key+"-pilot",1100);
                    await Click(web,"nav:walk");
                    await WaitFor(web,"#voyage[data-walk=yes]");
                    await Snapshot(web,key,430);
                    await UseLampAndNotes(web,files);
                    await Key(web,"KeyF");
                    await WaitFor(web,"#voyage[data-mode=pilot]:not([data-walk])");
                    await Key(web,"KeyV");
                    await WaitFor(web,"#voyage[data-mode=chart]");
                    await Key(web,"KeyV");
                    await WaitFor(web,"#voyage[data-mode=pilot]");
                    await Task.Delay(900);
                    await Click(web,"nav:walk");
                    await WaitFor(web,"#voyage[data-walk=yes]");
                    await Check(web,"walk in a moving hull","window.brasswakeClosing()");
                    if(files.Read("slot.0",false).Contains("\"viewMode\":\"foot\""))throw new Exception("步行写入了船舶视角");
                }else if(key=="m19-lights"){
                    await WaitFor(web,"[data-act=\"nav:shorework:lights\"]");
                    await Snapshot(web,key+"-offer",820);
                    await Click(web,"nav:shorework:lights");
                    await WaitFor(web,"[data-act=\"nav:transit:white\"]");
                    await Check(web,"lamp choices both under pointer",
                        "(()=>{const all=[...document.querySelectorAll('.bayVerify button')];return all.length===3&&all.every(b=>{"+
                        "const r=b.getBoundingClientRect();return r.width>30&&r.height>20&&b.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))})})()");
                    await Snapshot(web,key);
                    await Click(web,"nav:transit:yellow");
                    await Click(web,"nav:shorework:lights");
                    await Click(web,"nav:transit:white");
                    await Check(web,"corrected light recorded","window.brasswakeClosing()");
                    if(!files.Read("slot.0",false).Contains("\"sight\":\"white\""))throw new Exception("没有记录更正的灯位");
                }else if(key=="m19-sight"){
                    await TakePaperSight(web);
                }else if(key=="m19-log"){
                    await Key(web,"KeyM");
                    await WaitFor(web,"[data-act=\"nav:letter\"]");
                    await Snapshot(web,key+"-map",470);
                    await Click(web,"nav:letter");
                    await Snapshot(web,key,560);
                }else if(key=="m19-legacy"){
                    await WaitFor(web,"#firstSail[data-step=letter]:not([hidden])");
                    await Check(web,"historic parcel","document.getElementById('firstSail').textContent.includes('老许')&&window.brasswakeClosing()");
                    await Snapshot(web,key,720);
                }else{
                    await WaitFor(web,"#voyage[data-mode=pilot]");
                    if(key=="m19-calf"){
                        await WaitFor(web,"#calfCall:not([hidden])");
                        await Snapshot(web,key+"-notice",60);
                        await Click(web,"nav:calf");
                        await WaitFor(web,"#voyage.lookingOut #fieldGlass:not([hidden])");
                        await Snapshot(web,key+"-glass",370);
                        await Key(web,"KeyO");
                        await WaitFor(web,"#voyage[data-mode=pilot]:not(.lookingOut)");
                        await Snapshot(web,key,810);
                    }else await Snapshot(web,key,1750);
                    if(key=="m19-calf"||key=="m19-haze"||key=="m19-squall"||key=="m19-bridge"||key=="m19-forge"){
                        await Key(web,"KeyV");
                        await WaitFor(web,"#voyage[data-mode=chart]");
                        await Snapshot(web,key+"-outer",1170);
                    }
                }
            }
            // Reload the QA view between unrelated voyages without taking any
            // active ship, menu, battle or reading state to the next case.
            await Check(web,"checkpoint","window.brasswakeClosing()");
            await Check(web,"leaving only QA scene","(window.qaLeaving=true)");
            web.Reload();
            await WaitForCondition(web,"loaded next menu","!window.qaLeaving&&!!document.querySelector('[data-act=\"load:0\"]')");
            if(small)resize(1440,900);
        }
        private static async Task FinishPage(CoreWebView2 web) {
            await Key(web,"End");
            await WaitFor(web,".vnStage .answers .answer:not(:disabled)");
            await Click(web,"answer:0");
        }
        private static async Task BellNight(CoreWebView2 web,SaveSlots files,Action<int,int> resize) {
            // Observe only buffer scheduling in this disposable diagnostic
            // process. Forward the original calls with their exact arguments.
            await Check(web,"capture actual music scheduling",
                "(()=>{const proto=AudioBufferSourceNode.prototype,play=proto.start;window.songStarts=[];"+
                "proto.start=function(...p){const r=play.apply(this,p);if(this.buffer?.duration>10&&this.buffer.numberOfChannels>1)"+
                "window.songStarts.push([this.buffer.duration,this.loop,this.loopEnd-this.loopStart,p[0]-this.context.currentTime,p[1]]);return r};return true})()");
            await Snapshot(web,"menu-19");
            await ChooseHull(web,resize);
            await Click(web,"quick");
            await WaitFor(web,".bellIntro");
            await Snapshot(web,"bell-title",610);
            await Click(web,"bellNext");
            await Key(web,"Space");
            await Check(web,"lead loop still on the flight deck","document.querySelector('.bellWords').textContent.includes('网机')");
            await Snapshot(web,"bell-take");
            await WaitForCondition(web,"four bars waiting for player","window.songStarts.some(p=>p[1]&&Math.abs(p[2]-16*60/118)<.001)");
            await Task.Delay(12350); // wait beyond first loop while the last line is still up
            await Click(web,"bellNext");
            await WaitFor(web,".bridgeView[data-bell-state=wait]");
            await Snapshot(web,"bell-pilot",1250);
            Program.Log("score bridge "+await web.ExecuteScriptAsync("JSON.stringify(window.songStarts)"));
            await Check(web,"one pickup after reading, quantized within one pulse",
                "window.songStarts.filter(p=>!p[1]&&p[0]>33&&Math.abs(p[4]-(28*60/118-.063))<.0001&&p[3]>-.01&&p[3]<.56).length===1");
            await Check(web,"two wings","Boolean(document.querySelector('[data-act=\"b:skill\"]')&&document.querySelector('[data-act=\"b:ultimate\"]'))");
            await Key(web,"KeyG");
            await WaitForCondition(web,"nets launched","!!document.querySelector('.bridgeView[data-bell-state=running]')",false,true);
            await Snapshot(web,"bell-launch",2700);
            await WaitForCondition(web,"net physically stopped interceptor","!!document.querySelector('.bridgeView[data-bell-state=clear]')",false,true);
            await Snapshot(web,"bell-net",180);
            await Key(web,"BracketRight");
            await Key(web,"BracketRight");
            await WaitForCondition(web,"history","!!document.querySelector('.vnStage .spoken')",false,true);
            await Snapshot(web,"night-after",450);
            await Key(web,"Space");
            await Check(web,"real rescue outcome","document.querySelector('.spoken p').innerText.includes('「满仓」已从东口撤出')");
            await FinishPage(web);
            await WaitForCondition(web,"ash","document.querySelector('.bookTop h2')?.textContent==='一面会呼吸的帆'");
            await Key(web,"Space");
            await Key(web,"Space");
            await Key(web,"KeyL");
            await WaitFor(web,".vnReview");
            await Check(web,"the player's line is not a title","document.querySelector('.vnReview header b').textContent==='一面会呼吸的帆'&&document.querySelector('.vnPast [aria-current=true]').textContent.includes('怎么有座钟楼')");
            await Snapshot(web,"ash-book");
            await Key(web,"Escape");
            await Key(web,"F5");
            string saved=files.Read("quick",false);
            if (!saved.Contains("\"t_ash\""))throw new Exception("独立快档未写入");
            await Key(web,"ArrowRight");
            await Check(web,"page advanced","!document.querySelector('.spoken p').textContent.includes('怎么有座钟楼')");
            await Snapshot(web,"ash-calf",360);
            await Key(web,"F9");
            await WaitFor(web,"#modal [data-act=confirm]");
            await Click(web,"confirm");
            await WaitForCondition(web,"quick load at exact line","document.querySelector('.spoken p')?.textContent.includes('怎么有座钟楼')");
            await Key(web,"KeyH");
            await WaitFor(web,".vnRestore");
            await Snapshot(web,"ash-hidden");
            await Key(web,"Space");
            await FinishPage(web);
            resize(1280,720);
            await WaitForCondition(web,"chapter one","document.querySelector('.bookTop h2')?.textContent==='系白布的箱子'");
            await Snapshot(web,"quay-1280",550);
            await Key(web,"End");
            await WaitFor(web,".vnStage .answers .answer");
            await Snapshot(web,"quay-sign-1280");
            await Click(web,"answer:0");
            await WaitFor(web,"#firstSail[data-step=letter]:not([hidden])");
            await Check(web,"one ship, local voyage","document.querySelectorAll('.navFleetRows [data-wing]').length===1&&document.getElementById('firstSail').textContent.includes('白布')");
            await Snapshot(web,"home-water-1280",900);
            await Key(web,"F1");
            await WaitFor(web,".manualShell");
            foreach(var scene in new[]{"look","plot","land","fight","helm"}){
                await Click(web,"readGuide:"+scene);
                await Check(web,"key index "+scene+" has no lessons, anonymous controls or clipped keys",
                    "(()=>{const a=document.querySelector('.manualShell');return a.querySelectorAll('nav button').length===5&&"+
                    "a.querySelector('[aria-pressed=true]')?.dataset.act==='readGuide:"+scene+"'&&"+
                    "a.querySelectorAll('.manualKeys kbd').length>=10&&!a.innerText.includes('先按')&&"+
                    "[...a.querySelectorAll('button,kbd,.manualKeys span')].every(b=>b.innerText.trim()&&b.scrollWidth<=b.clientWidth+2)})()");
                await Snapshot(web,scene=="helm"?"keys-1280":"keys-"+scene+"-1280",150);
            }
            await Key(web,"F1");
            await WaitForCondition(web,"close key index","!document.querySelector('.manualShell')");
            await Check(web,"flush to independent profile","window.brasswakeClosing()");
            if(files.Read("quick",false)!=saved)throw new Exception("自动存档覆盖了剧情书签");
        }

        private static async Task ReturnToBay(CoreWebView2 web,SaveSlots files) {
            await Click(web,"load:0");
            await WaitFor(web,"#firstSail[data-step=letter]:not([hidden])");
            await Check(web,"after restart, the right log","!document.querySelector('#firstSail').textContent.includes('赤炉港')");
            await Snapshot(web,"bay-letter",920);
            await Key(web,"KeyB");
            await TryWind(web);
            await Key(web,"KeyZ");
            await SailUntil(web,"#firstSail [data-act=\"nav:mentor:do-ahead\"]");
            await Key(web,"KeyW");
            await SailUntil(web,"#firstSail[data-step=cruise] [data-act=\"nav:mentor:do-ahead\"]");
            await Key(web,"KeyW");
            await WaitForCondition(web,"two presses, one moving vessel","document.getElementById('driveMode')?.textContent==='半帆'",true);
            await Snapshot(web,"bay-underway",640);
            await Check(web,"day, night, story, battle and harbour music files",
                "(window.scoreTest='pending',(async()=>{const ctx=new OfflineAudioContext(2,1,48000);for(const n of ['night','watch','stars','port','strait']){const r=await fetch('assets/score-'+n+'.wav');if(!r.ok)return false;const b=await ctx.decodeAudioData(await r.arrayBuffer());if(!(b.duration>30&&b.numberOfChannels===2))return false}return true})().then(q=>window.scoreTest=q).catch(()=>window.scoreTest=false),true)");
            await WaitForCondition(web,"finished reading audio","window.scoreTest!=='pending'");
            await Check(web,"all five WAVs readable","window.scoreTest===true");
            await Check(web,"sailing checkpoint","window.brasswakeClosing()");
        }
    }
}
