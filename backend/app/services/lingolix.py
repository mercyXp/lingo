from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import replace

import httpx

from app.services.provider_contracts import (
    PronunciationAssessment,
    PronunciationFinding,
    PronunciationProsody,
)

LINGOLIX_CHECK_URL = "https://api.lingolix.com/api/pronunciation/v4/check"
LINGOLIX_SUPPORTED_LANGUAGES = frozenset(
    {
        "ja", "en", "de", "fr", "es", "hu", "bg", "cs", "el", "fi", "it",
        "ko", "nl", "pl", "pt", "sv", "uk", "da", "nb", "ru", "tr", "zh",
    }
)


class LingolixError(Exception):
    def __init__(self, status_code: int, detail: str, retry_after: str | None = None):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
        self.retry_after = retry_after


def _mapping(value: object, field: str) -> Mapping[str, object]:
    if not isinstance(value, Mapping):
        raise ValueError(f"Invalid Lingolix response field: {field}")
    return value


def _text(value: object, field: str, *, optional: bool = False) -> str | None:
    if value is None and optional:
        return None
    if not isinstance(value, str):
        raise ValueError(f"Invalid Lingolix response field: {field}")
    return value


def _number(value: object, field: str, *, optional: bool = False, bounded: bool = False) -> float | None:
    if value is None and optional:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"Invalid Lingolix response field: {field}")
    number = float(value)
    if bounded and not 0 <= number <= 1:
        raise ValueError(f"Invalid Lingolix response field: {field}")
    return number


def _integer(value: object, field: str, *, optional: bool = True) -> int | None:
    if value is None and optional:
        return None
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"Invalid Lingolix response field: {field}")
    return value


def _boolean(value: object, field: str, *, optional: bool = True) -> bool | None:
    if value is None and optional:
        return None
    if not isinstance(value, bool):
        raise ValueError(f"Invalid Lingolix response field: {field}")
    return value


def _prosody(value: object) -> PronunciationProsody | None:
    if value is None:
        return None
    data = _mapping(value, "prosody")
    kind = _text(data.get("kind"), "prosody.kind")
    if kind not in {"tone", "pitch"}:
        raise ValueError("Invalid Lingolix response field: prosody.kind")
    return PronunciationProsody(
        kind=kind,
        expected=_text(data.get("expected"), "prosody.expected"),
        heard=_text(data.get("heard"), "prosody.heard"),
        score=_number(data.get("score"), "prosody.score", bounded=True),
        is_error=_boolean(data.get("is_error"), "prosody.is_error", optional=False),
    )


def _finding(data: object, granularity: str) -> PronunciationFinding:
    result = _mapping(data, granularity)
    children: tuple[PronunciationFinding, ...] = ()
    if granularity == "word":
        syllables = result.get("syllables", [])
        if not isinstance(syllables, list):
            raise ValueError("Invalid Lingolix response field: syllables")
        children = tuple(_finding(item, "syllable") for item in syllables)

    return PronunciationFinding(
        granularity=granularity,
        text=_text(result.get("text"), f"{granularity}.text"),
        score=_number(result.get("accuracy"), f"{granularity}.accuracy", optional=True, bounded=True),
        expected=_text(result.get("expected_ipa"), "expected_ipa", optional=True),
        detected=_text(result.get("detected_ipa"), "detected_ipa", optional=True),
        start_ms=_integer(result.get("start_ms"), "start_ms"),
        end_ms=_integer(result.get("end_ms"), "end_ms"),
        duration_ms=_integer(result.get("duration_ms"), "duration_ms"),
        completeness=_number(result.get("completeness"), "completeness", optional=True, bounded=True),
        is_error=_boolean(result.get("is_error"), "is_error"),
        is_scored=_boolean(result.get("is_scored"), "is_scored"),
        is_missing=_boolean(result.get("is_missing"), "is_missing"),
        is_extra=_boolean(result.get("is_extra"), "is_extra"),
        char_start=_integer(result.get("char_start"), "char_start"),
        char_end=_integer(result.get("char_end"), "char_end"),
        hesitation_ms=_integer(result.get("hesitation_ms"), "hesitation_ms"),
        reading=_text(result.get("reading"), "reading", optional=True),
        prosody=_prosody(result.get("prosody")),
        children=children,
    )


def _parse_assessment(payload: object) -> PronunciationAssessment:
    data = _mapping(payload, "response")
    raw_words = data.get("words")
    if not isinstance(raw_words, list):
        raise ValueError("Invalid Lingolix response field: words")
    assessable = _boolean(data.get("assessable"), "assessable", optional=False)
    raw_reason = data.get("reason")
    reason = _text(raw_reason, "reason", optional=True)
    model_version = _text(data.get("model_version"), "model_version", optional=True)
    transcript = _text(data.get("transcript"), "transcript", optional=True)

    return PronunciationAssessment(
        overall_score=_number(data.get("overall"), "overall", bounded=True),
        findings=tuple(_finding(word, "word") for word in raw_words),
        assessable=assessable,
        model_version=model_version,
        text=_text(data.get("text"), "text"),
        accuracy=_number(data.get("accuracy"), "accuracy", bounded=True),
        fluency=_number(data.get("fluency"), "fluency", optional=True, bounded=True),
        completeness=_number(data.get("completeness"), "completeness", bounded=True),
        speaking_rate=_number(data.get("speaking_rate"), "speaking_rate"),
        target_speaking_rate=_number(data.get("target_speaking_rate"), "target_speaking_rate", optional=True),
        reason=reason,
        transcript=transcript,
    )


def _serialize_finding(finding: PronunciationFinding) -> dict[str, object]:
    result: dict[str, object] = {
        "text": finding.text,
        "accuracy": finding.score,
        "completeness": finding.completeness,
        "start_ms": finding.start_ms,
        "end_ms": finding.end_ms,
        "is_scored": finding.is_scored,
        "is_error": finding.is_error,
    }
    if finding.granularity == "word":
        result.update(
            {
                "char_start": finding.char_start,
                "char_end": finding.char_end,
                "hesitation_ms": finding.hesitation_ms,
                "reading": finding.reading,
                "syllables": [_serialize_finding(child) for child in finding.children],
            }
        )
    else:
        result.update(
            {
                "expected_ipa": finding.expected,
                "detected_ipa": finding.detected,
                "duration_ms": finding.duration_ms,
                "is_missing": finding.is_missing,
                "is_extra": finding.is_extra,
                "reading": finding.reading,
                "prosody": (
                    {
                        "kind": finding.prosody.kind,
                        "expected": finding.prosody.expected,
                        "heard": finding.prosody.heard,
                        "score": finding.prosody.score,
                        "is_error": finding.prosody.is_error,
                    }
                    if finding.prosody
                    else None
                ),
            }
        )
    return result


def serialize_assessment(assessment: PronunciationAssessment) -> dict[str, object]:
    return {
        "text": assessment.text,
        "overall": assessment.overall_score,
        "accuracy": assessment.accuracy,
        "fluency": assessment.fluency,
        "completeness": assessment.completeness,
        "speaking_rate": assessment.speaking_rate,
        "target_speaking_rate": assessment.target_speaking_rate,
        "model_version": assessment.model_version,
        "assessable": assessment.assessable,
        "reason": assessment.reason,
        "transcript": assessment.transcript,
        "quota": {
            "limit": assessment.quota_limit,
            "remaining": assessment.quota_remaining,
        },
        "words": [_serialize_finding(word) for word in assessment.findings],
    }


class LingolixPronunciationAssessmentProvider:
    def __init__(self, api_key: str, *, transport: httpx.AsyncBaseTransport | None = None):
        self._api_key = api_key
        self._transport = transport

    async def assess(
        self,
        audio: bytes,
        *,
        language_code: str,
        reference_text: str | None = None,
        filename: str = "recording.webm",
        content_type: str = "audio/webm",
    ) -> PronunciationAssessment:
        if language_code not in LINGOLIX_SUPPORTED_LANGUAGES:
            raise ValueError("Unsupported pronunciation assessment language")
        if not audio:
            raise ValueError("Audio is empty")

        data = {"language_code": language_code}
        if reference_text is not None:
            data["sentence"] = reference_text
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(90.0, connect=10.0),
                transport=self._transport,
            ) as client:
                response = await client.post(
                    LINGOLIX_CHECK_URL,
                    headers={"Authorization": f"Bearer {self._api_key}"},
                    data=data,
                    files={"speechdata": (filename, audio, content_type)},
                )
        except httpx.HTTPError as error:
            raise LingolixError(503, "pronunciation_service_unavailable") from error

        if response.is_error:
            status, detail = {
                400: (400, "pronunciation_invalid_audio"),
                401: (503, "pronunciation_provider_auth_error"),
                402: (402, "pronunciation_quota_exceeded"),
                403: (403, "pronunciation_subscription_required"),
                413: (413, "pronunciation_audio_too_large"),
                429: (429, "pronunciation_rate_limited"),
                503: (503, "pronunciation_service_unavailable"),
            }.get(response.status_code, (502, "pronunciation_provider_error"))
            raise LingolixError(status, detail, response.headers.get("Retry-After"))

        try:
            assessment = _parse_assessment(response.json())
        except (ValueError, TypeError) as error:
            raise LingolixError(502, "pronunciation_invalid_provider_response") from error
        return replace(
            assessment,
            quota_limit=response.headers.get("X-Quota-Limit"),
            quota_remaining=response.headers.get("X-Quota-Remaining"),
        )