# Each observation uses a separate, verified unpack and a generated save.
# Measure the installed scripts first, then the instrumented copy separately.
[CmdletBinding()]
param([switch]$Timing,[switch]$FirstVoyage,[switch]$NoReportPrint)
if($NoReportPrint -and !$Timing){throw '仅可在隔离的计时对照中使用'}
$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $project
try {
    $check=@(& ./desktop/Verify.ps1 -FilesOnly)
    $line=@($check | Where-Object {$_ -like '独立解压测试目录 *'})
    if ($line.Count -ne 1) {throw '未定位到隔离副本'}
    $work=(Resolve-Path -LiteralPath ($line[0] -replace '^独立解压测试目录 +','')).ProviderPath
    $scratch=(Resolve-Path -LiteralPath 'qa/desktop').ProviderPath
    if ((Split-Path -Parent $work) -cne $scratch -or (Split-Path -Leaf $work) -cnotmatch '^解压 试航 [a-f0-9]{32}$') {throw '不是隔离测试目录'}
    $exe=Join-Path $work '烬潮.exe'
    if ((Get-FileHash -LiteralPath (Join-Path $work 'files.sha256')).Hash -ne (Get-FileHash -LiteralPath 'files.sha256').Hash) {throw '程序与包版本不一致'}
    Write-Output $line[0]
    if ($Timing) {
        $trial=if($NoReportPrint){'report-lite'}else{'full'}
        & node tools/build.mjs --desktop --asset-study $work P $trial
        if ($LASTEXITCODE -ne 0) {throw '分段计时构建失败'}
    }
    $id=[guid]::NewGuid().ToString('N')
    if($FirstVoyage){
        $fixture=Get-Content -LiteralPath 'qa/desktop-first-voyage.json' -Encoding utf8 -Raw | ConvertFrom-Json
        if($fixture.processes -ne 2 -or $fixture.savedCargo -ne 12 -or $fixture.sha256 -ne (Get-FileHash -LiteralPath 'dist/烬潮-Windows-x64.zip').Hash){throw '请先用当前包生成两段首航记录'}
        & node qa/withdrawal-sample.mjs $work $id $fixture.diagnostic
    }else{
        & node qa/withdrawal-sample.mjs $work $id
    }
    if ($LASTEXITCODE -ne 0) {throw '建立撤退测试档失败'}
    $desk=Join-Path $work ('QA\'+$id)
    $proc=Start-Process -FilePath $exe -WorkingDirectory $work -ArgumentList @('--resume-battle',$id) -WindowStyle Hidden -PassThru
    if (!$proc.WaitForExit(120000) -or $proc.ExitCode -ne 0) {throw "复测未通过，查 $desk\test.txt"}
    $raw=Get-Content -LiteralPath (Join-Path $desk 'test.txt') -Encoding utf8
    foreach ($entry in @('Background test without focus = True','restored pending signal = true','delivered rear order = true','withdrawal is a manoeuvre = true','returned to sea = true','record post-battle fix = true','PASS')) {
        if ($raw -cnotcontains $entry) {throw "缺少记录 $entry"}
    }
    $readings=@($raw | Where-Object {$_ -like 'view intervals ms withdrawal *'})
    if ($readings.Count -ne 1) {throw '缺少撤离时序读数'}
    $sample=($readings[0] -replace '^view intervals ms withdrawal ','') | ConvertFrom-Json -Depth 25
    if ($Timing -and !($sample.trace.spikes | Where-Object {$_.outcome})) {throw '没有记录战报阶段'}
    $scriptHash=(Get-FileHash -LiteralPath (Join-Path $work 'Content/game/brasswake.js')).Hash
    $report=[ordered]@{
        fixture=if($FirstVoyage){'first-voyage'}else{'withdrawal-sample'}
        timed=[bool]$Timing
        suppressReportPrint=[bool]$NoReportPrint
        sourceManifest=(Get-FileHash -LiteralPath (Join-Path $work 'files.sha256')).Hash
        observedScript=$scriptHash
        diagnostic=[IO.Path]::GetRelativePath($project,$desk)
        sample=$sample
    }
    $report | ConvertTo-Json -Depth 25 | Set-Content -LiteralPath (Join-Path $desk 'withdrawal-metric.json') -Encoding utf8
    Write-Output ('withdrawal '+$sample.samples+' samples, max '+$sample.max+' ms at '+$sample.atMs+' ms')
    if ($Timing) {$sample.trace.portraits | ConvertTo-Json -Compress; $sample.trace.spikes | Where-Object {$_.outcome} | ConvertTo-Json -Compress -Depth 8}
} finally {Pop-Location}
