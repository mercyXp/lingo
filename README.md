# Lingo

Lingo is a multilingual language-learning platform focused on learning from a learner's own reading material. The current increment redesigns Reading and adds local-first writing, speaking, vocabulary review, and progress experiences; activities and vocabulary are stored in the current browser only.

## Architecture

- `frontend/`: Next.js App Router, React, TypeScript, and Tailwind CSS. The UI language is controlled by the original language; the target language is kept as a separate learning setting. Browser `localStorage` backs prototype vocabulary and activity records.
- `backend/`: FastAPI REST API with bounded in-memory text, PDF, DOCX, and public-webpage extraction for the reading workflow.
- PostgreSQL, SQLAlchemy, and Alembic are planned for durable learner data, but are not configured in this foundation increment.

## Requirements

- Node.js 20.9 or newer and npm.
- Python 3.11 or newer for the API.
- No external AI, speech, translation, or database credentials are required for the current prototype. Reading speech recognition and pronunciation playback use optional browser-provided APIs; speaking prompt audio uses browser text-to-speech when available.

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

Browser speech recognition varies by browser, operating system, and target language; some browsers may send audio to their speech provider for processing. Microphone access requires explicit consent and a secure context (`https` or `localhost`). Recognition output is only used for approximate text matching and is not a pronunciation score.

Frontend checks (from `frontend/`):

```powershell
npm run lint
npm test
npm run build
```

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
4. **Reading assistance (current, partial):** browser speech recognition, consent, countdown, estimated word matching, sentence/passage modes, and browser text-to-speech for review words. AI feedback, translated flashcards, and passage-based comprehension remain future work.
5. **Other learning modules (partial):** curated writing prompts and self-review, solo speaking prompts, browser-local vocabulary with simple review intervals, and progress from learner-confirmed sessions. AI assessment, live conversation, and account-synced progress remain future work.
6. **Hardening (partial):** added truthful local-storage failure feedback, a visible keyboard-focus indicator, storage-failure regression coverage, and 390px/1440px responsive smoke checks. A full privacy/security review, accessibility audit, durable database storage, and automated browser end-to-end coverage remain outstanding.

## Current implementation status

- **Implemented:** responsive multilingual application shell, five interface dictionaries, reading text/file/URL import, in-memory PDF/DOCX/TXT/Markdown extraction, embedded PDF preview, page navigation, selectable extracted text, manual passage entry, 50–250-word session preparation, consent-based browser speech recognition with a 3–2–1–GO countdown, estimated transcript alignment/highlighting, sentence and whole-passage modes, browser-local activity records, user-added vocabulary cards, simple spaced review, curated writing/speaking prompts, and progress based on completed sessions. Failed browser-storage writes are surfaced instead of being reported as saved; storage failure text is translated, and keyboard focus is visible. The Reading page uses the requested blue-accent, two-column import layout and has no quick-actions section.
- **Partially implemented:** DOCX preview preserves paragraph order and basic paragraph/bold/italic formatting, but not exact Word pagination/layout; webpage extraction supports only public HTTP/HTTPS pages and blocks redirects; PDF text selection uses extracted text alongside the embedded original PDF. Scanned PDFs remain previewable but require manual text entry because OCR is not integrated.
- **Not implemented:** OCR for scanned PDFs, authentication, server-side learner/document storage, AI-generated reading explanations and translations, passage-based comprehension quizzes, automated writing corrections, live AI speaking, microphone capture in Speaking, automated browser end-to-end coverage, and a full accessibility/security audit. Reading review words are saved without fabricated translations; learners can complete their cards manually. Browser speech recognition support and language quality depend on the user's browser/provider; unmatched words are not pronunciation errors.

## Dependencies and integration risks

The frontend dependencies are declared in `frontend/package.json`; the backend's required PDF/DOCX parsers and multipart support are in `backend/requirements.txt`. Browser-local records are not account-isolated, synchronized, or backed up; PostgreSQL drivers/ORM/migrations, OCR, and AI/speech providers remain deferred. Webpage extraction pins DNS-resolved public IP addresses, permits only standard HTTP/HTTPS ports, and does not follow redirects; deployments should still enforce outbound network policy at the infrastructure layer.