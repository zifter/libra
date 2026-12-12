import gzip
import io
import json
import re
import tarfile

from libra_publish.check import check_book
from libra_publish.package import IMMUTABLE, build_plan

from .helpers import GENRES, MARKER, BookCase

PUBLIC_KEY = re.compile(
    r"^books/moon-lantern/(editions/[0-9a-f]{16}/(edition(\.en)?\.json|images/S\d+\.(jpg|png|webp))"
    r"|covers/[0-9a-f]{16}\.(jpg|png|webp))$"
)


class PackageTest(BookCase):
    def plan(self):
        return build_plan(check_book(self.book, GENRES))

    def test_public_objects_are_allow_listed(self):
        plan = self.plan()
        for obj in plan.public_objects:
            self.assertRegex(obj.key, PUBLIC_KEY)
            self.assertNotIn(MARKER, obj.body)
            self.assertNotIn(b'"artifacts"', obj.body)
        self.assertNotIn(MARKER, json.dumps(plan.record, ensure_ascii=False).encode())

    def test_edition_drops_unknown_fields(self):
        def extra(edition):
            edition["scenes"][0]["notes"] = "secret"
        self.edit_edition(extra)
        edition = json.loads(self.plan().edition.body)
        self.assertNotIn("html", edition)
        self.assertNotIn("translations", edition)
        self.assertNotIn("notes", edition["scenes"][0])
        self.assertEqual(
            set(edition["scenes"][0]),
            {"id", "heading", "alt", "paragraphs", "image", "width", "height"},
        )
        self.assertEqual(edition["scenes"][0]["image"], "images/S01.jpg")

    def test_one_edition_folder_for_every_language(self):
        plan = self.plan()
        folder = plan.edition.key.rsplit("/", 1)[0]
        self.assertEqual(
            [obj.key for obj in plan.editions],
            [f"{folder}/edition.json", f"{folder}/edition.en.json"],
        )
        self.assertEqual(
            [obj.key.rsplit("/", 1)[0] for obj in plan.images], [f"{folder}/images"] * 3
        )
        english = json.loads(plan.editions[1].body)
        self.assertEqual(
            (english["language"], english["title"], english["credit"]),
            ("en", "The Moon Lantern", "Libra fixture"),
        )
        self.assertEqual(set(english), {"schema_version", "id", "language", "title", "credit", "scenes"})
        self.assertEqual(english["scenes"][1]["paragraphs"][0][:22], "That night the moon di")
        russian = json.loads(plan.edition.body)
        self.assertEqual(russian["language"], "ru")
        self.assertEqual(
            [(s["id"], s["image"]) for s in english["scenes"]],
            [(s["id"], s["image"]) for s in russian["scenes"]],
        )

    def test_record_lists_languages_primary_first(self):
        record = self.plan().record
        self.assertEqual((record["language"], record["title"]), ("ru", "Лунный фонарик"))
        self.assertEqual([entry["language"] for entry in record["languages"]], ["ru", "en"])
        self.assertEqual(record["languages"][0]["edition"], record["edition"])
        english = record["languages"][1]
        self.assertEqual(english["title"], "The Moon Lantern")
        self.assertTrue(english["summary"].startswith("A girl named Asya"))
        self.assertEqual(english["edition"]["id"], record["edition"]["id"])
        self.assertTrue(english["edition"]["key"].endswith("/edition.en.json"))
        self.assertEqual(english["edition"]["scenes"], 3)

    def test_single_language_book_has_one_language(self):
        self.edit_project(translations=None)
        record = self.plan().record
        self.assertEqual(
            record["languages"],
            [{"language": "ru", "title": record["title"], "summary": record["summary"],
              "edition": record["edition"]}],
        )
        self.assertEqual(len(self.plan().editions), 1)

    def test_changed_translation_new_edition(self):
        before = self.plan()
        self.edit_edition(lambda e: e["scenes"][0]["paragraphs"].append("More."), "edition.en.json")
        after = self.plan()
        self.assertNotEqual(before.record["edition"]["id"], after.record["edition"]["id"])
        self.assertEqual(before.edition.body, after.edition.body)

    def test_same_content_same_keys(self):
        first, second = self.plan(), self.plan()
        self.assertEqual(first.record, second.record)
        self.assertEqual(first.archive.key, second.archive.key)

    def test_changed_paragraph_new_edition(self):
        before = self.plan()
        self.edit_edition(lambda edition: edition["scenes"][0]["paragraphs"].append("Ещё."))
        after = self.plan()
        self.assertNotEqual(before.record["edition"]["id"], after.record["edition"]["id"])

    def test_changed_cover_new_key(self):
        before = self.plan()
        (self.book / "illustrations" / "cover.jpg").write_bytes(
            (self.book / "scenes" / "S01.jpg").read_bytes()
        )
        self.assertNotEqual(before.record["cover"]["key"], self.plan().record["cover"]["key"])

    def test_cache_headers(self):
        plan = self.plan()
        for obj in [*plan.images, plan.cover]:
            self.assertEqual(obj.cache_control, IMMUTABLE)
            self.assertEqual(obj.content_type, "image/jpeg")
        self.assertNotIn("immutable", plan.edition.cache_control)

    def test_archive_has_everything_but_symlinks(self):
        outside = self.tmp / "outside.txt"
        outside.write_text("outside")
        (self.book / "link.txt").symlink_to(outside)
        (self.book / ".DS_Store").write_bytes(b"x")
        archive = self.plan().archive
        with tarfile.open(fileobj=io.BytesIO(gzip.decompress(archive.body))) as tar:
            names = set(tar.getnames())
        for name in ("project.json", "studio/comments.json", "scenes/S01/attempts/v01/prompt.md"):
            self.assertIn(f"moon-lantern/{name}", names)
        self.assertNotIn("moon-lantern/link.txt", names)
        self.assertNotIn("moon-lantern/.DS_Store", names)
