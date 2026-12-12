"""The closed genre dictionary shared with the site."""

import json
import os
from pathlib import Path

DEFAULT_PATH = Path(__file__).resolve().parents[3] / "catalog" / "genres.json"


def load_genres(path=None):
    path = Path(path or os.environ.get("LIBRA_GENRES") or DEFAULT_PATH)
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("schema_version") != 1:
        raise ValueError(f"{path}: unsupported genre dictionary schema")
    return {genre["key"]: genre for genre in data["genres"]}
