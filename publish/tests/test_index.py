import json
import tempfile
import unittest
from pathlib import Path

from libra_publish.index import IndexError_, rebuild_index
from libra_publish.package import record_object
from libra_publish.stores import DirStore


def record(book_id, title):
    return {"schema_version": 1, "id": book_id, "title": title}


class IndexTest(unittest.TestCase):
    def setUp(self):
        self.store = DirStore(Path(tempfile.mkdtemp()) / "libra-books")

    def ids(self):
        return [book["id"] for book in json.loads(self.store.get("catalog/index.json"))["books"]]

    def test_index_lists_every_record_ignoring_old_index(self):
        self.store.put(record_object(record("a", "Б")))
        self.store.put(record_object(record("b", "А")))
        self.store.put(record_object({**record("c", "C"), "id": "c"}))
        (self.store.root / "books" / "c" / "book.json").unlink()
        rebuild_index(self.store, log=lambda _: None)
        self.assertEqual(self.ids(), ["b", "a"])

    def test_stale_entry_disappears(self):
        self.store.put(record_object(record("a", "A")))
        self.store.put(record_object(record("c", "C")))
        rebuild_index(self.store, log=lambda _: None)
        (self.store.root / "books" / "c" / "book.json").unlink()
        rebuild_index(self.store, log=lambda _: None)
        self.assertEqual(self.ids(), ["a"])

    def test_record_added_during_rebuild(self):
        store = self.store
        store.put(record_object(record("a", "A")))
        original_list = store.list
        calls = []

        def racing_list(prefix):
            calls.append(prefix)
            if len(calls) == 2:
                store.put(record_object(record("b", "B")))
            return original_list(prefix)

        store.list = racing_list
        rebuild_index(store, log=lambda _: None)
        self.assertEqual(self.ids(), ["a", "b"])

    def test_gives_up_when_never_settling(self):
        store = self.store
        original_list = store.list
        counter = iter(range(100))

        def churning_list(prefix):
            store.put(record_object(record(f"x{next(counter)}", "X")))
            return original_list(prefix)

        store.list = churning_list
        with self.assertRaises(IndexError_):
            rebuild_index(store, log=lambda _: None, max_rounds=2)

    def test_invalid_record_skipped(self):
        self.store.put(record_object(record("a", "A")))
        bad = self.store.root / "books" / "bad" / "book.json"
        bad.parent.mkdir(parents=True)
        bad.write_text("{not json")
        rebuild_index(self.store, log=lambda _: None)
        self.assertEqual(self.ids(), ["a"])
