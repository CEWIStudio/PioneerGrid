# Run in PowerShell 7 from a prepared SML development environment.
param(
    [Parameter(Mandatory)][string]$Project,
    [string]$Engine,
    [string]$Output = (Join-Path $PSScriptRoot '../../private-releases'),
    [switch]$VerifyOnly,
    [switch]$RequestPublication
)
$ErrorActionPreference = 'Stop'
$id = 'PioneerGridLiveLink'
$plugin = "$Project/Mods/$id"
$descriptor = Get-Content "$PSScriptRoot/$id/$id.uplugin" -Raw | ConvertFrom-Json
$archive = "$Project/Saved/ArchivedPlugins/$id"
$dest = Join-Path $Output $descriptor.VersionName
$targets = [ordered]@{
    Windows = @('FactoryGameSteam','FactoryGameEGS')
    WindowsServer = @('FactoryServer')
    LinuxServer = @('FactoryServer')
}

function Assert-GameClosed {
    if (Get-Process FactoryGame*,FactoryServer*,UnrealEditor -ErrorAction SilentlyContinue) {
        throw 'Close Satisfactory and Unreal Editor before building.'
    }
}
if (!$VerifyOnly) {
    if (!$Engine -or !$env:LINUX_MULTIARCH_ROOT) { throw 'Set -Engine and LINUX_MULTIARCH_ROOT first.' }
    $batch = "$Engine/Engine/Build/BatchFiles"
    $uproject = "$Project/FactoryGame.uproject"
    foreach ($platform in $targets.Keys) {
        $os = if ($platform -eq 'LinuxServer') { 'Linux' } else { 'Win64' }
        foreach ($target in $targets[$platform]) {
            Assert-GameClosed
            & "$batch/Build.bat" $target $os Shipping "-Project=$uproject" -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=2
            if ($LASTEXITCODE) { throw "Failed to build $target $os" }
        }
    }
    Assert-GameClosed
    & "$batch/Build.bat" FactoryEditor Win64 Development "-Project=$uproject" -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=2
    if ($LASTEXITCODE) { throw 'Editor build failed' }
    & "$batch/RunUAT.bat" "-ScriptsForProject=$uproject" PackagePlugin "-project=$uproject" -clientconfig=Shipping -serverconfig=Shipping -utf8output "-DLCName=$id" -skipbuild -platform=Win64 -server -serverplatform=Win64+Linux -nocompileeditor -installed -merge
    if ($LASTEXITCODE) { throw 'Alpakit packaging failed' }
}

function Read-Manifest($zip, $path) {
    $reader = [IO.StreamReader]::new($zip.GetEntry($path).Open())
    try { return ($reader.ReadToEnd() | ConvertFrom-Json) } finally { $reader.Dispose() }
}
function Get-EntryHash($entry) {
    $stream = $entry.Open()
    try { return (Get-FileHash -InputStream $stream).Hash } finally { $stream.Dispose() }
}
function Get-RuntimeFiles($zip) {
    # Keep compiler symbols in the local Alpakit archives only.
    $zip.Entries | Where-Object { $_.FullName -notmatch '\.(pdb|debug|sym)$' }
}
function Copy-RuntimeArchive($name) {
    $src = [IO.Compression.ZipFile]::OpenRead("$archive/$name")
    try {
        $stream = [IO.File]::Create("$dest/$name")
        $outZip = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($entry in Get-RuntimeFiles $src) {
                $item = $outZip.CreateEntry($entry.FullName)
                $item.ExternalAttributes = $entry.ExternalAttributes
                $item.LastWriteTime = $entry.LastWriteTime
                $inputStream = $entry.Open()
                $outputStream = $item.Open()
                try { $inputStream.CopyTo($outputStream) }
                finally { $outputStream.Dispose(); $inputStream.Dispose() }
            }
        } finally { $outZip.Dispose() }
    } finally { $src.Dispose() }
}
$merged = [IO.Compression.ZipFile]::OpenRead("$archive/$id.zip")
$expected = @()
try {
    foreach ($platform in $targets.Keys) {
        $os = if ($platform -eq 'LinuxServer') { 'Linux' } else { 'Win64' }
        $zip = [IO.Compression.ZipFile]::OpenRead("$archive/$id-$platform.zip")
        try {
            $meta = Read-Manifest $zip "$id.uplugin"
            if ($meta.SemVersion -ne $descriptor.SemVersion -or $meta.FriendlyName -ne $descriptor.FriendlyName -or
                $meta.GameVersion -ne $descriptor.GameVersion -or $meta.Modules.Name -ne $id) { throw "Unexpected metadata for $platform" }
            foreach ($dep in $descriptor.Plugins) {
                if (!($meta.Plugins | Where-Object { $_.Name -eq $dep.Name -and $_.Enabled -and $_.SemVersion -eq $dep.SemVersion })) {
                    throw "Missing dependency $($dep.Name)"
                }
            }
            $files = @("$id.uplugin",'Resources/Icon128.png')
            foreach ($extension in 'pak','ucas','utoc') {
                $files += "Content/Paks/$platform/${id}FactoryGame-$platform.$extension"
            }
            foreach ($target in $targets[$platform]) {
                $path = "Binaries/$os/$target-$os-Shipping.modules"
                $manifest = Read-Manifest $zip $path
                $binary = if ($os -eq 'Linux') { "lib$target-$id-Linux-Shipping.so" } else { "$target-$id-Win64-Shipping.dll" }
                if ($manifest.BuildId -ne 'SML' -or $manifest.Modules.$id -ne $binary) { throw "Invalid manifest $path" }
                $files += $path, "Binaries/$os/$binary"
            }
            foreach ($file in $files) {
                $hash = Get-EntryHash $zip.GetEntry($file)
                if ($hash -ne (Get-EntryHash $merged.GetEntry("$platform/$file"))) { throw "Mismatched $platform/$file" }
                if ($file -match '\.(dll|so|png)$' -and $hash -ne (Get-FileHash "$plugin/$file").Hash) { throw "Stale $file" }
                $expected += "$platform/$file"
            }
            if (Compare-Object $files (Get-RuntimeFiles $zip).FullName -CaseSensitive) { throw "Unexpected files for $platform" }
        } finally { $zip.Dispose() }
    }
    if (Compare-Object $expected (Get-RuntimeFiles $merged).FullName -CaseSensitive) { throw 'Unexpected merged archive contents' }
} finally { $merged.Dispose() }
New-Item -ItemType Directory -Force $dest | Out-Null
$names = @("$id.zip") + @($targets.Keys | ForEach-Object { "$id-$_.zip" })
foreach ($name in $names) { Copy-RuntimeArchive $name }
Copy-Item "$plugin/Resources/Icon128.png" "$dest/pioneergrid.png"
Copy-Item "$PSScriptRoot/SMR.md" $dest
$names | ForEach-Object { "$((Get-FileHash "$dest/$_").Hash)  $_" } | Set-Content "$dest/SHA256SUMS.txt" -Encoding ascii
Get-Content "$dest/SHA256SUMS.txt"
if ($RequestPublication) {
    $request = [ordered]@{
        version = $descriptor.VersionName
        checksums = (Get-FileHash "$dest/SHA256SUMS.txt").Hash.ToLowerInvariant()
        publish = $true
    }
    $request | ConvertTo-Json | Set-Content "$PSScriptRoot/release-request.json" -Encoding utf8NoBOM
    Write-Output "Create a GitHub draft for livelink-v$($request.version) targeting main. Attach the four ZIPs and SHA256SUMS.txt before pushing release-request.json."
}
