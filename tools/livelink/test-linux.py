"""Run inside a disposable Linux container with the local release archive."""
import json
from pathlib import Path
import subprocess
import sys
import zipfile
import tempfile

with tempfile.TemporaryDirectory() as work:
    root = Path(work) / "FactoryGame"
    mods = root / "Mods"
    mod = mods / "PioneerGridLiveLink"
    mods.mkdir(parents=True)
    installer = [sys.executable, "install-linux.py", str(root)]

    def run(*args, expected=0):
        result = subprocess.run(installer + list(args), capture_output=True, text=True)
        assert result.returncode == expected, (result.stdout, result.stderr)

    run("--install", expected=2)
    sml = mods / "SML"
    (sml / "Binaries/Linux").mkdir(parents=True)
    (sml / "Binaries/Linux/placeholder.so").touch()
    (sml / "SML.uplugin").write_text(json.dumps({"SemVersion": "3.11.0"}))
    run("--install", expected=2)
    (sml / "SML.uplugin").write_text(json.dumps({"SemVersion": "3.12.1"}))
    run("--install", expected=2)
    frm = mods / "GameFeatures" / "FicsitRemoteMonitoring"
    with zipfile.ZipFile("/stock.zip") as archive:
        archive.extractall(frm)
    run()
    assert not mod.exists()
    run("--install")
    desc = json.loads((mod / "PioneerGridLiveLink.uplugin").read_text())
    assert desc["FriendlyName"] == "PioneerGrid LiveLink"
    assert "https://github.com/CEWIStudio/PioneerGrid" in desc["Description"]
    assert desc["RequiredOnRemote"] is False
    assert not (mod / "www").exists()
    assert len(list((mod / "Binaries/Linux").glob("*.so"))) == 1
    (mod / "previous.txt").write_text("previous")
    run("--install", expected=2)
    run("--install", "--replace")
    assert not (mod / "previous.txt").exists()
    assert next(root.glob("pg-backup-*/PioneerGridLiveLink/previous.txt")).read_text() == "previous"
    with zipfile.ZipFile("/stock.zip") as archive:
        for entry in archive.infolist():
            if not entry.is_dir():
                assert (frm / entry.filename).read_bytes() == archive.read(entry)
    print("SML and FRM checks, dry run, install, collision guard, replacement and backup OK")
