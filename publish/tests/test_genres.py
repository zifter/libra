import json
import os
import unittest
from pathlib import Path

from libra_publish.genres import load_genres
from libra_publish.kit import load_lock


class GenreDictionaryTest(unittest.TestCase):
    def test_every_genre_has_names_and_unique_order(self):
        genres = load_genres()
        orders = [genre["order"] for genre in genres.values()]
        self.assertEqual(len(orders), len(set(orders)))
        for genre in genres.values():
            self.assertTrue(genre["names"]["ru"] and genre["names"]["en"])

    @unittest.skipUnless(os.environ.get("LIBRA_KIT_DIR"), "LIBRA_KIT_DIR not set")
    def test_ids_match_pinned_kit_vocabulary(self):
        lock = load_lock()
        kit = json.loads((Path(os.environ["LIBRA_KIT_DIR"]) / lock["genres"]).read_text())
        self.assertEqual(set(load_genres()), {genre["id"] for genre in kit["genres"]})
