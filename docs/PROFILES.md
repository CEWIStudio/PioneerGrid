# Profiles, worlds and collaboration

Start Docker Desktop, run `docker compose up -d --build` from the project directory and open [PioneerGrid](http://127.0.0.1:5180). To migrate from the previous editor, use the same browser profile and address. Browsers keep data for `localhost` and `127.0.0.1` separate.

## Create a profile

The sign-in screen starts in English. Use the globe menu to choose English, Dutch, German or Spanish. Your browser remembers this choice for sign-in and MFA. A new profile starts with this language. Existing profiles use their own saved preference after sign-in, with English as the fallback.

1. Select **Create profile**. Choose a unique username and a unique password of 15 to 200 characters.
2. Scan the locally generated QR code with an authenticator app. Confirm the six-digit code and save all eight recovery codes in a password manager outside PioneerGrid.
3. The planner opens **First world** automatically. To copy an existing browser plan and its progress, select **My profile → New world → Import local factories**. Anyone using the original browser profile can still read the old copy.

To sign in again, enter your username and password. You have five minutes and up to five attempts to complete the second step. If you have already used the current authenticator code, wait for the next one.

Lost your authenticator? Select **Use recovery code** on the second screen. Linking a new authenticator invalidates old recovery codes and sessions. There is no email reset for a forgotten password.

## Manage worlds

Click the world name in the sidebar to switch worlds or sign out. In **My profile**, you can change your display name and language. Your sign-in name stays the same.

Each world has its own factories, map pins, resource filters and progress. The map opens on **Terrain** by default and remembers your last selection, including **Relief** or **Schematic**.

Once you have a second world, you can delete the starter world under **My profile → My worlds**. If you remove the active world, PioneerGrid prefers the world detected through FRM. You cannot delete your last world, the online world or another player's world. Removing a world leaves your Satisfactory save intact.

## Invite players

Each player needs a profile on the same server. Open **My profile → My worlds → Invite players**, enter the player's sign-in name and select a role. Players can accept or decline invitations in **My profile** or **My worlds**.

| Role | Permissions |
| --- | --- |
| Viewer | View plans, the world map and live FRM data, including player inventories |
| Player | Also build, edit and connect factories |
| Administrator | Also delete factories, manage progress and invite or remove players and viewers |
| Owner | Also appoint administrators, revoke permissions and manage the world's FRM connection |

In a shared world, **New** creates a factory for the team. **Build privately** creates a separate world with a copy of the current progress. Each profile remembers its own map view and active factory. Revoking access prevents further access to the shared world. Copies made earlier remain available.

PioneerGrid checks for changes every four seconds while the window is active. It updates different factories independently. If two people change the same factory at once, the saved version stays in place and your changes appear as a private recovery copy. Wait for **Saved** before closing the page.

## Storage and access

The editor listens on the local loopback interface over HTTP. The accounts service has no published port. Use this setup on a trusted computer. It cannot isolate you from other applications running on the same machine or under the same user account.

For remote access, use the [SSH tunnel or HTTPS proxy](FRM-server.md). Anyone with access to the installation can register a profile and use the default FRM source. Roles protect shared plans. Restrict additional FRM destinations with `FRM_ALLOWED`.

The server uses Argon2id for passwords, rejects reused TOTP codes, encrypts MFA secrets and hashes recovery codes. Sessions expire after eight hours or when the accounts service restarts. PioneerGrid reports conflicting writes from multiple tabs. The profile request limit is 12 MiB.

## Back up a server

Run `docker compose stop` before taking a consistent backup. Store all three volumes together in a protected location, then run `docker compose start`.

| Volume | Contents |
| --- | --- |
| `profiles` | Accounts, plans and readings |
| `keys` | MFA encryption key and any configured LiveLink credentials |
| `models` | Shared 3D models |

Anyone who can read the volumes can access the plans. Keep the volumes when updating or moving servers. A factory export contains only the selected factory.

## Track progress and import saves

Open **Progress** in the planner to manage HUB milestones, MAM research, FICSMAS and alternate recipes. Use the tier shortcut to select all milestones through a particular tier. Free planning shows every option while preserving your selections. Add a resource once and choose the miner tier on the machine.

The progress import reads a local `.sav` in your browser. The file stays on your computer. Only recognized unlocks are applied. Buildings, inventories and map coordinates are excluded from this import.

Check the session name and destination world. Import adds unlocks by default. Replacing the selection can clear entries the parser does not recognize. Support for modded and obsolete unlocks is limited.

In Edge or Chrome, select your player folder under `%LOCALAPPDATA%\FactoryGame\Saved\SaveGames` to follow autosaves. The first connection selects the newest regular autosave. Give sessions unique names. Tracking stops when you reload the page, open your profile or switch worlds.

## Live data and trends

Enable [FICSIT Remote Monitoring](https://docs.ficsit.app/ficsitremotemonitoring/latest/webserver.html), load a world and type `/frm http start` in game chat. The Docker default is `host.docker.internal:8080`. Keep this port off the public internet.

In the **Production dashboard**, select **Trends → Record readings** to record the active session for the selected world. Switching game sessions stops recording. Power is sampled every 10 seconds and production every minute. A background tab may sample less frequently.

**Trends** shows up to 30 days of history, even while the game is offline. SQLite stores this history in the `profiles` volume. Viewing the dashboard alone does not enable trend recording. Live monitoring and unlock tracking work independently.

## Login background and planning assumptions

The Water Extractor scene uses a fixed camera. Three.js renders the water surface and waterfall while the machine housings, pistons and rotors stay still. The local clock controls lighting. Reduced motion stops the animations. Without WebGL 2 the base image remains visible.

Water estimates use [pipeline capacity](https://satisfactory.wiki.gg/wiki/Pipeline) and [pump head lift](https://satisfactory.wiki.gg/wiki/Pipeline_Pump). The current estimate assumes a steady rise and excludes pump power. See also the Satisfactory Wiki entries for the [Water Extractor](https://satisfactory.wiki.gg/wiki/Water_Extractor), [Conveyor Splitter](https://satisfactory.wiki.gg/wiki/Conveyor_Splitter) and [Smart Splitter](https://satisfactory.wiki.gg/wiki/Smart_Splitter).

## Run checks in PowerShell

Browser tests create temporary profiles in a separate Docker stack. Their data stays in the test volumes.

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
