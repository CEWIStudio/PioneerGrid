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
        raise SystemExit("Package checksum mismatch.")
    with zipfile.ZipFile(path) as archive:
        descriptor = json.loads(archive.read(MOD + ".uplugin"))
        if descriptor["FriendlyName"] != "PioneerGrid LiveLink" or not any(
                dep["Name"] == "FicsitRemoteMonitoring" and dep.get("Enabled") and not dep.get("Optional")
                for dep in descriptor["Plugins"]):
            raise SystemExit("Incorrect mod package.")
        for item in archive.infolist():
            if Path(item.filename).is_absolute() or ".." in Path(item.filename).parts:
                raise SystemExit("Invalid path in the package.")
        if archive.testzip():
            raise SystemExit("Corrupt package.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("factorygame", type=Path, help="Path to FactoryGame, including Docker bind mounts")
    parser.add_argument("--install", action="store_true", help="Install after stopping the server")
    parser.add_argument("--replace", action="store_true", help="Back up and replace an existing installation")
    opts = parser.parse_args()
    package = Path(__file__).with_name(NAME)
    check_package(package)
    base = opts.factorygame.resolve(strict=True)
    mods = base / "Mods"
    if base.name != "FactoryGame" or not mods.is_dir():
        parser.error("Specify the FactoryGame directory containing Mods.")
    if not any((mods / "SML" / "Binaries" / "Linux").glob("*.so")):
        parser.error("Install SML for LinuxServer in this server directory first.")
    sml = json.loads((mods / "SML" / "SML.uplugin").read_text(encoding="utf-8-sig"))
    print("SML", sml.get("SemVersion"), "· built with SML 3.12.1")
    version = re.fullmatch(r"3\.(\d+)\.(\d+)", str(sml.get("SemVersion")))
    if not version or tuple(map(int, version.groups())) < (12, 1):
        parser.error("This build requires a compatible SML version (^3.12.1).")
    frm = mods / "GameFeatures" / "FicsitRemoteMonitoring"
    if not (frm / "FicsitRemoteMonitoring.uplugin").is_file():
        parser.error("Install the official FRM 1.5.6 for LinuxServer first.")
    info = json.loads((frm / "FicsitRemoteMonitoring.uplugin").read_text(encoding="utf-8-sig"))
    if (info["SemVersion"] != "1.5.6" or "LiveLink" in info["FriendlyName"]
            or not (frm / "Binaries/Linux/libFactoryServer-FicsitRemoteMonitoring-Linux-Shipping.so").is_file()):
        parser.error("Use the official FRM 1.5.6 for LinuxServer.")
    binary = frm / "Binaries/Linux/libFactoryServer-FicsitRemoteMonitoring-Linux-Shipping.so"
    if hashlib.sha256(binary.read_bytes()).hexdigest() != "63fbc1663eb8344b3206b4aa3c3d874580d389d5111665d0d35f49cc787d1c59":
        parser.error("Expected the official FRM release 1.5.6-539 for LinuxServer.")
    root = mods
    target = root / MOD
    if root.is_symlink() or target.is_symlink() or (mods / "GameFeatures" / MOD).exists():
        parser.error("Check for symlinks or a second LiveLink installation.")
    if target.exists() and not (target / (MOD + ".uplugin")).is_file():
        parser.error("Unknown target directory. No changes made.")
    print("Package verified. Target directory", target)
    if not opts.install:
        print("Verification only. Stop the server and run again with --install to install.")
        return
    if target.exists() and not opts.replace:
        parser.error("LiveLink already exists. Use --install --replace to back it up and replace it.")
    root.mkdir(exist_ok=True)
    # Keep backups outside Mods so SML cannot load two copies.
    with tempfile.TemporaryDirectory(dir=base, prefix=".pg-stage-") as work:
        staging = Path(work) / MOD
        with zipfile.ZipFile(package) as archive:
            archive.extractall(staging)
        if os.stat(staging).st_dev != os.stat(root).st_dev:
            parser.error("Use a shared mount for FactoryGame and Mods or install manually.")
        backup = None
        if target.exists():
            backup = Path(tempfile.mkdtemp(dir=base, prefix="pg-backup-")) / MOD
            target.rename(backup)
            print("Previous version", backup)
        try:
            staging.rename(target)
        except OSError:
            if backup:
                backup.rename(target)
            raise
    print("PioneerGrid LiveLink installed. Start the server and check FRM.")


if __name__ == "__main__":
    main()
