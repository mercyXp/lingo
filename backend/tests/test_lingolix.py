import asyncio
import unittest

import httpx

from app.services.lingolix import (
    LINGOLIX_CHECK_URL,
    LINGOLIX_SUPPORTED_LANGUAGES,
    LingolixError,
    LingolixPronunciationAssessmentProvider,
    serialize_assessment,
)


def assessment_payload():
    return {
        "text": "Привет",
        "overall": 0.84,
        "accuracy": 0.81,
        "fluency": None,
        "completeness": 1,
        "speaking_rate": 2.8,
        "target_speaking_rate": 3,
        "model_version": "test-model",
        "assessable": True,
        "reason": None,
        "transcript": "Привет",
        "words": [
            {
                "text": "Привет",
                "accuracy": 0.81,
                "completeness": 1,
                "start_ms": 100,
                "end_ms": 900,
                "char_start": 0,
                "char_end": 6,
                "is_scored": True,
                "is_error": False,
                "hesitation_ms": None,
                "reading": None,
                "syllables": [
                    {
                        "text": "При",
                        "expected_ipa": "prʲi",
                        "detected_ipa": "prʲɪ",
                        "accuracy": 0.76,
                        "completeness": 1,
                        "duration_ms": 360,
                        "start_ms": 100,
                        "end_ms": 460,
                        "is_missing": False,
                        "is_extra": False,
                        "is_scored": True,
                        "reading": None,
                        "prosody": None,
                    }
                ],
            }
        ],
    }


class LingolixProviderTests(unittest.TestCase):
    def test_sends_v4_multipart_request_and_maps_nested_results(self):
        def respond(request):
            request_body = request.read()
            self.assertEqual(str(request.url), LINGOLIX_CHECK_URL)
            self.assertEqual(request.headers["Authorization"], "Bearer lx_test_secret")
            self.assertIn(b'name="speechdata"; filename="recording.webm"', request_body)
            self.assertIn(b'name="sentence"', request_body)
            self.assertIn(b"\r\n\r\n\xd0\x9f\xd1\x80\xd0\xb8\xd0\xb2\xd0\xb5\xd1\x82\r\n", request_body)
            self.assertIn(b'name="language_code"', request_body)
            return httpx.Response(
                200,
                json=assessment_payload(),
                headers={"X-Quota-Limit": "15", "X-Quota-Remaining": "14.5"},
            )

        provider = LingolixPronunciationAssessmentProvider(
            "lx_test_secret",
            transport=httpx.MockTransport(respond),
        )
        result = asyncio.run(
            provider.assess(
                b"webm audio",
                language_code="ru",
                reference_text="Привет",
                filename="recording.webm",
                content_type="audio/webm",
            )
        )

        normalized = serialize_assessment(result)
        self.assertEqual(normalized["overall"], 0.84)
        self.assertTrue(normalized["assessable"])
        word = normalized["words"][0]
        self.assertFalse(word["is_error"])
        self.assertEqual(word["syllables"][0]["expected_ipa"], "prʲi")
        self.assertEqual(word["syllables"][0]["start_ms"], 100)
        self.assertEqual(normalized["quota"], {"limit": "15", "remaining": "14.5"})
        self.assertIsNone(normalized["fluency"])

    def test_supports_the_documented_language_codes(self):
        self.assertEqual(len(LINGOLIX_SUPPORTED_LANGUAGES), 22)
        self.assertIn("ru", LINGOLIX_SUPPORTED_LANGUAGES)

    def test_maps_quota_and_rate_limit_errors_separately(self):
        for status_code, detail in [
            (402, "pronunciation_quota_exceeded"),
            (429, "pronunciation_rate_limited"),
        ]:
            with self.subTest(status_code=status_code):
                provider = LingolixPronunciationAssessmentProvider(
                    "lx_test_secret",
                    transport=httpx.MockTransport(
                        lambda request: httpx.Response(status_code, headers={"Retry-After": "12"})
                    ),
                )
                with self.assertRaises(LingolixError) as error:
                    asyncio.run(provider.assess(b"audio", language_code="en"))
                self.assertEqual(error.exception.status_code, status_code)
                self.assertEqual(error.exception.detail, detail)
                if status_code == 429:
                    self.assertEqual(error.exception.retry_after, "12")

    def test_preserves_experimental_tone_verdicts(self):
        payload = assessment_payload()
        payload["text"] = "好"
        word = payload["words"][0]
        word["text"] = "好"
        word["char_end"] = 1
        syllable = word["syllables"][0]
        syllable["text"] = "好"
        syllable["reading"] = "hǎo"
        syllable["prosody"] = {
            "kind": "tone",
            "expected": "3",
            "heard": "2",
            "score": 0.08,
            "is_error": True,
        }
        provider = LingolixPronunciationAssessmentProvider(
            "lx_test_secret",
            transport=httpx.MockTransport(lambda request: httpx.Response(200, json=payload)),
        )

        result = serialize_assessment(asyncio.run(provider.assess(b"audio", language_code="zh", reference_text="好")))

        prosody = result["words"][0]["syllables"][0]["prosody"]
        self.assertEqual(prosody["expected"], "3")
        self.assertEqual(prosody["heard"], "2")
        self.assertTrue(prosody["is_error"])

    def test_rejects_malformed_provider_results(self):
        provider = LingolixPronunciationAssessmentProvider(
            "lx_test_secret",
            transport=httpx.MockTransport(lambda request: httpx.Response(200, json={"overall": 1})),
        )

        with self.assertRaises(LingolixError) as error:
            asyncio.run(provider.assess(b"audio", language_code="en"))

        self.assertEqual(error.exception.status_code, 502)
        self.assertEqual(error.exception.detail, "pronunciation_invalid_provider_response")


if __name__ == "__main__":
    unittest.main()