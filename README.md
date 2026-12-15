# Lingo

Lingo is a multilingual language-learning platform focused on learning from a learner's own reading material. The current increment redesigns Reading and adds local-first writing, speaking, vocabulary review, and progress experiences; activities and vocabulary are stored in the current browser only.

## Architecture

- `frontend/`: Next.js App Router, React, TypeScript, and Tailwind CSS. The UI language is controlled by the original language; the target language is kept as a separate learning setting. Browser `localStorage` backs prototype vocabulary and activity records.
- `backend/`: FastAPI REST API with bounded in-memory document extraction and a server-side Lingolix v4 pronunciation adapter. `app/services/provider_contracts.py` keeps provider-neutral interfaces and assessment data shapes.
- Proposed infrastructure: Supabase PostgreSQL/Auth/Storage, Vercel for Next.js, and Render for FastAPI. None are configured; learner activity remains browser-local.

## Proposed provider stack

| Capability | Proposed provider | Prepared interface | Current status |
| --- | --- | --- | --- |
| AI tutoring, writing feedback, explanations, translations, and quizzes | OpenAI | `LanguageTutor` | Not integrated; first integration target |
| Batch/live speech recognition | ElevenLabs Scribe | `SpeechRecognitionProvider` and `StreamingSpeechRecognitionProvider` | Not integrated |
| Pronunciation examples and tutor audio | ElevenLabs TTS | `SpeechSynthesisProvider` | Not integrated |
| Word- and syllable-level pronunciation assessment | Lingolix | `PronunciationAssessmentProvider` | Integrated through FastAPI; live API credentials and Russian learner recordings are still needed for provider validation |

The contract types normalize language codes, transcription timestamps, tutor requests, generated audio, and pronunciation findings without importing vendor SDKs. Lingolix v4 results preserve nested word/syllable verdicts, expected and detected IPA, millisecond timing, assessability, model version, and monthly quota headers. A missing score stays missing; recognition alignment is not a pronunciation score. The UI follows Lingolix `is_error`/`is_scored` flags instead of deriving error verdicts from a score threshold, and never shows scores when the response is unassessable.

### Integration order

1. **OpenAI:** add reading feedback, writing assessment, translations, vocabulary explanations, and passage-grounded quizzes behind `LanguageTutor`.
2. **ElevenLabs:** replace browser-dependent speech recognition with Scribe live transcription where appropriate, and add TTS behind the speech contracts. Keep vendor credentials on the server and validate Russian timestamp/alignment behavior.
3. **Lingolix (adapter integrated):** the FastAPI endpoint sends known-text audio to the v4 API, validates its response, and maps quota, subscription, rate-limit, audio-size, and service errors. Validate real Russian learner recordings before presenting scores as dependable. The API lists Russian support and word/syllable-level IPA and timing, but that is not proof of accuracy for every accent or proficiency level. Its documented request limit is 10 MiB and 60 seconds; the free tier includes 15 minutes per month. Lingolix assesses pronunciation and does not replace ElevenLabs speech recognition.
4. **Supabase:** add authentication, durable learner records, and private document storage; define data access and row-level security before moving records out of browser storage.
5. **Deployment:** deploy the Next.js frontend to Vercel and FastAPI to Render, then validate the complete demonstration flow and judge access.

`.env.example` lists reference names only and is not loaded automatically. Set `LINGOLIX_API_KEY` in the backend process/deployment environment; never put it in frontend variables, source control, or a `NEXT_PUBLIC_*` setting. Set `NEXT_PUBLIC_LINGO_API_URL` in `frontend/.env.local` if FastAPI is not at `http://localhost:8000`. OpenAI, ElevenLabs, Supabase, and cloud deployments are not integrated. Do not expose the assessment endpoint publicly until user authentication and production-grade rate limiting are added; CORS is not authentication.

## Requirements

- Node.js 20.9 or newer and npm.
- Python 3.11 or newer for the API.
- A Lingolix API key and active subscription are required for real pronunciation assessments. Without it, recording still works locally but the backend reports that assessment is not configured. Browser speech recognition and pronunciation playback remain optional browser APIs; speaking prompt audio uses browser text-to-speech when available.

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

The API exposes `GET /health`, `POST /reading/import/{text,file,url}`, and `POST /reading/pronunciation-assessment`. Set the secret in the same PowerShell session that starts FastAPI:

```powershell
$env:LINGOLIX_API_KEY = "lx_your_api_key_here"
python -m uvicorn app.main:app --reload --port 8000
```

Do not use a real key in committed files. If FastAPI is not at `http://localhost:8000`, set `NEXT_PUBLIC_LINGO_API_URL` in `frontend/.env.local`; set `LINGO_FRONTEND_ORIGINS` in the backend environment to a comma-separated list of allowed frontend origins when deploying.

Microphone capture requires explicit consent and a secure context (`https` or `localhost`). When the learner finishes, the browser sends the selected passage and recorded audio to the Lingo backend, which forwards it to Lingolix; raw audio and assessment responses are not persisted by Lingo. Recordings are capped locally at 58 seconds and 10 MiB (Lingolix's limits are 60 seconds and 10 MiB). Remaining monthly quota headers are shown when the provider returns them. Browser speech recognition is separate, varies by browser/OS/language, and may send audio to its own provider; its approximate transcript is not a pronunciation score. Lingolix scoring is only verified with mock responses until a real account and Russian recordings are tested.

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
4. **Reading assistance (partial):** browser audio capture with consent/countdown, estimated live transcript highlighting, sentence/passage modes, and an integrated server-side Lingolix v4 known-text assessment with word/syllable results. A real Lingolix account and Russian recording quality validation remain pending; OpenAI feedback, translated flashcards, and passage-based comprehension remain future work.
5. **Other learning modules (partial):** curated writing prompts and self-review, solo speaking prompts, browser-local vocabulary with simple review intervals, and progress from learner-confirmed sessions. AI assessment, live conversation, and account-synced progress remain future work.
6. **Hardening (partial):** added truthful local-storage failure feedback, a visible keyboard-focus indicator, storage-failure regression coverage, and 390px/1440px responsive smoke checks. A full privacy/security review, accessibility audit, durable database storage, and automated browser end-to-end coverage remain outstanding.
7. **Provider integration (partial):** Lingolix v4 pronunciation assessment is integrated behind the provider contract; OpenAI, ElevenLabs, and Supabase remain planned and unconnected.

## Current implementation status

- **Implemented:** responsive multilingual application shell, five interface dictionaries, reading text/file/URL import, in-memory PDF/DOCX/TXT/Markdown extraction, embedded PDF preview, page navigation, selectable extracted text, manual passage entry, 50–250-word session preparation, consent-based microphone recording, 3–2–1–GO countdown, estimated live browser transcript alignment, sentence/passage modes, and server-side Lingolix v4 scoring with word/syllable IPA and timestamps. The UI displays provider verdicts without inventing score thresholds and suppresses all scores for unassessable audio. Browser-local activity and vocabulary, simple spaced review, curated writing/speaking prompts, and progress from completed sessions remain. Failed browser-storage writes are surfaced; focus styling is visible. The Reading page uses the requested blue-accent, two-column import layout and has no quick-actions section.
- **Partially implemented:** DOCX preview preserves paragraph order and basic paragraph/bold/italic formatting, but not exact Word pagination/layout; webpage extraction supports only public HTTP/HTTPS pages and blocks redirects; PDF text selection uses extracted text alongside the embedded original PDF. Scanned PDFs remain previewable but require manual text entry because OCR is not integrated.
- **Not implemented:** OCR for scanned PDFs, authentication, server-side learner/document storage, OpenAI-generated reading explanations/translations/quizzes, automated writing corrections, ElevenLabs speech services, live AI speaking, microphone capture in Speaking, automated browser end-to-end coverage, and a full accessibility/security audit. Lingolix assessment has not been tested with a real key or Russian learner recordings; assessment results are not persisted. Reading review words are saved without fabricated translations; learners can complete their cards manually. Browser speech recognition remains browser-dependent and is separate from Lingolix pronunciation scoring.

## Dependencies and integration risks

The frontend dependencies are declared in `frontend/package.json`; backend HTTP, PDF/DOCX, and multipart dependencies are in `backend/requirements.txt`. Browser-local records are not account-isolated, synchronized, or backed up; PostgreSQL drivers/ORM/migrations, OCR, AI, and ElevenLabs adapters remain deferred. Lingolix Russian assessment still needs real-credential testing; API limits and scoring behavior are documented at [Lingolix API docs](https://lingolix.com/en/api-portal/docs) and [pricing](https://lingolix.com/en/pricing). The unauthenticated assessment proxy must not be deployed publicly without authentication and production-grade rate limiting. Webpage extraction pins DNS-resolved public IP addresses, permits only standard HTTP/HTTPS ports, and does not follow redirects; deployments should still enforce outbound network policy at the infrastructure layer.