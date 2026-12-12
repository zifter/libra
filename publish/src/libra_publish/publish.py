"""Publish one book: archive, public objects, record, index — in that order."""

import json
from datetime import datetime, timezone

from .index import rebuild_index
from .package import build_plan, record_key, record_object


def _put_new(store, obj, log):
    if obj.immutable and store.exists(obj.key):
        log(f"  = {store.name}/{obj.key}")
        return False
    store.put(obj)
    log(f"  + {store.name}/{obj.key}")
    return True


def plan_keys(plan):
    return [plan.archive.key] + [obj.key for obj in plan.public_objects] + [
        record_key(plan.record["id"])
    ]


def publish(book, books, sources, log=print, now=None):
    """Upload a checked book. books/sources are stores; returns the written record."""
    plan = build_plan(book)
    log(f"publishing {book.id} edition {plan.record['edition']['id']}")
    _put_new(sources, plan.archive, log)
    for obj in plan.public_objects:
        _put_new(books, obj, log)

    record = dict(plan.record)
    previous_body = books.get(record_key(book.id))
    previous = json.loads(previous_body) if previous_body else None
    if previous and previous.get("edition", {}).get("id") == record["edition"]["id"]:
        record["published_at"] = previous.get("published_at")
    else:
        moment = now or datetime.now(timezone.utc)
        record["published_at"] = moment.isoformat(timespec="seconds")
    if previous != record:
        books.put(record_object(record))
        log(f"  + {books.name}/{record_key(book.id)}")
    else:
        log(f"  = {books.name}/{record_key(book.id)}")
    rebuild_index(books, log=log, now=now)
    return record
