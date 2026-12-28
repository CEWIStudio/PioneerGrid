<p align="center">
  <img src="public/pioneergrid.png" width="104" alt="">
</p>

<h1 align="center">PioneerGrid</h1>
<p align="center"><strong>Plan, bouw en beheer je wereld.</strong></p>
<p align="center">
  <a href="#snel-starten">Installeren</a> ·
  <a href="#productie-volgen">Dashboard</a> ·
  <a href="#fabrieken-plannen">Planner</a> ·
  <a href="#wereldkaart">Wereldkaart</a> ·
  <a href="docs/WENSENLIJST.md">Wensenlijst</a>
</p>

![Het productiedashboard met twee stroomnetten, 205 actieve machines en een grafiek van de laatste tien minuten](docs/screenshots/dashboard.png)

**PioneerGrid** is een zelf te hosten webapp voor Satisfactory. Teken een productielijn, bereken hoeveel machines je nodig hebt en volg je productie tijdens het spelen. Met een eigen profiel kun je aan meerdere werelden werken en andere spelers uitnodigen.

> [!TIP]
> Geen spel gestart? Kies **Productiedashboard → Demo**. Je kunt de widgets indelen, filters proberen en grafieken bekijken met voorbeeldgegevens. Alle screenshots hieronder komen uit een aparte testomgeving.

## Snel starten

Installeer Git en Docker met Docker Compose. Voer daarna deze opdrachten uit.

```sh
git clone https://github.com/CEWIStudio/PioneerGrid.git
cd PioneerGrid
docker compose up -d --build
```

1. Open [PioneerGrid op je computer](http://127.0.0.1:5180/) en maak een profiel aan.
2. Koppel je authenticator en bewaar de herstelcodes buiten de app.
3. Maak je eerste wereld. Onder **Mijn profiel** kies je Nederlands, Engels, Duits of Spaans.

<details>
<summary>Bekijk het inlogscherm</summary>

![Inlogscherm met een Water Extractor in een rivier bij schemerlicht en lege invoervelden](docs/screenshots/login.png)

</details>

Voor live metingen heb je **FICSIT Remote Monitoring** (FRM) nodig. Laad je spelwereld en typ `/frm http start` in de spelchat. Draait PioneerGrid op een andere computer? Stel onder **Mijn profiel → Mijn werelden → FRM** de verbinding in. Bekijk de [serverhandleiding](docs/FRM-server.md) voor de netwerkconfiguratie.

## Productie volgen

Kies **Indelen** om widgets toe te voegen, te verslepen of te dupliceren. Zet bijvoorbeeld alle miners naast de Constructors. Klik op een teller om stilstaande machines te onderzoeken en hun locatie op de kaart te openen.

### Hoeveel ijzer houd je over?

![Trendgrafiek voor Iron Ingot met productie, verbruik en maximum over één uur](docs/screenshots/trends.png)

Op het laatste meetpunt produceren de smelters **960 Iron Ingots per minuut**. Daarvan gaan er 930 naar andere machines. Je houdt dus **30 per minuut** over. De blauwe lijn toont de maximale productie van 1.080 per minuut.

Kies **Trends → Metingen opslaan** om je eigen historie op te bouwen. Als FRM wegvalt, zie je de laatst bewaarde meting met tijdstip.

### Wat kun je als volgende vrijspelen?

<table>
<tr>
<td width="52%"><img src="docs/screenshots/assistant.png" alt="Pioneer Assistant toont de ontbrekende materialen voor FICSIT Blueprints Mk.2"></td>
<td>

De <strong>Pioneer Assistant</strong> vergelijkt mijlpalen met wat er in opslag en in de inventarissen van je team ligt.

In dit voorbeeld is er genoeg Concrete. Voor het volgende doel ontbreken nog 100 Heavy Modular Frames, 100 Computers en 400 Rubber.

Klik op de mijlpaal voor de berekening per materiaal. Als de netto productie onvoldoende is, blijft de eindtijd onbekend.

</td>
</tr>
</table>

## Fabrieken plannen

![Planner met ijzerwinning, vier smelters, een splitter en twee productielijnen](docs/screenshots/planner.png)

Volg de ijzerstroom uit het voorbeeld. De vier smelters leveren samen 120 ingots per minuut. Een splitter verdeelt die over twee lijnen.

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

Pas de verdeling, kloksnelheid of transportband aan om te zien waar een tekort ontstaat. In het **Fabrieksoverzicht** verbind je complete fabrieken en kies je een band, vrachtwagen, trein of drone voor het vervoer.

## Wereldkaart

![Terreinkaart met de grondstoflagen voor kalksteen, ijzererts, kopererts en kolen](docs/screenshots/kaart.png)

De kaart opent met het gebied dat je team heeft verkend. Kies **Toon hele wereld** voor het overzicht hierboven. Filter grondstoffen op zuiverheid en plaats fabrieken om de afstand tussen locaties te berekenen.

> [!NOTE]
> **Schema** werkt direct na installatie. De terreinkaart op de afbeelding en de reliëflaag gebruiken extra lokale bestanden. Volg de [kaartinstructies](tools/maps/README.md) om deze lagen op te bouwen. Optionele speliconen gaan in `public/icons`, bijvoorbeeld `Iron_Ore.png`. Bouw daarna de editor opnieuw. Zonder speliconen toont Docker een algemeen pictogram.

## Documentatie en ontwikkeling

| Onderdeel | Waar vind je het? |
| --- | --- |
| Accounts, rollen, MFA en back-ups | [Profielen en samenwerken](docs/PROFIELEN.md) |
| FRM op een andere computer | [Serverconfiguratie](docs/FRM-server.md) |
| Geplande functies | [Wensenlijst](docs/WENSENLIJST.md) |
| Vue 3, TypeScript, Vue Flow en de rekenlogica | [src](src/) |
| Fastify, opslag in SQLite en FRM | [server](server/) |
| Containers en webserver | [docker](docker/) |
| Rekenproeven en browsertests | [tests](tests/) |
| Kaartlagen, spelgegevens en Blender | [tools](tools/) |

Gebruik Node.js 24 en voer vanuit de projectmap `npm ci`, `npm test` en `npm run build` uit. De [browsertests](tests/browser/) gebruiken Edge en een aparte teststack op poort 5181. Ze maken testprofielen aan. Sommige tests vereisen gesimuleerde FRM-gegevens.

Docker bewaart de database en MFA-sleutels in de volumes `profiles` en `keys`. Maak van beide een back-up.

---

PioneerGrid is een onafhankelijk fanproject. Satisfactory is van Coffee Stain Studios. De kaart gebruikt gegevens van [Satisfactory Calculator](https://satisfactory-calculator.com/) en [FICSIT Atlas](https://ficsit-atlas.com/). De 3D-omgeving gebruikt onder meer materialen en modellen van [Poly Haven](https://polyhaven.com/).
