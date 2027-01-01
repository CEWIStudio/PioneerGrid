# PioneerGrid LiveLink · publicatie op Ficsit.app

Gebruik voor SMR uitsluitend de gecombineerde ZIP van de [gecontroleerde GitHub-release](WINDOWS.md#veilig-publiceren). Vergelijk de SHA-256 met het scanverslag voor die versie. De GitHub-workflow uploadt zelf niets naar Ficsit.app.

Gebruik het [SMR-uploadproces](https://docs.ficsit.app/satisfactory-modding/latest/UploadToSMR.html) met het samengevoegde archief `PioneerGridLiveLink.zip`. Controleer vóór publicatie de versie op de site, de [contentregels](https://ficsit.app/content-policy), de bereikbaarheid van de repo en de rechten op het logo. Plaats geen configuraties, tokens, saves of losse FRM-bestanden bij de upload.

| Field | Value |
| --- | --- |
| Mod reference | PioneerGridLiveLink |
| Name | PioneerGrid LiveLink |
| Version | 0.1.0 (beta) |
| Project | https://github.com/CEWIStudio/PioneerGrid |
| Support | https://github.com/CEWIStudio/PioneerGrid/issues |
| Icon | pioneergrid.png |
| Dependencies | SML ^3.12.1, FicsitRemoteMonitoring 1.5.6 |

## Short description

View your factory in PioneerGrid as you build. LiveLink reads structures, finishes, conveyor routes and pipes through Ficsit Remote Monitoring.

## Long description

**See your Satisfactory world in [PioneerGrid](https://github.com/CEWIStudio/PioneerGrid) without uploading a save.** Place a foundation, change a wall or reroute a conveyor, then refresh your scene to see the result.

### What you can see

- Foundations, walls and other supported buildings with position, orientation and scale
- Material and colour information where available
- Conveyor belts, lifts and pipelines following their routes
- Recent foundation and wall changes between scans

### Getting started

1. Install LiveLink on the PC hosting the world or on your dedicated server. Check that SML and the official [Ficsit Remote Monitoring by Porisius](https://github.com/porisius/FicsitRemoteMonitoring) are enabled. LiveLink requires FRM 1.5.6. Remove any older combined test build first.
2. Load a world. If FRM's HTTP service is off, use `/frm http start` as host or configure automatic startup in FRM.
3. Set the FRM host and port in your PioneerGrid world profile. Configure the matching origin and FRM token in the PioneerGrid backend's private `keys/livelink.json` file.
4. Open the 3D world view. No milestone or additional in-game building is required.

PioneerGrid runs separately. The host provides the data. Joining players do not need LiveLink for this feature. LiveLink adds no gameplay items and does not edit your save.

### Beta limitations

The viewer approximates shapes and some colours. Scans run on request on the game thread and may briefly interrupt large worlds. The change feed keeps the latest 128 changes. It cannot detect objects built and removed between scans.

[Report an issue](https://github.com/CEWIStudio/PioneerGrid/issues) with your game build, mod versions and host platform. Remove personal data and credentials from logs before sharing.

## Network Activity Transparency

LiveLink registers two read-only GET endpoints on the existing FRM HTTP server (default TCP port 8080). Authenticated clients can request building identifiers, classes, coordinates, transforms, finishes, transport paths, scan timings and recent construction changes via `/api/getPioneerGridScene` and `/api/getPioneerGridBuildings`. LiveLink opens no additional port, initiates no outbound requests and sends no analytics. FRM handles authentication. Keep the token private and restrict HTTP access to a trusted network or VPN. The separately hosted PioneerGrid backend requests this data for its users.

## AI Usage Transparency

OpenAI Codex assisted with C++ source code, build scripts, tests, documentation, this listing and release notes. The PioneerGrid branding used for the mod icon and listing was created with AI assistance. LiveLink does not generate content at runtime and includes no translated game text.

## Changelog for 0.1.0

- First standalone beta using the official FRM dependency.
- Added authenticated scene snapshots and a foundation and wall change feed.
- Included Windows client, Windows dedicated server and Linux x86-64 dedicated server builds.
