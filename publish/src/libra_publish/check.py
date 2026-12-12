"""Storefront readiness: is a kit book folder fit to be published?"""

import json
import re
from dataclasses import dataclass, field
from pathlib import Path, PurePosixPath

from .images import SUFFIXES, image_size

BOOK_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SCENE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")
# Same formats as storybook-kit references/catalog.md (audit_project.py --require-catalog).
AGE = re.compile(r"^(0|[1-9][0-9]?)(?:\+|-(0|[1-9][0-9]?))$")
LANGUAGE = re.compile(
    r"^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|[0-9]{3}))?"
    r"(?:-(?:[a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$"
)
SUMMARY_LIMIT = 400


class NotReady(Exception):
    def __init__(self, problems):
        super().__init__("\n".join(problems))
        self.problems = problems


@dataclass
class Image:
    path: Path
    format: str
    width: int
    height: int


@dataclass
class Scene:
    id: str
    heading: str
    alt: str
    paragraphs: list
    image: Image


@dataclass
class Language:
    language: str
    title: str
    summary: str
    edition_title: str
    credit: str
    scenes: list = field(default_factory=list)


@dataclass
class Book:
    root: Path
    id: str
    title: str
    genre: str
    age: str
    language: str
    summary: str
    cover: Image
    edition_title: str
    credit: str
    scenes: list = field(default_factory=list)
    translations: list = field(default_factory=list)

    @property
    def languages(self):
        """Every language of the book, the primary first."""
        primary = Language(
            self.language, self.title, self.summary, self.edition_title,
            self.credit, self.scenes,
        )
        return [primary, *self.translations]


def book_path(root, relative):
    """Resolve a manifest path; it must stay inside root (mirrors kit project_path)."""
    if not isinstance(relative, str) or not relative:
        raise ValueError("path must be a non-empty string")
    path = PurePosixPath(relative)
    target = (root / path).resolve()
    if (
        path.is_absolute()
        or ".." in path.parts
        or "\\" in relative
        or not target.is_relative_to(root)
    ):
        raise ValueError(f"path lies outside the book: {relative}")
    return target


def _image(path, label, problems):
    if path.suffix.lower() not in SUFFIXES:
        problems.append(f"{label}: unsupported image format {path.suffix or '(none)'}")
        return None
    if not path.is_file():
        problems.append(f"{label}: file not found: {path.name}")
        return None
    try:
        kind, width, height = image_size(path.read_bytes())
    except ValueError as error:
        problems.append(f"{label}: {error}")
        return None
    if kind != SUFFIXES[path.suffix.lower()]:
        problems.append(f"{label}: content is {kind}, extension is {path.suffix}")
        return None
    return Image(path, kind, width, height)


def _text(value):
    return isinstance(value, str) and value.strip() != ""


def _language_problem(language):
    if not isinstance(language, str) or not LANGUAGE.match(language):
        return f"expected a canonical BCP 47 tag such as 'ru' or 'en-GB', got {language!r}"
    return None


def _summary_problem(summary):
    if not _text(summary):
        return "missing"
    if "\n" in summary or "\r" in summary:
        return "must be one paragraph without line breaks"
    if len(summary) > SUMMARY_LIMIT:
        return f"{len(summary)} characters, limit is {SUMMARY_LIMIT}"
    return None


def check_catalog_fields(project, genres):
    problems = []
    genre = project.get("genre")
    if genre not in genres:
        allowed = ", ".join(sorted(genres))
        problems.append(f"genre: unknown genre {genre!r}; allowed: {allowed}")
    age = project.get("age")
    match = AGE.match(age) if isinstance(age, str) else None
    if (
        not match
        or int(match[1]) > 18
        or (match[2] is not None and not int(match[1]) < int(match[2]) <= 18)
    ):
        problems.append(f"age: expected 'N+' or 'N-M' with 0 <= N < M <= 18, got {age!r}")
    if problem := _language_problem(project.get("language")):
        problems.append(f"language: {problem}")
    if problem := _summary_problem(project.get("summary")):
        problems.append(f"summary: {problem}")
    return problems


def _scenes(edition, edition_dir, problems):
    scenes = []
    seen = set()
    raw_scenes = edition.get("scenes")
    if not isinstance(raw_scenes, list) or not raw_scenes:
        problems.append("edition: no scenes")
        return scenes
    for index, raw in enumerate(raw_scenes, 1):
        sid = raw.get("id") if isinstance(raw, dict) else None
        label = f"edition scene {sid or index}"
        if not isinstance(sid, str) or not SCENE_ID.match(sid):
            problems.append(f"{label}: invalid scene id {sid!r}")
            continue
        if sid in seen:
            problems.append(f"{label}: duplicate scene id")
            continue
        seen.add(sid)
        paragraphs = raw.get("paragraphs")
        if not isinstance(paragraphs, list) or not all(isinstance(p, str) for p in paragraphs):
            problems.append(f"{label}: paragraphs must be a list of strings")
            continue
        if not _text(raw.get("heading")):
            problems.append(f"{label}: missing heading")
        if not _text(raw.get("alt")):
            problems.append(f"{label}: missing alt text")
        if raw.get("image") is None:
            problems.append(f"{label}: no illustration (image is null)")
            continue
        try:
            path = book_path(edition_dir, raw["image"])
        except ValueError as error:
            problems.append(f"{label}: {error}")
            continue
        image = _image(path, f"{label} image", problems)
        if image is None:
            continue
        stated = (raw.get("width"), raw.get("height"))
        if stated != (None, None) and stated != (image.width, image.height):
            problems.append(
                f"{label}: edition says {stated[0]}x{stated[1]}, image is "
                f"{image.width}x{image.height}"
            )
        scenes.append(
            Scene(sid, raw.get("heading") or "", raw.get("alt") or "", paragraphs, image)
        )
    return scenes


def _read_edition(root, relative, label, problems):
    """Return (edition dict, edition folder) or (None, None) with a problem recorded."""
    try:
        edition_path = book_path(root, relative)
        edition = json.loads(edition_path.read_text(encoding="utf-8"))
        if not isinstance(edition, dict):
            raise ValueError("not an object")
    except (OSError, ValueError) as error:
        problems.append(f"{label}: {error}")
        return None, None
    if edition.get("schema_version") != 1:
        problems.append(f"{label}: unsupported schema_version (expected 1)")
    return edition, edition_path.parent


def _translations(root, project, primary_scenes, problems):
    """Check project.translations against the primary edition; return Language list."""
    entries = project.get("translations")
    if entries is None:
        return []
    if not isinstance(entries, list) or not entries:
        problems.append("translations: expected a nonempty list of objects")
        return []
    primary = {scene.id: scene for scene in primary_scenes}
    order = [scene.id for scene in primary_scenes]
    seen = {project.get("language")}
    result = []
    for index, entry in enumerate(entries, 1):
        if not isinstance(entry, dict):
            problems.append(f"translations[{index}]: not an object")
            continue
        language = entry.get("language")
        label = f"translation {language}" if isinstance(language, str) else f"translations[{index}]"
        count = len(problems)
        if problem := _language_problem(language):
            problems.append(f"{label}: language: {problem}")
        elif language in seen:
            problems.append(f"{label}: language repeats the primary or another translation")
        seen.add(language)
        if not _text(entry.get("title")):
            problems.append(f"{label}: title: missing")
        if problem := _summary_problem(entry.get("summary")):
            problems.append(f"{label}: summary: {problem}")
        if "edition" not in entry:
            problems.append(f"{label}: edition: missing (build an external-assets edition)")
            continue
        edition, folder = _read_edition(root, entry["edition"], f"{label}: edition", problems)
        if edition is None:
            continue
        scene_problems = []
        scenes = _scenes(edition, folder, scene_problems)
        problems.extend(f"{label}: {problem}" for problem in scene_problems)
        if [scene.id for scene in scenes] != order and not scene_problems:
            problems.append(
                f"{label}: scenes {' '.join(s.id for s in scenes)} differ from the "
                f"primary scenes {' '.join(order)}"
            )
        for scene in scenes:
            original = primary.get(scene.id)
            if original and scene.image.path.read_bytes() != original.image.path.read_bytes():
                problems.append(
                    f"{label}: edition scene {scene.id}: image differs from the primary "
                    "illustration (languages share illustrations)"
                )
        if len(problems) == count:
            result.append(
                Language(
                    language,
                    entry["title"].strip(),
                    entry["summary"].strip(),
                    edition.get("title") or entry["title"].strip(),
                    edition.get("credit") or "",
                    scenes,
                )
            )
    return result


def check_book(book_dir, genres):
    """Return a Book or raise NotReady with every problem found."""
    root = Path(book_dir).resolve()
    problems = []
    try:
        project = json.loads((root / "project.json").read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise NotReady([f"project.json: cannot read: {error}"]) from error
    if not isinstance(project, dict):
        raise NotReady(["project.json: not an object"])
    if type(project.get("schema_version")) is not int or project["schema_version"] != 1:
        problems.append("project.json: unsupported schema_version (expected 1)")
    book_id = project.get("id")
    if not isinstance(book_id, str) or not BOOK_ID.match(book_id):
        problems.append(f"id: expected lowercase kebab-case, got {book_id!r}")
    elif book_id != root.name:
        problems.append(f"id: {book_id!r} does not match folder name {root.name!r}")
    if not _text(project.get("title")):
        problems.append("title: missing")
    problems += check_catalog_fields(project, genres)

    artifacts = project.get("artifacts")
    if not isinstance(artifacts, dict):
        artifacts = {}
        problems.append("artifacts: missing")

    cover = None
    if "cover" not in artifacts:
        problems.append("artifacts.cover: missing")
    else:
        try:
            cover = _image(book_path(root, artifacts["cover"]), "artifacts.cover", problems)
        except ValueError as error:
            problems.append(f"artifacts.cover: {error}")

    edition = {}
    scenes = []
    translations = []
    if "edition" not in artifacts:
        problems.append("artifacts.edition: missing (build an external-assets edition)")
    else:
        edition, folder = _read_edition(root, artifacts["edition"], "artifacts.edition", problems)
        if edition is None:
            edition = {}
        else:
            scenes = _scenes(edition, folder, problems)
            translations = _translations(root, project, scenes, problems)

    if problems:
        raise NotReady(problems)
    return Book(
        root=root,
        id=book_id,
        title=project["title"].strip(),
        genre=project["genre"],
        age=project["age"],
        language=project["language"],
        summary=project["summary"].strip(),
        cover=cover,
        edition_title=edition.get("title") or project["title"],
        credit=edition.get("credit") or "",
        scenes=scenes,
        translations=translations,
    )
