# Lingo

Lingo is a multilingual language-learning platform focused on learning from a learner's own reading material. The current increment adds a working document-to-reading-preparation workflow; speech, AI feedback, and learner-data storage are not yet connected.

## Architecture

- `frontend/`: Next.js App Router, React, TypeScript, and Tailwind CSS. The UI language is controlled by the original language; the target language is kept as a separate learning setting.
- `backend/`: FastAPI REST API with bounded in-memory text, PDF, DOCX, and public-webpage extraction for the reading workflow.
- PostgreSQL, SQLAlchemy, and Alembic are planned for durable learner data, but are not configured in this foundation increment.

## Requirements

- Node.js 20.9 or newer and npm.
- Python 3.11 or newer for the API.
- No external AI, speech, translation, or database credentials are required for the current reading workflow.

The current environment was inspected before implementation: Node `v26.14.0`, npm `11.6.1`, and Python `3.15.2` are available. Python 3.15 is newer than the project's minimum and should be rechecked when native database/OCR dependencies are introduced.

## Run locally

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. On first launch, choose an original language and a different target language. The selection is stored in this browser; changing the original language updates interface copy immediately.

Backend, in a separate terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

The API exposes `GET /health` and `POST /reading/import/{text,file,url}`. Start it before using the Reading import tools. Set `NEXT_PUBLIC_LINGO_API_URL` in the frontend environment if the API is not at `http://localhost:8000`; set `LINGO_FRONTEND_ORIGINS` in the backend environment to a comma-separated list of allowed frontend origins when deploying.

Backend tests (from the repository root):

```powershell
cd backend
python -m pip install -r requirements-test.txt
python -m unittest discover -s tests -v
```

## Implementation roadmap

1. **Foundation (complete):** application shell and routing, UI language dictionaries, original/target language setup, responsive styles, API health endpoint.
2. **Core UI (complete):** dashboard, module overviews, responsive layouts, and honest empty states in the selected original language.
3. **Reading workflow (current, partial):** bounded text/file/public-webpage intake, PDF embed and extracted text navigation, readable DOCX text preview, manual/text selection, and 50–250-word session preparation.
4. **Reading assistance:** configurable speech/AI adapters, recording consent, transcription/alignment, feedback, vocabulary, and passage-based comprehension.
5. **Other learning modules:** writing assessment, speaking practice, vocabulary revision, and persisted progress.
6. **Hardening:** database migrations, privacy/security review, accessibility/responsive testing, and end-to-end coverage.

## Current implementation status

- **Implemented:** responsive multilingual application shell, all module overviews, local language preferences, five interface dictionaries, reading text/file/URL import, in-memory PDF/DOCX/TXT/Markdown extraction, embedded PDF preview, page navigation, selectable extracted text, manual passage entry, and 50–250-word session preparation.
- **Partially implemented:** DOCX preview preserves paragraph order and basic paragraph/bold/italic formatting, but not exact Word pagination/layout; webpage extraction supports only public HTTP/HTTPS pages and blocks redirects; PDF text selection uses extracted text alongside the embedded original PDF. Scanned PDFs remain previewable but require manual text entry because OCR is not integrated.
- **Not implemented:** OCR for scanned PDFs, authentication, durable learner/document storage, reading audio capture, speech recognition, AI feedback, vocabulary saving, comprehension quizzes, writing/speaking integrations, and progress tracking.

## Dependencies and integration risks

The frontend dependencies are declared in `frontend/package.json`; the backend's required PDF/DOCX parsers and multipart support are in `backend/requirements.txt`. PostgreSQL drivers/ORM/migrations, OCR, and AI/speech providers remain deferred. Webpage extraction pins DNS-resolved public IP addresses, permits only standard HTTP/HTTPS ports, and does not follow redirects; deployments should still enforce outbound network policy at the infrastructure layer.