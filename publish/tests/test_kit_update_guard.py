import copy
import importlib.util
import json
import shutil
import subprocess
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / ".github" / "scripts" / "kit_update_guard.py"
spec = importlib.util.spec_from_file_location("kit_update_guard", SCRIPT)
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)

REPO = "zifter/libra"
BRANCH = "storybook-kit-update"
SHA = "a" * 40
PR = {
    "user": {"login": "github-actions[bot]"},
    "head": {"ref": BRANCH, "sha": SHA, "repo": {"full_name": REPO}},
    "base": {"repo": {"full_name": REPO}},
}
FILES = [{"filename": "publish/kit.lock.json"}]


def run(run_id, **changes):
    data = {"id": run_id, "name": "CI", "event": "pull_request", "head_branch": BRANCH,
            "head_sha": SHA, "head_repository": {"full_name": REPO}}
    data.update(changes)
    return data


class GuardTest(unittest.TestCase):
    def check(self, pr=PR, files=FILES, runs=None):
        return guard.approvable_runs(REPO, BRANCH, SHA, pr, files, runs if runs is not None else [run(1), run(2)])

    def refused(self, **kwargs):
        with self.assertRaises(guard.GuardError) as caught:
            self.check(**kwargs)
        return " ".join(caught.exception.reasons)

    def test_own_update_pull_request_is_approved(self):
        self.assertEqual(self.check(), [1, 2])

    def test_fork_is_refused(self):
        pr = copy.deepcopy(PR)
        pr["head"]["repo"]["full_name"] = "someone/libra"
        self.assertIn("someone/libra", self.refused(pr=pr))

    def test_other_branch_is_refused(self):
        pr = copy.deepcopy(PR)
        pr["head"]["ref"] = "feature"
        self.assertIn("'feature'", self.refused(pr=pr))

    def test_other_author_is_refused(self):
        pr = copy.deepcopy(PR)
        pr["user"]["login"] = "mallory"
        self.assertIn("mallory", self.refused(pr=pr))

    def test_other_base_repository_is_refused(self):
        pr = copy.deepcopy(PR)
        pr["base"]["repo"]["full_name"] = "other/repo"
        self.assertIn("does not target", self.refused(pr=pr))

    def test_extra_changed_file_is_refused(self):
        files = FILES + [{"filename": ".github/workflows/ci.yml"}]
        self.assertIn("ci.yml", self.refused(files=files))

    def test_lock_not_changed_is_refused(self):
        self.assertIn("not only", self.refused(files=[{"filename": "README.md"}]))

    def test_pull_request_head_moved_is_refused(self):
        pr = copy.deepcopy(PR)
        pr["head"]["sha"] = "b" * 40
        self.assertIn("pushed commit", self.refused(pr=pr))

    def test_run_for_another_commit_refuses_all(self):
        reasons = self.refused(runs=[run(1), run(2, head_sha="c" * 40)])
        self.assertIn("run 2", reasons)

    def test_run_from_fork_or_other_event_is_refused(self):
        reasons = self.refused(runs=[run(1, head_repository={"full_name": "x/libra"}),
                                     run(2, event="pull_request_target")])
        self.assertIn("x/libra", reasons)
        self.assertIn("pull_request_target", reasons)

    def test_no_runs_is_refused(self):
        self.assertIn("no held runs", self.refused(runs=[]))

    def test_main_prints_ids_or_fails(self):
        import io
        import json
        import tempfile
        from contextlib import redirect_stderr, redirect_stdout
        with tempfile.TemporaryDirectory() as tmp:
            paths = {}
            for name, data in (("pr", PR), ("files", FILES), ("runs", [run(7)])):
                paths[name] = Path(tmp) / f"{name}.json"
                paths[name].write_text(json.dumps(data))
            argv = ["--repo", REPO, "--branch", BRANCH, "--sha", SHA, "--pr", str(paths["pr"]),
                    "--files", str(paths["files"]), "--runs", str(paths["runs"])]
            out = io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(guard.main(argv), 0)
            self.assertEqual(out.getvalue().strip(), "7")
            err = io.StringIO()
            with redirect_stderr(err):
                self.assertEqual(guard.main(argv[:5] + ["b" * 40] + argv[6:]), 1)
            self.assertIn("refusing to approve", err.getvalue())


UPDATE_SCRIPT = SCRIPT.parent / "update-storybook-kit.sh"
LOCK = SCRIPT.parents[2] / "publish" / "kit.lock.json"


class LockRewriteTest(unittest.TestCase):
    """The daily update rewrites only tag and commit; audit_args (--release) stay."""

    FILTER = ".tag = $tag | .commit = $commit"

    def test_script_rewrites_only_tag_and_commit(self):
        self.assertIn(f"'{self.FILTER}'", UPDATE_SCRIPT.read_text(encoding="utf-8"))

    @unittest.skipUnless(shutil.which("jq"), "jq not installed")
    def test_rewrite_keeps_release_audit_args(self):
        before = json.loads(LOCK.read_text(encoding="utf-8"))
        done = subprocess.run(
            ["jq", "--arg", "tag", "v9.9.9", "--arg", "commit", "b" * 40, self.FILTER, str(LOCK)],
            capture_output=True, text=True, check=True,
        )
        after = json.loads(done.stdout)
        self.assertEqual((after["tag"], after["commit"]), ("v9.9.9", "b" * 40))
        self.assertEqual({k: v for k, v in after.items() if k not in ("tag", "commit")},
                         {k: v for k, v in before.items() if k not in ("tag", "commit")})
        self.assertEqual(after["audit_args"], ["--release", "--quiet"])
