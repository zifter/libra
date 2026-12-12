"""Raster image probing without third-party dependencies."""

import struct

CONTENT_TYPES = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
SUFFIXES = {".jpg": "jpg", ".jpeg": "jpg", ".png": "png", ".webp": "webp"}


def image_format(data):
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def image_size(data):
    """Return (format, width, height) or raise ValueError."""
    kind = image_format(data)
    if kind == "png":
        width, height = struct.unpack(">II", data[16:24])
        return kind, width, height
    if kind == "jpg":
        index = 2
        while index + 9 < len(data):
            if data[index] != 0xFF:
                raise ValueError("corrupt JPEG")
            marker = data[index + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                index += 2
                continue
            length = struct.unpack(">H", data[index + 2 : index + 4])[0]
            if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
                height, width = struct.unpack(">HH", data[index + 5 : index + 9])
                return kind, width, height
            index += 2 + length
        raise ValueError("JPEG without frame header")
    if kind == "webp":
        chunk = data[12:16]
        if chunk == b"VP8X":
            width = 1 + int.from_bytes(data[24:27], "little")
            height = 1 + int.from_bytes(data[27:30], "little")
            return kind, width, height
        if chunk == b"VP8 ":
            width, height = struct.unpack("<HH", data[26:30])
            return kind, width & 0x3FFF, height & 0x3FFF
        if chunk == b"VP8L":
            bits = int.from_bytes(data[21:25], "little")
            return kind, (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
        raise ValueError("unsupported WebP variant")
    raise ValueError("not a JPEG, PNG or WebP image")
