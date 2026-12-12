import json
import tempfile
from pathlib import Path

from libra_publish.check import check_book
from libra_publish.publish import publish
from libra_publish.stores import DirStore, R2Store, StoreError

from .helpers import GENRES, MARKER, BookCase


class CountingStore(DirStore):
    def __init__(self, root, fail_on=None):
        super().__init__(root)
        self.puts = []
        self.fail_on = fail_on

    def put(self, obj):
        if self.fail_on and self.fail_on in obj.key:
            raise OSError("network down")
        self.puts.append(obj.key)
        super().put(obj)


class PublishTest(BookCase):
    def setUp(self):
        super().setUp()
        self.books = CountingStore(self.tmp / "r2" / "libra-books")
        self.sources = CountingStore(self.tmp / "r2" / "libra-sources")

    def run_publish(self, books=None):
        return publish(check_book(self.book, GENRES), books or self.books, self.sources, log=lambda _: None)

    def record(self):
        return json.loads(self.books.get("books/moon-lantern/book.json"))

    def test_publish_writes_everything_in_order(self):
        record = self.run_publish()
        keys = self.books.puts
        self.assertTrue(keys[-1] == "catalog/index.json" and keys[-2].endswith("book.json"))
        self.assertTrue(keys[-3].startswith("books/moon-lantern/covers/"))
        self.assertEqual(len(self.sources.puts), 1)
        for key in [record["edition"]["key"], record["cover"]["key"]]:
            self.assertTrue(self.books.exists(key))
        index = json.loads(self.books.get("catalog/index.json"))
        self.assertEqual([book["id"] for book in index["books"]], ["moon-lantern"])

    def test_publish_stores_every_language_once(self):
        record = self.run_publish()
        folder = record["edition"]["key"].rsplit("/", 1)[0]
        keys = sorted(key for key, _ in self.books.list(folder + "/"))
        self.assertEqual(
            [key[len(folder) + 1:] for key in keys],
            ["edition.en.json", "edition.json", "images/S01.jpg", "images/S02.jpg", "images/S03.jpg"],
        )
        self.assertEqual(self.record()["languages"][1]["edition"]["key"], f"{folder}/edition.en.json")
        index = json.loads(self.books.get("catalog/index.json"))
        self.assertEqual(len(index["books"]), 1)
        self.assertEqual([entry["language"] for entry in index["books"][0]["languages"]], ["ru", "en"])

    def test_no_private_material_in_public_bucket(self):
        self.run_publish()
        for key, _ in self.books.list(""):
            self.assertNotIn(MARKER, self.books.get(key), key)
            self.assertFalse(key.endswith(("project.json", "story.md", "comments.json")))

    def test_republish_unchanged_uploads_nothing(self):
        first = self.run_publish()
        self.books.puts.clear()
        self.sources.puts.clear()
        second = self.run_publish()
        self.assertEqual(self.books.puts, ["catalog/index.json"])
        self.assertEqual(self.sources.puts, [])
        self.assertEqual(first, second)

    def test_republish_switches_edition(self):
        first = self.run_publish()
        self.edit_edition(lambda edition: edition["scenes"][2]["paragraphs"].append("Конец."))
        second = self.run_publish()
        self.assertNotEqual(first["edition"]["id"], second["edition"]["id"])
        self.assertEqual(self.record()["edition"], second["edition"])
        self.assertTrue(self.books.exists(first["edition"]["key"]))
        index = json.loads(self.books.get("catalog/index.json"))
        self.assertEqual(index["books"][0]["edition"]["id"], second["edition"]["id"])

    def test_failure_keeps_previous_record(self):
        first = self.run_publish()
        self.edit_edition(lambda edition: edition["scenes"][0]["paragraphs"].append("Новое."))
        broken = CountingStore(self.books.root, fail_on="/images/S02")
        with self.assertRaises(OSError):
            self.run_publish(books=broken)
        self.assertEqual(self.record(), first)

    def test_stored_headers(self):
        record = self.run_publish()
        meta = self.books.metadata(record["cover"]["key"])
        self.assertEqual(meta["cache_control"], "public, max-age=31536000, immutable")
        self.assertNotIn("immutable", self.books.metadata("books/moon-lantern/book.json")["cache_control"])
        self.assertNotIn("immutable", self.books.metadata("catalog/index.json")["cache_control"])


class CredentialsTest(BookCase):
    def test_missing_credentials_named_without_secrets(self):
        with self.assertRaises(StoreError) as caught:
            R2Store.from_env("libra-books", {"LIBRA_R2_SECRET_ACCESS_KEY": "s3cr3t"})
        message = str(caught.exception)
        self.assertIn("LIBRA_R2_ENDPOINT", message)
        self.assertIn("LIBRA_R2_ACCESS_KEY_ID", message)
        self.assertNotIn("s3cr3t", message)
