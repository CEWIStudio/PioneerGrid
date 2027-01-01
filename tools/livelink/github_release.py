"""Download a GitHub release candidate, then guard publication of that same draft."""
import json
import os
import subprocess
import sys
from pathlib import Path

from check_release import LIMIT, SUMS, ZIPS, request, require, verify_hashes

REPO = "repos/" + os.environ.get("GITHUB_REPOSITORY", "CEWIStudio/PioneerGrid")
SHA = os.environ.get("GITHUB_SHA")
ROOT = Path(os.environ.get("RUNNER_TEMP", "."))


def api(endpoint, *args):
    return json.loads(subprocess.check_output(["gh", "api", endpoint, *args]))


def advisories():
    for repo in ["satisfactorymodding/SatisfactoryModLoader", "porisius/FicsitRemoteMonitoring"]:
        pages = api(f"repos/{repo}/security-advisories?state=published&per_page=100", "--paginate", "--slurp")
        require(isinstance(pages, list) and pages, "Missing advisory response")
        for page in pages:
            require(isinstance(page, list), "Invalid advisory response")
            for item in page:
                require(item.get("withdrawn_at"), f"Review published advisory for {repo}: {item['ghsa_id']}")
        print(f"{repo}: no outstanding published GitHub repository advisories")


def release(spec):
    tag = "livelink-v" + spec["version"]
    pages = api(REPO + "/releases?per_page=100", "--paginate", "--slurp")
    matches = [r for page in pages for r in page if r["tag_name"] == tag]
    require(len(matches) == 1, f"Expected exactly one release for {tag}")
    current = matches[0]
    if spec["publish"]:
        require(current["draft"] is True, "Will never overwrite a published version")
        require(current["target_commitish"] in ("main", SHA), "Unexpected draft target")
        require(api(REPO + "/git/ref/heads/main")["object"]["sha"] == SHA, "main has advanced")
        require(not api(REPO + "/git/matching-refs/tags/" + tag), "New draft needs an unused tag")
    assets = current["assets"]
    require(len(assets) == 5 and {a["name"] for a in assets} == ZIPS | {SUMS}, "Wrong release files")
    for a in assets:
        require(a["state"] == "uploaded" and 0 < a["size"] <= LIMIT, "Incomplete or oversized asset")
    return current


def fingerprint(current, folder, spec):
    hashes = verify_hashes(folder, spec)
    for asset in current["assets"]:
        require(asset["digest"] == "sha256:" + hashes[asset["name"]], "Remote digest mismatch")
    return {
        "release": current["id"], "tag": current["tag_name"], "updated": current["updated_at"],
        "assets": {a["name"]: a["id"] for a in current["assets"]},
        "sha256": hashes, "commit": SHA
    }


def run(action):
    spec = request()
    folder = ROOT / "candidate"
    state = ROOT / "candidate.json"
    if action == "fetch":
        advisories()
        current = release(spec)
        folder.mkdir()
        for asset in current["assets"]:
            with (folder / asset["name"]).open("xb") as out:
                subprocess.run(["gh", "api", f"{REPO}/releases/assets/{asset['id']}",
                                "-H", "Accept: application/octet-stream"], stdout=out, check=True)
        state.write_text(json.dumps(fingerprint(current, folder, spec)))
    elif action == "publish":
        require(spec["publish"] and SHA and os.environ.get("GITHUB_REF") == "refs/heads/main",
                "Publication requires a request on main")
        current = release(spec)
        require(fingerprint(current, folder, spec) == json.loads(state.read_text()), "Draft changed during scan")
        result = api(f"{REPO}/releases/{current['id']}", "--method", "PATCH",
                     "-f", f"target_commitish={SHA}", "-F", "draft=false")
        require(not result["draft"] and result["id"] == current["id"], "Publication failed")
        print(result["html_url"])
    else:
        raise ValueError("Unknown action")


if __name__ == "__main__":
    run(sys.argv[1])
