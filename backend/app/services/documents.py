from __future__ import annotations

import http.client
import ipaddress
import re
import socket
import ssl
import zipfile
from dataclasses import dataclass
from html.parser import HTMLParser
from io import BytesIO
from pathlib import PurePath
from urllib.parse import quote, urlsplit

import pymupdf as fitz
from docx import Document

MAX_UPLOAD_BYTES = 15 * 1024 * 1024
MAX_TEXT_CHARACTERS = 200_000
MAX_DOCUMENT_CHARACTERS = 500_000
MAX_DOCUMENT_PAGES = 250
MAX_DOCX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024
MAX_WEBPAGE_BYTES = 4 * 1024 * 1024
MAX_WEBPAGE_CHARACTERS = 200_000
PAGE_CHARACTER_LIMIT = 6_000
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}


class DocumentImportError(ValueError):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class PublicAddress:
    host: str
    port: int
    address: str
    scheme: str
    path: str


def _title(filename: str) -> str:
    safe_name = filename.replace("\\", "/").rsplit("/", 1)[-1].strip()
    return safe_name[:180] or "Reading material"


def _pages_from_text(text: str, *, paragraphs_per_page: int | None = None) -> list[dict[str, int | str]]:
    normalized = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not normalized:
        return [{"number": 1, "text": ""}]

    paragraphs = [paragraph.strip() for paragraph in re.split(r"\n\s*\n", normalized) if paragraph.strip()]
    if paragraphs_per_page:
        chunks = ["\n\n".join(paragraphs[index:index + paragraphs_per_page]) for index in range(0, len(paragraphs), paragraphs_per_page)]
    else:
        chunks: list[str] = []
        current = ""
        for paragraph in paragraphs:
            while len(paragraph) > PAGE_CHARACTER_LIMIT:
                boundary = paragraph.rfind(" ", 0, PAGE_CHARACTER_LIMIT)
                boundary = boundary if boundary > 0 else PAGE_CHARACTER_LIMIT
                part, paragraph = paragraph[:boundary].strip(), paragraph[boundary:].strip()
                if current:
                    chunks.append(current)
                    current = ""
                chunks.append(part)
            candidate = f"{current}\n\n{paragraph}" if current else paragraph
            if len(candidate) > PAGE_CHARACTER_LIMIT and current:
                chunks.append(current)
                current = paragraph
            else:
                current = candidate
        if current:
            chunks.append(current)

    if len(chunks) > MAX_DOCUMENT_PAGES:
        raise DocumentImportError("too_many_pages")
    if sum(map(len, chunks)) > MAX_DOCUMENT_CHARACTERS:
        raise DocumentImportError("document_too_large")
    return [{"number": index + 1, "text": page} for index, page in enumerate(chunks)]


def make_text_document(text: str, title: str = "Pasted text") -> dict[str, object]:
    if len(text) > MAX_TEXT_CHARACTERS:
        raise DocumentImportError("text_too_large")
    pages = _pages_from_text(text)
    if not any(str(page["text"]).strip() for page in pages):
        raise DocumentImportError("empty_document")
    return {"title": _title(title), "kind": "text", "pages": pages}


def parse_uploaded_document(filename: str, content: bytes) -> dict[str, object]:
    if len(content) > MAX_UPLOAD_BYTES:
        raise DocumentImportError("file_too_large")
    extension = PurePath(_title(filename)).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise DocumentImportError("unsupported_type")

    title = _title(filename)
    try:
        if extension == ".pdf":
            if b"%PDF-" not in content[:1024]:
                raise DocumentImportError("invalid_document")
            with fitz.open(stream=content, filetype="pdf") as pdf:
                if pdf.is_encrypted:
                    raise DocumentImportError("invalid_document")
                if pdf.page_count == 0:
                    raise DocumentImportError("invalid_document")
                if pdf.page_count > MAX_DOCUMENT_PAGES:
                    raise DocumentImportError("too_many_pages")
                pages = []
                total_characters = 0
                for index, pdf_page in enumerate(pdf):
                    page_text = pdf_page.get_text("text", sort=True)
                    total_characters += len(page_text)
                    if total_characters > MAX_DOCUMENT_CHARACTERS:
                        raise DocumentImportError("document_too_large")
                    pages.append({"number": index + 1, "text": page_text})
            has_extracted_text = any(str(page["text"]).strip() for page in pages)
            return {"title": title, "kind": "pdf", "pages": pages, "text_available": has_extracted_text}

        if extension == ".docx":
            if not zipfile.is_zipfile(BytesIO(content)):
                raise DocumentImportError("invalid_document")
            with zipfile.ZipFile(BytesIO(content)) as archive:
                if "word/document.xml" not in archive.namelist():
                    raise DocumentImportError("invalid_document")
                if sum(info.file_size for info in archive.infolist()) > MAX_DOCX_UNCOMPRESSED_BYTES:
                    raise DocumentImportError("document_too_large")
            document = Document(BytesIO(content))
            paragraphs = [paragraph for paragraph in document.paragraphs if paragraph.text.strip()]
            text = "\n\n".join(paragraph.text for paragraph in paragraphs)
            pages = _pages_from_text(text, paragraphs_per_page=20)
            if not any(str(page["text"]).strip() for page in pages):
                raise DocumentImportError("empty_document")
            for index, page in enumerate(pages):
                page_paragraphs = paragraphs[index * 20:(index + 1) * 20]
                page["paragraphs"] = [
                    {
                        "text": paragraph.text,
                        "style": paragraph.style.name,
                        "runs": [
                            {"text": run.text, "bold": run.bold, "italic": run.italic}
                            for run in paragraph.runs
                        ],
                    }
                    for paragraph in page_paragraphs
                ]
            return {"title": title, "kind": "docx", "pages": pages}

        text = content.decode("utf-8-sig")
        if "\x00" in text:
            raise DocumentImportError("invalid_document")
        pages = _pages_from_text(text)
        if not any(str(page["text"]).strip() for page in pages):
            raise DocumentImportError("empty_document")
        return {"title": title, "kind": "text", "pages": pages}
    except DocumentImportError:
        raise
    except (fitz.FileDataError, fitz.EmptyFileError, zipfile.BadZipFile, UnicodeDecodeError, ValueError, KeyError, RuntimeError, OSError):
        raise DocumentImportError("invalid_document") from None


def resolve_public_address(url: str) -> PublicAddress:
    try:
        parsed = urlsplit(url.strip())
        if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
            raise DocumentImportError("unsafe_url")
        if parsed.fragment:
            parsed = parsed._replace(fragment="")
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
        if port != (443 if parsed.scheme == "https" else 80):
            raise DocumentImportError("unsafe_url")
        host = parsed.hostname.rstrip(".").encode("idna").decode("ascii").lower()
        try:
            ipaddress.ip_address(host)
        except ValueError:
            pass
        else:
            raise DocumentImportError("unsafe_url")
        if host in {"localhost", "localhost.localdomain"} or host.endswith(".localhost") or host.endswith(".local"):
            raise DocumentImportError("unsafe_url")

        addresses = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        public_addresses = []
        for result in addresses:
            address = result[4][0].split("%", 1)[0]
            if not ipaddress.ip_address(address).is_global:
                raise DocumentImportError("unsafe_url")
            public_addresses.append(address)
        if not public_addresses:
            raise DocumentImportError("unavailable_url")

        path = quote(parsed.path or "/", safe="/%:@!$&'()*+,;=-._~")
        if parsed.query:
            path += "?" + quote(parsed.query, safe="=&?/:;+,%@-._~")
        return PublicAddress(host=host, port=port, address=public_addresses[0], scheme=parsed.scheme, path=path)
    except DocumentImportError:
        raise
    except (ValueError, UnicodeError, socket.gaierror, OSError):
        raise DocumentImportError("unavailable_url") from None


class _ReadableHTMLParser(HTMLParser):
    _ignored_tags = {"script", "style", "noscript", "svg", "nav", "footer", "header", "aside", "form"}
    _block_tags = {"address", "article", "blockquote", "br", "div", "h1", "h2", "h3", "h4", "li", "main", "p", "section", "tr"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.title_parts: list[str] = []
        self.in_title = False
        self.ignored_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in self._ignored_tags:
            self.ignored_depth += 1
            return
        if self.ignored_depth:
            return
        if tag == "title":
            self.in_title = True
        if tag in self._block_tags:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in self._ignored_tags and self.ignored_depth:
            self.ignored_depth -= 1
            return
        if self.ignored_depth:
            return
        if tag == "title":
            self.in_title = False
        if tag in self._block_tags:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data)
        if not self.ignored_depth:
            self.parts.append(data)


class _PinnedHTTPConnection(http.client.HTTPConnection):
    def __init__(self, host: str, port: int, address: str):
        super().__init__(host, port, timeout=8)
        self.address = address

    def connect(self) -> None:
        self.sock = socket.create_connection((self.address, self.port), self.timeout)


class _PinnedHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host: str, port: int, address: str):
        super().__init__(host, port, timeout=8, context=ssl.create_default_context())
        self.address = address

    def connect(self) -> None:
        raw_socket = socket.create_connection((self.address, self.port), self.timeout)
        self.sock = self._context.wrap_socket(raw_socket, server_hostname=self.host)


def fetch_public_webpage(url: str) -> dict[str, object]:
    address = resolve_public_address(url)
    connection_class = _PinnedHTTPSConnection if address.scheme == "https" else _PinnedHTTPConnection
    connection = connection_class(address.host, address.port, address.address)
    try:
        connection.request("GET", address.path, headers={
            "Accept": "text/html, text/plain;q=0.9",
            "Accept-Encoding": "identity",
            "Connection": "close",
            "User-Agent": "LingoReader/1.0",
        })
        response = connection.getresponse()
        if response.status in {301, 302, 303, 307, 308}:
            raise DocumentImportError("redirect_not_allowed")
        if response.status < 200 or response.status >= 300:
            raise DocumentImportError("unavailable_url")
        if response.length is not None and response.length > MAX_WEBPAGE_BYTES:
            raise DocumentImportError("webpage_too_large")
        if response.headers.get_content_type() not in {"text/html", "text/plain"}:
            raise DocumentImportError("unsupported_webpage")
        body = response.read(MAX_WEBPAGE_BYTES + 1)
        if len(body) > MAX_WEBPAGE_BYTES:
            raise DocumentImportError("webpage_too_large")
        charset = response.headers.get_content_charset() or "utf-8"
        try:
            content = body.decode(charset, errors="replace")
        except LookupError:
            content = body.decode("utf-8", errors="replace")
        title = address.host
        if response.headers.get_content_type() == "text/html":
            parser = _ReadableHTMLParser()
            parser.feed(content)
            title = " ".join("".join(parser.title_parts).split()) or title
            content = "\n\n".join(line.strip() for line in "".join(parser.parts).splitlines() if line.strip())
        if len(content) > MAX_WEBPAGE_CHARACTERS:
            content = content[:MAX_WEBPAGE_CHARACTERS]
        document = make_text_document(content, title)
        document["kind"] = "webpage"
        return document
    except DocumentImportError:
        raise
    except (OSError, http.client.HTTPException, ssl.SSLError, UnicodeError):
        raise DocumentImportError("unavailable_url") from None
    finally:
        connection.close()