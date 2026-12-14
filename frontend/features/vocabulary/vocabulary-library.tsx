"use client";

import Link from "next/link";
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
  const [storageUnavailable, setStorageUnavailable] = useState(false);

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const didSave = updateVocabularyWord(word.id, { translation, definition, example });
    setSaved(didSave);
    setStorageUnavailable(!didSave);
  }

  return (
    <details className="vocabulary-word-details">
      <summary>{word.word} <span>{word.translation || t("vocabularyReviewHint")}</span></summary>
      <form className="vocabulary-details-form" onSubmit={saveDetails}>
        <label>{t("vocabularyTranslationLabel")}<input onChange={(event) => { setTranslation(event.target.value); setSaved(false); }} value={translation} /></label>
        <label>{t("vocabularyDefinitionLabel")}<input onChange={(event) => { setDefinition(event.target.value); setSaved(false); }} value={definition} /></label>
        <label>{t("vocabularyExampleLabel")}<input onChange={(event) => { setExample(event.target.value); setSaved(false); }} value={example} /></label>
        <button className="secondary-button" type="submit">{saved ? t("vocabularySaved") : t("vocabularySaveWord")}</button>
        {storageUnavailable ? <p aria-live="polite" className="privacy-callout" role="status">{t("learningStorageUnavailable")}</p> : null}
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
  const [activeTab, setActiveTab] = useState<"words" | "review">("words");
  const [showAddForm, setShowAddForm] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [word, setWord] = useState("");
  const [translation, setTranslation] = useState("");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");
  const [message, setMessage] = useState("");
  const [storageUnavailable, setStorageUnavailable] = useState(false);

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
    setMessage(added === "invalid" ? "" : added);
    setStorageUnavailable(false);
    if (added === "saved") {
      setWord("");
      setTranslation("");
      setDefinition("");
      setExample("");
    }
  }

  function rateWord(remembered: boolean) {
    if (!currentWord) return;
    const reviewed = reviewVocabularyWord(currentWord.id, remembered);
    setStorageUnavailable(!reviewed);
    if (reviewed) setShowAnswer(false);
  }

  return (
    <div className="vocabulary-workspace">
      <div className="vocabulary-main">
        <div aria-label={t("vocabularyWorkspaceTitle")} className="vocabulary-tabs" role="tablist">
          <button aria-controls="vocabulary-words-panel" aria-selected={activeTab === "words"} className="vocabulary-tab" onClick={() => setActiveTab("words")} role="tab" type="button">{t("vocabularyTabWords")}</button>
          <button aria-controls="vocabulary-review-panel" aria-selected={activeTab === "review"} className="vocabulary-tab" onClick={() => setActiveTab("review")} role="tab" type="button">{t("vocabularyTabReview")}</button>
        </div>

        {activeTab === "words" ? (
          <section aria-labelledby="vocabulary-words-tab" className="vocabulary-main-card" id="vocabulary-words-panel" role="tabpanel">
            {showAddForm ? (
              <section aria-labelledby="vocabulary-add-heading" className="vocabulary-add-panel">
                <h2 id="vocabulary-add-heading">{t("vocabularyAddWord")}</h2>
                <form className="vocabulary-form-grid" onSubmit={addWord}>
                  <label>{t("vocabularyWordLabel")}<input required onChange={(event) => { setWord(event.target.value); setMessage(""); }} value={word} /></label>
                  <label>{t("vocabularyTranslationLabel")}<input onChange={(event) => setTranslation(event.target.value)} value={translation} /></label>
                  <label>{t("vocabularyDefinitionLabel")}<input onChange={(event) => setDefinition(event.target.value)} value={definition} /></label>
                  <label>{t("vocabularyExampleLabel")}<input onChange={(event) => setExample(event.target.value)} value={example} /></label>
                  <div className="vocabulary-form-submit">
                    <button className="primary-button" type="submit">{t("vocabularySaveWord")}</button>
                    {message ? <span aria-live="polite" className="privacy-callout">{t(message === "saved" ? "vocabularySaved" : message === "duplicate" ? "vocabularyDuplicate" : "learningStorageUnavailable")}</span> : null}
                  </div>
                </form>
              </section>
            ) : null}
            {words.length ? (
              <>
                <div className="vocabulary-list-heading">
                  <div><h2>{t("savedVocabulary")}</h2><p>{t("vocabularyStorageNotice")}</p></div>
                  <button className="secondary-button" onClick={() => setShowAddForm(!showAddForm)} type="button">{t(showAddForm ? "close" : "vocabularyAddWord")}</button>
                </div>
                <div aria-label={t("savedVocabulary")} className="vocabulary-library-list">
                  {words.map((savedWord) => <VocabularyDetails key={savedWord.id} word={savedWord} />)}
                </div>
              </>
            ) : (
              <div className="vocabulary-empty-state">
                <div aria-hidden="true" className="vocabulary-empty-illustration">▤</div>
                <h2>{t("vocabularyEmptyLibraryTitle")}</h2>
                <p>{t("vocabularyEmptyLibraryDetail")}</p>
                <div className="vocabulary-empty-actions">
                  <Link className="primary-button" href="/reading">{t("startReading")}</Link>
                  <button className="secondary-button" onClick={() => setShowAddForm(!showAddForm)} type="button">{t("vocabularyAddWord")}</button>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section aria-labelledby="vocabulary-review-heading" className="vocabulary-review-panel" id="vocabulary-review-panel" role="tabpanel">
            <div className="section-heading">
              <div>
                <h2 id="vocabulary-review-heading">{t("vocabularyReviewPrompt")}</h2>
                <p>{t("vocabularyDueCount").replace("{count}", String(dueWords.length))}</p>
              </div>
              <span aria-hidden="true" className="card-symbol">▧</span>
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
                {storageUnavailable ? <p aria-live="polite" className="privacy-callout" role="status">{t("learningStorageUnavailable")}</p> : null}
                <div className="practice-actions">
                  <button className="secondary-button" onClick={() => rateWord(false)} type="button">{t("vocabularyAgain")}</button>
                  <button className="primary-button" onClick={() => rateWord(true)} type="button">{t("vocabularyRemembered")}</button>
                </div>
              </div>
            ) : <p className="vocabulary-no-due">{words.length ? t("vocabularyNothingDue") : t("vocabularyNoCards")}</p>}
          </section>
        )}
      </div>

      <aside className="module-aside vocabulary-aside">
        <section aria-labelledby="vocabulary-progress-heading" className="module-side-card vocabulary-progress-card">
          <h2 id="vocabulary-progress-heading">{t("vocabularyProgressTitle")}</h2>
          <div className="vocabulary-progress-ring">
            <strong>{words.length}</strong><span>{t("vocabularySavedCount")}</span>
          </div>
          <div className="vocabulary-progress-list">
            <div><span>{t("vocabularyDueLabel")}</span><strong>{dueWords.length}</strong></div>
            <div><span>{t("vocabularyReviewedLabel")}</span><strong>{words.reduce((total, item) => total + item.reviewCount, 0)}</strong></div>
          </div>
        </section>
        <section className="module-side-card vocabulary-tip-card">
          <h2><span aria-hidden="true">✦</span> {t("vocabularyTipTitle")}</h2>
          <p>{t("vocabularyTipDetail")}</p>
        </section>
      </aside>
    </div>
  );
}