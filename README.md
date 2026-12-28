# PioneerGrid

**Plan, bouw en beheer je wereld.**

PioneerGrid is een zelf te hosten webapp voor Satisfactory. Ontwerp productielijnen, verbind fabrieken en volg je productie via FICSIT Remote Monitoring (FRM). Probeer het dashboard zonder draaiend spel via **Productiedashboard → Demo**.

## Starten met Docker Compose

Voer de volgende opdrachten uit op de computer waarop Docker draait.

```sh
git clone https://github.com/CEWIStudio/PioneerGrid.git
cd PioneerGrid
docker compose up -d --build
```

Open [PioneerGrid](http://127.0.0.1:5180/), maak een profiel aan en koppel je authenticator. Bewaar de herstelcodes buiten de app. Docker bewaart de database en de sleutels in de volumes `profiles` en `keys`. Maak van beide een back-up.

## Werken met PioneerGrid

- **Planner** — bouw productielijnen in Vue Flow, controleer materiaalstromen en bekijk de energiebalans.
- **Werelden** — beheer voortgang per save, importeer spelvoortgang en nodig andere spelers uit.
- **Productiedashboard** — voeg widgets toe, dupliceer ze en stel per machineteller eigen filters in. Klik op een teller voor stilstand en locaties.
- **Wereldkaart** — bekijk verkend gebied of de hele wereld. Gebruik **Schema** zonder extra kaartbestanden.
- **Pioneer Assistant** — vergelijk beschikbare materialen met HUB-mijlpalen. Prognoses hangen af van de beschikbare metingen.

## Lokale bestanden

De broncode bevat de rekengegevens en kaartcoördinaten. De grote kaartlagen Terrein en Reliëf staan buiten Git. Volg de [instructies voor lokale kaartlagen](tools/maps/README.md) om deze op te bouwen. De optionele speliconen in `public/icons` zijn ook lokaal. De Docker-versie toont een algemeen pictogram als een afbeelding ontbreekt. Voeg eigen PNG-bestanden toe met underscores in plaats van spaties, bijvoorbeeld `Iron_Ore.png`, en bouw de editor opnieuw.

## Documentatie

- [Profielen, MFA en samenwerken](PROFIELEN.md)
- [Live monitoring en serverconfiguratie](FRM-server.md)
- [Wensenlijst](WENSENLIJST.md)

## Ontwikkeling

Gebruik Node.js 24. Met `npm ci`, `npm test` en `npm run build` installeer je de afhankelijkheden, test je de berekeningen en bouw je de Vue 3-app. De browserproeven gebruiken Edge en een aparte teststack op poort 5181. Ze maken testprofielen aan. Sommige proeven vereisen gesimuleerde FRM-gegevens.

PioneerGrid is een onafhankelijk fanproject. Satisfactory is van Coffee Stain Studios. De kaartgegevens zijn gebaseerd op Satisfactory Calculator. De 3D-omgeving gebruikt onder meer materialen en modellen van Poly Haven.
