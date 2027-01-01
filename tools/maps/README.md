# Lokale wereldkaart

## Kaartlagen in Docker

De standaardbuild van de editor neemt beide kaartlagen op in `/opt/pioneergrid/maps`. Je hebt geen kaartvolume nodig. Nginx serveert de tegels via `/maps/`. Als een bestaande installatie nog bestanden aan `/usr/share/nginx/html/maps` koppelt, hebben die per tegel voorrang. Ontbrekende tegels komen uit de image.

Werk een bestaande installatie bij met de nieuwe broncode en voer vanuit de projectmap het volgende uit terwijl de accountservice draait.

```sh
docker compose up -d --build --no-deps editor
```

Docker gebruikt aanwezige tegels in `public/maps` bij het bouwen en haalt ontbrekende gegevens op bij de bronnen hieronder. Bij een schone installatie vereist deze stap internet. Het Atlas-archief wordt gecontroleerd met SHA-256. De build controleert vervolgens zonder netwerk de verwachte indeling, afmetingen en bestandsformaten van alle 12.292 terrein- en 2.125 reliëftegels. Bij een fout stopt de build. De webapp vraagt tijdens gebruik alleen kaarten op bij de eigen server.

Test na installatie de paden `/maps/realisticLayer/2/1/1.webp` en `/maps/gameLayer/3/2/2.webp` op je eigen domein. Beide horen een afbeelding terug te geven. Controleer bij een fout ook of de reverse proxy `/maps/` naar de editor doorstuurt.

## Bronnen en handmatige opbouw

- Terrein gebruikt de [FICSIT Atlas-kaart](https://ficsit-atlas.com/downloads/high-resolution/) voor 1.0+, 16 cm per pixel, PMTiles. Het archief bevat niveau 7. De converter maakt niveaus 2 t/m 6 lokaal.
- Reliëf gebruikt [Satisfactory Calculator](https://satisfactory-calculator.com/en/interactive-map), gameLayer Stable, niveau 6. De converter maakt niveaus 3 t/m 5 lokaal. Bij verder inzoomen vergroot de browser niveau 6.

De volgende opdrachten voer je vanuit de projectmap uit. De conversietools zijn alleen nodig voor controle of herstel. Ze maken geen deel uit van de draaiende editor.

```powershell
npm.cmd ci --prefix tools/maps
node tools/maps/check.mjs
```

Herstel van ontbrekende tegels kan met onderstaande opdrachten. Download voor Terrein eerst het genoemde PMTiles-bestand van FICSIT Atlas. Alleen het herstelscript voor Reliëf haalt zelf ontbrekende brontegels op via internet. Beide scripts slaan al bestaande bestanden over.

```powershell
node tools/maps/terrain.mjs map_16cm.pmtiles
node tools/maps/relief.mjs
node tools/maps/check.mjs
```

Controleer bij een nieuwe spelversie de oorsprong en schaal van beide lagen voordat je de bestanden vervangt. De browser mag lokaal geladen tegels zeven dagen bewaren.
