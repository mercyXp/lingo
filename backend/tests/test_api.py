import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app, get_pronunciation_provider
from app.services.lingolix import LingolixError
from app.services.provider_contracts import PronunciationAssessment, PronunciationFinding


class FakePronunciationProvider:
    async def assess(self, audio, *, language_code, reference_text=None, filename="recording.webm", content_type="audio/webm"):
        return PronunciationAssessment(
            overall_score=0.88,
            findings=(
                PronunciationFinding(
                    "word",
                    "Привет",
                    score=0.9,
                    is_error=False,
                    is_scored=True,
                    char_start=0,
                    char_end=6,
                    children=(
                        PronunciationFinding(
                            "syllable",
                            "При",
                            score=0.86,
                            expected="prʲi",
                            detected="prʲɪ",
                            start_ms=100,
                            end_ms=400,
                            is_scored=True,
                        ),
                    ),
                ),
            ),
            assessable=True,
            model_version="test-model",
            text="Привет",
            accuracy=0.9,
            fluency=0.8,
            completeness=1,
            speaking_rate=3.1,
            target_speaking_rate=3,
            transcript="Привет",
            quota_limit="15",
            quota_remaining="14",
        )


class FailingPronunciationProvider:
    def __init__(self, status_code, detail, retry_after=None):
        self.error = LingolixError(status_code, detail, retry_after)

    async def assess(self, audio, *, language_code, reference_text=None, filename="recording.webm", content_type="audio/webm"):
        raise self.error


class ReadingImportApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()

    def test_health_endpoint_remains_available(self):
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_text_import_endpoint_returns_preview_pages(self):
        response = self.client.post("/reading/import/text", json={"text": "A short paragraph.\n\nAnother paragraph."})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["kind"], "text")
        self.assertEqual(response.json()["pages"][0]["number"], 1)

    def test_file_import_endpoint_rejects_unsupported_types(self):
        response = self.client.post(
            "/reading/import/file",
            files={"file": ("program.exe", b"not an allowed document", "application/octet-stream")},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], "unsupported_type")

    def test_file_import_endpoint_returns_preview_for_text_files(self):
        response = self.client.post(
            "/reading/import/file",
            files={"file": ("story.txt", "A readable story.".encode("utf-8"), "text/plain")},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["pages"][0]["text"], "A readable story.")

    def test_url_import_endpoint_rejects_private_hosts(self):
        response = self.client.post("/reading/import/url", json={"url": "http://127.0.0.1/private"})

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"], "unsafe_url")

    def test_oversized_import_is_rejected_with_cors_headers(self):
        body = b'{"text":"' + b"x" * (800 * 1024) + b'"}'
        response = self.client.post(
            "/reading/import/text",
            content=body,
            headers={"Content-Type": "application/json", "Origin": "http://localhost:3000"},
        )

        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.headers["access-control-allow-origin"], "http://localhost:3000")

    def test_pronunciation_route_returns_provider_scores_and_syllables(self):
        app.dependency_overrides[get_pronunciation_provider] = lambda: FakePronunciationProvider()
        try:
            response = self.client.post(
                "/reading/pronunciation-assessment",
                data={"sentence": "Привет", "language_code": "ru"},
                files={"audio": ("voice.webm", b"recorded audio", "audio/webm")},
            )
        finally:
            app.dependency_overrides.pop(get_pronunciation_provider, None)

        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["overall"], 0.88)
        self.assertTrue(result["assessable"])
        self.assertFalse(result["words"][0]["is_error"])
        self.assertEqual(result["words"][0]["syllables"][0]["expected_ipa"], "prʲi")
        self.assertEqual(result["quota"], {"limit": "15", "remaining": "14"})

    def test_pronunciation_route_rejects_unsupported_language_and_audio_type(self):
        app.dependency_overrides[get_pronunciation_provider] = lambda: FakePronunciationProvider()
        try:
            unsupported_language = self.client.post(
                "/reading/pronunciation-assessment",
                data={"sentence": "Hello", "language_code": "xx"},
                files={"audio": ("voice.webm", b"recorded audio", "audio/webm")},
            )
            unsupported_type = self.client.post(
                "/reading/pronunciation-assessment",
                data={"sentence": "Hello", "language_code": "en"},
                files={"audio": ("voice.exe", b"not audio", "application/octet-stream")},
            )
        finally:
            app.dependency_overrides.pop(get_pronunciation_provider, None)

        self.assertEqual(unsupported_language.status_code, 400)
        self.assertEqual(unsupported_language.json()["detail"], "unsupported_pronunciation_language")
        self.assertEqual(unsupported_type.status_code, 400)
        self.assertEqual(unsupported_type.json()["detail"], "pronunciation_invalid_audio")

    def test_pronunciation_route_rejects_audio_above_ten_mib(self):
        app.dependency_overrides[get_pronunciation_provider] = lambda: FakePronunciationProvider()
        try:
            response = self.client.post(
                "/reading/pronunciation-assessment",
                data={"sentence": "Hello", "language_code": "en"},
                files={"audio": ("voice.webm", b"x" * (10 * 1024 * 1024 + 1), "audio/webm")},
            )
        finally:
            app.dependency_overrides.pop(get_pronunciation_provider, None)

        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.json()["detail"], "pronunciation_audio_too_large")

    def test_pronunciation_route_preserves_quota_and_rate_limit_statuses(self):
        results = []
        try:
            for status_code, detail, retry_after in [
                (402, "pronunciation_quota_exceeded", None),
                (429, "pronunciation_rate_limited", "12"),
            ]:
                app.dependency_overrides[get_pronunciation_provider] = lambda code=status_code, message=detail, retry=retry_after: FailingPronunciationProvider(code, message, retry)
                results.append(
                    self.client.post(
                        "/reading/pronunciation-assessment",
                        data={"sentence": "Hello", "language_code": "en"},
                        files={"audio": ("voice.webm", b"recorded audio", "audio/webm")},
                        headers={"Origin": "http://localhost:3000"},
                    )
                )
        finally:
            app.dependency_overrides.pop(get_pronunciation_provider, None)

        self.assertEqual(results[0].status_code, 402)
        self.assertEqual(results[0].json()["detail"], "pronunciation_quota_exceeded")
        self.assertEqual(results[1].status_code, 429)
        self.assertEqual(results[1].json()["detail"], "pronunciation_rate_limited")
        self.assertEqual(results[1].headers["retry-after"], "12")
        self.assertIn("Retry-After", results[1].headers["access-control-expose-headers"])

    def test_pronunciation_route_reports_missing_server_key(self):
        with patch.dict("os.environ", {"LINGOLIX_API_KEY": ""}):
            response = self.client.post(
                "/reading/pronunciation-assessment",
                data={"sentence": "Hello", "language_code": "en"},
                files={"audio": ("voice.webm", b"recorded audio", "audio/webm")},
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"], "pronunciation_not_configured")

    def test_pronunciation_openapi_documents_nested_v4_result(self):
        operation = self.client.get("/openapi.json").json()["paths"]["/reading/pronunciation-assessment"]["post"]

        self.assertEqual(operation["requestBody"]["content"]["multipart/form-data"]["schema"]["$ref"], "#/components/schemas/Body_assess_reading_pronunciation_reading_pronunciation_assessment_post")
        response_schema = operation["responses"]["200"]["content"]["application/json"]["schema"]
        self.assertEqual(response_schema["$ref"], "#/components/schemas/PronunciationAssessmentResponse")


if __name__ == "__main__":
    unittest.main()