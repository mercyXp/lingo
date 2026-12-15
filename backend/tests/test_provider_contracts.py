import unittest

from app.services.provider_contracts import (
    PronunciationAssessment,
    PronunciationFinding,
    TutorRequest,
    TutorResponse,
    TranscriptionUpdate,
    WordTimestamp,
)


class ProviderContractTests(unittest.TestCase):
    def test_tutor_contract_keeps_original_and_target_languages_distinct(self):
        request = TutorRequest(
            task="writing_assessment",
            original_language_code="en",
            target_language_code="ru",
            context={"text": "Я читаю."},
            proficiency_level="beginner",
        )

        self.assertEqual(request.original_language_code, "en")
        self.assertEqual(request.target_language_code, "ru")
        self.assertEqual(TutorResponse(data={"feedback": "Good work."}).data["feedback"], "Good work.")

    def test_transcription_contract_preserves_optional_word_alignment(self):
        update = TranscriptionUpdate(
            text="Привет мир",
            words=(
                WordTimestamp("Привет", 0.0, 0.4),
                WordTimestamp("мир", 0.5, 0.8, confidence=0.93),
            ),
            is_final=True,
        )

        self.assertEqual([word.text for word in update.words], ["Привет", "мир"])
        self.assertEqual(update.words[1].confidence, 0.93)
        self.assertTrue(update.is_final)

    def test_pronunciation_contract_allows_unscored_provider_feedback(self):
        result = PronunciationAssessment(
            overall_score=None,
            findings=(PronunciationFinding("syllable", "мер", label="review"),),
        )

        self.assertIsNone(result.overall_score)
        self.assertEqual(result.findings[0].granularity, "syllable")
        self.assertIsNone(result.findings[0].score)

    def test_pronunciation_contract_keeps_nested_ipa_and_timing_findings(self):
        syllable = PronunciationFinding(
            "syllable",
            "при",
            score=0.82,
            expected="prʲɪ",
            detected="prɪ",
            start_ms=120,
            end_ms=340,
        )
        word = PronunciationFinding(
            "word",
            "Привет",
            score=0.82,
            start_ms=120,
            end_ms=740,
            children=(syllable,),
        )
        result = PronunciationAssessment(
            overall_score=0.82,
            findings=(word,),
            assessable=True,
            model_version="test-model",
        )

        self.assertEqual(result.findings[0].children[0].expected, "prʲɪ")
        self.assertEqual(result.findings[0].children[0].detected, "prɪ")
        self.assertEqual(result.findings[0].children[0].start_ms, 120)
        self.assertTrue(result.assessable)
        self.assertEqual(result.model_version, "test-model")


if __name__ == "__main__":
    unittest.main()