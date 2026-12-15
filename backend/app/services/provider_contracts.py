from __future__ import annotations

from collections.abc import AsyncIterable, AsyncIterator, Mapping
from dataclasses import dataclass
from typing import Literal, Protocol

TutorTask = Literal[
    "reading_feedback",
    "writing_assessment",
    "translation",
    "vocabulary_explanation",
    "comprehension_quiz",
    "conversation",
]
AssessmentGranularity = Literal["phoneme", "syllable", "word", "sentence", "paragraph"]


@dataclass(frozen=True)
class TutorRequest:
    task: TutorTask
    original_language_code: str
    target_language_code: str
    context: Mapping[str, object]
    proficiency_level: str | None = None


@dataclass(frozen=True)
class TutorResponse:
    data: Mapping[str, object]


class LanguageTutor(Protocol):
    async def respond(self, request: TutorRequest) -> TutorResponse: ...


@dataclass(frozen=True)
class WordTimestamp:
    text: str
    start_seconds: float
    end_seconds: float
    confidence: float | None = None


@dataclass(frozen=True)
class Transcript:
    text: str
    language_code: str | None
    words: tuple[WordTimestamp, ...] = ()


@dataclass(frozen=True)
class TranscriptionUpdate:
    text: str
    words: tuple[WordTimestamp, ...] = ()
    is_final: bool = False


class SpeechRecognitionProvider(Protocol):
    async def transcribe(self, audio: bytes, *, language_code: str) -> Transcript: ...


class StreamingSpeechRecognitionProvider(Protocol):
    def transcribe_stream(
        self,
        audio_chunks: AsyncIterable[bytes],
        *,
        language_code: str,
    ) -> AsyncIterator[TranscriptionUpdate]: ...


@dataclass(frozen=True)
class SpeechOutput:
    audio: bytes
    media_type: str


class SpeechSynthesisProvider(Protocol):
    async def synthesize(
        self,
        text: str,
        *,
        language_code: str,
        voice_id: str | None = None,
    ) -> SpeechOutput: ...


@dataclass(frozen=True)
class PronunciationProsody:
    kind: Literal["tone", "pitch"]
    expected: str
    heard: str
    score: float
    is_error: bool


@dataclass(frozen=True)
class PronunciationFinding:
    granularity: AssessmentGranularity
    text: str
    score: float | None = None
    label: str | None = None
    expected: str | None = None
    detected: str | None = None
    start_ms: int | None = None
    end_ms: int | None = None
    duration_ms: int | None = None
    completeness: float | None = None
    is_error: bool | None = None
    is_scored: bool | None = None
    is_missing: bool | None = None
    is_extra: bool | None = None
    char_start: int | None = None
    char_end: int | None = None
    hesitation_ms: int | None = None
    reading: str | None = None
    prosody: PronunciationProsody | None = None
    children: tuple[PronunciationFinding, ...] = ()


@dataclass(frozen=True)
class PronunciationAssessment:
    overall_score: float | None
    findings: tuple[PronunciationFinding, ...] = ()
    assessable: bool | None = None
    model_version: str | None = None
    text: str | None = None
    accuracy: float | None = None
    fluency: float | None = None
    completeness: float | None = None
    speaking_rate: float | None = None
    target_speaking_rate: float | None = None
    reason: str | None = None
    transcript: str | None = None
    quota_limit: str | None = None
    quota_remaining: str | None = None


class PronunciationAssessmentProvider(Protocol):
    async def assess(
        self,
        audio: bytes,
        *,
        language_code: str,
        reference_text: str | None = None,
        filename: str = "recording.webm",
        content_type: str = "audio/webm",
    ) -> PronunciationAssessment: ...