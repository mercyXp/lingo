import os
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from starlette.responses import JSONResponse

from app.services.documents import MAX_UPLOAD_BYTES, DocumentImportError, fetch_public_webpage, make_text_document, parse_uploaded_document
from app.services.lingolix import (
    LINGOLIX_SUPPORTED_LANGUAGES,
    LingolixError,
    LingolixPronunciationAssessmentProvider,
    serialize_assessment,
)
from app.services.provider_contracts import PronunciationAssessmentProvider

MAX_PRONUNCIATION_AUDIO_BYTES = 10 * 1024 * 1024
PRONUNCIATION_AUDIO_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".webm": "audio/webm",
}

app = FastAPI(
    title="Lingo API",
    description="REST API for the Lingo language-learning platform.",
    version="0.1.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("LINGO_FRONTEND_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]


class ImportRequestSizeLimitMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return

        limits = {
            "/reading/import/file": MAX_UPLOAD_BYTES + 64 * 1024,
            "/reading/import/text": 800 * 1024,
            "/reading/import/url": 8 * 1024,
            "/reading/pronunciation-assessment": MAX_PRONUNCIATION_AUDIO_BYTES + 64 * 1024,
        }
        limit = limits.get(scope["path"])
        if limit is None:
            await self.app(scope, receive, send)
            return

        content_length = next((value for name, value in scope["headers"] if name.lower() == b"content-length"), None)
        if content_length:
            try:
                if int(content_length) > limit:
                    detail = "pronunciation_audio_too_large" if scope["path"] == "/reading/pronunciation-assessment" else "file_too_large"
                    await JSONResponse(status_code=413, content={"detail": detail})(scope, receive, send)
                    return
            except ValueError:
                await JSONResponse(status_code=400, content={"detail": "invalid_content_length"})(scope, receive, send)
                return

        body = bytearray()
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            if len(body) > limit:
                detail = "pronunciation_audio_too_large" if scope["path"] == "/reading/pronunciation-assessment" else "file_too_large"
                await JSONResponse(status_code=413, content={"detail": detail})(scope, receive, send)
                return
            more_body = message.get("more_body", False)

        replayed = False

        async def replay_body():
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, replay_body, send)


app.add_middleware(ImportRequestSizeLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    expose_headers=["Retry-After"],
)


class TextImportRequest(BaseModel):
    text: str = Field(max_length=200_000)
    title: str = Field(default="Pasted text", max_length=180)


class UrlImportRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)


class PronunciationProsodyResponse(BaseModel):
    kind: Literal["tone", "pitch"]
    expected: str
    heard: str
    score: float
    is_error: bool


class PronunciationSyllableResponse(BaseModel):
    text: str
    accuracy: float | None = None
    completeness: float | None = None
    expected_ipa: str | None = None
    detected_ipa: str | None = None
    start_ms: int | None = None
    end_ms: int | None = None
    duration_ms: int | None = None
    is_missing: bool | None = None
    is_extra: bool | None = None
    is_scored: bool | None = None
    is_error: bool | None = None
    reading: str | None = None
    prosody: PronunciationProsodyResponse | None = None


class PronunciationWordResponse(BaseModel):
    text: str
    accuracy: float | None = None
    completeness: float | None = None
    start_ms: int | None = None
    end_ms: int | None = None
    char_start: int | None = None
    char_end: int | None = None
    is_scored: bool | None = None
    is_error: bool | None = None
    hesitation_ms: int | None = None
    reading: str | None = None
    syllables: list[PronunciationSyllableResponse] = Field(default_factory=list)


class PronunciationQuotaResponse(BaseModel):
    limit: str | None = None
    remaining: str | None = None


class PronunciationAssessmentResponse(BaseModel):
    text: str
    overall: float
    accuracy: float
    fluency: float | None = None
    completeness: float
    speaking_rate: float
    target_speaking_rate: float | None = None
    model_version: str | None = None
    assessable: bool
    reason: str | None = None
    transcript: str | None = None
    quota: PronunciationQuotaResponse
    words: list[PronunciationWordResponse]


def _import_response(importer):
    try:
        return importer()
    except DocumentImportError as error:
        status_code = 413 if error.code in {"file_too_large", "text_too_large", "webpage_too_large", "document_too_large"} else 400
        raise HTTPException(status_code=status_code, detail=error.code) from error


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/reading/import/text", tags=["reading"])
def import_text(request: TextImportRequest) -> dict[str, object]:
    return _import_response(lambda: make_text_document(request.text, request.title))


@app.post("/reading/import/file", tags=["reading"])
def import_file(file: UploadFile = File(...)) -> dict[str, object]:
    content = file.file.read(15 * 1024 * 1024 + 1)
    return _import_response(lambda: parse_uploaded_document(file.filename or "", content))


@app.post("/reading/import/url", tags=["reading"])
def import_url(request: UrlImportRequest) -> dict[str, object]:
    return _import_response(lambda: fetch_public_webpage(request.url))


def get_pronunciation_provider() -> PronunciationAssessmentProvider:
    api_key = os.getenv("LINGOLIX_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="pronunciation_not_configured")
    return LingolixPronunciationAssessmentProvider(api_key)


@app.post(
    "/reading/pronunciation-assessment",
    tags=["reading"],
    response_model=PronunciationAssessmentResponse,
)
async def assess_reading_pronunciation(
    audio: UploadFile = File(...),
    sentence: str = Form(..., min_length=1, max_length=20_000),
    language_code: str = Form(..., min_length=2, max_length=2),
    provider: PronunciationAssessmentProvider = Depends(get_pronunciation_provider),
) -> dict[str, object]:
    language_code = language_code.lower()
    if language_code not in LINGOLIX_SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail="unsupported_pronunciation_language")
    reference_text = sentence.strip()
    if not reference_text:
        raise HTTPException(status_code=400, detail="pronunciation_reference_required")

    suffix = os.path.splitext(audio.filename or "")[1].lower()
    content_type = PRONUNCIATION_AUDIO_TYPES.get(suffix)
    if content_type is None:
        raise HTTPException(status_code=400, detail="pronunciation_invalid_audio")

    try:
        audio_bytes = await audio.read(MAX_PRONUNCIATION_AUDIO_BYTES + 1)
        if len(audio_bytes) > MAX_PRONUNCIATION_AUDIO_BYTES:
            raise HTTPException(status_code=413, detail="pronunciation_audio_too_large")
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="pronunciation_invalid_audio")
        assessment = await provider.assess(
            audio_bytes,
            language_code=language_code,
            reference_text=reference_text,
            filename=f"recording{suffix}",
            content_type=content_type,
        )
    except LingolixError as error:
        headers = {"Retry-After": error.retry_after} if error.retry_after else None
        raise HTTPException(status_code=error.status_code, detail=error.detail, headers=headers) from error
    finally:
        await audio.close()

    return serialize_assessment(assessment)