import csv
import io
import re
from typing import List, Tuple
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup
from docx import Document
from pypdf import PdfReader

from app.core.security import validate_crawl_url


def extract_text_from_bytes(source_type: str, content: bytes) -> str:
    if source_type == "pdf":
        reader = PdfReader(io.BytesIO(content))
        pages = []
        for idx, page in enumerate(reader.pages):
            txt = (page.extract_text() or "").strip()
            if txt:
                pages.append(f"[Page {idx + 1}]\n{txt}")
        return "\n\n".join(pages)

    if source_type == "docx":
        doc = Document(io.BytesIO(content))
        parts = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text and c.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))
        return "\n\n".join(parts)

    if source_type == "csv":
        decoded = content.decode("utf-8", errors="replace")
        reader = csv.reader(io.StringIO(decoded))
        rows = list(reader)
        if not rows:
            return ""
        headers = rows[0]
        lines = []
        for row in rows[1:]:
            if not any(cell.strip() for cell in row):
                continue
            pairs = []
            for i, val in enumerate(row):
                key = headers[i].strip() if i < len(headers) and headers[i].strip() else f"Column {i + 1}"
                if val.strip():
                    pairs.append(f"{key}: {val.strip()}")
            if pairs:
                lines.append("; ".join(pairs))
        return "\n".join(lines)

    # txt / manual
    return content.decode("utf-8", errors="replace")


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 120) -> List[str]:
    normalized = re.sub(r"\r\n?", "\n", text or "")
    normalized = re.sub(r"\n{3,}", "\n\n", normalized).strip()
    if not normalized:
        return []

    paragraphs = [p.strip() for p in normalized.split("\n\n") if p.strip()]
    chunks: List[str] = []
    current = ""

    for para in paragraphs:
        if len(para) > chunk_size:
            if current:
                chunks.append(current.strip())
                current = ""
            # Split oversized paragraph by sentence/words
            sentences = re.split(r"(?<=[.!?])\s+", para)
            buf = ""
            for sent in sentences:
                if len(buf) + len(sent) + 1 <= chunk_size:
                    buf = f"{buf} {sent}".strip()
                else:
                    if buf:
                        chunks.append(buf)
                    if len(sent) > chunk_size:
                        for start in range(0, len(sent), chunk_size - overlap):
                            part = sent[start : start + chunk_size].strip()
                            if part:
                                chunks.append(part)
                        buf = ""
                    else:
                        buf = sent
            if buf:
                chunks.append(buf)
            continue

        candidate = f"{current}\n\n{para}".strip() if current else para
        if len(candidate) <= chunk_size:
            current = candidate
        else:
            if current:
                chunks.append(current.strip())
            tail = current[-overlap:] if overlap > 0 and len(current) > overlap else ""
            current = f"{tail}\n{para}".strip() if tail else para

    if current.strip():
        chunks.append(current.strip())

    return chunks


def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


async def crawl_website(url: str, max_pages: int = 5) -> List[Tuple[str, str, str]]:
    """Crawl target URL (and up to max_pages same-origin links) safely.

    Returns list of (page_url, page_title, extracted_text).
    """
    start_url = validate_crawl_url(url)
    origin = urlparse(start_url)
    visited: set[str] = set()
    queue: List[str] = [start_url]
    results: List[Tuple[str, str, str]] = []

    headers = {
        "User-Agent": "AetherBotCrawler/1.0 (+https://aetherbot.ai)",
        "Accept": "text/html,application/xhtml+xml",
    }

    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True, headers=headers) as client:
        while queue and len(results) < max_pages:
            current_url = queue.pop(0)
            if current_url in visited:
                continue
            visited.add(current_url)

            try:
                validate_crawl_url(current_url)
                resp = await client.get(current_url)
                if resp.status_code >= 400:
                    continue
                ctype = resp.headers.get("content-type", "")
                if "text/html" not in ctype and "text/plain" not in ctype:
                    continue
            except Exception:
                continue

            soup = BeautifulSoup(resp.text, "html.parser")
            for tag in soup(["script", "style", "noscript", "svg", "iframe", "nav", "footer"]):
                tag.decompose()

            title = (soup.title.string.strip() if soup.title and soup.title.string else current_url)[:250]
            text_lines = [line.strip() for line in soup.get_text(separator="\n").splitlines() if line.strip()]
            clean_text = "\n".join(text_lines)

            if clean_text:
                results.append((current_url, title, clean_text))

            if len(results) < max_pages:
                for a in soup.find_all("a", href=True):
                    href = a["href"].strip()
                    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
                        continue
                    absolute = urljoin(current_url, href).split("#")[0]
                    parsed = urlparse(absolute)
                    if (
                        parsed.scheme in {"http", "https"}
                        and parsed.netloc == origin.netloc
                        and absolute not in visited
                        and absolute not in queue
                    ):
                        queue.append(absolute)

    return results
