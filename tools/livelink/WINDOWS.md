# PioneerGrid LiveLink 0.1.0 for Windows

## Host installation

Use Satisfactory build 588266, SML 3.12.1 and [official Ficsit Remote Monitoring 1.5.6-539](https://github.com/porisius/FicsitRemoteMonitoring/releases/tag/1.5.6-539). Install LiveLink on the machine hosting the world. Players joining a dedicated server only need the usual server requirements.

1. Close the game or stop the server. Back up mods and saves outside the installation directory. Replace any combined FRM test build with official FRM.
2. Choose one installation method. Once approved on Ficsit.app, enable **PioneerGrid LiveLink** and FRM in the host's Satisfactory Mod Manager profile. For a manual beta installation, select the platform ZIP below and compare `Get-FileHash` with `SHA256SUMS.txt`. Extract it into an empty `FactoryGame\Mods\PioneerGridLiveLink` folder with `PioneerGridLiveLink.uplugin` directly inside. Switching profiles may undo manual installations.
3. Start the host and load your world. Run `/frm http start` if needed. On dedicated servers, use the server's FRM settings. [Configure the token](README.md#live-3d-in-pioneergrid) privately on the backend.
4. Open the 3D view and check the world name and structures. Follow the [construction test](README.md#test-construction-and-removal) to verify updates.

| Host | Manual package |
| --- | --- |
| Steam or Epic, Windows x64 | PioneerGridLiveLink-Windows.zip |
| Dedicated server, Windows x64 | PioneerGridLiveLink-WindowsServer.zip |
| Dedicated server, Linux x86-64 | [PioneerGridLiveLink-LinuxServer.zip](LINUX.md) |

Reserve `PioneerGridLiveLink.zip` for SMR uploads. To uninstall, stop the host and disable LiveLink in its profile or move the manually installed folder outside Mods. FRM can stay installed.

## Build a release

Use PowerShell 7, the [SML development environment](README.md), Visual Studio 2022 with C++, Wwise, ArduinoKit and the Linux cross-compiler. Start with a clean LiveLink target. For existing environments, first verify that the source, configuration, headers and icon match the repository.

```powershell
node tools/livelink/prepare.mjs "D:\PioneerGridDev\SML\Mods"
$env:LINUX_MULTIARCH_ROOT = 'D:\PioneerGridDev\v25_clang-18.1.0-rockylinux8'
./tools/livelink/release.ps1 -Project D:\PioneerGridDev\SML -Engine D:\PioneerGridDev\UE_5.6.1-CSS
```

Use `-VerifyOnly` to check and copy existing Alpakit archives without recompiling. The output directory `private-releases/0.1.0` contains three platform packages, the upload ZIP, icon, checksums and [listing copy](SMR.md).

## Safe publishing

1. Review the source changes. Add `-RequestPublication` to the release command to generate `tools/livelink/release-request.json` locally. Check the version and the SHA-256 digest of `SHA256SUMS.txt`.
2. Save an **unpublished draft** on GitHub with a new `livelink-vX.Y.Z` tag targeting `main`. Attach only the four ZIPs and `SHA256SUMS.txt`. Optionally mark it as a prerelease.
3. Review the request alongside the code and merge it into `main`. Changing the request triggers [LiveLink security and release](https://github.com/CEWIStudio/PioneerGrid/actions/workflows/livelink-release.yml). A successful run publishes the draft only with `"publish": true`. Set it to `false` for verification only.
4. A failed check leaves the draft unpublished. Inspect the failed step. For temporary failures, use **Run workflow** on `main`. Regenerate checksums and the request if files change.

Open published GitHub security advisories for SML or FRM, unavailable checks and outdated virus definitions also stop the workflow. Review advisories for relevance. The scan does not run the mod or guarantee safe runtime behavior. Review new network calls and file loading code separately.

Publish only through the workflow. Publishing manually through GitHub's UI or API bypasses these checks.
