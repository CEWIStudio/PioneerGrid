# PioneerGrid op deze pc

Start Docker Desktop en voer `docker compose up -d --build` uit in de projectmap. Open [PioneerGrid](http://127.0.0.1:5180). Gebruik bij het overnemen van de oude editor hetzelfde browserprofiel en hetzelfde adres als voorheen. De browser houdt de gegevens van localhost en 127.0.0.1 apart.

## Profiel en werelden

1. Kies **Nieuw profiel maken**, kies een unieke profielnaam en gebruik een uniek wachtwoord van 15 tot 200 tekens.
2. Scan de QR-code met een authenticator-app, bevestig de zescijferige code en bewaar de acht herstelcodes buiten PioneerGrid in een wachtwoordmanager. De QR-code wordt lokaal gemaakt.
3. De planner opent automatisch met **Eerste wereld**. Via **Mijn profiel → Nieuwe wereld → Lokale fabrieken overnemen** kun je oude browsergegevens inclusief voortgang kopiëren. De oorspronkelijke browserkopie blijft leesbaar voor gebruikers van dat browserprofiel.

Zodra er een tweede wereld is, kun je onder **Mijn profiel → Mijn werelden** je startwereld verwijderen. Bij het verwijderen van de actieve wereld krijgt de gedetecteerde FRM-wereld voorrang. De laatste wereld, de online wereld en werelden van anderen zijn beschermd. Je Satisfactory-save blijft behouden.
4. Via de wereldnaam linksboven in het zijpaneel open je de lijst met werelden en kun je uitloggen. Via **Mijn profiel** rechtsboven wijzig je de weergavenaam en open je een wereld. De inlognaam blijft gelijk. Via **Voortgang** markeer je HUB-mijlpalen en gevonden alternatieve recepten. Gebruik de snelle instelling om alle mijlpalen tot en met een tier te selecteren. Vrij plannen bewaart je selectie en toont alle keuzes. Elke wereld heeft eigen fabrieken, kaartmarkeringen, grondstoffilters en voortgang. De wereldkaart opent standaard met Terrein en onthoudt per wereld de laatst gekozen laag, ook bij Reliëf of Schema.
5. Meld je aan met je gebruikersnaam en wachtwoord. Na de wachtwoordcontrole krijg je vijf minuten voor de tweede stap en maximaal vijf pogingen. Kies bij verlies van je authenticator op het tweede scherm **Herstelcode gebruiken**. Na koppeling van de nieuwe authenticator vervallen alle oude herstelcodes en sessies. Een al gebruikte authenticatorcode wordt geweigerd. Wacht op de volgende code. Er is geen e-mailreset voor een vergeten wachtwoord.

## Samenwerken in PioneerGrid

Iedereen maakt een eigen profiel aan op dezelfde server. Open **Mijn profiel → Mijn werelden → Spelers uitnodigen**. Vul de inlognaam in en kies een rol. Uitnodigingen verschijnen in **Mijn profiel** en **Mijn werelden**. Accepteer of weiger ze daar.

| Rol | Rechten |
| --- | --- |
| Kijker | Plannen bekijken en de wereldkaart en live FRM-gegevens raadplegen, inclusief spelersinventarissen |
| Speler | Ook fabrieken bouwen, wijzigen en verbinden |
| Beheerder | Ook fabrieken verwijderen, voortgang beheren en spelers en kijkers uitnodigen of verwijderen |
| Eigenaar | Ook beheerders aanstellen, rechten intrekken en de FRM-verbinding van deze wereld beheren |

Binnen een gedeelde wereld maakt **Nieuw** een fabriek voor het hele team. Via **Privé bouwen** begin je in een afzonderlijke wereld met een kopie van de voortgang. De persoonlijke kaartweergave en actieve fabriek blijven per profiel bewaard. Een intrekking blokkeert verdere toegang tot de gedeelde wereld. Eerder gemaakte kopieën blijven bestaan.

PioneerGrid controleert in een actief venster elke vier seconden op veranderingen. Verschillende fabrieken worden afzonderlijk bijgewerkt. Bij conflicten op één fabriek blijft de opgeslagen versie staan en komt je eigen werk als privé herstelkopie in de lijst. Wacht tot de opslag is voltooid.


## Opslag en toegang

De editor luistert op de lokale loopback-interface via HTTP. De accountserver heeft geen gepubliceerde poort. Gebruik deze configuratie uitsluitend op een vertrouwde pc. Een andere toepassing op dezelfde computer of een ander proces onder dezelfde gebruiker valt buiten deze beveiliging. Gebruik voor andere computers de SSH-tunnel uit [de serverhandleiding](FRM-server.md) of een eigen HTTPS-proxy op een vertrouwd netwerk. Geef alleen vertrouwde spelers toegang tot de installatie. Iedereen met toegang kan een profiel maken en de standaard FRM-bron gebruiken. De rollen beschermen de gedeelde plannen. Beperk toegestane FRM-adressen via FRM_ALLOWED.

De server gebruikt Argon2id voor wachtwoorden, TOTP met detectie van hergebruik, versleutelde MFA-geheimen en gehashte herstelcodes. Sessies verlopen na acht uur en eindigen bij herstart van de accountserver. Schrijfconflicten tussen tabbladen worden gemeld. Wacht tot **Opgeslagen** verschijnt. Het profiel heeft een maximale verzoekgrootte van 12 MiB.

Maak voor een consistente back-up de containers tijdelijk stil met `docker compose stop`. Bewaar een kopie van alle drie de Docker-volumes **profiles** (accounts, plannen en metingen), **keys** (MFA-sleutel) en **models** (gedeelde 3D-modellen) op een beveiligde plek. Start daarna met `docker compose start`. Verwijder deze volumes niet. Een fabrieksexport bevat alleen de gekozen fabriek. Wie de volumes kan lezen, kan ook bij de plannen.

## Controles in PowerShell

De browsertests maken tijdelijke profielen in een aparte Docker-stack. De testgegevens blijven in de bijbehorende testvolumes.

```powershell
npm.cmd run build
npm.cmd test
$env:PIONEERGRID_PORT = '5181'
docker compose -p pioneergridcheck up -d --build
node tests/browser/scene.test.mjs
node tests/browser/profile.test.mjs
node tests/browser/smoke.mjs
docker compose -p pioneergridcheck down
Remove-Item Env:PIONEERGRID_PORT
```

## Realtime achtergrond

De inlogpagina gebruikt standaard realtime 3D-water met een vaste camera. De machinebehuizingen, zuigers en rotoren blijven in deze stand stil. Alleen het wateroppervlak en de waterval worden in Three.js berekend. De lokale klok bepaalt het licht. Via **Filmische achtergrond** schakel je over op de eerdere, lichtere variant. De browser onthoudt de keuze. Bij verminderde beweging stoppen de animaties. Zonder WebGL 2 blijft het basisbeeld zichtbaar.

Het wateradvies is gebaseerd op de [leidingcapaciteit](https://satisfactory.wiki.gg/wiki/Pipeline) en [opvoerhoogte](https://satisfactory.wiki.gg/wiki/Pipeline_Pump). De tijdelijke hoogteberekening gaat uit van een gelijkmatige stijging en telt de pompen niet bij de stroomvraag op.

De fabrieksgegevens zijn vergeleken met de [Water Extractor](https://satisfactory.wiki.gg/wiki/Water_Extractor), [Conveyor Splitter](https://satisfactory.wiki.gg/wiki/Conveyor_Splitter) en [Smart Splitter](https://satisfactory.wiki.gg/wiki/Smart_Splitter) op de Satisfactory Wiki.

## Onderzoek en spelvoortgang

Gebruik **Voortgang** in de planner om HUB-mijlpalen, MAM-onderzoek, FICSMAS en alternatieve recepten per wereld te beheren. Selecteer een grondstof één keer en kies het minerniveau op de machine. Vrij plannen toont alle keuzes.

Bij **Import en live** leest je browser een gekozen .sav lokaal. Het bestand gaat niet naar de profielserver. De import past alleen herkende vrijgaven toe, geen gebouwen, inventarissen of kaartposities. Controleer de sessienaam en doelwereld. Standaard worden vrijgaven toegevoegd. De optie om de selectie te vervangen verwijdert ook vinkjes die de lezer niet herkent. Mods en verouderde vrijgaven worden niet volledig ondersteund.

Kies voor autosaves in Edge of Chrome de map van je speler onder %LOCALAPPDATA%\FactoryGame\Saved\SaveGames. De eerste koppeling kiest de nieuwste gewone autosave. Geef je spelsessies unieke namen. Volgen werkt binnen de geopende wereld en stopt bij een herlaadbeurt, het openen van je profiel of het wisselen van wereld.

## Live en trends

Voor live gegevens volstaat FICSIT Remote Monitoring. Activeer FRM in de game, laad de wereld en typ `/frm http start` in de spelchat. De Docker-service gebruikt de vaste host.docker.internal op poort 8080. Open de poort niet op internet. [FRM-webserver](https://docs.ficsit.app/ficsitremotemonitoring/latest/webserver.html).

Het **Productiedashboard** toont de actieve spelsessie op deze pc. Gebruik **Trends → Metingen opslaan** om de actuele sessie te registreren voor de gekozen PioneerGrid-wereld. Bij wisselen van spelsessie stopt de registratie. Stroom wordt per tien seconden en productie per minuut bemonsterd. Een achtergrondtabblad kan minder vaak meten. Via **Trends** bekijk je tot dertig dagen historie in SQLite, ook als het spel uitstaat. De laatste dertig dagen worden bewaard in het bestaande Docker-volume profiles. Het live overzicht zelf bewaart geen gegevens zonder registratie. Het dashboard en het volgen van vrijgaven werken onafhankelijk van elkaar.
