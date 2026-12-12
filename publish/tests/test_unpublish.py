import io
import json
from contextlib import redirect_stderr, redirect_stdout
from unittest import mock

from libra_publish import cli
from libra_publish.check import check_book
from libra_publish.index import rebuild_index
from libra_publish.package import SHORT, StoredObject, record_object
from libra_publish.publish import publish
from libra_publish.stores import DirStore, StoreError
from libra_publish.unpublish import unpublish

from .helpers import GENRES, BookCase


class RecordingStore(DirStore):
    def __init__(self, root):
        super().__init__(root)
        self.events = []

    def put(self, obj):
        self.events.append(("put", obj.key))
        super().put(obj)

    def delete(self, keys):
        keys = list(keys)
        self.events.extend(("delete", key) for key in keys)
        super().delete(keys)


class StoreCase(BookCase):
    def setUp(self):
        super().setUp()
        self.store_dir = self.tmp / "r2"
        self.books = RecordingStore(self.store_dir / "libra-books")
        self.sources = RecordingStore(self.store_dir / "libra-sources")
        publish(check_book(self.book, GENRES), self.books, self.sources, log=lambda _: None)
        # A second book whose id is a prefix of the first one.
        record = json.loads(self.books.get("books/moon-lantern/book.json"))
        record.update(id="moon", title="Луна",
                      cover={**record["cover"], "key": "books/moon/covers/abc.jpg"})
        self.books.put(StoredObject("books/moon/covers/abc.jpg", b"jpg", "image/jpeg", SHORT, True))
        self.books.put(record_object(record))
        self.sources.put(StoredObject("books/moon/aaa.tar.gz", b"tar", "application/gzip", SHORT, True))
        rebuild_index(self.books, log=lambda _: None)
        self.books.events.clear()

    def keys(self, store, prefix):
        return [key for key, _ in store.list(prefix)]

    def index_ids(self):
        return [book["id"] for book in json.loads(self.books.get("catalog/index.json"))["books"]]

    def snapshot(self):
        return {store.name: dict(store.list("")) for store in (self.books, self.sources)}



class UnpublishTest(StoreCase):
    def run_unpublish(self, book_id="moon-lantern", **options):
        return unpublish(book_id, self.books, self.sources, log=lambda _: None, **options)

    def test_removes_only_that_book(self):
        self.assertEqual(self.index_ids(), ["moon", "moon-lantern"])
        moon_before = self.keys(self.books, "books/moon/")
        result = self.run_unpublish()
        self.assertGreater(len(result["books"]), 3)
        self.assertEqual(self.keys(self.books, "books/moon-lantern/"), [])
        self.assertFalse((self.books.root / "books" / "moon-lantern").exists())
        self.assertEqual(self.keys(self.books, "books/moon/"), moon_before)
        self.assertEqual(self.index_ids(), ["moon"])

    def test_record_and_index_before_other_objects(self):
        self.run_unpublish()
        events = self.books.events
        self.assertEqual(events[0], ("delete", "books/moon-lantern/book.json"))
        self.assertEqual(events[1], ("put", "catalog/index.json"))
        self.assertTrue(all(kind == "delete" for kind, _ in events[2:]))

    def test_sources_kept_by_default(self):
        self.run_unpublish()
        self.assertEqual(len(self.keys(self.sources, "books/moon-lantern/")), 1)

    def test_purge_sources(self):
        result = self.run_unpublish(purge_sources=True)
        self.assertEqual(len(result["sources"]), 1)
        self.assertEqual(self.keys(self.sources, "books/moon-lantern/"), [])
        self.assertEqual(self.keys(self.sources, "books/moon/"), ["books/moon/aaa.tar.gz"])

    def test_repeat_and_absent_book_are_noops(self):
        self.run_unpublish()
        before = self.snapshot()
        self.books.events.clear()
        result = self.run_unpublish(purge_sources=True)
        self.assertEqual(result["books"], [])
        self.assertEqual(self.books.events, [("put", "catalog/index.json")])
        self.assertEqual(self.index_ids(), ["moon"])
        result = self.run_unpublish("ghost")
        self.assertEqual(result, {"books": [], "sources": []})
        self.assertEqual(self.snapshot().keys(), before.keys())

    def test_absent_book_drops_stale_index_entry(self):
        self.books.delete(["books/moon/book.json"])
        self.run_unpublish("moon")
        self.assertEqual(self.index_ids(), ["moon-lantern"])

    def test_dry_run_changes_nothing(self):
        before = self.snapshot()
        lines = []
        result = unpublish("moon-lantern", self.books, self.sources, dry_run=True,
                           purge_sources=True, log=lines.append)
        self.assertEqual(self.snapshot(), before)
        self.assertEqual(self.books.events, [])
        self.assertIn("books/moon-lantern/book.json", result["books"])
        self.assertTrue(any("would delete libra-books/books/moon-lantern/book.json" in line for line in lines))

    def test_invalid_id_touches_nothing(self):
        before = self.snapshot()
        for bad in ("../catalog", "", "Moon", "moon/", "books/moon"):
            with self.assertRaises(StoreError):
                self.run_unpublish(bad)
        self.assertEqual(self.snapshot(), before)


class UnpublishCliTest(StoreCase):
    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        code = 0
        with redirect_stdout(out), redirect_stderr(err):
            try:
                cli.main(["--store-dir", str(self.store_dir), *args])
            except SystemExit as exit:
                code = exit.code
        return code, out.getvalue(), err.getvalue()

    def test_cli_unpublish(self):
        code, out, _ = self.run_cli("unpublish", "moon-lantern", "--dry-run")
        self.assertEqual(code, 0)
        self.assertIn("would delete libra-books/books/moon-lantern/book.json", out)
        self.assertEqual(self.index_ids(), ["moon", "moon-lantern"])
        code, out, _ = self.run_cli("unpublish", "moon-lantern")
        self.assertEqual(code, 0)
        self.assertIn("unpublished moon-lantern", out)
        self.assertEqual(self.index_ids(), ["moon"])
        self.assertEqual(len(self.keys(self.sources, "books/moon-lantern/")), 1)
        code, _, _ = self.run_cli("unpublish", "moon-lantern", "--purge-sources")
        self.assertEqual(code, 0)
        self.assertEqual(self.keys(self.sources, "books/moon-lantern/"), [])

    def test_cli_invalid_id(self):
        with mock.patch.object(cli, "_stores") as stores:
            code, _, err = self.run_cli("unpublish", "../catalog")
        self.assertEqual(code, 1)
        self.assertIn("invalid book id", err)
        stores.assert_not_called()


class R2DeleteTest(BookCase):
    def test_batches_and_reports_errors(self):
        from libra_publish.stores import R2Store

        client = mock.Mock()
        client.delete_objects.return_value = {}
        R2Store("libra-books", client).delete([f"k{i}" for i in range(1500)])
        self.assertEqual(client.delete_objects.call_count, 2)
        self.assertEqual(len(client.delete_objects.call_args_list[0].kwargs["Delete"]["Objects"]), 1000)
        client.delete_objects.return_value = {"Errors": [{"Key": "k1", "Code": "AccessDenied"}]}
        with self.assertRaises(StoreError) as error:
            R2Store("libra-books", client).delete(["k1"])
        self.assertIn("k1 (AccessDenied)", str(error.exception))
