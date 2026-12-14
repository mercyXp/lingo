import os

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from starlette.responses import JSONResponse

from app.services.documents import MAX_UPLOAD_BYTES, DocumentImportError, fetch_public_webpage, make_text_document, parse_uploaded_document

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
        }
        limit = limits.get(scope["path"])
        if limit is None:
            await self.app(scope, receive, send)
            return

        content_length = next((value for name, value in scope["headers"] if name.lower() == b"content-length"), None)
        if content_length:
            try:
                if int(content_length) > limit:
                    await JSONResponse(status_code=413, content={"detail": "file_too_large"})(scope, receive, send)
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
                await JSONResponse(status_code=413, content={"detail": "file_too_large"})(scope, receive, send)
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
)


class TextImportRequest(BaseModel):
    text: str = Field(max_length=200_000)
    title: str = Field(default="Pasted text", max_length=180)


class UrlImportRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)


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