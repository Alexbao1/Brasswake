# The installation shares its root with the project. Only staged files on
# the release allowlist can be copied or packed. Never mirror the project.
function Publish-BrasswakeRelease {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$Stage,
        [Parameter(Mandatory)][string]$Installation,
        [Parameter(Mandatory)][string[]]$Files,
        [switch]$Zip,
        [switch]$ArchiveOnly
    )
    $ErrorActionPreference='Stop'
    if($ArchiveOnly -and -not $Zip) { throw '仅打压缩包需要 -Zip' }
    $Stage=(Resolve-Path -LiteralPath $Stage).Path
    $seen=@{}
    $names=foreach($item in $Files) {
        $key=$item.Replace('\','/')
        if($key -notmatch '^(烬潮\.exe(\.config)?|游玩说明\.txt|Runtime/[^/]+|Content/(index\.html|(assets|game|game/ships)/[^/]+))$' -or
           $key -match '[:\r\n]|(^|/)\.{1,2}($|/)' -or $seen.ContainsKey($key)) { throw "异常发行文件  $key" }
        $path=Join-Path $Stage $key
        if(-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "缺少发行文件  $key" }
        $seen[$key]=(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
        $key
    }
    foreach($file in '烬潮.exe','烬潮.exe.config','Content/index.html','Content/game/brasswake.js','Content/game/ship-portraits.js','Content/game/brasswake.css') {
        if(-not $seen.ContainsKey($file)) { throw "清单缺少必要文件  $file" }
    }
    $names=@($names | Sort-Object)
    $manifest=foreach($name in $names) { $seen[$name]+'  '+$name }
    [IO.File]::WriteAllLines((Join-Path $Stage 'files.sha256'),[string[]]$manifest,[Text.UTF8Encoding]::new($false))
    $names+='files.sha256'
    $destination=[IO.Directory]::CreateDirectory($Installation).FullName
    if ($destination -eq $Stage) { throw '打包缓存和安装目录不能相同' }
    $Distribution=Join-Path $destination 'dist'
    foreach($dir in 'Content','Content/assets','Content/game','Content/game/ships','Runtime','dist') {
        $part=Join-Path $destination $dir
        if(Test-Path -LiteralPath $part) {
            $entry=Get-Item -LiteralPath $part -Force
            if(-not $entry.PSIsContainer -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "安装子目录异常  $part" }
        }
    }
    [void][IO.Directory]::CreateDirectory($Distribution)
    $tag=[guid]::NewGuid().ToString('N')
    # Preflight ALL files, including the EXE and loaded DLLs, before copying
    # even one texture. Never close an instance or ask another process to exit.
    foreach($name in $names) {
        if($ArchiveOnly) { break }
        $out=Join-Path $destination $name
        if(-not (Test-Path -LiteralPath $out)) { continue }
        $entry=Get-Item -LiteralPath $out -Force
        if($entry.PSIsContainer -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "安装文件异常  $out" }
        try {
            $probe=[IO.File]::Open($out,[IO.FileMode]::Open,[IO.FileAccess]::Write,[IO.FileShare]::None)
            $probe.Dispose()
        } catch [IO.IOException],[UnauthorizedAccessException] {
            $destination=Join-Path $Distribution ('烬潮-更新-'+$tag.Substring(0,10))
            Write-Warning "原目录有文件正被使用，保留原游戏，新版另存到 $destination"
            break
        }
    }
    if($Zip) {
        # Finish the complete new archive before replacing the previous ZIP.
        $archive=Join-Path $Distribution '烬潮-Windows-x64.zip'
        $candidate=Join-Path $Distribution ('.brasswake-'+$tag+'.tmp')
        $stream=[IO.Compression.ZipFile]::Open($candidate,[IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach($name in $names) {
                [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($stream,(Join-Path $Stage $name),$name,[IO.Compression.CompressionLevel]::Optimal)
            }
        } finally { $stream.Dispose() }
        [IO.File]::Move($candidate,$archive,$true)
    }
    # Diagnostic builds exercise the same allowlist and ZIP without replacing
    # an installation under test or leaving a new parallel copy for every run.
    if($ArchiveOnly) { return $Stage }
    foreach($name in $names) {
        $out=Join-Path $destination $name
        [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out))
        [IO.File]::Copy((Join-Path $Stage $name),$out,$true)
    }
    foreach($name in $seen.Keys) {
        if((Get-FileHash -LiteralPath (Join-Path $destination $name) -Algorithm SHA256).Hash -ne $seen[$name]) {
            throw "发行目录校验失败  $name"
        }
    }
    return $destination
}
