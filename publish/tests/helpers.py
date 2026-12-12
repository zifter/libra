import json
import shutil
import tempfile
import unittest
from pathlib import Path

from libra_publish.genres import load_genres

REPO = Path(__file__).resolve().parents[2]
FIXTURE = REPO / "fixtures" / "library" / "moon-lantern"
MARKER = b"PRIVATE FIXTURE MARKER"
GENRES = load_genres()


class BookCase(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp)
        self.book = self.tmp / "library" / "moon-lantern"
        shutil.copytree(FIXTURE, self.book)

    def edit_project(self, **changes):
        path = self.book / "project.json"
        data = json.loads(path.read_text())
        for key, value in changes.items():
            if value is None:
                data.pop(key, None)
            else:
                data[key] = value
        path.write_text(json.dumps(data, ensure_ascii=False))
        return data

    def edit_edition(self, change, name="edition.json"):
        path = self.book / "editions" / "v01" / name
        data = json.loads(path.read_text())
        change(data)
        path.write_text(json.dumps(data, ensure_ascii=False))
