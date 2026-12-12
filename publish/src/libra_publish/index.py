"""Rebuild catalog/index.json from a full listing of book records."""

import json
import re
from datetime import datetime, timezone

from .package import JSON_TYPE, SHORT, StoredObject, canonical_json

INDEX_KEY = "catalog/index.json"
RECORD = re.compile(r"^books/([a-z0-9]+(?:-[a-z0-9]+)*)/book\.json$")


class IndexError_(Exception):
    pass


def _snapshot(store):
    return {key: etag for key, etag in store.list("books/") if RECORD.match(key)}


def _records(store, snapshot, log):
    records = []
    for key in sorted(snapshot):
        body = store.get(key)
        if body is None:
            continue
        try:
            record = json.loads(body)
            book_id = RECORD.match(key)[1]
            if record.get("schema_version") != 1 or record.get("id") != book_id:
                raise ValueError("schema_version or id mismatch")
        except ValueError as error:
            log(f"skipping {key}: {error}")
            continue
        records.append(record)
    return sorted(records, key=lambda record: (record["title"].casefold(), record["id"]))


def rebuild_index(store, log=print, now=None, max_rounds=3):
    snapshot = _snapshot(store)
    for _ in range(max_rounds):
        books = _records(store, snapshot, log)
        generated = (now or datetime.now(timezone.utc)).isoformat(timespec="seconds")
        index = {"schema_version": 1, "generated_at": generated, "books": books}
        store.put(StoredObject(INDEX_KEY, canonical_json(index), JSON_TYPE, SHORT, False))
        latest = _snapshot(store)
        if latest == snapshot:
            log(f"index: {len(books)} book(s)")
            return index
        snapshot = latest
    raise IndexError_(f"book records kept changing during {max_rounds} rebuilds; run rebuild-index again")
