"""libra-publish: check and publish storybook-kit books to Libra."""

import argparse
import os
import sys
from pathlib import Path

from .check import NotReady, check_book
from .genres import load_genres
from .index import rebuild_index
from .kit import KitError, run_audit
from .package import build_plan
from .publish import plan_keys, publish
from .stores import DirStore, R2Store, StoreError
from .unpublish import book_prefix, unpublish

BOOKS_BUCKET = "libra-books"
SOURCES_BUCKET = "libra-sources"


def _stores(args):
    if args.store_dir:
        root = Path(args.store_dir)
        return DirStore(root / args.books_bucket), DirStore(root / args.sources_bucket)
    return R2Store.from_env(args.books_bucket), R2Store.from_env(args.sources_bucket)


def _checked(args):
    book = check_book(args.book, load_genres())
    languages = ", ".join(language.language for language in book.languages)
    print(f"ready: {book.id} ({len(book.scenes)} scenes; languages: {languages})")
    output = run_audit(args.kit_dir, book.root)
    print("kit audit passed")
    if args.verbose:
        print(output)
    return book


def main(argv=None):
    parser = argparse.ArgumentParser(prog="libra-publish", description=__doc__)
    parser.add_argument("--kit-dir", default=os.environ.get("LIBRA_KIT_DIR"),
                        help="storybook-kit checkout at the pinned commit (env LIBRA_KIT_DIR)")
    parser.add_argument("--store-dir", help="write buckets to this local directory instead of R2")
    parser.add_argument("--books-bucket", default=os.environ.get("LIBRA_BOOKS_BUCKET", BOOKS_BUCKET))
    parser.add_argument("--sources-bucket", default=os.environ.get("LIBRA_SOURCES_BUCKET", SOURCES_BUCKET))
    parser.add_argument("-v", "--verbose", action="store_true")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check", help="readiness check and kit audit, no uploads")
    check.add_argument("book", type=Path, help="library/<id> folder")
    pub = commands.add_parser("publish", help="publish a book")
    pub.add_argument("book", type=Path, help="library/<id> folder")
    pub.add_argument("--dry-run", action="store_true", help="check and list keys, write nothing")
    commands.add_parser("rebuild-index", help="rebuild catalog/index.json from book records")
    unpub = commands.add_parser("unpublish", help="take a book off the site")
    unpub.add_argument("book_id", help="book id, e.g. moon-lantern")
    unpub.add_argument("--dry-run", action="store_true", help="list keys to delete, change nothing")
    unpub.add_argument("--purge-sources", action="store_true",
                       help="also delete the private archive in the sources bucket")
    args = parser.parse_args(argv)

    try:
        if args.command == "check":
            _checked(args)
        elif args.command == "publish":
            book = _checked(args)
            if args.dry_run:
                for key in plan_keys(build_plan(book)):
                    print(f"  would write {key}")
                print("  would rebuild catalog/index.json")
                return
            books, sources = _stores(args)
            publish(book, books, sources)
        elif args.command == "unpublish":
            book_prefix(args.book_id)
            books, sources = _stores(args)
            unpublish(args.book_id, books, sources,
                      purge_sources=args.purge_sources, dry_run=args.dry_run)
        else:
            books, _ = _stores(args)
            rebuild_index(books)
    except NotReady as error:
        print("not ready for the storefront:", file=sys.stderr)
        for problem in error.problems:
            print(f"  - {problem}", file=sys.stderr)
        sys.exit(1)
    except (KitError, StoreError) as error:
        print(f"error: {error}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
