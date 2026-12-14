# Lingo

Lingo is a multilingual language-learning platform focused on learning from a learner's own reading material. The current increment builds on the foundation with a multilingual dashboard and dedicated overviews for each learning module; learning data and provider integrations are not yet connected.

## Architecture

- `frontend/`: Next.js App Router, React, TypeScript, and Tailwind CSS. The UI language is controlled by the original language; the target language is kept as a separate learning setting.
- `backend/`: FastAPI REST API. Domain services will be added behind provider-independent interfaces as reading, speech, and AI features are implemented.
- PostgreSQL, SQLAlchemy, and Alembic are planned for durable learner data, but are not configured in this foundation increment.

## Requirements

- Node.js 20.9 or newer and npm.
- Python 3.11 or newer for the API.
- No external AI, speech, translation, or database credentials are required for the current foundation.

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

The API currently exposes `GET /health` only. It does not yet store user data or perform AI, document, or speech operations.

## Implementation roadmap

1. **Foundation (complete):** application shell and routing, UI language dictionaries, original/target language setup, responsive styles, API health endpoint.
2. **Core UI (current):** dashboard, module overviews, responsive layouts, and honest empty states in the selected original language.
3. **Reading workflow:** secure file/text/URL intake, PDF/DOCX previews, page and passage selection, document parsing limits.
4. **Reading assistance:** configurable speech/AI adapters, recording consent, transcription/alignment, feedback, vocabulary, and passage-based comprehension.
5. **Other learning modules:** writing assessment, speaking practice, vocabulary revision, and persisted progress.
6. **Hardening:** database migrations, privacy/security review, accessibility/responsive testing, and end-to-end coverage.

## Current implementation status

- **Implemented:** responsive application shell and dashboard, dedicated Reading/Writing/Speaking/Vocabulary/Progress overviews, onboarding/settings for original and target language, local browser persistence for language settings, English/Russian/French/German/Spanish interface dictionaries, and API health check.
- **UI only:** module pages outline the intended workflows and show accurate empty/planned states; they do not process content, assess writing, record audio, or store learning activity.
- **Not implemented:** authentication, backend/database persistence, document import/preview, OCR, AI, speech recognition, pronunciation scoring, and external-service integrations.

## Dependencies and integration risks

The frontend dependencies are declared in `frontend/package.json`; the backend's initial dependencies are in `backend/requirements.txt`. PostgreSQL drivers/ORM/migrations and PDF/DOCX/OCR tooling are intentionally deferred until their workflows are implemented. AI and speech providers will require selected providers, API credentials stored only in backend environment variables, and documented setup before those features can be represented as operational. Website URL extraction will be restricted to publicly accessible pages and must include SSRF protections.