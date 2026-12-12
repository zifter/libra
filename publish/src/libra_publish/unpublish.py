"""Take one book off the site: record, index, then its remaining objects."""

import re

from .index import rebuild_index
from .package import record_key
from .stores import StoreError

BOOK_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def book_prefix(book_id):
    if not isinstance(book_id, str) or not BOOK_ID.match(book_id):
        raise StoreError(f"invalid book id {book_id!r}")
    return f"books/{book_id}/"


def _keys(store, prefix):
    return sorted(key for key, _ in store.list(prefix))


def unpublish(book_id, books, sources, purge_sources=False, dry_run=False, log=print, now=None):
    """Delete books/<id>/ from the public bucket (and the archive if asked).

    Returns {"books": [...], "sources": [...]} with the keys deleted (or that
    would be deleted on a dry run). Safe to repeat; an absent book is a no-op
    apart from the index rebuild.
    """
    prefix = book_prefix(book_id)
    record = record_key(book_id)
    public = _keys(books, prefix)
    private = _keys(sources, prefix) if purge_sources else []
    verb = "would delete" if dry_run else "-"

    if not public:
        log(f"{book_id}: nothing published in {books.name}")
    for key in public:
        log(f"  {verb} {books.name}/{key}")
    for key in private:
        log(f"  {verb} {sources.name}/{key}")
    if not purge_sources:
        kept = sum(1 for _ in sources.list(prefix)) if dry_run else None
        log(f"  keeping {sources.name}/{prefix}" + (f" ({kept} object(s))" if kept is not None else ""))
    if dry_run:
        log("  would rebuild catalog/index.json")
        return {"books": public, "sources": private}

    # The record goes first and the index is rebuilt at once, so the site
    # never lists or links a book whose objects are being removed.
    if record in public:
        books.delete([record])
    rebuild_index(books, log=log, now=now)
    rest = [key for key in public if key != record]
    if rest:
        books.delete(rest)
    if private:
        sources.delete(private)
    leftover = _keys(books, prefix)
    if leftover:
        raise StoreError(f"{len(leftover)} object(s) still under {books.name}/{prefix}; run unpublish again")
    log(f"unpublished {book_id}: {len(public)} public object(s), {len(private)} source object(s) deleted")
    return {"books": public, "sources": private}
