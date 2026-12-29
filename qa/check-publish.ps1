# A locked file in a disposable fixture stands in for a running game.
# Never open the user's installation or enumerate their running programs.
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot '..\desktop\Publish.ps1')
$work=Join-Path $PSScriptRoot ('desktop\发布演练 '+[guid]::NewGuid().ToString('N'))
$stage=Join-Path $work 'stage'
$install=Join-Path $work 'Brasswake'
$dist=Join-Path $install 'dist'
[void][IO.Directory]::CreateDirectory((Join-Path $install 'src'))
$sentinel=Join-Path $install 'src\main.js'
[IO.File]::WriteAllText($sentinel,'untouched')
$keys=@('烬潮.exe','烬潮.exe.config','Content/index.html','Content/game/brasswake.js','Content/game/ship-portraits.js','Content/game/brasswake.css','Runtime/Fixture.dll','Content/assets/boat.svg')
foreach($entry in @($keys)+@('不应出现.txt','Content/assets/unused.svg','QA/Saves/slot.0.json')){
    $file=Join-Path $stage $entry
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file))
    [IO.File]::WriteAllText($file,'first')
}
$first=Publish-BrasswakeRelease -Stage $stage -Installation $install -Files $keys -Zip
if($first -ne $install -or !(Test-Path -LiteralPath (Join-Path $install '烬潮.exe'))){throw '应直接在项目根目录安装'}
if(Test-Path -LiteralPath (Join-Path $dist '烬潮')){throw '重复安装到了旧路径'}
$archive=Join-Path $dist '烬潮-Windows-x64.zip'
$before=(Get-FileHash -LiteralPath $archive).Hash
$bad=$false
try { Publish-BrasswakeRelease -Stage $stage -Installation $install -Files @($keys | Where-Object { $_ -ne 'Content/game/ship-portraits.js' }) -Zip }
catch { $bad=$_.Exception.Message.Contains('ship-portraits.js') }
if(-not $bad -or (Get-FileHash -LiteralPath $archive).Hash -ne $before){throw '缺少船像资源的候选包覆盖了安装目录'}
$bad=$false
try { Publish-BrasswakeRelease -Stage $stage -Installation $install -Files ($keys+'Content/game/missing.js') -Zip }
catch { $bad=$_.Exception.Message.Contains('missing.js') }
if(-not $bad -or (Get-FileHash -LiteralPath $archive).Hash -ne $before){throw '不完整的候选包写入了发行目录'}
try { Publish-BrasswakeRelease -Stage $stage -Installation $install -Files ($keys+'src/main.js') -Zip; throw '错误地接受了源码路径' }
catch { if(-not $_.Exception.Message.Contains('异常发行文件')){throw} }
$busy=[IO.File]::Open((Join-Path $first '烬潮.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try{
    [IO.File]::WriteAllText((Join-Path $stage 'Content/index.html'),'second')
    $only=Publish-BrasswakeRelease -Stage $stage -Installation $install -Files $keys -Zip -ArchiveOnly
    if($only -ne $stage -or [IO.File]::ReadAllText((Join-Path $first 'Content/index.html')) -ne 'first' -or
       (Get-ChildItem -LiteralPath $dist -Directory -Filter '烬潮-更新-*').Count -or -not (Test-Path -LiteralPath $archive)){
        throw '仅归档时改动了安装文件或生成了多余副本'
    }
    $second=Publish-BrasswakeRelease -Stage $stage -Installation $install -Files $keys -Zip
    if([IO.Path]::GetDirectoryName($second) -ne $dist -or [IO.Path]::GetFileName($second) -notmatch '^烬潮-更新-[a-f0-9]{10}$'){throw '备用包位置错误'}
    if($second -eq $first -or $busy.ReadByte() -ne 102){throw '未保护占用文件'}
    if([IO.File]::ReadAllText((Join-Path $first 'Content/index.html')) -ne 'first'){throw '正在使用的资源发生变化'}
    if([IO.File]::ReadAllText((Join-Path $second 'Content/index.html')) -ne 'second'){throw '并排发行缺失'}
}finally{$busy.Dispose()}
$third=Publish-BrasswakeRelease -Stage $stage -Installation $install -Files $keys -Zip
if($first -ne $third -or [IO.File]::ReadAllText((Join-Path $third 'Content/index.html')) -ne 'second'){throw '未恢复正常发行'}
$zip=[IO.Compression.ZipFile]::OpenRead($archive)
try{
    $difference=Compare-Object ($keys+'files.sha256') $zip.Entries.FullName
    if($difference){throw '压缩包文件边界错误'}
}finally{$zip.Dispose()}
if([IO.File]::ReadAllText($sentinel) -ne 'untouched'){throw '写入了工程源码'}
if((Get-ChildItem -LiteralPath $install -File -Filter '*.zip').Count){throw '压缩包应在 dist 内'}
# Only this disposable fixture is removed, after all handles were closed.
$done=(Resolve-Path -LiteralPath $work).ProviderPath
if($done -ne $work -or [IO.Path]::GetDirectoryName($done) -ne (Join-Path $PSScriptRoot 'desktop') -or
   [IO.Path]::GetFileName($done) -notmatch '^发布演练 [a-f0-9]{32}$' -or
   (Get-Item -LiteralPath $done).Attributes -band [IO.FileAttributes]::ReparsePoint -or
   (Get-ChildItem -LiteralPath $done -Force -Recurse -Attributes ReparsePoint)){throw '测试目录异常'}
Remove-Item -LiteralPath $done -Recurse -Force
Write-Output 'PASS · 根目录启动、源码隔离、缺文件回退、占用时并排发行、解锁后更新、压缩包仅含清单文件'
