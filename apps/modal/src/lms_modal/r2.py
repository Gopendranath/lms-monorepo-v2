"""R2 (Cloudflare S3-compatible) helpers for the Modal pipeline.

Lazily constructs a boto3 S3 client per worker. We do not share the client
across functions — each Modal function invocation gets its own process and
own credentials. The ``addressing_style=path`` setting matches the server's
``@lms/object`` config so the URL shapes line up.
"""

from __future__ import annotations

from functools import lru_cache

import boto3
from botocore.config import Config as BotoConfig

from .config import R2Config, load_r2_config

_CHUNK_SIZE = 8 * 1024 * 1024  # 8 MiB


@lru_cache(maxsize=1)
def get_config() -> R2Config:
    return load_r2_config()


@lru_cache(maxsize=1)
def get_client():
    cfg = get_config()
    return boto3.client(
        "s3",
        endpoint_url=cfg.s3_endpoint,
        aws_access_key_id=cfg.access_key_id,
        aws_secret_access_key=cfg.secret_access_key,
        region_name=cfg.region,
        config=BotoConfig(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            retries={"max_attempts": 5, "mode": "standard"},
            max_pool_connections=64,
        ),
    )


def download_to_file(key: str, dest_path: str) -> int:
    """Stream an R2 object to a local path. Returns bytes written."""
    client = get_client()
    obj = client.get_object(Bucket=get_config().bucket, Key=key)
    try:
        with open(dest_path, "wb") as f:
            return _stream(obj["Body"], f)
    finally:
        obj["Body"].close()


def _stream(body, file) -> int:
    total = 0
    while True:
        chunk = body.read(_CHUNK_SIZE)
        if not chunk:
            break
        file.write(chunk)
        total += len(chunk)
    return total


def upload_file(
    *,
    key: str,
    source_path: str,
    content_type: str,
    cache_control: str | None = None,
) -> str:
    """Upload a local file to R2. Returns the object key (the pipeline never
    publishes public URLs — the server's storage layer turns keys into CDN
    URLs on demand)."""
    extra: dict[str, object] = {"ContentType": content_type}
    if cache_control:
        extra["CacheControl"] = cache_control
    get_client().upload_file(
        Filename=source_path,
        Bucket=get_config().bucket,
        Key=key,
        ExtraArgs=extra,
    )
    return key.lstrip("/")
