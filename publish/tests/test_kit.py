import re
import subprocess
import unittest

from libra_publish.kit import KitError, load_lock, run_audit

LOCK = {
    "tag": "v1.2.3",
    "commit": "a" * 40,
    "audit_script": "audit.py",
    "audit_args": ["--release", "--quiet"],
}


def fake_run(head, tagged=None, audit_code=0, calls=None):
    """git rev-parse HEAD answers head; the tag lookup answers tagged (None: no such tag)."""
    def run(command, **_):
        if calls is not None:
            calls.append(command)
        if command[0] == "git" and command[-1] == "HEAD":
            return subprocess.CompletedProcess(command, 0, head + "\n", "")
        if command[0] == "git":
            if tagged is None:
                return subprocess.CompletedProcess(command, 1, "", "")
            return subprocess.CompletedProcess(command, 0, tagged + "\n", "")
        out = "audit failed: 1 problem\ncatalog: summary is missing" if audit_code else "audit passed: 0 problems"
        return subprocess.CompletedProcess(command, audit_code, out, "")
    return run


class KitAuditTest(unittest.TestCase):
    def test_commit_mismatch_names_both_and_tag(self):
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", LOCK, run=fake_run("b" * 40, "a" * 40))
        self.assertIn("a" * 40, str(caught.exception))
        self.assertIn("b" * 40, str(caught.exception))
        self.assertIn("v1.2.3", str(caught.exception))

    def test_missing_tag_in_checkout(self):
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", LOCK, run=fake_run("a" * 40, None))
        self.assertIn("no tag v1.2.3", str(caught.exception))
        self.assertIn("fetch --tags", str(caught.exception))

    def test_tag_at_another_commit(self):
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", LOCK, run=fake_run("a" * 40, "c" * 40))
        self.assertIn("v1.2.3 points to " + "c" * 40, str(caught.exception))

    def test_lock_without_tag(self):
        lock = {key: value for key, value in LOCK.items() if key != "tag"}
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", lock, run=fake_run("a" * 40, "a" * 40))
        self.assertIn("no release tag", str(caught.exception))

    def test_audit_failure_shows_problem_lines(self):
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", LOCK, run=fake_run("a" * 40, "a" * 40, audit_code=1))
        self.assertIn("catalog: summary is missing", str(caught.exception))

    def test_passes_pinned_args_and_checks_tag(self):
        calls = []
        run_audit("/kit", "/book", LOCK, run=fake_run("a" * 40, "a" * 40, calls=calls), python="py")
        self.assertEqual(calls[1][-1], "refs/tags/v1.2.3^{commit}")
        self.assertEqual(calls[2], ["py", "-B", "/kit/audit.py", "/book", "--release", "--quiet"])

    def test_requires_checkout(self):
        with self.assertRaises(KitError):
            run_audit(None, "/book", LOCK)


class LockFileTest(unittest.TestCase):
    def test_lock_pins_a_release_tag_and_full_commit(self):
        lock = load_lock()
        self.assertRegex(lock["tag"], r"^v\d+\.\d+\.\d+$")
        self.assertTrue(re.fullmatch(r"[0-9a-f]{40}", lock["commit"]))
        self.assertIn("--quiet", lock["audit_args"])

    def test_lock_runs_the_release_check(self):
        # --release (kit v0.12.0+) includes --require-catalog, --require-emotions and
        # --require-review: a book needs fresh-eyes review records to be published.
        self.assertIn("--release", load_lock()["audit_args"])
