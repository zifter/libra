import io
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
