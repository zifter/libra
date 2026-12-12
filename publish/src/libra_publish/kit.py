"""Run the storybook-kit audit from the pinned kit commit."""

import json
import subprocess
import sys
from pathlib import Path

LOCK_PATH = Path(__file__).resolve().parents[2] / "kit.lock.json"


class KitError(Exception):
    pass


def load_lock(path=LOCK_PATH):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def run_audit(kit_dir, book_dir, lock=None, run=subprocess.run, python=sys.executable):
    """Return the audit output; raise KitError if the checkout or audit is wrong."""
    lock = lock or load_lock()
    if not kit_dir:
        raise KitError("storybook-kit checkout not given (--kit-dir or LIBRA_KIT_DIR)")
    kit_dir = Path(kit_dir)
    head = run(
        ["git", "-C", str(kit_dir), "rev-parse", "HEAD"],
        capture_output=True, text=True, check=False,
    )
    if head.returncode != 0:
        raise KitError(f"{kit_dir} is not a git checkout: {head.stderr.strip()}")
    commit = head.stdout.strip()
    if commit != lock["commit"]:
        raise KitError(
            f"storybook-kit checkout is at {commit}, publish is pinned to {lock['commit']} "
            f"(publish/kit.lock.json); run: git -C {kit_dir} checkout {lock['commit']}"
        )
    script = kit_dir / lock["audit_script"]
    audit = run(
        [python, "-B", str(script), str(book_dir), *lock.get("audit_args", [])],
        capture_output=True, text=True, check=False,
    )
    output = (audit.stdout + audit.stderr).strip()
    if audit.returncode != 0:
        raise KitError(f"kit audit failed (exit {audit.returncode}):\n{output}")
    return output
