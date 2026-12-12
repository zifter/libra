from libra_publish.check import NotReady, check_book, check_catalog_fields

from .helpers import GENRES, BookCase


class ReadinessTest(BookCase):
    def problems(self):
        with self.assertRaises(NotReady) as caught:
            check_book(self.book, GENRES)
        return caught.exception.problems

    def test_fixture_is_ready(self):
        book = check_book(self.book, GENRES)
        self.assertEqual(book.id, "moon-lantern")
        self.assertEqual([scene.id for scene in book.scenes], ["S01", "S02", "S03"])
        self.assertEqual((book.cover.width, book.cover.height), (600, 800))

    def test_reports_all_problems_together(self):
        data = self.edit_project(genre="cyberpunk")
        data["artifacts"].pop("cover")
        self.edit_project(artifacts=data["artifacts"])
        problems = self.problems()
        self.assertTrue(any("artifacts.cover: missing" in p for p in problems))
        self.assertTrue(any("cyberpunk" in p and "fairy-tale" in p for p in problems))

    def test_null_scene_image_names_scene(self):
        self.edit_edition(lambda edition: edition["scenes"][1].update(image=None))
        self.assertTrue(any("S02" in p and "image is null" in p for p in self.problems()))

    def test_cover_outside_book(self):
        data = self.edit_project()
        data["artifacts"]["cover"] = "../other/cover.jpg"
        self.edit_project(artifacts=data["artifacts"])
        self.assertTrue(any("outside the book" in p for p in self.problems()))

    def test_scene_image_outside_edition(self):
        self.edit_edition(lambda edition: edition["scenes"][0].update(image="../../illustrations/S01.jpg"))
        self.assertTrue(any("S01" in p and "outside" in p for p in self.problems()))

    def test_size_mismatch(self):
        self.edit_edition(lambda edition: edition["scenes"][0].update(width=1))
        self.assertTrue(any("S01" in p and "800x600" in p for p in self.problems()))

    def test_missing_edition(self):
        data = self.edit_project()
        data["artifacts"].pop("edition")
        self.edit_project(artifacts=data["artifacts"])
        self.assertTrue(any("artifacts.edition" in p for p in self.problems()))

    def test_id_must_match_folder(self):
        self.edit_project(id="other-book")
        self.assertTrue(any("folder name" in p for p in self.problems()))

    def test_wrong_schema(self):
        self.edit_project(schema_version=2)
        self.assertTrue(any("schema_version" in p for p in self.problems()))


class CatalogFieldsTest(BookCase):
    base = {"genre": "fairy-tale", "age": "4+", "language": "ru", "summary": "Две фразы. Вот так."}

    def check(self, **changes):
        return check_catalog_fields({**self.base, **changes}, GENRES)

    def test_valid(self):
        self.assertEqual(self.check(), [])
        self.assertEqual(self.check(age="6-9", language="en-GB"), [])

    def test_malformed_age(self):
        for age in ("for kids", "9-6", "4", "", None, "04+", "3-19", "19+"):
            self.assertTrue(any(p.startswith("age:") for p in self.check(age=age)), age)

    def test_language(self):
        self.assertTrue(self.check(language="Russian"))
        self.assertTrue(self.check(language="en-gb"))
        self.assertEqual(self.check(language="sr-Latn-RS"), [])

    def test_summary(self):
        self.assertTrue(self.check(summary=" "))
        self.assertTrue(self.check(summary="x" * 401))
        self.assertTrue(self.check(summary="Раз.\nДва."))
