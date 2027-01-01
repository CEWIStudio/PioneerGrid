# PioneerGrid LiveLink 0.1.0 voor Windows

## Als host installeren

Gebruik Satisfactory build 588266, SML 3.12.1 en de [officiële Ficsit Remote Monitoring 1.5.6-539](https://github.com/porisius/FicsitRemoteMonitoring/releases/tag/1.5.6-539). De mod werkt op de host. Voor een wereld op een dedicated server installeer je hem op de server. Je kunt als speler met alleen de gebruikelijke serververeisten deelnemen.

1. Sluit de game of stop de server. Maak een back-up van je mods en saves buiten de installatiemap. Vervang een eventuele gecombineerde FRM-testversie door de officiële versie.
2. Na goedkeuring op Ficsit.app kun je **PioneerGrid LiveLink** in het profiel van de host in Satisfactory Mod Manager inschakelen. Controleer of FRM ook actief is.
3. Voor een handmatige bètatest gebruik je **in plaats van stap 2** de ZIP uit de tabel. Controleer de SHA-256 met `Get-FileHash` en `SHA256SUMS.txt`. Pak uit in een lege map `FactoryGame\Mods\PioneerGridLiveLink`. Het bestand `PioneerGridLiveLink.uplugin` moet direct in die map staan. Een profielwissel in Mod Manager kan een handmatige installatie ongedaan maken.
4. Start de host, laad de wereld en start zo nodig FRM met `/frm http start`. Gebruik voor een dedicated server de FRM-instellingen van de server. Configureer [de sleutel voor PioneerGrid](README.md) privé op de backend.
5. Open de 3D-weergave en controleer de wereldnaam en de bouwdelen. Volg voor een wijzigingstest het stappenplan in de [handleiding](README.md).

| Host | Handmatig pakket |
| --- | --- |
| Steam of Epic, Windows x64 | PioneerGridLiveLink-Windows.zip |
| Dedicated server, Windows x64 | PioneerGridLiveLink-WindowsServer.zip |
| Dedicated server, Linux x86-64 | [PioneerGridLiveLink-LinuxServer.zip](LINUX.md) |

Het gecombineerde archief `PioneerGridLiveLink.zip` is bestemd voor upload naar SMR. Installeer bij handmatige tests alleen het juiste platformpakket. Verwijderen kan met de host uitgeschakeld via het profiel of door de handmatig geplaatste LiveLink-map buiten Mods te verplaatsen. FRM kan blijven staan.

## Release bouwen

Gebruik PowerShell 7 met de SML-ontwikkelomgeving uit de [handleiding](README.md), Visual Studio 2022 met C++, Wwise, ArduinoKit en de Linux-crosscompiler. Gebruik een schoon LiveLink-doel. Controleer bij een bestaande omgeving eerst dat broncode, configuratie, headers en pictogram overeenkomen met de repository.

```powershell
node tools/livelink/prepare.mjs "D:\PioneerGridDev\SML\Mods"
$env:LINUX_MULTIARCH_ROOT = 'D:\PioneerGridDev\v25_clang-18.1.0-rockylinux8'
./tools/livelink/release.ps1 -Project D:\PioneerGridDev\SML -Engine D:\PioneerGridDev\UE_5.6.1-CSS
```

Met `-VerifyOnly` controleer en kopieer je de bestaande Alpakit-archieven zonder opnieuw te compileren. In `private-releases/0.1.0` komen de drie platformpakketten, de upload-ZIP, het pictogram, de checksums en de [Engelse publicatietekst](SMR.md).

## Veilig publiceren

1. Controleer de bronwijzigingen en bouw de nieuwe versie met het bovenstaande commando plus `-RequestPublication`. Dit maakt lokaal een publicatieverzoek in `tools/livelink/release-request.json`. Controleer het versienummer en de SHA-256 van `SHA256SUMS.txt`.
2. Sla op GitHub een **concept** op met een nieuwe tag `livelink-vX.Y.Z` op `main`. Voeg alleen de vier ZIP-bestanden en `SHA256SUMS.txt` toe. Kies indien gewenst een prerelease. Laat het concept ongepubliceerd.
3. Laat het verzoek samen met de bijbehorende code beoordelen en voeg het toe aan `main`. De wijziging van het verzoek start [LiveLink security and release](https://github.com/CEWIStudio/PioneerGrid/actions/workflows/livelink-release.yml). Alleen een geslaagde controle met `"publish": true` publiceert het concept. Met `false` kun je de pakketten alleen controleren.
4. Bij fouten blijft het concept staan. Bekijk de mislukte stap. Na een tijdelijke storing kun je via **Run workflow** op `main` opnieuw controleren. Bij gewijzigde bestanden moet je eerst de checksums en het verzoek opnieuw genereren.

De controle stopt ook bij openstaande gepubliceerde GitHub-beveiligingsmeldingen in de SML- of FRM-repository, onbereikbare controles of verouderde virusdefinities. Controleer meldingen handmatig op relevantie. De scan voert de mod niet uit en geeft geen garantie over gedrag tijdens het spelen. Controleer daarom ook nieuwe netwerkverzoeken en code die bestanden laadt.

Gebruik voor publicatie uitsluitend de workflow. Handmatig publiceren via de GitHub-interface of API omzeilt deze controle.
