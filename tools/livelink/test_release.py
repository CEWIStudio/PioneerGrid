import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

import github_release as gh
from check_release import digest, inspect_zip, verify_hashes, SUMS, ZIPS


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        for name in ZIPS:
            (self.folder / name).write_bytes(b"fixture")
        sums = "".join(f"{digest(b'fixture')}  {n}\n" for n in ZIPS).encode()
        (self.folder / SUMS).write_bytes(sums)
        self.spec = {"checksums": digest(sums), "version": "0.1.0", "publish": True}

    def test_asset_tampering(self):
        verify_hashes(self.folder, self.spec)
        (self.folder / next(iter(ZIPS))).write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "Checksum mismatch"):
            verify_hashes(self.folder, self.spec)
        (self.folder / SUMS).write_bytes(b"replaced")
        with self.assertRaisesRegex(ValueError, "Unapproved"):
            verify_hashes(self.folder, self.spec)

    def test_unexpected_files(self):
        path = self.folder / "test.zip"
        for extra in ("setup.exe", "../escape", "/absolute"):
            with ZipFile(path, "w") as archive:
                archive.writestr("expected", "ok")
                archive.writestr(extra, "unexpected")
            with self.assertRaisesRegex(ValueError, "unexpected paths"):
                inspect_zip(path, {"expected"})

    @patch.object(gh, "api")
    def test_published_release_never_overwritten(self, api):
        api.return_value = [[{"tag_name": "livelink-v0.1.0", "draft": False}]]
        with self.assertRaisesRegex(ValueError, "never overwrite"):
            gh.release(self.spec)

    @patch.object(gh, "api")
    def test_advisory_blocks(self, api):
        api.return_value = [[{"ghsa_id": "test"}]]
        with self.assertRaisesRegex(ValueError, "advisory"):
            gh.advisories()

    @patch.object(gh, "api")
    def test_draft_replacement_blocks_publication(self, api):
        assets = [{"id": i, "name": f.name, "digest": "sha256:" + digest(f.read_bytes())}
                  for i, f in enumerate(self.folder.iterdir())]
        draft = {"assets": assets, "id": 3, "tag_name": "livelink-v0.1.0", "updated_at": "t"}
        with patch.object(gh, "ROOT", self.folder), patch.object(gh, "SHA", "abc"), \
                patch.dict(gh.os.environ, GITHUB_REF="refs/heads/main"), \
                patch.object(gh, "request", return_value=self.spec), patch.object(gh, "release", return_value=draft):
            folder = self.folder / "candidate"
            folder.mkdir()
            for item in assets:
                (self.folder / item["name"]).rename(folder / item["name"])
            (self.folder / "candidate.json").write_text(gh.json.dumps(gh.fingerprint(draft, folder, self.spec)))
            assets[0]["id"] += 100
            with self.assertRaisesRegex(ValueError, "changed during scan"):
                gh.run("publish")
            api.assert_not_called()
            assets[0]["id"] -= 100
            api.return_value = {"id": 3, "draft": False, "html_url": "test release"}
            gh.run("publish")
            self.assertIn("draft=false", api.call_args.args)
