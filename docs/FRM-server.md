# Run PioneerGrid and Satisfactory on separate computers

You can select a different FICSIT Remote Monitoring (FRM) source for each save. The PioneerGrid server connects to the game host, so the address must be reachable **from the server**.

1. Open **My profile → My worlds** and expand **FRM** for the world you want to monitor.
2. Select **Custom IP and port**, enter the game host's address and select **Test connection**.
3. Check the active session name and select **Save FRM**. You can also save the address while the game is offline.

FRM reports whichever world is running on that host. Selecting a source in PioneerGrid does not load a save in Satisfactory. The dashboard and live progress use the same connection. PioneerGrid keeps historical readings separate by profile, world and session name. To remove an override, select **Server default** and save again.

## Set up the game host

Give the game PC a fixed LAN address or a stable VPN address. In the examples, the game PC is `192.168.1.50` and the PioneerGrid server is `192.168.1.10`. Replace both with your own addresses.

Load your world with FRM enabled and type `/frm http start` in game chat. On the game PC, check the [active session](http://127.0.0.1:8080/getSessionInfo). Adjust the port if necessary.

Allow incoming TCP connections to the FRM port only from the PioneerGrid server. Review any existing firewall exceptions for the game. If the server is outside your LAN, use a private VPN connection. Do not forward the FRM port on your router.

## Configure Docker

Per-save addresses work without editing `.env`. Supported HTTP destinations include private IPv4 addresses in `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`, plus VPN addresses in `100.64.0.0/10`.

By default, signed-in users can use FRM on any supported address and port. Share the server only with trusted users. On a shared installation, restrict the available endpoints with `FRM_ALLOWED`. The default `FRM_URL` remains available to every profile.

For two game PCs, your `.env` next to `compose.yaml` might contain the following settings.

```dotenv
FRM_URL=http://192.168.1.50:8080
FRM_ALLOWED=192.168.1.50:8080,192.168.1.51:8181
```

Use a base URL without an endpoint path. Docker Desktop defaults to `http://host.docker.internal:8080`. Build the stack and test the default connection from the accounts container.

```sh
docker compose up -d --build
docker compose exec accounts node -e "fetch(new URL('/getSessionInfo',process.env.FRM_URL),{signal:AbortSignal.timeout(6000)}).then(async r=>console.log(r.status,(await r.json()).SessionName))"
```

If the request times out, check the firewall, Docker networking and whether FRM listens on the game PC's network address. You may need to sign in again after the accounts container restarts.

## Connect over SSH

By default, the web app listens only on the server's loopback interface. If you have SSH access, run this command on your PC with your own username and server address.

```sh
ssh -N -L 127.0.0.1:5180:127.0.0.1:5180 user@192.168.1.10
```

Keep the terminal open, visit [PioneerGrid](http://127.0.0.1:5180/) and select **Production dashboard → Reconnect**. If a local stack already uses port 5180, set `PIONEERGRID_PORT=5182` in the server's `.env` and recreate the stack. Use 5182 for both tunnel ports and the browser URL. The backend checks the host and port.

[FRM web server](https://docs.ficsit.app/ficsitremotemonitoring/latest/webserver.html) · [Session information](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getSessionInfo.html) · [OpenSSH](https://man.openbsd.org/ssh.1)

## Track round trips

Open the correct save and select **Production dashboard → Trip tracking → Start trip tracking**. Confirm the session. The server samples roughly every five seconds, even after you sign out or restart Docker. Use **Stop trip tracking** to disable tracking for that save. If the session name or seed changes, tracking waits for the linked session to return.

PioneerGrid monitors the next stop of each train or truck with at least two stations. Timing starts at the first observed stop change. A trip counts once the vehicle visits every stop in order and returns to the starting point. Station waits count toward the total. Missing stops, route changes, pauses or connection loss can invalidate a trip. Timing accuracy depends on the sampling interval.

SQLite stores the last 20 complete trips and their average for each profile, world, source, session, vehicle and route. It does not store a full GPS trail.

In **Factory overview**, select a transport line, choose **Train** or **Truck**, then **Track trips via FRM → Link to route**. Until the first complete trip, PioneerGrid estimates travel time from the map if both factories have pins. Stopping tracking keeps the last measured average. Unlinking the route restores the map estimate. Check the link after changing the in-game timetable.

FRM references for [trains](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getTrains.html), [vehicles](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getVehicles.html) and [playtime](https://docs.ficsit.app/ficsitremotemonitoring/latest/json/Read/getSessionInfo.html).

## Share the app over HTTPS

Keep the web container bound to `127.0.0.1`. On the same host, configure a reverse proxy with a valid certificate and team access controls. Preserve the original `Host` header and forward traffic to `http://127.0.0.1:5180`. Set `PIONEERGRID_ORIGIN=https://grid.example.org` in `.env` using your actual HTTPS origin without a trailing slash. Apply the change with `docker compose up -d`.

Profiles and invitations belong to a single installation. Restrict `FRM_ALLOWED` to the game server. FRM exposes the active session, including player inventories. World roles control access to shared plans and do not provide separate permission checks inside FRM.
