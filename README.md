<p align="center">
  <img src="public/pioneergrid.png" width="104" alt="">
</p>

<h1 align="center">PioneerGrid</h1>
<p align="center"><strong>Plan, bouw en beheer je wereld.</strong></p>
<p align="center">
  <a href="#snel-starten">Installeren</a> ·
  <a href="#productie-volgen">Dashboard</a> ·
  <a href="#knelpuntanalyse">Knelpunten</a> ·
  <a href="#fabrieken-plannen">Planner</a> ·
  <a href="#wereldkaart">Wereldkaart</a> ·
  <a href="#fabriek-in-3d">3D-viewer</a> ·
  <a href="#gedeelde-modelbibliotheek">Modelbibliotheek</a> ·
  <a href="docs/WENSENLIJST.md">Wensenlijst</a>
</p>

![Het productiedashboard met twee stroomnetten, 205 actieve machines en een grafiek van de laatste tien minuten](docs/screenshots/dashboard.png)

**PioneerGrid** is een zelf te hosten webapp voor Satisfactory. Teken een productielijn, bereken hoeveel machines je nodig hebt en volg je productie tijdens het spelen. Met een eigen profiel kun je aan meerdere werelden werken en andere spelers uitnodigen.

> [!TIP]
> Geen spel gestart? Kies **Productiedashboard → Demo**. Je kunt de widgets indelen, filters proberen en grafieken bekijken met voorbeeldgegevens. Voor een interactieve fabriek met drie verdiepingen kies je **Wereldkaart → Fabriek in 3D → Demo**. Alle screenshots komen uit een aparte testomgeving.

## Snel starten

Installeer Git en Docker met Docker Compose. Voer daarna deze opdrachten uit.

```sh
git clone https://github.com/CEWIStudio/PioneerGrid.git
cd PioneerGrid
docker compose up -d --build
```

De editor-image bevat **Terrein en Reliëf**. De eerste build haalt ontbrekende kaartgegevens op en controleert alle 14.417 tegels. Reken op enkele minuten extra bouwtijd en ongeveer 500 MB extra schijfruimte voor de kaartlaag in de image. Daarna serveert de editor de kaarten zelf, ook zonder internetverbinding of FRM.

1. Open [PioneerGrid op je computer](http://127.0.0.1:5180/) en maak een profiel aan.
2. Koppel je authenticator en bewaar de herstelcodes buiten de app.
3. De planner opent automatisch met **Eerste wereld**. Onder **Mijn profiel** kies je Nederlands, Engels, Duits of Spaans.

### Bestaande server bijwerken

Gebruik je de standaardstack en draait de accountservice al? Voer dan vanuit de bestaande projectmap op `main` de volgende opdrachten uit. Hiermee bouw je alleen de editor opnieuw. De volumes voor profielen, sleutels en modellen blijven behouden.

```sh
git pull --ff-only origin main
docker compose up -d --build --no-deps editor
```

Werk je met een beheerpaneel? Kies de nieuwste commit op `main` en bouw de editor opnieuw met de repository als bouwcontext en `docker/Dockerfile` als Dockerfile. Behoud je eigen domein, poorten en omgevingsvariabelen. De editor heeft tijdens de eerste build internettoegang nodig. Een apart kaartvolume is optioneel.

Open daarna **Wereldkaart → Toon hele wereld** en wissel tussen **Terrein** en **Reliëf**. Zie je alleen het raster? Controleer de [kaartbestanden en proxy](tools/maps/README.md#kaartlagen-in-docker).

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

### Hoe lang duurt de volgende HUB-mijlpaal?

Klik op de tier in het **Productiedashboard**. Groene stippen markeren afgeronde tiers en mijlpalen. Het venster blijft even groot als je tussen mijlpalen wisselt, zodat je de materiaalbehoefte makkelijk kunt vergelijken.

![HUB-mijlpalen met tiers 0 tot en met 5 afgerond en de materiaalberekening voor Industrial Manufacturing in tier 6](docs/screenshots/hub.png)

In dit rekenvoorbeeld bepaalt **Motor** de wachttijd. Van de 200 benodigde motoren liggen er 120 in de opslag en 16 in de inventarissen van het team. Met 8 extra motoren per minuut zijn de resterende 64 na **8 minuten** klaar. De andere productielijnen draaien tegelijk en zijn eerder klaar.

### Knelpuntanalyse

Kies **Productiedashboard → Indelen → Pioneer Assistant**. Blader door de meldingen en kies een betrokken machine om die op de wereldkaart te openen.

De Assistant vergelijkt de huidige productie en het verbruik met de maximale waarden van FRM. Als miners samen 60 erts per minuut kunnen leveren en smelters op volle belasting 90 vragen, ontbreekt er 30 per minuut. Dit is een berekening voor de hele wereld, exclusief gepauzeerde machines, brandstof en transport. Bij ontbrekende productie- of winningsgegevens vervalt de vergelijking.

Een volle uitvoer en een lege invoer voor hetzelfde product zijn een aanwijzing voor een transportprobleem. Controleer in de game of beide machines verbonden zijn. Ook een korte stilstand tussen cycli kan de meting beïnvloeden.

#### Transportbanden en liften

Met de verbindings-ID’s van [getBelts](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getBelts.html) en [getLifts](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getLifts.html) volgt PioneerGrid de route tussen machines. Bij volle belasting bepaalt de laagste waarde van aanbod en vraag de benodigde capaciteit. Een band van 60 st/min tussen een miner van 150 en een afnemer van 90 krijgt bijvoorbeeld het advies **Mk.1 → Mk.2**. Kies **Begin op kaart** om het segment te vinden.

De teller geeft aan hoeveel segmenten beoordeeld konden worden. De analyse ondersteunt directe verbindingen en eenvoudige vertakkingen met gewone splitters of mergers. Bij onbekende verdeling, opslag tussen machines, gemengde routes of ontbrekende ID’s kan een advies ontbreken. Het advies gaat over ontwerpcapaciteit. Het is geen gemeten goederenstroom of controle van je vrijgespeelde tiers.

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

De kaart opent met het gebied dat je team heeft verkend. Kies **Toon hele wereld** voor het volledige overzicht. Filter grondstoffen op zuiverheid en plaats fabrieken om de afstand tussen locaties te berekenen.

![Volledige terreinkaart met ijzererts, pure kolen en een wereldraster van 512 meter](docs/screenshots/kaart.png)

Met **Wereldraster** schakel je het raster op elke kaartlaag in of uit. De knop toont de breedte van één vak. Zoom in tot **8 × 8 meter** om op het formaat van één fundering te plannen.

De schakelaar **Toon hele wereld** bepaalt wat je ziet. Ook met beide kaarten ingebouwd blijft de verkende wereld de standaard. Voor een serververhuizing volstaat dezelfde editor-image. Zie [kaartlagen in Docker](tools/maps/README.md) voor installatie en herstel.

| Wat wil je zien? | Wat heb je nodig? |
| --- | --- |
| Een voorbeeldfabriek verkennen | Alleen de demo |
| Actuele machinestatus en productie | Een actieve FRM-verbinding |
| Funderingen en bandbochten uit je eigen wereld | FRM met LiveLink voor live gegevens of een lokale `.sav` voor een momentopname |
| Zelfgekozen modellen voor je hele team | Eenmalig GLB-bestanden delen via de modelbibliotheek |

### Fabriek in 3D

Open **Wereldkaart → Fabriek in 3D**. Kies eerst een machine op de kaart om daar te beginnen. Met **Demo** kun je ook zonder FRM een fabriek met drie verdiepingen bekijken.

![Fabriek met drie verdiepingen, oranje machinearmen, transportbanden en opslagcontainers](docs/screenshots/factory3d.png)

Zoom in om de enkele set machinearmen van een Constructor te vergelijken met de dubbele set van een Assembler. De gekleurde lampen laten zien welke machines draaien, stilstaan of gepauzeerd zijn.

#### PioneerGrid LiveLink · bèta

[Download LiveLink 0.1.0 op GitHub](https://github.com/CEWIStudio/PioneerGrid/releases/tag/livelink-v0.1.0). Kies het pakket voor de host van je wereld. Gebruik **Windows** voor Steam of Epic, **WindowsServer** voor een Windows-server en **LinuxServer** voor Linux of Docker op Linux. De ZIP zonder platformnaam is voor de modcatalogus.

Met [PioneerGrid LiveLink](tools/livelink/README.md) zie je ook funderingen, muren, afwerkingen, transportbanden, liften en leidingen zonder een save te uploaden. De 3D-weergave vraagt tijdens het kijken ongeveer elke tien seconden een nieuwe momentopname op. De vormen en kleuren zijn benaderingen. Een grote wereld kan bij het uitlezen kort haperen.

Installeer de losse mod naast de officiële Ficsit Remote Monitoring 1.5.6 op de host. Configureer het FRM-token op de PioneerGrid-server. De gewone FRM-weergave blijft beschikbaar zonder LiveLink.

[Windows en Steam/Epic](tools/livelink/WINDOWS.md) · [Linux en Docker](tools/livelink/LINUX.md) · [Configuratie en testen](tools/livelink/README.md#live-3d-in-pioneergrid)

De [LiveLink-releasecontrole](https://github.com/CEWIStudio/PioneerGrid/actions/workflows/livelink-release.yml) controleert de pakketten met SHA-256, vergelijkt de inhoud per platform en scant met ClamAV. Zie [veilig publiceren](tools/livelink/WINDOWS.md#veilig-publiceren) voor het proces.

Sleep om te draaien, sleep met rechts om te verschuiven en scroll om te zoomen. Klik op een gebouw voor de status en productie of op een band voor de capaciteit. Selecteer een verdieping of vergroot de tussenruimte om de machines eronder te zien.

De 3D-weergave gebruikt WebGL 2 en de kaartfilters. Alleen gebouwen met een bekende hoogte verschijnen. Hoogteverschillen vanaf vier meter vormen een nieuwe laag. Voor banden gebruikt de viewer de routepunten van FRM als die beschikbaar zijn. Anders verbindt hij de uiteinden met een rechte lijn.

Via **.sav inladen** lees je een lokale Satisfactory-save in de browser met [Satisfactory File Parser](https://github.com/etothepii4/satisfactory-file-parser). Je ziet standaard 8 × 8 m funderingen van 1, 2 en 4 m dik, ondersteunde machines, liften en bandbochten. De weergave respecteert verkend gebied. Kies vooraf **Toon hele wereld** als je nog geen locaties hebt verkend. **Dak verbergen** verbergt funderingen die meer dan een meter boven de hoogste zichtbare machinebasis liggen. De save is een momentopname. Alleen bij overeenkomende sessie, object-ID en positie worden beschikbare FRM-metingen toegevoegd.

PioneerGrid bevat schematische machines. Originele spelmodellen worden niet meegeleverd. Klik een gebouw aan en kies **GLB voor dit type** om voor dat type een eigen, zelfstandig 3D-model te laden (maximaal 64 MB, meters, Y omhoog, oorsprong midden onder). Met **GLB-modellen koppelen** kun je meerdere eigen modellen tegelijk kiezen. Gebruik de klassenaam of de machinenaam als bestandsnaam, bijvoorbeeld `Build_MinerMk2_C.glb` of `Smelter.glb`. Onder **Lokale modellen** zie je hoeveel typen in beeld gekoppeld zijn en kun je een model verwijderen.

De browser bewaart de GLB-bestanden lokaal in IndexedDB voor alle profielen op hetzelfde webadres. Een andere browser, pc of server-URL heeft een eigen bibliotheek. Bewaar een kopie van je modellen en saves buiten de game. Als je sitegegevens wist, moet je de modellen opnieuw importeren. De save sluit met de 3D-weergave. De import verandert de opgeslagen plannen en voortgang niet.

### Gedeelde modelbibliotheek

Open **Wereldkaart → Fabriek in 3D → Gedeelde modellen → GLB delen met iedereen**. Kies een of meer zelfstandige GLB-bestanden met ingesloten binaire gegevens, bijvoorbeeld `Build_MinerMk2_C.glb`. Voor een al lokaal gekoppeld model gebruik je **Lokale modellen → Delen**. Deel alleen modellen die je met alle servergebruikers mag delen.

Alle ingelogde gebruikers zien gedeelde modellen automatisch. De viewer controleert de lijst bij openen en daarna elke 15 seconden terwijl het tabblad zichtbaar is. Alleen modellen voor zichtbare machinetypen worden opgehaald. Gedeelde modellen hebben voorrang. Als de beheerder een gedeeld model verwijdert, wordt een eventuele lokale versie weer zichtbaar.

Standaard beheert het eerst geregistreerde account de bibliotheek. Stel op een nieuwe server vóór openstelling de gebruikersnaam in met `PIONEERGRID_MODEL_ADMIN` in het Compose-`.env`-bestand en registreer dat profiel zelf. Gebruik bij een wijziging `docker compose up -d`. Deze rol geldt voor de hele server, onafhankelijk van wereldrechten.

Het Docker-volume `models` bevat `/models/library.sqlite` in de accountscontainer. De limieten zijn 64 MiB per bestand en 2 GiB aan modellen in totaal. Stel een eventuele eigen reverse proxy ook in op uploads van minimaal 64 MiB. Neem het volume mee in back-ups en bij verhuizing naar een andere server. Gewoon opnieuw opbouwen behoudt de modellen. `docker compose down -v` verwijdert ook de volumes met profielen en sleutels.

### Machinestatus

Kies in het FRM-paneel **Alle miners** en **Stilstaand** om alle Mk.-niveaus te controleren. Dit filter omvat ook gepauzeerde miners. Kies **Inactief zonder pauze** om die weg te laten.

| Symbool | Status |
| --- | --- |
| Groen ▶ | Actief |
| Rood ■ | Inactief |
| Oranje Ⅱ | Gepauzeerd |
| Grijs ? | Status onbekend |

Klik op een symbool in de legenda om op die status te filteren. De legenda telt per machinetype in het gekozen gebied. De teller boven de filters laat zien hoeveel machines aan beide filters voldoen. Klik op een machine voor de mogelijke oorzaak van stilstand. Een stippelrand geeft een opgeslagen meting aan. Opslag en voertuigen hebben eigen schakelaars.

> [!NOTE]
> Optionele speliconen gaan in `public/icons`, bijvoorbeeld `Iron_Ore.png`. Bouw daarna de editor opnieuw. Zonder speliconen toont Docker een algemeen pictogram.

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

Gebruik Node.js 24 en voer vanuit de projectmap `npm ci`, `npm test` en `npm run build` uit. Voer `tests/browser/shared-models.test.mjs` als eerste uit op een lege teststack, zodat het eerste testaccount beheerder is. De [browsertests](tests/browser/) gebruiken Edge en een aparte teststack op poort 5181. Ze maken testprofielen aan. Sommige tests vereisen gesimuleerde FRM-gegevens.

Maak vóór een update of verhuizing een back-up van alle drie de Docker-volumes. In `profiles` staan de accounts, plannen en metingen, in `keys` de MFA-sleutel en in `models` de gedeelde 3D-modellen. Volg de [back-upinstructies](docs/PROFIELEN.md).

---

PioneerGrid is een onafhankelijk fanproject. Satisfactory is van Coffee Stain Studios. De kaart gebruikt gegevens van [Satisfactory Calculator](https://satisfactory-calculator.com/) en [FICSIT Atlas](https://ficsit-atlas.com/). De 3D-omgeving gebruikt onder meer materialen en modellen van [Poly Haven](https://polyhaven.com/).
