"""Verify the exact bytes that go into the LiveLink and SMR packages. Never run them."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
MOD = "PioneerGridLiveLink"
TARGETS = {
    "Windows": ["FactoryGameSteam", "FactoryGameEGS"],
    "WindowsServer": ["FactoryServer"],
    "LinuxServer": ["FactoryServer"],
}
SUMS = "SHA256SUMS.txt"
ZIPS = {MOD + ".zip", *(f"{MOD}-{name}.zip" for name in TARGETS)}
LIMIT = 64 * 1024 * 1024


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def request():
    spec = json.loads((HERE / "release-request.json").read_text())
    require(re.fullmatch(r"\d+\.\d+\.\d+", spec["version"]), "Invalid release version")
    require(re.fullmatch(r"[a-f0-9]{64}", spec["checksums"]), "Invalid SHA-256")
    require(type(spec["publish"]) is bool, "Explicit boolean publish flag required")
    return spec


def verify_hashes(folder, spec):
    require({p.name for p in folder.iterdir()} == ZIPS | {SUMS}, "Unexpected release files")
    hashes = {}
    for path in folder.iterdir():
        require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= LIMIT, "Invalid asset")
        hashes[path.name] = digest(path.read_bytes())
    require(hashes[SUMS] == spec["checksums"], "Unapproved checksum list")
    lines = (folder / SUMS).read_text(encoding="ascii").splitlines()
    require(len(lines) == len(ZIPS) and {line.lower() for line in lines} ==
            {f"{hashes[name]}  {name}".lower() for name in ZIPS}, "Checksum mismatch")
    return hashes


def expected_files(platform):
    os_name = "Linux" if platform == "LinuxServer" else "Win64"
    files = {f"{MOD}.uplugin", "Resources/Icon128.png"}
    for extension in ("pak", "ucas", "utoc"):
        files.add(f"Content/Paks/{platform}/{MOD}FactoryGame-{platform}.{extension}")
    for target in TARGETS[platform]:
        prefix = f"Binaries/{os_name}/"
        files.add(prefix + f"{target}-{os_name}-Shipping.modules")
        files.add(prefix + (f"lib{target}-{MOD}-Linux-Shipping.so" if os_name == "Linux"
                            else f"{target}-{MOD}-Win64-Shipping.dll"))
    return files


def inspect_zip(path, names):
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        require(len(entries) == len(names) and {e.orig_filename for e in entries} == names,
                f"Missing, duplicate or unexpected paths in {path.name}")
        require(not archive.comment and sum(e.file_size for e in entries) <= LIMIT, "Invalid ZIP size or comment")
        for entry in entries:
            require(entry.filename == entry.orig_filename and not entry.flag_bits & 1
                    and (entry.external_attr >> 28) in (0, 8)
                    and entry.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)
                    and not entry.comment and entry.file_size > 0, "Invalid archive entry")
        return {name: archive.read(name) for name in names}


def verify(folder, output, spec):
    verify_hashes(folder, spec)
    descriptor = json.loads((HERE / MOD / f"{MOD}.uplugin").read_bytes())
    require(descriptor["SemVersion"] == descriptor["VersionName"] == spec["version"], "Wrong source version")
    require(descriptor["Plugins"] == [
        {"Name": "SML", "Enabled": True, "SemVersion": "^3.12.1"},
        {"Name": "FicsitRemoteMonitoring", "Enabled": True, "SemVersion": "1.5.6"},
    ], "Review updated dependencies before release")
    logo = (HERE.parents[1] / "public/pioneergrid.png").read_bytes()
    combined = inspect_zip(folder / f"{MOD}.zip", {
        f"{platform}/{name}" for platform in TARGETS for name in expected_files(platform)
    })
    output.mkdir()
    for platform in TARGETS:
        files = inspect_zip(folder / f"{MOD}-{platform}.zip", expected_files(platform))
        require(json.loads(files[f"{MOD}.uplugin"]) == descriptor, "Unexpected plugin metadata")
        require(files["Resources/Icon128.png"] == logo, "Unexpected logo")
        for name, data in files.items():
            require(combined[f"{platform}/{name}"] == data, "Different content in merged archive")
            if name.endswith(".modules"):
                target = Path(name).name.split("-")[0]
                binary, = [Path(f).name for f in files if f.endswith((".dll", ".so")) and target in f]
                require(json.loads(data) == {"BuildId": "SML", "Modules": {MOD: binary}}, "Invalid module")
            if name.endswith(".dll"):
                offset = int.from_bytes(data[60:64], "little")
                require(data.startswith(b"MZ") and data[offset:offset+6] == b"PE\0\0\x64\x86", "Invalid x64 PE")
            if name.endswith(".so"):
                require(data.startswith(b"\x7fELF\x02\x01") and data[18:20] == b"\x3e\0", "Invalid x64 ELF")
            # Explicitly scan the contents even when the AV engine skips nested containers.
            dest = output / platform / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        print(f"{platform}: {len(files)} verified files")
    print("Approved SHA-256 list and merged SMR package match all platform archives")


if __name__ == "__main__":
    verify(Path(sys.argv[1]), Path(sys.argv[2]), request())
