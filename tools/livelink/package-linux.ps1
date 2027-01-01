param(
    [Parameter(Mandatory)][string]$Project,
    [string]$Output = (Join-Path $PSScriptRoot '../../private-releases')
)
$ErrorActionPreference = 'Stop'
$id = 'PioneerGridLiveLink'
$plugin = Join-Path $Project "Mods/$id"
$bin = Join-Path $plugin 'Binaries/Linux'
$meta = Get-Content "$plugin/$id.uplugin" -Raw | ConvertFrom-Json
$manifest = Get-Content "$bin/FactoryServer-Linux-Shipping.modules" -Raw | ConvertFrom-Json
$filename = $manifest.Modules.$id
if ($filename -ne "libFactoryServer-$id-Linux-Shipping.so" -or $manifest.Modules.PSObject.Properties.Name.Count -ne 1) {throw 'Unexpected modules'}
if (!($meta.Plugins | Where-Object { $_.Name -eq 'FicsitRemoteMonitoring' -and $_.Enabled -and !$_.Optional })) {throw 'Missing FRM dependency'}
$bytes = [IO.File]::ReadAllBytes("$bin/$filename")
if ([BitConverter]::ToString($bytes,0,6) -ne '7F-45-4C-46-02-01' -or [BitConverter]::ToUInt16($bytes,18) -ne 62) {throw 'Not Linux x86-64'}
$name = "$id-$($meta.VersionName)-LinuxServer.zip"
New-Item -ItemType Directory -Force $Output | Out-Null
$dest = Join-Path $Output $name
# Same module manifest convention as Alpakit, no content cooking for code-only plugins.
$manifest.BuildId = 'SML'
$memory = [IO.MemoryStream]::new()
$archive = [IO.Compression.ZipArchive]::new($memory,[IO.Compression.ZipArchiveMode]::Create,$true)
try {
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,"$plugin/$id.uplugin","$id.uplugin") | Out-Null
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,"$bin/$filename","Binaries/Linux/$filename") | Out-Null
    $writer = [IO.StreamWriter]::new($archive.CreateEntry("Binaries/Linux/FactoryServer-Linux-Shipping.modules").Open())
    try { $writer.Write(($manifest | ConvertTo-Json)) } finally { $writer.Dispose() }
} finally { $archive.Dispose() }
[IO.File]::WriteAllBytes($dest,$memory.ToArray())
$memory.Dispose()
$hash = (Get-FileHash $dest).Hash.ToLowerInvariant()
"$hash  $name" | Set-Content -Encoding ascii "$dest.sha256"
Write-Output "$name $hash"
$bundle = Join-Path $Output "$id-$($meta.VersionName)-LinuxServer.tar.gz"
$stage = Join-Path $Output $id
New-Item -ItemType Directory -Force $stage | Out-Null
Copy-Item -LiteralPath $dest,"$dest.sha256","$PSScriptRoot/install-linux.py","$PSScriptRoot/LINUX.md" -Destination $stage
tar -czf $bundle -C $Output "$id/$name" "$id/$name.sha256" "$id/install-linux.py" "$id/LINUX.md"
if ($LASTEXITCODE) { throw 'Failed to create archive' }
