# PioneerGrid LiveLink

De losse mod registreert twee beveiligde routes vóór FRM zijn HTTP-worker start. FRM en LiveLink blijven aparte plugins. Zie [Windows en releasebouw](WINDOWS.md), [Linux-installatie](LINUX.md) en [publicatie op Ficsit.app](SMR.md).

## Zelf bouwen

Gebruik de SML 3.12.1-ontwikkelomgeving met UE 5.6.1-CSS 87 en de Linux v25-toolchain. Voer vanuit de repository uit met een nieuw doel voor de mod. Het script controleert de originele FRM-commit en wijzigt FRM niet.

```powershell
node tools/livelink/prepare.mjs "D:\PioneerGridDev\SML\Mods"
& "D:\PioneerGridDev\UE_5.6.1-CSS\Engine\Build\BatchFiles\Build.bat" FactoryServer Linux Shipping -Project=D:\PioneerGridDev\SML\FactoryGame.uproject -MaxParallelActions=2
./tools/livelink/package-linux.ps1 -Project D:\PioneerGridDev\SML
```

De ZIP bevat alleen de descriptor, het SML-modulemanifest en de Linux-bibliotheek van LiveLink. Bij een nieuwe FRM-versie moet de C++-compatibiliteit opnieuw worden gecontroleerd.

## Plaatsen en verwijderen testen

Laad de testwereld en start zo nodig FRM via `/frm http start`. Gebruik op de game-pc PowerShell 7. Houd het FRM-token privé. De monitor stuurt het mee naar de lokale HTTP-server.

```powershell
$env:FRM_TOKEN = Read-Host 'FRM-token' -MaskInput
try { node tools/livelink/watch.mjs } finally { Remove-Item Env:FRM_TOKEN }
```

Wacht telkens op een nieuw meetnummer. Gebruik voor alle stappen losse standaardonderdelen en laat andere spelers tijdens de proef niets bouwen.

| Stap | Funderingen t.o.v. start | Muren t.o.v. start |
| --- | ---: | ---: |
| Nulmeting | 0 | 0 |
| Fundering plaatsen | +1 | 0 |
| Muur plaatsen | +1 | +1 |
| Muur verwijderen | +1 | 0 |
| Fundering verwijderen | 0 | 0 |

Controleer per stap één melding met de juiste positie in meters. Controleer ook een wereldwissel en een onderbroken verbinding. Een nieuwe sessie moet met een nulmeting beginnen. Stop met Ctrl+C.

## Wat wordt gemeten?

Elke twee seconden vraagt de monitor `GET /api/getPioneerGridBuildings` op met de FRM-header `X-FRM-Authorization`. De host leest gewone en lichtgewicht bouwdelen op de gamethread en vergelijkt type, positie en rotatie. Het antwoord bevat de laatste 128 wijzigingen en de scantijd. Controleer die tijd bij grote werelden op haperingen. De proef gebruikt één actieve wereld per hostproces.

Dit zijn momentopnamen. Plaatsen en weer verwijderen tussen twee metingen kan onzichtbaar blijven. Identieke overlappende onderdelen tellen als één. Een rotatiewijziging kan verschijnen als verwijderen en plaatsen. Test vooral of de lichtgewicht instanties op een dedicated server geldig zijn. Er is geen permanente historie.

## Live 3D in PioneerGrid

Dezelfde FRM-mod levert ook `GET /api/getPioneerGridScene`. Open Wereldkaart → Fabriek in 3D. Alleen bij geopende 3D-weergave vraagt de backend met de gebouwmeting een volledige momentopname op, ongeveer elke tien seconden. De server controleert de sessie en de seed voor en na de meting. Ontbreekt het uitleespunt of is het onbereikbaar, dan blijft de gewone FRM-weergave beschikbaar.

De beheerder zet een JSON-lijst in `/keys/livelink.json` in het bestaande Docker-volume van accounts. Beperk de leesrechten tot de servicegebruiker. Gebruik per host een eigen vermelding. De optionele alias is het adres dat bij de save in het profiel staat. De backend stuurt het token uitsluitend naar de vaste origin. Gebruik een vertrouwde lokale verbinding. Houd de sleutel buiten Git en buiten de browser. Werk deze lijst bij als het FRM-token wijzigt.

```json
[{"origin":"http://host.docker.internal:8080","alias":"http://192.168.1.2:8080","token":"VERVANG_DOOR_FRM_TOKEN"}]
```

Versie 1 bevat `scanMs` en `rows` als compacte JSON-string. Elke rij bevat de actor-ID of klasse met instantie-index, klasse, categorie, XYZ in cm, pitch/yaw/roll in graden, schaal, afmetingen en lokale offset in cm, hoogteverschil, materiaal, kleurstaal, verfafwerking, twee sRGB-kleuren, bandsnelheid en een vlakke lijst van XYZ-routepunten. De viewer koppelt machinegegevens op actor-ID. Standaardkleuren en eenvoudige vormen zijn benaderingen. Vrije ruimte rond een gebouw kan afwijken van de werkelijke mesh. Banden en leidingen volgen de spline met maximaal 512 segmenten per deel, liften verbinden de twee aansluitpunten. Voor grote saves geldt een antwoordlimiet van 64 MiB. Een volledige scan draait op de gamethread en kan kort haperen.

## Tests zonder game

```powershell
node --test tests/unit/livelink.test.mjs
docker run --rm --network none -v "${PWD}/tools/livelink:/src:ro" -w /src gcc:14 sh -c 'g++ -std=c++20 -Wall -Wextra -Werror -O2 tracker.test.cpp -o /tmp/test && /tmp/test'
```

De tests controleren de HTTP-monitor met een testserver en de C++-vergelijking met synthetische onderdelen. Alleen een Unreal-build en de bovenstaande proef kunnen aantonen dat de game de juiste gegevens levert.
