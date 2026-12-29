[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$Samples,
 [ValidateSet('enter','watch','save','backup','withdraw','sail')][string[]]$Cases=@('enter','watch','sail','withdraw','save','backup')
)
$ErrorActionPreference='Stop'
$project=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..\..')).Path
$version=(Get-Content -LiteralPath (Join-Path $project 'package.json') -Raw -Encoding utf8 | ConvertFrom-Json).version
$zip=Join-Path $project 'dist\烬潮-Windows-x64.zip'
$sha=(Get-FileHash -LiteralPath $zip).Hash
$work=Join-Path $project ('qa\desktop\白鲸湾提前接敌 '+[guid]::NewGuid().ToString('N'))
$inputs=@{
    approach=@('Fixtures\approach.json','95278DECD61D28F322540072D0515555709815B19942698857744466B37B4521')
    save=@('OriginalSave\slot.0.json','56B753E8B70D5760AB3D82D4BA5717091FFEACACA56861C7F4B40F77734B1143')
    backup=@('OriginalSave\slot.0.json.bak','D789F7F18D92920D8A757D2E7B7ECBF9DC3B73F82687AF8F8F0EE9A9D4CE19F4')
}
function Assert-ContactCopies {
    foreach($p in $inputs.Values){
        if ((Get-FileHash -LiteralPath (Join-Path $Samples $p[0])).Hash -ne $p[1]) {throw ('样本变化 '+$p[0])}
    }
}
Assert-ContactCopies
Expand-Archive -LiteralPath $zip -DestinationPath $work
$exe=Join-Path $work '烬潮.exe'
if ((Get-Item -LiteralPath $exe).VersionInfo.FileVersion -ne "$version.0"){throw '程序版本不匹配'}
if ((Get-FileHash -LiteralPath $zip).Hash -ne $sha) {throw '展开时文件变化'}
if ((Get-FileHash -LiteralPath (Join-Path $project 'files.sha256')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $work 'files.sha256')).Hash){throw '游戏目录与发行包清单不一致'}
$listed=@{}
foreach($line in Get-Content -LiteralPath (Join-Path $work 'files.sha256') -Encoding utf8){
    if($line -notmatch '^([0-9A-F]{64})  (.+)$'){throw '清单格式异常'}
    $path=[IO.Path]::GetFullPath((Join-Path $work $Matches[2]))
    if(!$path.StartsWith($work+'\',[StringComparison]::OrdinalIgnoreCase) -or $listed.ContainsKey($path)){throw '清单目录异常'}
    if((Get-FileHash -LiteralPath $path).Hash -ne $Matches[1]){throw '文件不匹配'}
    $listed[$path]=$true
}
if (@(Get-ChildItem -LiteralPath $work -Recurse -File).Count -ne $listed.Count+1){throw '压缩包多出文件'}
Write-Output "$version  $sha  $($listed.Count) files"
Write-Output $work
foreach ($case in $Cases){
    $id=[guid]::NewGuid().ToString('N')
    $key='m19-early-'+$case
    $dir=Join-Path $work ('QA\'+$id)
    New-Item -ItemType Directory -Path (Join-Path $dir 'Saves')|Out-Null
    Write-Output "$key $id"
    $sample=Join-Path $dir ($key+'.json')
    if ($case -eq 'sail'){
        & node (Join-Path $PSScriptRoot 'samples.mjs') --sail $sample
        if ($LASTEXITCODE) {throw '从接战圈外驶入样本失败'}
    }else {
        $file=if($case -in @('save','backup')){$inputs[$case]}else{$inputs.approach}
        Copy-Item -LiteralPath (Join-Path $Samples $file[0]) -Destination $sample
        if ((Get-FileHash -LiteralPath $sample).Hash -ne $file[1]) {throw '副本不匹配'}
    }
    Set-Content -LiteralPath (Join-Path $dir 'coasts.txt') -Value $key -Encoding utf8NoBOM
    Copy-Item -LiteralPath $sample -Destination (Join-Path $dir 'Saves\slot.0.json')
    Set-Content -LiteralPath (Join-Path $dir 'test.txt') -Value "Early contact QA $version" -Encoding utf8NoBOM
    $proc=Start-Process -FilePath $exe -WorkingDirectory $work -ArgumentList @('--coast-test',$id) -WindowStyle Hidden -PassThru
    if(!$proc.WaitForExit(240000)){throw "独立测试超时 $id"}
    $log=Get-Content -LiteralPath (Join-Path $dir 'test.txt') -Encoding UTF8
    if($proc.ExitCode -ne 0 -or $log[-1] -ne 'PASS'){throw "自检未通过 $id"}
    if(!(Test-Path -LiteralPath (Join-Path $dir ($key+'.png')))){throw '缺少实拍'}
    & node (Join-Path $PSScriptRoot 'samples.mjs') --verify $dir $key $sha
    if ($LASTEXITCODE){throw "战斗档核验未通过 $id"}
    Assert-ContactCopies
}
