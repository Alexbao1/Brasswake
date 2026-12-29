[CmdletBinding()]
param(
    [switch]$FilesOnly,[switch]$FirstVoyage,[switch]$LegacyVoyage,[switch]$Helm,[switch]$Coasts,[string]$Views='',
    [ValidateSet('A','C','P')][string]$Study,
    [ValidatePattern('^[a-z0-9-]{1,24}$')][string]$Revision,
    [ValidateSet('before','fleet-only','fast-play','full')][string]$Trial='full',[switch]$Trace
)
$ErrorActionPreference='Stop'
if ($Trace -and $Study -ne 'P') { throw '渲染跟踪仅在独立战斗对照中启用' }
$project=Split-Path -Parent $PSScriptRoot
$zip=Join-Path $project 'dist\烬潮-Windows-x64.zip'
if (-not (Test-Path -LiteralPath $zip)) { throw '请先运行 npm run desktop:zip' }
$work=Join-Path $project ('qa\desktop\解压 试航 '+[guid]::NewGuid().ToString('N'))
# Keep this run tied to the archive actually unpacked, even if someone
# publishes a different build while the isolated process is still running.
$packageId=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
Expand-Archive -LiteralPath $zip -DestinationPath $work
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $packageId) { throw '解压时版本发生变化，请复核新包' }
Write-Output ("独立解压测试目录  "+$work)
$manifest=Get-Content -LiteralPath (Join-Path $work 'files.sha256') -Encoding utf8
$seen=@{}
foreach ($entry in $manifest) {
    if ($entry -notmatch '^([0-9A-F]{64})  (.+)$') { throw "清单格式异常  $entry" }
    $expected=$Matches[1]
    $name=$Matches[2]
    $path=[IO.Path]::GetFullPath((Join-Path $work $name))
    if (-not $path.StartsWith($work+'\',[StringComparison]::OrdinalIgnoreCase) -or $seen.ContainsKey($path)) { throw "清单路径异常  $name" }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $expected) { throw "文件校验失败  $name" }
    $seen[$path]=$true
}
foreach ($file in (Get-ChildItem -LiteralPath $work -Recurse -File)) {
    if ($file.FullName -ne (Join-Path $work 'files.sha256') -and -not $seen.ContainsKey($file.FullName)) { throw "发现未列入清单的文件  $($file.Name)" }
}
$header=(Get-Item -LiteralPath (Join-Path $work '烬潮.exe')).VersionInfo
$version=(Get-Content -LiteralPath (Join-Path $project 'package.json') -Raw -Encoding utf8 | ConvertFrom-Json).version
if ($header.FileVersion -ne "$version.0") { throw "程序版本 $($header.FileVersion) 与工程版本 $version 不一致" }
if ($header.Comments -ne 'Brasswake · 断瓷海') { throw '程序属性中海域名与主菜单不一致' }
Write-Output ("校验通过  "+$seen.Count+" 个文件  "+$header.FileVersion+'  '+$header.Comments)
if ($FilesOnly) { return }
function Invoke-BrasswakeDiagnostic([string[]]$Arguments) {
    $proc=Start-Process -FilePath (Join-Path $work '烬潮.exe') -WorkingDirectory $work -ArgumentList $Arguments -WindowStyle Hidden -PassThru
    # Reopening the first voyage covers the salvage run, a real return to
    # port, the flag drill and a second sailing to a moving patrol. Keep the
    # existing per-action waits in SelfTest, allow for all four phases here.
    $timeoutSeconds=if ($Arguments -contains '--reopen-test') { 960 } else { 235 }
    if (-not $proc.WaitForExit(1000*$timeoutSeconds)) { throw "桌面自检在 $timeoutSeconds 秒内没有结束" }
    if ($proc.ExitCode -ne 0) { throw "自检进程退出码 $($proc.ExitCode)，请检查测试目录内的 QA 日志" }
}
if ($Study) {
    if (-not $Coasts) { throw '对照须在独立海岸自检中启动' }
    Write-Output ("实机对照 " + $Study + " 组，仅在独立副本中重建测量代码")
    Push-Location -LiteralPath $project
    try {
        & node tools/build.mjs --desktop --asset-study $work $Study $Trial
        if ($LASTEXITCODE -ne 0) { throw '实机对照编译失败' }
        if ($Trace) {
            $runtime=Join-Path $work 'Runtime'
            $output=Join-Path $work '烬潮.exe'
            $csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
            & $csc /nologo /define:BATTLE_TRACE /utf8output /codepage:65001 /target:winexe /optimize+ /platform:x64 "/out:$output" '/win32icon:desktop\brasswake.ico' '/win32manifest:desktop\app.manifest' /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.dll /r:System.Core.dll "/r:$runtime\Microsoft.Web.WebView2.Core.dll" "/r:$runtime\Microsoft.Web.WebView2.WinForms.dll" 'desktop\Program.cs' 'desktop\Archive.cs' 'desktop\SelfTest.cs' 'desktop\TestLoad.cs' 'qa\BattleTrace.cs'
            if ($LASTEXITCODE -ne 0) { throw '隔离跟踪程序编译失败' }
        }
    } finally { Pop-Location }
    $Views=if($Study -eq 'P'){'battle-cadence'}else{'wharf'}
}
if ($Coasts) {
    $id=[guid]::NewGuid().ToString('N')
    $desk=Join-Path $work ('QA\'+$id)
    $list=@($Views -split ',' | Where-Object { $_ })
    $generator=if($list.Count -and @($list|Where-Object {$_ -notlike 'm19-*'}).Count -eq 0){'desktop\Scenes19.mjs'}else{'tools\coast-views.mjs'}
    & node (Join-Path $project $generator) $desk @list
    if ($LASTEXITCODE -ne 0) { throw '海岸测试档生成失败' }
    Invoke-BrasswakeDiagnostic @('--coast-test',$id)
    foreach ($photo in (Get-Content -LiteralPath (Join-Path $desk 'coasts.txt'))) {
        if (-not (Test-Path -LiteralPath (Join-Path $desk ($photo+'.png')) -PathType Leaf)) { throw "复拍缺失 $photo" }
    }
    $log=Get-Content -LiteralPath (Join-Path $desk 'test.txt') -Encoding utf8
    if ($log[-1] -ne 'PASS') { throw '海岸复拍异常' }
    if ($Study) {
        $meta=Get-FileHash -LiteralPath (Join-Path $work 'Content/game/brasswake.css') -Algorithm SHA256
        $scenes=if($Study -eq 'P'){@()}else{@('near','far','glance')}
        if ($Study -eq 'P' -and -not ($log -like '*"trace":{*')) { throw '缺少战斗阶段读数' }
        foreach ($scene in $scenes) {
            if (-not (Test-Path -LiteralPath (Join-Path $desk ('study-'+$scene+'.png')) -PathType Leaf)) { throw "模型样片缺失 $scene" }
        }
        $label=if($Revision){$Revision+'-'+$Study}else{$Study}
        [ordered]@{
            group=$Study
            trial=$Trial
            timeline=[bool]$Trace
            css=$meta.Hash
            base=$packageId
            script=(Get-FileHash -LiteralPath (Join-Path $work 'Content/game/brasswake.js') -Algorithm SHA256).Hash
            diagnostic=[IO.Path]::GetRelativePath($project,$desk)
            log=$log
        } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $project ('qa/desk-study-'+$label+'.json')) -Encoding utf8
        $log | Where-Object { $_ -like 'QA sample*' -or $_ -like '*sample near*' -or $_ -like '*sample far*' -or $_ -like '*sample glance*' }
        if ($Study -eq 'P') {
            foreach($line in $log) {
                if($line -match '^view intervals ms (\S+) (\{.*\})$'){
                    $name=$Matches[1]
                    $frame=$Matches[2] | ConvertFrom-Json
                    Write-Output "$name p95=$($frame.p95) max=$($frame.max) samples=$($frame.samples)"
                }
            }
        }
        Write-Output "独立实机对照已记录。"
        return
    }
    [ordered]@{
        sha256=$packageId
        diagnostic=[IO.Path]::GetRelativePath($project,$desk)
        log=$log
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $project 'qa\desktop-coast.json') -Encoding utf8
    $log | Where-Object { $_ -like '*median*' }
    Write-Output '独立版海岸复拍通过。'
    return
}
if ($Helm) {
    Invoke-BrasswakeDiagnostic @('--helm-test')
    $desk=Get-ChildItem -LiteralPath (Join-Path $work 'QA') -Directory | Select-Object -First 1
    foreach ($photo in 'swift','freight','winch','night-harbour','guide-star','star-turn','cloud-turn','night-rain','downpour','rain-wall','mist') {
        if (-not (Test-Path -LiteralPath (Join-Path $desk.FullName ($photo+'.png')) -PathType Leaf)) { throw "实船截图缺失 $photo" }
    }
    $log=Get-Content -LiteralPath (Join-Path $desk.FullName 'test.txt') -Encoding utf8
    if ($log[-1] -ne 'PASS') { throw '船台与夜航自检异常' }
    [ordered]@{
        sha256=$packageId
        diagnostic=[IO.Path]::GetRelativePath($project,$desk.FullName)
        log=$log
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $project 'qa\desktop-helm.json') -Encoding utf8
    Write-Output '独立船台、夜间靠泊与观星自检通过。'
    return
}
if (-not $LegacyVoyage) {
    Invoke-BrasswakeDiagnostic @('--tide-test')
    $profile=@(Get-ChildItem -LiteralPath (Join-Path $work 'QA') -Directory)
    if ($profile.Count -ne 1) { throw '缺少本次序章的单独存档' }
    $place=$profile[0].FullName
    $book=Get-Content -LiteralPath (Join-Path $place 'Saves\quick.json') -Raw -Encoding utf8 | ConvertFrom-Json -Depth 95
    if ($book.c.story.at -ne 't_ash' -or $book.c.story.pack -ne 'meridian-v1') { throw '剧情快存没有写在专属档内' }
    Invoke-BrasswakeDiagnostic @('--reopen-tide',$profile[0].Name)
    $log=Get-Content -LiteralPath (Join-Path $place 'test.txt') -Encoding utf8
    $state=Get-Content -LiteralPath (Join-Path $place 'Saves\slot.0.json') -Raw -Encoding utf8 | ConvertFrom-Json -Depth 95
    if (@($log | Where-Object { $_ -eq 'PASS' }).Count -ne 2 -or $state.c.story.at -ne 't_bill' -or
        !$state.c.cruise.underway -or !$state.c.cruise.plotByHand -or $state.c.fleet.Count -ne 1 -or
        $state.c.ships[0].type -ne 'freight' -or $state.c.tide.outcome -ne 'saved') { throw '序章实战、新首航或读回不完整' }
    $record=if($FirstVoyage){'desktop-first-voyage.json'}else{'desktop-last.json'}
    [ordered]@{
        zip=(Split-Path -Leaf $zip)
        sha256=$packageId
        verifiedFiles=$seen.Count
        processes=2
        diagnostic=[IO.Path]::GetRelativePath($project,$place)
        log=$log
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $project ('qa\'+$record)) -Encoding utf8
    Write-Output '序章、故事快读、首航与第二进程读回通过。'
    return
}
$sample=Join-Path $work ('QA\'+[guid]::NewGuid().ToString('N'))
& node (Join-Path $project 'desktop\Scenes19.mjs') $sample 'm19-legacy'
if($LASTEXITCODE -ne 0){throw '旧故事试航样本生成失败'}
Copy-Item -LiteralPath (Join-Path $sample 'm19-legacy.json') -Destination (Join-Path $work 'QA\old19.json')
Invoke-BrasswakeDiagnostic @('--self-test')
$profile=@(Get-ChildItem -LiteralPath (Join-Path $work 'QA') -Directory | Where-Object { $_.FullName -ne $sample })
if ($profile.Count -ne 1) { throw '未找到本次自检独立存档' }
Invoke-BrasswakeDiagnostic @('--reopen-test',$profile[0].Name)
if ($FirstVoyage) {
    $log=Get-Content -LiteralPath (Join-Path $profile[0].FullName 'test.txt') -Encoding utf8
    $state=Get-Content -LiteralPath (Join-Path $profile[0].FullName 'Saves\slot.0.json') -Encoding utf8 -Raw | ConvertFrom-Json -Depth 90
    if (@($log | Where-Object { $_ -eq 'PASS' }).Count -ne 2 -or $state.c.cargo.grain.q -ne 12 -or -not $state.c.battle) { throw '首航的打捞、读档或接战检查未通过' }
    [ordered]@{
        zip=(Split-Path -Leaf $zip)
        sha256=$packageId
        verifiedFiles=$seen.Count
        processes=2
        savedCargo=$state.c.cargo.grain.q
        diagnostic=[IO.Path]::GetRelativePath($project,$profile[0].FullName)
        log=$log
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $project 'qa\desktop-first-voyage.json') -Encoding utf8
    Write-Output '桌面首航通过，已打捞 12 箱并保存交战。'
    return
}
Invoke-BrasswakeDiagnostic @('--resume-battle',$profile[0].Name)
$battle=Get-Content -LiteralPath (Join-Path $profile[0].FullName 'Saves\slot.0.json') -Encoding utf8 -Raw | ConvertFrom-Json -Depth 90
if ($battle.c.cargo.grain.q -ne 12 -or -not $battle.c.cruise.underway -or $battle.c.battle) { throw '退回大海后的货舱或航行状态异常' }
Invoke-BrasswakeDiagnostic @('--resume-roster',$profile[0].Name)
Invoke-BrasswakeDiagnostic @('--verify-roster',$profile[0].Name)
$log=Get-Content -LiteralPath (Join-Path $profile[0].FullName 'test.txt') -Encoding utf8
$log
if (@($log | Where-Object { $_ -eq 'PASS' }).Count -ne 5) { throw '首次启动或重启读档未通过' }
$state=Get-Content -LiteralPath (Join-Path $profile[0].FullName 'Saves\slot.0.json') -Encoding utf8 -Raw | ConvertFrom-Json -Depth 90
$logbook=$state.c.memories
if ($logbook.Count -ne 1 -or $logbook[0].won -or -not $logbook[0].atSea -or $logbook[0].log[0].shots -lt 1) { throw '战报、炮弹数或撤离结算异常' }
if ($state.c.cargo.grain.q -ne 12) { throw '航行货物丢失' }
$captain=$state.c.watch.posts.'4'.captain
$parts=@(($state.c.ships | Where-Object { $_.id -eq 4 }).relics)
if (($state.c.fleet -join ',') -ne '1,4' -or $captain -ne 'lin' -or ($parts -join ',') -ne 'echo,lamp' -or $state.c.cruise.underway -or $state.c.watch.meetings.lin.reply -ne 0) { throw '重开游戏后船长、故事选择或珍藏件未能保持' }
Write-Output '五个独立桌面进程均通过测试。'
# An isolated, intentionally incomplete copy should stop before creating a renderer.
$missing=Join-Path $profile[0].FullName '不完整副本'
New-Item -ItemType Directory -Path $missing | Out-Null
foreach ($binary in @('烬潮.exe','烬潮.exe.config')) { Copy-Item -LiteralPath (Join-Path $work $binary) -Destination $missing }
$proc=Start-Process -FilePath (Join-Path $missing '烬潮.exe') -WorkingDirectory $missing -ArgumentList '--self-test' -WindowStyle Hidden -PassThru
if (-not $proc.WaitForExit(15000) -or $proc.ExitCode -ne 1) { throw '缺失资源时应退出并报告原因' }
$negative=Get-ChildItem -LiteralPath (Join-Path $missing 'QA') -Recurse -File -Filter test.txt | Select-Object -First 1
if (-not (Select-String -LiteralPath $negative.FullName -SimpleMatch 'Content/index.html' -Encoding utf8)) { throw '缺失资源未正确定位' }
Write-Output '缺失游戏内容时已定位到 Content/index.html。'
[ordered]@{
    zip=(Split-Path -Leaf $zip)
    sha256=$packageId
    verifiedFiles=$seen.Count
    processes=5
    captain=$captain
    rareParts=$parts
    savedCargo=$state.c.cargo.grain.q
    reports=$logbook.Count
    shots=$logbook[0].log[0].shots
    missingContentDetected=$true
    diagnostic=[IO.Path]::GetRelativePath($project,$profile[0].FullName)
    log=$log
} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $project 'qa\desktop-last.json') -Encoding utf8
