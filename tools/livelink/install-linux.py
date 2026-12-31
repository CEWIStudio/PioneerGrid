"""Install the standalone PioneerGrid LiveLink ZIP from the Linux host, with the server stopped."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import tempfile
import zipfile

MOD = "PioneerGridLiveLink"
NAME = "PioneerGridLiveLink-0.1.0-LinuxServer.zip"


def check_package(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != path.with_suffix(".zip.sha256").read_text().split()[0]:
        raise SystemExit("Controlegetal van het pakket klopt niet.")
    with zipfile.ZipFile(path) as archive:
        descriptor = json.loads(archive.read(MOD + ".uplugin"))
        if descriptor["FriendlyName"] != "PioneerGrid LiveLink" or not any(
                dep["Name"] == "FicsitRemoteMonitoring" and dep.get("Enabled") and not dep.get("Optional")
                for dep in descriptor["Plugins"]):
            raise SystemExit("Onjuist modpakket.")
        for item in archive.infolist():
            if Path(item.filename).is_absolute() or ".." in Path(item.filename).parts:
                raise SystemExit("Ongeldig pad in het pakket.")
        if archive.testzip():
            raise SystemExit("Beschadigd pakket.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("factorygame", type=Path, help="Pad naar FactoryGame, ook via een Docker-bindmount")
    parser.add_argument("--install", action="store_true", help="Installeer nadat de server is gestopt")
    parser.add_argument("--replace", action="store_true", help="Sta vervangen met back-up toe")
    opts = parser.parse_args()
    package = Path(__file__).with_name(NAME)
    check_package(package)
    base = opts.factorygame.resolve(strict=True)
    mods = base / "Mods"
    if base.name != "FactoryGame" or not mods.is_dir():
        parser.error("Geef de FactoryGame-map op waarin Mods staat.")
    if not any((mods / "SML" / "Binaries" / "Linux").glob("*.so")):
        parser.error("Installeer eerst SML voor LinuxServer in deze servermap.")
    sml = json.loads((mods / "SML" / "SML.uplugin").read_text(encoding="utf-8-sig"))
    print("SML", sml.get("SemVersion"), "· gebouwd met SML 3.12.1")
    version = re.fullmatch(r"3\.(\d+)\.(\d+)", str(sml.get("SemVersion")))
    if not version or tuple(map(int, version.groups())) < (12, 1):
        parser.error("Deze build vereist een compatibele SML-versie (^3.12.1).")
    frm = mods / "GameFeatures" / "FicsitRemoteMonitoring"
    if not (frm / "FicsitRemoteMonitoring.uplugin").is_file():
        parser.error("Installeer eerst de officiële FRM 1.5.6 voor LinuxServer.")
    info = json.loads((frm / "FicsitRemoteMonitoring.uplugin").read_text(encoding="utf-8-sig"))
    if (info["SemVersion"] != "1.5.6" or "LiveLink" in info["FriendlyName"]
            or not (frm / "Binaries/Linux/libFactoryServer-FicsitRemoteMonitoring-Linux-Shipping.so").is_file()):
        parser.error("Gebruik de officiële FRM 1.5.6 voor LinuxServer.")
    binary = frm / "Binaries/Linux/libFactoryServer-FicsitRemoteMonitoring-Linux-Shipping.so"
    if hashlib.sha256(binary.read_bytes()).hexdigest() != "63fbc1663eb8344b3206b4aa3c3d874580d389d5111665d0d35f49cc787d1c59":
        parser.error("Verwacht de officiële FRM-release 1.5.6-539 voor LinuxServer.")
    root = mods
    target = root / MOD
    if root.is_symlink() or target.is_symlink() or (mods / "GameFeatures" / MOD).exists():
        parser.error("Controleer symlinks of een tweede LiveLink-installatie.")
    if target.exists() and not (target / (MOD + ".uplugin")).is_file():
        parser.error("Onbekende doelmap. Niets gewijzigd.")
    print("Pakket gecontroleerd. Doelmap", target)
    if not opts.install:
        print("Alleen controle. Stop de server en gebruik --install om te installeren.")
        return
    if target.exists() and not opts.replace:
        parser.error("LiveLink bestaat al. Gebruik --install --replace voor vervanging met back-up.")
    root.mkdir(exist_ok=True)
    # Keep backups outside Mods so SML cannot load two copies.
    with tempfile.TemporaryDirectory(dir=base, prefix=".pg-stage-") as work:
        staging = Path(work) / MOD
        with zipfile.ZipFile(package) as archive:
            archive.extractall(staging)
        if os.stat(staging).st_dev != os.stat(root).st_dev:
            parser.error("Gebruik een gedeelde mount voor FactoryGame en Mods of installeer handmatig.")
        backup = None
        if target.exists():
            backup = Path(tempfile.mkdtemp(dir=base, prefix="pg-backup-")) / MOD
            target.rename(backup)
            print("Vorige versie", backup)
        try:
            staging.rename(target)
        except OSError:
            if backup:
                backup.rename(target)
            raise
    print("PioneerGrid LiveLink geïnstalleerd. Start de server en controleer FRM.")


if __name__ == "__main__":
    main()
