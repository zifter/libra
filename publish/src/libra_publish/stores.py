"""Object stores: Cloudflare R2 over the S3 API, and a local directory."""

import hashlib
import json
import os
from pathlib import Path, PurePosixPath

ENV_ENDPOINT = "LIBRA_R2_ENDPOINT"
ENV_KEY_ID = "LIBRA_R2_ACCESS_KEY_ID"
ENV_SECRET = "LIBRA_R2_SECRET_ACCESS_KEY"
META_DIR = ".libra-meta"


class StoreError(Exception):
    pass


class DirStore:
    """A bucket laid out on disk; metadata lives beside it in .libra-meta/."""

    def __init__(self, root):
        self.root = Path(root)
        self.name = self.root.name

    def _path(self, key):
        parts = PurePosixPath(key).parts
        if not parts or ".." in parts or key.startswith("/") or parts[0] == META_DIR:
            raise StoreError(f"invalid key {key!r}")
        return self.root.joinpath(*parts)

    def exists(self, key):
        return self._path(key).is_file()

    def get(self, key):
        path = self._path(key)
        return path.read_bytes() if path.is_file() else None

    def metadata(self, key):
        path = self.root / META_DIR / f"{key}.json"
        return json.loads(path.read_text()) if path.is_file() else None

    def put(self, obj):
        path = self._path(obj.key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(obj.body)
        meta = self.root / META_DIR / f"{obj.key}.json"
        meta.parent.mkdir(parents=True, exist_ok=True)
        meta.write_text(
            json.dumps({"content_type": obj.content_type, "cache_control": obj.cache_control})
        )

    def delete(self, keys):
        """Delete objects; keys that do not exist are ignored."""
        for key in keys:
            path = self._path(key)
            if path.is_file():
                path.unlink()
            meta = self.root / META_DIR / f"{key}.json"
            if meta.is_file():
                meta.unlink()
            for folder in (path.parent, meta.parent):
                while folder not in (self.root, self.root / META_DIR) and folder.is_dir():
                    if any(folder.iterdir()):
                        break
                    folder.rmdir()
                    folder = folder.parent

    def list(self, prefix):
        """Yield (key, etag) for every object under prefix."""
        if not self.root.is_dir():
            return
        for path in sorted(self.root.rglob("*")):
            relative = path.relative_to(self.root)
            if not path.is_file() or relative.parts[0] == META_DIR:
                continue
            key = relative.as_posix()
            if key.startswith(prefix):
                yield key, hashlib.md5(path.read_bytes()).hexdigest()


class R2Store:
    def __init__(self, bucket, client):
        self.name = bucket
        self.bucket = bucket
        self.client = client

    @classmethod
    def from_env(cls, bucket, environ=None):
        environ = os.environ if environ is None else environ
        missing = [name for name in (ENV_ENDPOINT, ENV_KEY_ID, ENV_SECRET) if not environ.get(name)]
        if missing:
            raise StoreError("missing environment variables: " + ", ".join(missing))
        import boto3
        from botocore.config import Config

        client = boto3.client(
            "s3",
            endpoint_url=environ[ENV_ENDPOINT],
            aws_access_key_id=environ[ENV_KEY_ID],
            aws_secret_access_key=environ[ENV_SECRET],
            region_name="auto",
            config=Config(retries={"max_attempts": 5, "mode": "standard"}),
        )
        return cls(bucket, client)

    def _missing(self, error):
        return error.response.get("Error", {}).get("Code") in ("404", "NoSuchKey", "NotFound")

    def exists(self, key):
        from botocore.exceptions import ClientError

        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
            return True
        except ClientError as error:
            if self._missing(error):
                return False
            raise

    def get(self, key):
        from botocore.exceptions import ClientError

        try:
            return self.client.get_object(Bucket=self.bucket, Key=key)["Body"].read()
        except ClientError as error:
            if self._missing(error):
                return None
            raise

    def put(self, obj):
        self.client.put_object(
            Bucket=self.bucket,
            Key=obj.key,
            Body=obj.body,
            ContentType=obj.content_type,
            CacheControl=obj.cache_control,
            ContentMD5=_content_md5(obj.body),
        )

    def delete(self, keys):
        """Delete objects in batches; keys that do not exist are ignored by R2."""
        keys = list(keys)
        for start in range(0, len(keys), 1000):
            batch = keys[start : start + 1000]
            response = self.client.delete_objects(
                Bucket=self.bucket,
                Delete={"Objects": [{"Key": key} for key in batch], "Quiet": True},
            )
            errors = response.get("Errors", [])
            if errors:
                failed = ", ".join(f"{e.get('Key')} ({e.get('Code')})" for e in errors)
                raise StoreError(f"could not delete from {self.name}: {failed}")

    def list(self, prefix):
        paginator = self.client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=self.bucket, Prefix=prefix):
            for item in page.get("Contents", []):
                yield item["Key"], item["ETag"].strip('"')


def _content_md5(body):
    import base64

    return base64.b64encode(hashlib.md5(body).digest()).decode()
