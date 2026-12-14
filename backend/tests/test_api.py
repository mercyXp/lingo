import unittest

from fastapi.testclient import TestClient

from app.main import app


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


if __name__ == "__main__":
    unittest.main()