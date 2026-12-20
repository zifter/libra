import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

from libra_publish import cli

from .helpers import BookCase


class CliTest(BookCase):
    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        code = 0
        with mock.patch.object(cli, "run_audit", return_value="ok"), redirect_stdout(out), redirect_stderr(err):
            try:
                cli.main(list(args))
            except SystemExit as exit:
                code = exit.code
        return code, out.getvalue(), err.getvalue()

    def test_dry_run_writes_nothing(self):
        store = self.tmp / "r2"
        code, out, _ = self.run_cli("--store-dir", str(store), "publish", str(self.book), "--dry-run")
        self.assertEqual(code, 0)
        self.assertIn("would write books/moon-lantern/book.json", out)
        self.assertFalse(store.exists())

    def test_not_ready_lists_problems_and_uploads_nothing(self):
        self.edit_project(genre="cyberpunk", summary=None)
        store = self.tmp / "r2"
        code, _, err = self.run_cli("--store-dir", str(store), "publish", str(self.book))
        self.assertEqual(code, 1)
        self.assertIn("genre", err)
        self.assertIn("summary", err)
        self.assertFalse(store.exists())

    def test_missing_credentials(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            code, _, err = self.run_cli("publish", str(self.book))
        self.assertEqual(code, 1)
        self.assertIn("LIBRA_R2_ENDPOINT", err)


@unittest.skipUnless(os.environ.get("LIBRA_KIT_DIR"), "LIBRA_KIT_DIR not set")
class RealKitTest(BookCase):
    def test_fixture_passes_pinned_kit_audit(self):
        store = self.tmp / "r2"
        out = io.StringIO()
        with redirect_stdout(out):
            cli.main(["--store-dir", str(store), "publish", str(self.book)])
        self.assertIn("kit audit passed", out.getvalue())
        self.assertTrue((store / "libra-books" / "catalog" / "index.json").is_file())

    def refused(self):
        """Publish the edited fixture; return the error output and check nothing was written."""
        store = self.tmp / "r2"
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err), self.assertRaises(SystemExit) as caught:
            cli.main(["--store-dir", str(store), "publish", str(self.book)])
        self.assertEqual(caught.exception.code, 1)
        self.assertFalse(store.exists() and any(store.rglob("*.json")))
        return err.getvalue()

    def test_book_without_a_review_record_is_refused(self):
        (self.book / "renders" / "s03" / "attempts" / "v01.review.json").unlink()
        self.assertIn("review: S03: selected image has no review record", self.refused())

    def test_review_by_the_generating_session_is_refused(self):
        path = self.book / "renders" / "s01" / "attempts" / "v01.review.json"
        record = json.loads(path.read_text())
        record["reviewer"]["session"] = record["generator_session"]
        path.write_text(json.dumps(record))
        self.assertIn("review: S01: reviewed by the generating session", self.refused())

    def test_scene_without_an_emotion_is_refused(self):
        spec = self.book / "scenes" / "S03" / "spec-v01.md"
        spec.write_text("\n".join(line for line in spec.read_text().splitlines()
                                  if not line.startswith("- Emotion:")))
        self.assertIn("emotions: S03:", self.refused())
