# Lokale wereldkaart

De editor leest uitsluitend tegels uit `public/maps`. Docker Compose koppelt deze map alleen-lezen aan Nginx. Neem deze map mee bij het kopiëren van de installatie. De kaartbestanden staan los van de profieldatabase. De bronlinks in de kaart openen alleen als je erop klikt.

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
