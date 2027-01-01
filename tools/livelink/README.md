# PioneerGrid LiveLink

LiveLink registers two authenticated routes before FRM starts its HTTP worker. LiveLink and FRM are separate plugins.

[Windows installation and releases](WINDOWS.md) · [Linux installation](LINUX.md) · [Publishing on Ficsit.app](SMR.md)

## Build from source

Use the SML 3.12.1 development environment with UE 5.6.1-CSS 87 and Linux toolchain v25. Run these commands from the repository root with a fresh mod target. The preparation script verifies the original FRM commit and leaves FRM unchanged.

```powershell
node tools/livelink/prepare.mjs "D:\PioneerGridDev\SML\Mods"
& "D:\PioneerGridDev\UE_5.6.1-CSS\Engine\Build\BatchFiles\Build.bat" FactoryServer Linux Shipping -Project=D:\PioneerGridDev\SML\FactoryGame.uproject -MaxParallelActions=2
./tools/livelink/package-linux.ps1 -Project D:\PioneerGridDev\SML
```

The Linux ZIP contains only LiveLink's descriptor, SML module manifest and Linux library. Recheck C++ compatibility whenever you change FRM versions.

## Test construction and removal

Load a test world and run `/frm http start` if needed. Use PowerShell 7 on the game PC. Keep the token private. The monitor sends it to the local HTTP server.

```powershell
$env:FRM_TOKEN = Read-Host 'FRM token' -MaskInput
try { node tools/livelink/watch.mjs } finally { Remove-Item Env:FRM_TOKEN }
```

Wait for a new sample number after each step. Use individual standard parts and ask other players to pause construction during the test.

| Step | Foundations vs. baseline | Walls vs. baseline |
| --- | ---: | ---: |
| Baseline | 0 | 0 |
| Build a foundation | +1 | 0 |
| Build a wall | +1 | +1 |
| Remove the wall | +1 | 0 |
| Remove the foundation | 0 | 0 |

Check for one event per change with the correct position in meters. Test switching worlds and losing the connection. Each new session should start with a fresh baseline. Stop with Ctrl+C.

## What the monitor measures

Every two seconds the monitor requests `GET /api/getPioneerGridBuildings` with the `X-FRM-Authorization` header. The host reads regular and lightweight structures on the game thread and compares type, position and rotation. The response includes the latest 128 changes and scan time. Watch scan time for stutters in large worlds. This test assumes one active world per host process.

Snapshots can miss parts built and removed between scans. Identical overlapping parts count as one. Rotation changes may appear as removal followed by construction. Check lightweight instances specifically on dedicated servers. The feed keeps no permanent history.

## Live 3D in PioneerGrid

LiveLink also registers `GET /api/getPioneerGridScene`. Open **World map → 3D factory**. While the viewer is open, the backend requests a full snapshot alongside building data about every ten seconds. It checks the session and seed before and after each reading. Basic FRM data remains available if the scene endpoint is missing or unreachable.

Store a JSON array in `/keys/livelink.json` in the accounts service's existing Docker keys volume. Restrict access to the service user. Add one entry per host. The optional alias matches the address in the world profile. The backend sends the token only to the fixed origin. Use a trusted local connection. Keep tokens out of Git and the browser. Update the file when FRM tokens change.

```json
[{"origin":"http://host.docker.internal:8080","alias":"http://192.168.1.2:8080","token":"REPLACE_WITH_FRM_TOKEN"}]
```

Version 1 returns `scanMs` and a compact JSON string in `rows`. Each row includes the actor ID or class with instance index, class, category, XYZ in centimeters, pitch/yaw/roll in degrees, scale, dimensions and local offset in centimeters, elevation difference, material, swatch, paint finish, two sRGB colors, belt speed and a flat list of XYZ path points.

The viewer joins machine data by actor ID. Default colors, simplified geometry and clearance are approximate. Belts and pipes follow splines with up to 512 segments per section. Lifts join the two connection points. Responses are limited to 64 MiB. Full scans run on the game thread and can cause brief stutters.

## Tests without the game

```powershell
node --test tests/unit/livelink.test.mjs
docker run --rm --network none -v "${PWD}/tools/livelink:/src:ro" -w /src gcc:14 sh -c 'g++ -std=c++20 -Wall -Wextra -Werror -O2 tracker.test.cpp -o /tmp/test && /tmp/test'
```

These tests exercise the HTTP monitor against a test server and the C++ comparison logic against synthetic structures. Verify actual game data with an Unreal build and the construction test above.
