# PioneerGrid LiveLink 0.1.0 · Linux x86-64

Losse servermod voor Satisfactory build 588266. Vereist SML 3.12.1 en de [officiële FRM LinuxServer-release 1.5.6-539 van Porisius](https://github.com/porisius/FicsitRemoteMonitoring/releases/tag/1.5.6-539). De monitoring gebruikt één FRM-webserver en zijn eigen authenticatie. Alleen de host heeft deze uitbreiding nodig.

## Installatie

De [GitHub-bèta](https://github.com/CEWIStudio/PioneerGrid/releases/tag/livelink-v0.1.0) bevat een direct installeerbare `PioneerGridLiveLink-LinuxServer.zip`. Controleer deze met `SHA256SUMS.txt` en pak hem na stap 1 uit in een lege map `FactoryGame/Mods/PioneerGridLiveLink/`. De stappen met Python hieronder horen alleen bij de afzonderlijke tar.gz uit `package-linux.ps1`.

1. Stop de server. Bewaar een kopie van je saves, Mods en configuratie. Verplaats een oude gecombineerde testmod buiten Mods. Installeer SML en pak de officiële FRM uit in `FactoryGame/Mods/GameFeatures/FicsitRemoteMonitoring/`. Behoud het bestaande server-token.
2. Pak het buitenste archief uit. Laat ZIP, SHA256 en installatiehulp bij elkaar. Gebruik het serviceaccount en vervang het voorbeeldpad door de persistente servermap. Zonder Python kun je de ZIP uitpakken in een lege map `FactoryGame/Mods/PioneerGridLiveLink/`. De .uplugin hoort direct in die map.
3. De eerste opdracht met Python controleert het pakket en de afhankelijkheden. De tweede installeert alleen LiveLink. Gebruik `--install --replace` om een eerdere losse versie te vervangen met een back-up buiten Mods.

```bash
cd PioneerGridLiveLink
python3 install-linux.py /srv/satisfactory/FactoryGame
python3 install-linux.py /srv/satisfactory/FactoryGame --install
```

Controleer in het serverlog of SML beide mods afzonderlijk noemt en of FRM getPioneerGridBuildings en getPioneerGridScene registreert. De geteste Linux-server bewaart de instellingen in `FactoryGame/Saved/Config/LinuxServer/GameUserSettings.ini`. Voor automatisch starten staat `FicsitRemoteMonitoring.Server.uWS.Autostart` als tekenreeks `"true"` in mStringValues. Houd het serverlog privé, want de officiële FRM-versie kan bij het aanmaken een token loggen.

## Verbinden met PioneerGrid

Start de server, laad een wereld en gebruik als beheerder `/frm http start` als de webserver nog uit staat. De standaardpoort is 8080/tcp. Controleer of het adres bereikbaar is vanuit de PioneerGrid-backend. Gebruik een afgeschermd netwerk. De FRM-webserver biedt ook beheerfuncties. Publiceer de poort niet op het openbare internet.

Kies in PioneerGrid bij Mijn profiel → Mijn werelden → FRM het privé-IP en de poort van de **server**. Test de verbinding en sla op. Voor LiveLink heeft de backend ook het server-token nodig. Zoek in de serverconfiguratie naar `FicsitRemoteMonitoring.Server.uWS.AuthenticationToken`. Deel de waarde niet in chat, logs of Git.

Voeg in het keys-volume van de PioneerGrid-service accounts een vermelding toe aan `/keys/livelink.json`. Behoud bestaande vermeldingen. Geef alleen de servicegebruiker toegang. Gebruik bij origin exact het gekozen serveradres zonder afsluitende slash. Voorbeeld met fictieve waarden:

```json
[{"origin":"http://192.168.1.50:8080","token":"VERVANG_DOOR_HET_SERVER_TOKEN"}]
```

Open Wereldkaart → Fabriek in 3D. Controleer of LiveLink en de bouwdelen verschijnen. Controleer eventueel met een tijdelijke fundering. De viewer vernieuwt ongeveer elke tien seconden. Bij alleen standaard-FRM-gegevens controleer je de tokenkoppeling en de geladen modversie. Het productie-dashboard en de 3D-uitlezing gebruiken verschillende endpoints.


## Terugzetten

Stop de server, verplaats alleen PioneerGridLiveLink buiten Mods en zet eventueel de vorige losse LiveLink-map terug. De officiële FRM blijft zelfstandig bruikbaar.
