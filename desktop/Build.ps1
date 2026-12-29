[CmdletBinding()]
param([switch]$Zip,[switch]$ArchiveOnly)

$ErrorActionPreference='Stop'
$project=Split-Path -Parent $PSScriptRoot
$pkg='1.0.4402.50'
$sha='CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
$cache=Join-Path $project '.npm-cache\desktop'
$nuget=Join-Path $cache "webview2.$pkg.zip"
$sdk=Join-Path $cache "sdk-$pkg"
$target=Join-Path $cache 'prepare'
. (Join-Path $PSScriptRoot 'Publish.ps1')
$content=Join-Path $target 'Content'
$runtime=Join-Path $target 'Runtime'
$game=Join-Path $content 'game'
$ships=Join-Path $game 'ships'
$art=Join-Path $content 'assets'
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $csc)) { throw '需要 Windows x64 上的 .NET Framework 4.7.2 或更新的 4.x 版本。' }
foreach ($dir in @($cache,$target,$content,$runtime,$game,$ships,$art)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
}
# Serialize publishers while the staging area is in use. A closed process
# releases the OS handle even if a previous build stopped with an error.
$lease=[IO.File]::Open((Join-Path $cache 'publish.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
try {
    $files=@('烬潮.exe','烬潮.exe.config','游玩说明.txt','Content/index.html','Content/game/brasswake.js','Content/game/ship-portraits.js','Content/game/brasswake.css','Content/game/THREE-LICENSE.txt','Content/assets/night-sky.json')
    if (-not (Test-Path -LiteralPath $nuget)) {
        Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$pkg/microsoft.web.webview2.$pkg.nupkg" -OutFile $nuget -TimeoutSec 180
    }
    if ((Get-FileHash -LiteralPath $nuget -Algorithm SHA256).Hash -ne $sha) { throw 'SDK 校验失败，请重新取得固定版本的 NuGet 包。' }
    if (-not (Test-Path -LiteralPath (Join-Path $sdk 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'))) {
        Expand-Archive -LiteralPath $nuget -DestinationPath $sdk -Force
    }
    foreach ($dll in @('lib\net462\Microsoft.Web.WebView2.Core.dll','lib\net462\Microsoft.Web.WebView2.WinForms.dll','runtimes\win-x64\native\WebView2Loader.dll')) {
        Copy-Item -LiteralPath (Join-Path $sdk $dll) -Destination $runtime -Force
        $files+='Runtime/'+[IO.Path]::GetFileName($dll)
    }
    foreach ($file in @('NOTICE.txt','LICENSE.txt')) {
        Copy-Item -LiteralPath (Join-Path $sdk $file) -Destination (Join-Path $runtime "WebView2-$file") -Force
        $files+="Runtime/WebView2-$file"
    }
    Push-Location -LiteralPath $project
    try {
        node tools/build.mjs --desktop --prepare-release
        if ($LASTEXITCODE -ne 0) { throw '打包游戏代码失败' }
        $index=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'Window.html.in'))
        $policy="default-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'"
        $index=$index.Replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="'+$policy+'">')
        [IO.File]::WriteAllText((Join-Path $content 'index.html'),$index,[Text.UTF8Encoding]::new($false))
        # Watch portraits and full-length cards now share the officers sheets.
        # The earlier close-ups remain in the workspace for the visual comparison.
        $assets=Get-ChildItem -LiteralPath 'assets' -File | Where-Object {
            $_.Extension -in @('.png','.svg','.webp','.ogg','.wav','.woff2') -and
            $_.Name -notin @('captains.png','deckhands.png')
        }
        $assets | Copy-Item -Destination $art -Force
        foreach ($part in 'night','watch','stars','port','strait') {
            $source=Join-Path 'assets/score' ($part+'.wav')
            $name='score-'+$part+'.wav'
            if ((Get-Item -LiteralPath $source).Length -lt 44) { throw ('乐段损坏 '+$part) }
            Copy-Item -LiteralPath $source -Destination (Join-Path $art $name) -Force
            $files+=@('Content/assets/'+$name)
        }
        $files+=@($assets | ForEach-Object { 'Content/assets/'+$_.Name })
        Copy-Item -LiteralPath 'assets\night-sky.json' -Destination $art -Force
        $portraits=Get-ChildItem -LiteralPath 'assets\ships' -Filter '*.webp' -File
        $portraits | Copy-Item -Destination $ships -Force
        $files+=@($portraits | ForEach-Object { 'Content/game/ships/'+$_.Name })
        Copy-Item -LiteralPath 'desktop\app.config' -Destination (Join-Path $target '烬潮.exe.config') -Force
        Copy-Item -LiteralPath 'desktop\游玩说明.txt' -Destination $target -Force
        $output=Join-Path $target '烬潮.exe'
        & $csc /nologo /utf8output /codepage:65001 /target:winexe /optimize+ /platform:x64 "/out:$output" '/win32icon:desktop\brasswake.ico' '/win32manifest:desktop\app.manifest' /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.dll /r:System.Core.dll "/r:$runtime\Microsoft.Web.WebView2.Core.dll" "/r:$runtime\Microsoft.Web.WebView2.WinForms.dll" 'desktop\Program.cs' 'desktop\Archive.cs' 'desktop\SelfTest.cs' 'desktop\TestLoad.cs' 'desktop\MeridianCheck.cs' 'desktop\InkCheck.cs'
        if ($LASTEXITCODE -ne 0) { throw '编译桌面程序失败' }
        $directory=Publish-BrasswakeRelease -Stage $target -Installation $project -Files $files -Zip:$Zip -ArchiveOnly:$ArchiveOnly
        Write-Output "桌面版本已生成  $(Join-Path $directory '烬潮.exe')"
    } finally {
        Pop-Location
    }
} finally { $lease.Dispose() }
