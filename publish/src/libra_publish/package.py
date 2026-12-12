"""Turn a checked book into the exact objects to upload."""

import gzip
import hashlib
import io
import json
import tarfile
from dataclasses import dataclass

from .images import CONTENT_TYPES

IMMUTABLE = "public, max-age=31536000, immutable"
SHORT = "public, max-age=60"
JSON_TYPE = "application/json; charset=utf-8"
CLUTTER = {".DS_Store", "Thumbs.db", "desktop.ini"}


@dataclass(frozen=True)
class StoredObject:
    key: str
    body: bytes
    content_type: str
    cache_control: str
    immutable: bool


@dataclass
class Plan:
    archive: StoredObject
    images: list
    editions: list  # one edition document per language, the primary first
    cover: StoredObject
    record: dict

    @property
    def edition(self):
        return self.editions[0]

    @property
    def public_objects(self):
        return [*self.images, *self.editions, self.cover]


def canonical_json(data):
    return (json.dumps(data, ensure_ascii=False, indent=2, sort_keys=False) + "\n").encode()


def edition_name(position, language):
    """File name of a language's edition document inside the edition folder."""
    return "edition.json" if position == 0 else f"edition.{language.language}.json"


def public_edition(book, language=None):
    """The allow-listed edition document; image paths relative to the edition folder."""
    language = language or book.languages[0]
    return {
        "schema_version": 1,
        "id": book.id,
        "language": language.language,
        "title": language.edition_title,
        "credit": language.credit,
        "scenes": [
            {
                "id": scene.id,
                "heading": scene.heading,
                "alt": scene.alt,
                "paragraphs": scene.paragraphs,
                "image": f"images/{scene.id}.{scene.image.format}",
                "width": scene.image.width,
                "height": scene.image.height,
            }
            for scene in language.scenes
        ],
    }


def source_archive(root):
    """Deterministic tar.gz of the whole book folder (no symlinks, no OS clutter)."""
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.PAX_FORMAT) as tar:
        for path in sorted(root.rglob("*")):
            relative = path.relative_to(root)
            if any(part in CLUTTER for part in relative.parts):
                continue
            if any(
                root.joinpath(*relative.parts[: depth + 1]).is_symlink()
                for depth in range(len(relative.parts))
            ):
                continue
            name = f"{root.name}/{relative.as_posix()}"
            info = tarfile.TarInfo(name)
            info.mtime = 0
            info.uid = info.gid = 0
            info.uname = info.gname = ""
            if path.is_dir():
                info.type = tarfile.DIRTYPE
                info.mode = 0o755
                tar.addfile(info)
            elif path.is_file():
                data = path.read_bytes()
                info.size = len(data)
                info.mode = 0o644
                tar.addfile(info, io.BytesIO(data))
    out = io.BytesIO()
    with gzip.GzipFile(fileobj=out, mode="wb", mtime=0, filename="") as archive:
        archive.write(raw.getvalue())
    return out.getvalue()


def build_plan(book):
    languages = book.languages
    documents = [canonical_json(public_edition(book, language)) for language in languages]
    edition_doc = public_edition(book)
    image_bytes = [scene.image.path.read_bytes() for scene in book.scenes]
    # One id for every language: any changed text or image gives a new folder.
    digest = hashlib.sha256(documents[0])
    for data in image_bytes:
        digest.update(hashlib.sha256(data).digest())
    for document in documents[1:]:
        digest.update(hashlib.sha256(document).digest())
    edition_id = digest.hexdigest()[:16]
    base = f"books/{book.id}/editions/{edition_id}"

    images = [
        StoredObject(
            f"{base}/{scene_doc['image']}",
            data,
            CONTENT_TYPES[scene.image.format],
            IMMUTABLE,
            True,
        )
        for scene, scene_doc, data in zip(book.scenes, edition_doc["scenes"], image_bytes)
    ]
    editions = [
        StoredObject(
            f"{base}/{edition_name(position, language)}", document, JSON_TYPE, SHORT, True
        )
        for position, (language, document) in enumerate(zip(languages, documents))
    ]

    cover_bytes = book.cover.path.read_bytes()
    cover_key = (
        f"books/{book.id}/covers/{hashlib.sha256(cover_bytes).hexdigest()[:16]}"
        f".{book.cover.format}"
    )
    cover = StoredObject(
        cover_key, cover_bytes, CONTENT_TYPES[book.cover.format], IMMUTABLE, True
    )

    archive_bytes = source_archive(book.root)
    archive = StoredObject(
        f"books/{book.id}/{hashlib.sha256(archive_bytes).hexdigest()[:16]}.tar.gz",
        archive_bytes,
        "application/gzip",
        "private, no-store",
        True,
    )

    entries = [
        {
            "language": language.language,
            "title": language.title,
            "summary": language.summary,
            "edition": {"id": edition_id, "key": obj.key, "scenes": len(language.scenes)},
        }
        for language, obj in zip(languages, editions)
    ]
    record = {
        "schema_version": 1,
        "id": book.id,
        "title": book.title,
        "genre": book.genre,
        "age": book.age,
        "language": book.language,
        "summary": book.summary,
        "cover": {"key": cover_key, "width": book.cover.width, "height": book.cover.height},
        "edition": entries[0]["edition"],
        "languages": entries,
    }
    return Plan(archive, images, editions, cover, record)


def record_key(book_id):
    return f"books/{book_id}/book.json"


def record_object(record):
    return StoredObject(record_key(record["id"]), canonical_json(record), JSON_TYPE, SHORT, False)
