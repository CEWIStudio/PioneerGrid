<p align="center"><img src="public/pioneergrid.png" width="104" alt=""></p>
<h1 align="center">PioneerGrid</h1>
<p align="center"><strong>Plan, build and manage your world.</strong></p>
<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#production-dashboard">Dashboard</a> ·
  <a href="#bottleneck-analysis">Bottlenecks</a> ·
  <a href="#factory-planner">Planner</a> ·
  <a href="#world-map">World map</a> ·
  <a href="#3d-factory">3D factory</a> ·
  <a href="#shared-model-library">Model library</a> ·
  <a href="docs/WISHLIST.md">Wishlist</a>
</p>

**PioneerGrid** is a self-hosted web app for Satisfactory. Design production lines, calculate how many machines you need and track what your factories actually produce while you play. Keep multiple worlds under one profile and invite teammates to work on shared plans.

![Production dashboard with live power graphs, machine activity and product balances](docs/screenshots/dashboard.png)

> [!TIP]
> Try **Production dashboard → Demo** to customize widgets and explore trends without starting the game. Choose **World map → 3D factory → Demo** to explore a three-story factory. The screenshots in this guide use a separate test environment.

## Quick start

With Git and Docker Compose installed, run the following commands.

```sh
git clone https://github.com/CEWIStudio/PioneerGrid.git
cd PioneerGrid
docker compose up -d --build
```

The first build needs internet access to fetch missing map data. Allow a few extra minutes and about 500 MB of disk space. The editor image includes **Terrain** and **Relief**, with all 14,417 tiles verified during the build. Once installed, the editor serves the maps locally, even without internet access or FRM.

1. Open [PioneerGrid](http://127.0.0.1:5180/) and create a profile.
2. Pair your authenticator app, confirm the six-digit code and store your recovery codes somewhere safe.
3. The planner opens **First world** automatically. Sign-in defaults to English. Choose English, Dutch, German or Spanish on the sign-in screen. New profiles inherit that choice. After sign-in, the language saved under **My profile** takes priority.

<details>
<summary>Preview the sign-in screen</summary>

![Sign-in form against a riverside Water Extractor scene](docs/screenshots/login.png)

</details>

### Update an existing server

[Back up your Docker volumes](docs/PROFILES.md) first. To update the editor for the bundled maps on an existing `main` checkout with the accounts service running, run these commands from the repository root.

```sh
git pull --ff-only origin main
docker compose up -d --build --no-deps editor
```

For a deployment panel, rebuild from the latest `main` with the repository root as the build context and `docker/Dockerfile` as the editor Dockerfile. Preserve the existing volumes, domain, port mappings and environment settings. To rebuild both services, use `docker compose up -d --build`.

Open **World map → Show entire world** and switch between **Terrain** and **Relief**. If only the grid appears, [check the map tiles and reverse proxy](tools/maps/README.md#map-layers-in-docker).

## Production dashboard

Live readings require **FICSIT Remote Monitoring** (FRM). Load your world and type `/frm http start` in game chat. Set the host and port under **My profile → My worlds → FRM**. See the [server guide](docs/FRM-server.md) if the game and PioneerGrid run on different machines.

Choose **Customize** to add, move or duplicate widgets. For example, put two machine counters side by side and filter one to miners and the other to constructors. Click a counter to investigate stopped machines and locate them on the map.

### How many iron ingots can you spare?

![One hour of Iron Ingot production, consumption and maximum output](docs/screenshots/trends.png)

At the selected sample, smelters produce **960 Iron Ingots per minute** and other machines consume 885. That leaves **75 per minute** for another line. The blue line shows the maximum output of 1,080 per minute.

Choose **Trends → Record readings** to build a history for your world. If FRM goes offline, the last saved reading remains visible with its timestamp.

### Pioneer Assistant

![Pioneer Assistant showing a disconnected Constructor, a low power reserve and missing milestone materials](docs/screenshots/assistant.png)

Add **Pioneer Assistant** under **Production dashboard → Customize**. In this example, a Constructor has lost power and grid 1 has only 10 MW in reserve. The team still needs 200 Motors and 400 Plastic for Industrial Manufacturing. The assistant shows when the available readings cannot support a reliable completion time.

### How long until the next HUB milestone?

Click the tier on the dashboard to compare milestones. Green markers indicate completed tiers and milestones. Choose which inventories to include alongside storage.

![Tier 6 Industrial Manufacturing requirements with team inventory and estimated production time](docs/screenshots/hub.png)

In this separate example, **Motors** determine the wait. The milestone needs 200. Storage holds 120 and the team carries 16, leaving 64 to produce. At a net rate of 8 per minute, that takes **8 minutes**. The other lines run in parallel and finish sooner.

### Bottleneck analysis

Browse alerts in Pioneer Assistant and select an affected machine to open it on the map. A full output buffer or empty input is a clue. Check the upstream and downstream machines before changing a line.

If miners can supply 60 ore per minute and smelters need 90, the line is short by **30 per minute** at full load. Capacity estimates exclude paused machines, fuel and transport. Missing readings can prevent a recommendation.

#### Conveyor belts and lifts

PioneerGrid follows connection IDs from [getBelts](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getBelts.html) and [getLifts](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getLifts.html). Required capacity at full load is the smaller of supply and demand. A miner supplying 150 items per minute to a machine that needs 90 requires a belt rated for at least 90. A 60-item Mk.1 belt therefore gets a **Mk.1 → Mk.2** recommendation. Use **Show start on map** to find the segment.

This estimate describes design capacity. Actual throughput and unlocked belt tiers may differ. Complex branches and missing connection IDs can prevent the assistant from isolating a segment.

## Factory planner

![Iron production line with four smelters and a splitter feeding two branches](docs/screenshots/planner.png)

Four Smelters turn 120 Iron Ore per minute into 120 Iron Ingots. Send three quarters to plates and the rest to rods and screws.

```mermaid
flowchart LR
    A["120 Iron Ore/min"] --> B["4 × Smelter"]
    B -->|120 ingots/min| C{Splitter}
    C -->|90/min| D["3 × Constructor"]
    C -->|30/min| E["2 × Constructor"]
    D --> F["60 Iron Plates/min"]
    E --> G["30 Iron Rods/min"]
    G --> H["3 × Constructor"]
    H --> I["120 Screws/min"]
    classDef resource fill:#352919,stroke:#ffb552,color:#ffcf8a
    classDef product fill:#133232,stroke:#72d7c3,color:#a6f1df
    class A,C resource
    class F,I product
```

Adjust the split, clock speed or belt tier to see where shortages appear. In **Factory overview**, connect entire factories and choose a belt, truck, train or drone to move goods between them.

## World map

![Terrain map with iron ore, pure coal and a world grid](docs/screenshots/map.png)

The map starts with the area your team has explored. Choose **Show entire world** to reveal the rest. Filter resources by purity and place factories to calculate distances between locations.

Toggle **World grid** on any layer. The button shows the current cell width. Zoom in to **8 × 8 meters** to plan at the scale of a single foundation.

### Machine status

In the FRM panel, select **All miners** and **Stopped** to check every miner tier, including paused miners. Choose **Idle, excluding paused** to leave paused machines out.

| Marker | Status |
| --- | --- |
| Green ▶ | Running |
| Red ■ | Idle |
| Orange Ⅱ | Paused |
| Gray ? | Unknown |

Click a legend symbol to filter by status. The legend counts machines of the selected type in the visible area. The counter above the filters shows how many match both filters. Click a machine to investigate downtime. A dotted border indicates a saved reading. Storage and vehicles have separate toggles.

> [!NOTE]
> The editor image includes the product icons from [public/icons](public/icons). The planner and HUB milestones use the same local artwork, with a generic icon for unknown items. No external icon service is required.

### 3D factory

Open **World map → 3D factory**. Select a machine on the map first to start there, or choose **Demo** to explore the sample factory without FRM.

![Three-story factory with orange machine arms, conveyors and storage containers](docs/screenshots/factory3d.png)

Drag to orbit, right-drag to pan and scroll to zoom. The viewer uses WebGL 2 and respects map filters. It displays buildings with known elevations and starts a new level at elevation gaps of at least four meters. Conveyor belts follow FRM route points when available. Otherwise, a straight line joins the endpoints.

| What you want to see | What to use |
| --- | --- |
| Live machine data | FRM |
| Live structures, finishes and transport paths | FRM with LiveLink |
| A snapshot of a saved factory | A local `.sav` file |
| Custom machine geometry for your team | Shared GLB models |

#### PioneerGrid LiveLink beta

[Download LiveLink 0.1.0](https://github.com/CEWIStudio/PioneerGrid/releases/tag/livelink-v0.1.0) for the machine hosting the world. Choose **Windows** for Steam or Epic, **WindowsServer** for a Windows dedicated server or **LinuxServer** for Linux and Docker on Linux. The ZIP without a platform name is for the mod catalog.

Install LiveLink alongside official FRM 1.5.6 on the host. Configure the FRM token privately on the PioneerGrid backend. Follow the [Windows](tools/livelink/WINDOWS.md) or [Linux](tools/livelink/LINUX.md) instructions and [verify the connection](tools/livelink/README.md#live-3d-in-pioneergrid).

LiveLink adds foundations, walls, finishes, conveyor belts, lifts and pipes without uploading a save. While open, the viewer requests a new snapshot about every ten seconds. Shapes and colors are approximate. Scanning a large world may briefly interrupt gameplay.

The [release workflow](https://github.com/CEWIStudio/PioneerGrid/actions/workflows/livelink-release.yml) verifies SHA-256 checksums, compares package contents across platforms and scans them with ClamAV. See [Safe publishing](tools/livelink/WINDOWS.md#safe-publishing).

#### Load a save

Choose **Load .sav** to read a local save in your browser with [Satisfactory File Parser](https://github.com/etothepii4/satisfactory-file-parser). The viewer supports standard 8 × 8 m foundations with 1, 2 or 4 m thickness, supported machines, lifts and curved belts.

If you have no explored locations yet, select **Show entire world** first. **Hide roof** hides foundations more than one meter above the highest visible machine base. The save provides a snapshot. Live readings appear only when the session, object ID and position match. Closing the viewer closes the save. Importing it leaves your plans and progress unchanged.

### Shared model library

PioneerGrid ships with simplified machine shapes. Original game models are not included. To use your own models, prepare self-contained GLB files with embedded data, measured in meters with Y up and the origin at the bottom center. Name each file after its class or machine, such as `Build_MinerMk2_C.glb` or `Smelter.glb`.

- **One type** — Select a building and choose **GLB for this type**.
- **Multiple types** — Choose **Link GLB models**. Check matched types or remove a file under **Local models**.
- **Team library** — Open **World map → 3D factory → Shared models → Share GLB with everyone**. For an existing local model, use **Local models → Share**. Only share models you have permission to distribute to every server user.

Local models live in IndexedDB and are available to all profiles using the same browser profile and site address. A different browser, computer or server URL has a separate library. Keep backups of models and saves. Clearing site data removes local models.

All signed-in users see shared models. The viewer refreshes the list on opening and every 15 seconds while the tab is visible. It downloads models only for visible machine types. Shared models take priority. Removing one restores the local version if available.

#### Server administration

By default, the first registered account manages the library. Before opening a new server to others, set `PIONEERGRID_MODEL_ADMIN` in the Compose `.env` file and register that username yourself. Apply changes with `docker compose up -d`. This role applies across the server independently of world permissions.

The accounts container stores the library at `/models/library.sqlite` in the `models` volume. Limits are **64 MiB per file** and **2 GiB total**. Allow uploads of at least 64 MiB through your reverse proxy.

## Documentation and development

| Topic | Guide or source |
| --- | --- |
| Accounts, permissions, MFA and backups | [Profiles and collaboration](docs/PROFILES.md) |
| Connecting a remote game host | [FRM server setup](docs/FRM-server.md) |
| Map tiles and offline verification | [Local world map](tools/maps/README.md) |
| Live 3D and construction tests | [LiveLink](tools/livelink/README.md) |
| Feature tracking | [Wishlist](docs/WISHLIST.md) |
| Vue 3, TypeScript, Vue Flow and calculations | [Frontend](src/) |
| Fastify, SQLite and FRM | [Backend](server/) |
| Containers and web server | [Docker](docker/) |
| Calculation and browser tests | [Tests](tests/) |
| Map layers, game data and Blender | [Tools](tools/) |

Use Node.js 24 and run the following from the repository root.

```sh
npm ci
npm test
npm run build
```

The [browser tests](tests/browser/) use Edge and an isolated stack on port 5181. They create test profiles. Run `tests/browser/shared-models.test.mjs` first on an empty test stack so the first test account becomes administrator. Some tests require simulated FRM data.

> [!WARNING]
> Before updating or moving servers, [back up all three volumes](docs/PROFILES.md). The `profiles` volume holds accounts, plans and readings, `keys` holds the MFA key and `models` holds shared 3D models. Rebuilding preserves these volumes. **`docker compose down -v` deletes them.**

---

PioneerGrid is an independent fan project. Satisfactory belongs to Coffee Stain Studios. Map data comes from [Satisfactory Calculator](https://satisfactory-calculator.com/) and [FICSIT Atlas](https://ficsit-atlas.com/). The 3D environment includes materials and models from [Poly Haven](https://polyhaven.com/).
