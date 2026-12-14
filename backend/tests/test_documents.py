import io
import unittest
import zipfile
from unittest.mock import Mock, patch

import pymupdf as fitz
from docx import Document

from app.services.documents import (
    DocumentImportError,
    make_text_document,
    parse_uploaded_document,
    resolve_public_address,
)


class DocumentImportTests(unittest.TestCase):
    def test_text_import_preserves_paragraphs(self):
        document = make_text_document("First paragraph.\n\nSecond paragraph.", "../reading.txt")

        self.assertEqual(document["title"], "reading.txt")
        self.assertEqual(document["pages"][0]["text"], "First paragraph.\n\nSecond paragraph.")

    def test_large_text_is_split_into_navigable_pages(self):
        document = make_text_document("word " * 1_400)

        self.assertEqual(len(document["pages"]), 2)
        self.assertEqual([page["number"] for page in document["pages"]], [1, 2])

    def test_text_import_rejects_empty_and_overlong_content(self):
        with self.assertRaisesRegex(DocumentImportError, "empty_document"):
            make_text_document("  ")
        with self.assertRaisesRegex(DocumentImportError, "text_too_large"):
            make_text_document("x" * 200_001)

    def test_plain_text_upload_accepts_utf8_and_rejects_other_extensions(self):
        imported = parse_uploaded_document("notes.md", "Привет\n\nМир".encode("utf-8"))

        self.assertEqual(imported["kind"], "text")
        self.assertIn("Привет", imported["pages"][0]["text"])
        with self.assertRaisesRegex(DocumentImportError, "unsupported_type"):
            parse_uploaded_document("notes.exe", b"not executable")

    def test_docx_import_keeps_paragraph_order(self):
        buffer = io.BytesIO()
        document = Document()
        document.add_paragraph("First paragraph")
        styled = document.add_paragraph()
        run = styled.add_run("Second paragraph")
        run.bold = True
        document.save(buffer)

        imported = parse_uploaded_document("lesson.docx", buffer.getvalue())

        self.assertEqual(imported["pages"][0]["text"], "First paragraph\n\nSecond paragraph")
        self.assertTrue(imported["pages"][0]["paragraphs"][1]["runs"][0]["bold"])

    def test_docx_rejects_a_non_word_zip(self):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr("not-a-document.xml", "<xml />")

        with self.assertRaisesRegex(DocumentImportError, "invalid_document"):
            parse_uploaded_document("bad.docx", buffer.getvalue())

    def test_pdf_import_extracts_each_page_and_identifies_scanned_files(self):
        buffer = io.BytesIO()
        pdf = fitz.open()
        page = pdf.new_page()
        page.insert_text((72, 72), "A readable PDF passage")
        pdf.save(buffer)
        pdf.close()

        imported = parse_uploaded_document("lesson.pdf", buffer.getvalue())

        self.assertEqual(imported["kind"], "pdf")
        self.assertIn("readable PDF passage", imported["pages"][0]["text"])

        scanned = fitz.open()
        scanned.new_page()
        scanned_bytes = scanned.tobytes()
        scanned.close()
        scanned_document = parse_uploaded_document("scan.pdf", scanned_bytes)
        self.assertEqual(len(scanned_document["pages"]), 1)
        self.assertFalse(scanned_document["text_available"])

    def test_url_import_rejects_local_hosts_and_non_public_dns(self):
        with self.assertRaisesRegex(DocumentImportError, "unsafe_url"):
            resolve_public_address("http://localhost/private")

        with patch("app.services.documents.socket.getaddrinfo", return_value=[(2, 1, 6, "", ("10.0.0.4", 80))]):
            with self.assertRaisesRegex(DocumentImportError, "unsafe_url"):
                resolve_public_address("http://example.test/")

    def test_url_import_pins_a_public_ip_and_blocks_non_default_ports(self):
        result = [(2, 1, 6, "", ("93.184.216.34", 443))]
        with patch("app.services.documents.socket.getaddrinfo", return_value=result):
            address = resolve_public_address("https://example.test/article?q=one")

        self.assertEqual(address.address, "93.184.216.34")
        self.assertEqual(address.path, "/article?q=one")
        with self.assertRaisesRegex(DocumentImportError, "unsafe_url"):
            resolve_public_address("https://example.test:8443/")

    def test_url_import_does_not_follow_redirects(self):
        connection = Mock()
        connection.getresponse.return_value.status = 302
        addresses = [(2, 1, 6, "", ("93.184.216.34", 80))]

        with patch("app.services.documents.socket.getaddrinfo", return_value=addresses):
            with patch("app.services.documents._PinnedHTTPConnection", return_value=connection):
                with self.assertRaisesRegex(DocumentImportError, "redirect_not_allowed"):
                    from app.services.documents import fetch_public_webpage

                    fetch_public_webpage("http://example.test/redirect")

        connection.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()