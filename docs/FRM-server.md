# PioneerGrid op de server, Satisfactory op je game-pc

Je kunt per save een FRM-bron kiezen. Open **Mijn profiel → Mijn werelden → FRM** onder de gewenste wereld. Kies **Eigen IP-adres en poort**, vul het adres van je game-pc in en klik op **Verbinding testen**. De server vraagt de naam van de actieve spelsessie op. Controleer de naam en kies **FRM opslaan**. Je kunt ook opslaan terwijl de game uitstaat.

De koppeling kiest een game-pc en poort. FRM leest de wereld die daar op dat moment draait. Je kunt via PioneerGrid geen andere wereld laden in de game. Het dashboard en de live voortgang gebruiken dezelfde koppeling. Historische metingen blijven per profiel, wereld en sessienaam bewaard. Kies **Serverstandaard** en sla opnieuw op om de eigen koppeling te verwijderen.

## 1. Game-pc

Geef de pc een vast LAN-adres of gebruik een stabiel VPN-adres. In dit voorbeeld is de game-pc 192.168.1.50 en de server 192.168.1.10. Vervang beide adressen door die van je eigen apparaten.

Laad de wereld met FRM en typ `/frm http start` in de spelchat. Controleer op de game-pc [de actieve sessie](http://127.0.0.1:8080/getSessionInfo). Gebruik de ingestelde FRM-poort als die afwijkt.

Sta inkomend TCP-verkeer op de FRM-poort alleen toe vanaf het serveradres. Controleer ook bestaande uitzonderingen voor de game. Gebruik een privéverbinding via een VPN als de server buiten je LAN staat. Maak geen portforward op je router voor FRM.

## 2. Docker-server

Voor een eigen adres per save is geen aanpassing aan .env nodig. Ondersteund zijn privé-IPv4-adressen uit 10/8, 172.16/12, 192.168/16 en VPN-adressen uit 100.64/10 via HTTP.

Gebruik de stack alleen met vertrouwde gebruikers. Standaard kunnen ingelogde gebruikers de FRM-functies op alle ondersteunde adressen en poorten gebruiken. Beperk dit bij gedeeld gebruik tot expliciete adressen en poorten met `FRM_ALLOWED`. De serverstandaard `FRM_URL` blijft daarnaast beschikbaar voor alle profielen. Voorbeeld voor twee game-pc’s in `.env` naast `compose.yaml`

```dotenv
FRM_URL=http://192.168.1.50:8080
FRM_ALLOWED=192.168.1.50:8080,192.168.1.51:8181
```

Gebruik alleen het basisadres. Zonder deze instelling gebruikt Docker Desktop `http://host.docker.internal:8080`. Bouw de stack en controleer vanuit de accounts-container of de serverstandaard bereikbaar is.

```sh
docker compose up -d --build
docker compose exec accounts node -e "fetch(new URL('/getSessionInfo',process.env.FRM_URL),{signal:AbortSignal.timeout(6000)}).then(async r=>console.log(r.status,(await r.json()).SessionName))"
```

Bij een time-out controleer je de firewall, het netwerk vanuit Docker en of FRM ook op het netwerkadres luistert. Na een wijziging aan de accounts-container moet je mogelijk opnieuw inloggen.

## 3. PioneerGrid openen via SSH

De webapp luistert standaard alleen op de server zelf. Als je SSH-toegang hebt, open dan vanaf je pc een tunnel. Gebruik je eigen gebruikersnaam en serveradres.

```sh
ssh -N -L 127.0.0.1:5180:127.0.0.1:5180 gebruiker@192.168.1.10
```

Houd het venster open en ga naar [PioneerGrid](http://127.0.0.1:5180/). Kies **Productiedashboard → Opnieuw verbinden**. Als je lokale stack poort 5180 al gebruikt, kies dan op de server bijvoorbeeld `PIONEERGRID_PORT=5182` in .env en vervang beide poortnummers in de tunnel en het poortnummer in de browser door 5182. De toegestane hostnaam en poort worden ook door de backend gecontroleerd.

[FRM-webserver](https://docs.ficsit.app/ficsitremotemonitoring/latest/webserver.html) · [Sessiemeting](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getSessionInfo.html) · [OpenSSH](https://man.openbsd.org/ssh.1)

## 4. Ritregistratie

Ga in de juiste save naar **Productiedashboard → Ritregistratie → Ritregistratie starten**. Controleer de spelsessie. De server blijft ongeveer elke vijf seconden meten, ook na uitloggen of een herstart van Docker. Kies **Ritregistratie stoppen** om dit voor deze save uit te zetten. Bij een andere sessienaam of seed wacht de server tot de gekoppelde sessie terug is.

PioneerGrid volgt de volgende halte van iedere trein of vrachtwagen met minstens twee stations. De eerste waargenomen haltewissel start de meting. Pas wanneer alle haltes in de juiste volgorde zijn gepasseerd en hetzelfde punt opnieuw wordt bereikt, telt de ronde mee. Wachttijd bij de stations telt mee. Ontbrekende haltes, gewijzigde routes, pauzes of verbindingsverlies kunnen de lopende meting ongeldig maken. De tijd heeft de nauwkeurigheid van het meetinterval. SQLite bewaart per profiel, wereld, bron, spelsessie, voertuig en route de laatste twintig volledige rondetijden en het gemiddelde. Er wordt geen volledig GPS-spoor bewaard.

Kies op een transportlijn in het fabrieksoverzicht **Trein** of **Vrachtwagen → Ritten meten via FRM → Koppel aan lijn**. Zolang er geen volledige ronde is gemeten, gebruikt PioneerGrid de kaartschatting als beide pins beschikbaar zijn. Na stoppen blijft het laatst gemeten gemiddelde beschikbaar. Loskoppelen zet de lijn terug op de kaartschatting. Controleer na wijziging van de route of de koppeling nog overeenkomt met de in-game dienstregeling.

FRM-documentatie voor [treinen](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getTrains.html), [voertuigen](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getVehicles.html) en [speeltijd](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getSessionInfo.html).

## Samenwerken via HTTPS

Laat de webcontainer op 127.0.0.1 luisteren. Gebruik desgewenst op dezelfde host een eigen reverse proxy met geldig certificaat en toegangscontrole voor je team. Geef de oorspronkelijke Host-header door en stuur verkeer door naar http://127.0.0.1:5180. Stel in .env bijvoorbeeld PIONEERGRID_ORIGIN=https://grid.example.org in met je werkelijke HTTPS-adres zonder afsluitende slash. Herstart met docker compose up -d. Profielen en uitnodigingen werken alleen binnen dezelfde installatie. Een SSH-tunnel is ook mogelijk.

Deel de installatie alleen met vertrouwde spelers. Beperk FRM_ALLOWED tot de game-server. FRM toont de actieve spelsessie, inclusief spelersinventarissen. Een wereldrol regelt de plannen en geeft geen afzonderlijke autorisatie in FRM zelf.
