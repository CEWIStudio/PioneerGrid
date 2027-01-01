# Local world map

## Map layers in Docker

The editor image includes both layers in `/opt/pioneergrid/maps`. Nginx serves tiles under `/maps/`. No map volume is required. If you already mount tiles at `/usr/share/nginx/html/maps`, each mounted tile takes priority over its bundled counterpart. The image supplies any missing tiles.

After updating the source, run this from the repository root with the accounts service running.

```sh
docker compose up -d --build --no-deps editor
```

Docker reuses tiles in `public/maps` and downloads missing data from the sources below. A clean build needs internet access. The build verifies the Atlas archive against its SHA-256 checksum, then runs an offline check of the paths, dimensions and formats of all 12,292 terrain tiles and 2,125 relief tiles. Any failure stops the build. At runtime the app requests tiles only from your server.

To check a deployment, open both paths on your domain. Each should return an image.

- `/maps/realisticLayer/2/1/1.webp`
- `/maps/gameLayer/3/2/2.webp`

If either fails, check whether your reverse proxy forwards `/maps/` to the editor.

## Sources and manual recovery

- **Terrain** uses the [FICSIT Atlas map](https://ficsit-atlas.com/downloads/high-resolution/) for game versions 1.0 and later. The 16 cm per pixel PMTiles archive supplies zoom level 7. The converter builds levels 2–6 locally.
- **Relief** uses level 6 of the Stable gameLayer from [Satisfactory Calculator](https://satisfactory-calculator.com/en/interactive-map). The converter generates levels 3–5 locally. The browser scales level 6 for closer views.

Run the following checks from the repository root. The running editor does not need these tools.

```powershell
npm.cmd ci --prefix tools/maps
node tools/maps/check.mjs
```

To restore missing tiles, download the Atlas PMTiles file first. The relief script downloads missing source tiles itself. Both scripts skip existing files.

```powershell
node tools/maps/terrain.mjs map_16cm.pmtiles
node tools/maps/relief.mjs
node tools/maps/check.mjs
```

Check the origin and scale of both layers before replacing files for a new game version. Browsers can cache tiles for seven days.
