import hashlib
import ipaddress
import re
import socket
import time
from collections import defaultdict
from threading import Lock
from typing import Optional, Tuple
from urllib.parse import urlparse

import redis
from fastapi import HTTPException, status

from app.core.config import get_settings

_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions", re.IGNORECASE),
    re.compile(r"(reveal|show|print|output)\s+(your\s+)?(system\s+prompt|hidden\s+instructions)", re.IGNORECASE),
    re.compile(r"<\s*\|?\s*(im_start|im_end|system)\s*\|?\s*>", re.IGNORECASE),
    re.compile(r"jailbreak|developer\s+mode|DAN\s+mode", re.IGNORECASE),
    re.compile(r"bypass\s+(your\s+)?(safety|rules|guardrails)", re.IGNORECASE),
]

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".csv", ".txt"}


class RateLimiter:
    def __init__(self):
        self._redis_client: Optional[redis.Redis] = None
        self._redis_checked = False
        self._memory_buckets: dict[str, list[float]] = defaultdict(list)
        self._lock = Lock()

    def _get_redis(self) -> Optional[redis.Redis]:
        if self._redis_checked:
            return self._redis_client
        self._redis_checked = True
        try:
            client = redis.Redis.from_url(get_settings().REDIS_URL, socket_connect_timeout=1.0, socket_timeout=1.0)
            client.ping()
            self._redis_client = client
        except Exception:
            self._redis_client = None
        return self._redis_client

    def check(self, key: str, limit: int, window_seconds: int = 60) -> None:
        r = self._get_redis()
        if r is not None:
            try:
                pipe = r.pipeline()
                bucket = f"rl:{key}:{int(time.time() // window_seconds)}"
                pipe.incr(bucket, 1)
                pipe.expire(bucket, window_seconds + 2)
                count, _ = pipe.execute()
                if int(count) > limit:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="Rate limit exceeded. Please slow down and try again shortly.",
                    )
                return
            except HTTPException:
                raise
            except Exception:
                pass

        now = time.time()
        cutoff = now - window_seconds
        with self._lock:
            timestamps = [t for t in self._memory_buckets[key] if t > cutoff]
            if len(timestamps) >= limit:
                self._memory_buckets[key] = timestamps
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please slow down and try again shortly.",
                )
            timestamps.append(now)
            self._memory_buckets[key] = timestamps


rate_limiter = RateLimiter()


def hash_ip(ip: Optional[str]) -> Optional[str]:
    if not ip:
        return None
    secret = get_settings().SECRET_KEY
    return hashlib.sha256(f"{secret}:{ip}".encode("utf-8")).hexdigest()[:24]


def detect_prompt_injection(text: str) -> bool:
    for pattern in _INJECTION_PATTERNS:
        if pattern.search(text):
            return True
    return False


def sanitize_user_input(text: str, max_len: int = 4000) -> str:
    cleaned = "".join(ch for ch in text if ch == "\n" or ch == "\t" or ord(ch) >= 32)
    return cleaned.strip()[:max_len]


def validate_crawl_url(url: str) -> str:
    parsed = urlparse(url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only valid http/https URLs are supported.")

    hostname = parsed.hostname.lower()
    if hostname in {"localhost", "127.0.0.1", "0.0.0.0", "::1"} or hostname.endswith(".local"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Local or internal hostnames are blocked.")

    try:
        addr_infos = socket.getaddrinfo(hostname, None)
        for info in addr_infos:
            ip_str = info[4][0]
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Target URL resolves to a restricted private or internal IP address.",
                )
    except HTTPException:
        raise
    except socket.gaierror:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Could not resolve target hostname.")

    return url.strip()


def validate_upload_file(filename: str, content: bytes) -> Tuple[str, str]:
    settings = get_settings()
    if not filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Filename is required.")
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    lower = filename.lower()
    ext = ""
    for allowed in ALLOWED_EXTENSIONS:
        if lower.endswith(allowed):
            ext = allowed
            break
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Allowed formats: PDF, DOCX, CSV, TXT.",
        )

    if ext == ".pdf" and not content.lstrip().startswith(b"%PDF"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid PDF file header.")
    if ext == ".docx" and not content.startswith(b"PK"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid DOCX archive header.")
    if ext in {".csv", ".txt"}:
        try:
            content.decode("utf-8")
        except UnicodeDecodeError:
            try:
                content.decode("latin-1")
            except UnicodeDecodeError:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Text file encoding is unreadable.")

    source_type = ext.lstrip(".")
    mime_map = {
        "pdf": "application/pdf",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "csv": "text/csv",
        "txt": "text/plain",
    }
    return source_type, mime_map[source_type]
