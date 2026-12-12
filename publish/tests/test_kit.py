import subprocess
import unittest

from libra_publish.kit import KitError, run_audit

LOCK = {"commit": "a" * 40, "audit_script": "audit.py", "audit_args": ["--require-catalog"]}


def fake_run(head, audit_code=0, calls=None):
    def run(command, **_):
        if calls is not None:
            calls.append(command)
        if command[0] == "git":
            return subprocess.CompletedProcess(command, 0, head + "\n", "")
        return subprocess.CompletedProcess(command, audit_code, '{"graph": {}}', "problem" if audit_code else "")
    return run


class KitAuditTest(unittest.TestCase):
    def test_commit_mismatch_names_both(self):
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", LOCK, run=fake_run("b" * 40))
        self.assertIn("a" * 40, str(caught.exception))
        self.assertIn("b" * 40, str(caught.exception))

    def test_audit_failure_shows_output(self):
        with self.assertRaises(KitError) as caught:
            run_audit("/kit", "/book", LOCK, run=fake_run("a" * 40, audit_code=1))
        self.assertIn("problem", str(caught.exception))

    def test_passes_pinned_args(self):
        calls = []
        run_audit("/kit", "/book", LOCK, run=fake_run("a" * 40, calls=calls), python="py")
        self.assertEqual(calls[1], ["py", "-B", "/kit/audit.py", "/book", "--require-catalog"])

    def test_requires_checkout(self):
        with self.assertRaises(KitError):
            run_audit(None, "/book", LOCK)
