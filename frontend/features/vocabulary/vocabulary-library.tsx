"use client";

import { useState, type FormEvent } from "react";
import { useLanguage } from "@/app/language-provider";
import { addVocabularyWord, reviewVocabularyWord, updateVocabularyWord, type VocabularyWord } from "@/lib/learning-data";
import { useLearningData } from "@/lib/use-learning-data";

function VocabularyDetails({ word }: { word: VocabularyWord }) {
  const { t } = useLanguage();
  const [translation, setTranslation] = useState(word.translation);
  const [definition, setDefinition] = useState(word.definition);
  const [example, setExample] = useState(word.example);
  const [saved, setSaved] = useState(false);

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateVocabularyWord(word.id, { translation, definition, example });
    setSaved(true);
  }

  return (
    <details className="vocabulary-word-details">
      <summary>{word.word} <span>{word.translation || t("vocabularyReviewHint")}</span></summary>
      <form className="vocabulary-details-form" onSubmit={saveDetails}>
        <label>{t("vocabularyTranslationLabel")}<input onChange={(event) => { setTranslation(event.target.value); setSaved(false); }} value={translation} /></label>
        <label>{t("vocabularyDefinitionLabel")}<input onChange={(event) => { setDefinition(event.target.value); setSaved(false); }} value={definition} /></label>
        <label>{t("vocabularyExampleLabel")}<input onChange={(event) => { setExample(event.target.value); setSaved(false); }} value={example} /></label>
        <button className="secondary-button" type="submit">{saved ? t("vocabularySaved") : t("vocabularySaveWord")}</button>
      </form>
    </details>
  );
}

export function VocabularyLibrary() {
  const { preferences, t } = useLanguage();
  const data = useLearningData();
  const words = data.words.filter((word) => word.target === preferences.target);
  const dueWords = words.filter((word) => word.dueAt <= Date.now());
  const currentWord = dueWords[0];
  const [showAnswer, setShowAnswer] = useState(false);
  const [word, setWord] = useState("");
  const [translation, setTranslation] = useState("");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");
  const [message, setMessage] = useState("");

  function addWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const added = addVocabularyWord({
      word,
      translation,
      definition,
      example,
      target: preferences.target,
      original: preferences.original,
    });
    setMessage(added ? "saved" : "duplicate");
    if (added) {
      setWord("");
      setTranslation("");
      setDefinition("");
      setExample("");
    }
  }

  function rateWord(remembered: boolean) {
    if (!currentWord) return;
    reviewVocabularyWord(currentWord.id, remembered);
    setShowAnswer(false);
  }

  return (
    <div className="vocabulary-workspace">
      <section aria-labelledby="vocabulary-add-heading" className="module-panel">
        <div className="section-heading">
          <div>
            <h2 id="vocabulary-add-heading">{t("vocabularyAddWord")}</h2>
            <p>{t("vocabularyStorageNotice")}</p>
          </div>
        </div>
        <form className="vocabulary-form-grid" onSubmit={addWord}>
          <label>{t("vocabularyWordLabel")}<input required onChange={(event) => { setWord(event.target.value); setMessage(""); }} value={word} /></label>
          <label>{t("vocabularyTranslationLabel")}<input onChange={(event) => setTranslation(event.target.value)} value={translation} /></label>
          <label>{t("vocabularyDefinitionLabel")}<input onChange={(event) => setDefinition(event.target.value)} value={definition} /></label>
          <label>{t("vocabularyExampleLabel")}<input onChange={(event) => setExample(event.target.value)} value={example} /></label>
          <div className="vocabulary-form-submit">
            <button className="primary-button" type="submit">{t("vocabularySaveWord")}</button>
            {message ? <span aria-live="polite" className="privacy-callout">{t(message === "saved" ? "vocabularySaved" : "vocabularyDuplicate")}</span> : null}
          </div>
        </form>
      </section>

      <section aria-labelledby="vocabulary-review-heading" className="vocabulary-review-panel">
        <div className="section-heading">
          <div>
            <h2 id="vocabulary-review-heading">{t("vocabularyReviewPrompt")}</h2>
            <p>{t("vocabularyDueCount").replace("{count}", String(dueWords.length))}</p>
          </div>
          <span className="card-symbol" aria-hidden="true">▧</span>
        </div>
        {currentWord ? (
          <div className="flashcard-review">
            <button aria-expanded={showAnswer} className="flashcard-face" lang={currentWord.target} onClick={() => setShowAnswer(!showAnswer)} type="button">
              <span>{showAnswer ? t("vocabularyTranslationLabel") : t("vocabularyReviewPrompt")}</span>
              <strong>{showAnswer ? currentWord.translation || t("vocabularyReviewHint") : currentWord.word}</strong>
              {showAnswer && currentWord.definition ? <span>{currentWord.definition}</span> : null}
              {showAnswer && currentWord.example ? <em lang={currentWord.target}>{currentWord.example}</em> : null}
            </button>
            <p className="privacy-callout">{t("vocabularyReviewHint")}</p>
            <div className="practice-actions">
              <button className="secondary-button" onClick={() => rateWord(false)} type="button">{t("vocabularyAgain")}</button>
              <button className="primary-button" onClick={() => rateWord(true)} type="button">{t("vocabularyRemembered")}</button>
            </div>
          </div>
        ) : <p className="vocabulary-no-due">{words.length ? t("vocabularyNothingDue") : t("vocabularyNoCards")}</p>}
      </section>

      {words.length ? (
        <section aria-label={t("savedVocabulary")} className="vocabulary-library-list">
          <h2>{t("savedVocabulary")} <span>{words.length}</span></h2>
          {words.map((savedWord) => <VocabularyDetails key={savedWord.id} word={savedWord} />)}
        </section>
      ) : null}
    </div>
  );
}