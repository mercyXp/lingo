"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { BookOpen, Layers, Plus, RotateCw, Search, Sparkles, Trash2 } from "lucide-react";
import { useLanguage } from "@/app/language-provider";
import {
  addVocabularyWord,
  deleteVocabularyWord,
  reviewVocabularyWord,
  updateVocabularyWord,
  type VocabularyWord,
} from "@/lib/learning-data";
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
      <summary>
        <strong lang={word.target}>{word.word}</strong>
        <span>{word.translation || t("vocabularyReviewHint")}</span>
      </summary>
      <form className="vocabulary-details-form" onSubmit={saveDetails}>
        <label>{t("vocabularyTranslationLabel")}<input onChange={(event) => { setTranslation(event.target.value); setSaved(false); }} value={translation} /></label>
        <label>{t("vocabularyDefinitionLabel")}<input onChange={(event) => { setDefinition(event.target.value); setSaved(false); }} value={definition} /></label>
        <label>{t("vocabularyExampleLabel")}<input onChange={(event) => { setExample(event.target.value); setSaved(false); }} value={example} /></label>
        <div className="vocabulary-details-actions">
          <button className="secondary-button" type="submit">{saved ? t("vocabularySaved") : t("vocabularySaveWord")}</button>
          <button
            className="danger-ghost-button"
            onClick={() => {
              const removed = deleteVocabularyWord(word.id);
              setStorageUnavailable(!removed);
            }}
            type="button"
          >
            <Trash2 aria-hidden="true" size={14} />
            {t("vocabularyDeleteWord")}
          </button>
        </div>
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
  const [searchQuery, setSearchQuery] = useState("");
  const [word, setWord] = useState("");
  const [translation, setTranslation] = useState("");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");
  const [message, setMessage] = useState("");
  const [storageUnavailable, setStorageUnavailable] = useState(false);

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
  const filteredWords = normalizedQuery
    ? words.filter((item) =>
        item.word.toLocaleLowerCase().includes(normalizedQuery)
        || item.translation.toLocaleLowerCase().includes(normalizedQuery)
        || item.definition.toLocaleLowerCase().includes(normalizedQuery))
    : words;

  const reviewedTotal = words.reduce((total, item) => total + item.reviewCount, 0);
  const masteredRatio = words.length > 0 ? Math.max(0.08, (words.length - dueWords.length) / words.length) : 0;
  const ringCircumference = 2 * Math.PI * 34;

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
          <button aria-selected={activeTab === "words"} className="vocabulary-tab" id="vocabulary-words-tab" onClick={() => setActiveTab("words")} role="tab" type="button">
            <Layers aria-hidden="true" size={15} />
            {t("vocabularyTabWords")}
            {words.length > 0 ? <span className="tab-count-badge">{words.length}</span> : null}
          </button>
          <button aria-selected={activeTab === "review"} className="vocabulary-tab" id="vocabulary-review-tab" onClick={() => setActiveTab("review")} role="tab" type="button">
            <RotateCw aria-hidden="true" size={15} />
            {t("vocabularyTabReview")}
            {dueWords.length > 0 ? <span className="tab-count-badge accent">{dueWords.length}</span> : null}
          </button>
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
                  <button className="secondary-button" onClick={() => setShowAddForm(!showAddForm)} type="button">
                    <Plus aria-hidden="true" size={14} />
                    {t(showAddForm ? "close" : "vocabularyAddWord")}
                  </button>
                </div>
                <div className="vocabulary-search-box">
                  <Search aria-hidden="true" size={15} />
                  <input
                    aria-label={t("vocabularySearchPlaceholder")}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={t("vocabularySearchPlaceholder")}
                    type="search"
                    value={searchQuery}
                  />
                </div>
                <div aria-label={t("savedVocabulary")} className="vocabulary-library-list">
                  {filteredWords.map((savedWord) => <VocabularyDetails key={savedWord.id} word={savedWord} />)}
                </div>
              </>
            ) : (
              <div className="vocabulary-empty-state">
                <div aria-hidden="true" className="vocabulary-empty-illustration"><BookOpen size={36} /></div>
                <h2>{t("vocabularyEmptyLibraryTitle")}</h2>
                <p>{t("vocabularyEmptyLibraryDetail")}</p>
                <div className="vocabulary-empty-actions">
                  <Link className="primary-button" href="/reading">{t("startReading")}</Link>
                  <button className="secondary-button" onClick={() => setShowAddForm(!showAddForm)} type="button">
                    <Plus aria-hidden="true" size={15} />
                    {t("vocabularyAddWord")}
                  </button>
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
              <span aria-hidden="true" className="card-symbol"><Layers size={16} /></span>
            </div>
            {currentWord ? (
              <div className="flashcard-review">
                <button aria-expanded={showAnswer} className={`flashcard-face${showAnswer ? " is-revealed" : ""}`} lang={currentWord.target} onClick={() => setShowAnswer(!showAnswer)} type="button">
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
            <div className="ring-svg-wrap">
              <svg aria-hidden="true" height="84" viewBox="0 0 84 84" width="84">
                <circle className="ring-track" cx="42" cy="42" r="34" />
                <circle
                  className="ring-fill"
                  cx="42"
                  cy="42"
                  r="34"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - masteredRatio)}
                />
              </svg>
              <strong>{words.length}</strong>
            </div>
            <span>{t("vocabularySavedCount")}</span>
          </div>
          <div className="vocabulary-progress-list">
            <div><span>{t("vocabularyDueLabel")}</span><strong>{dueWords.length}</strong></div>
            <div><span>{t("vocabularyReviewedLabel")}</span><strong>{reviewedTotal}</strong></div>
          </div>
        </section>
        <section className="module-side-card vocabulary-tip-card">
          <h2><Sparkles aria-hidden="true" size={16} /> {t("vocabularyTipTitle")}</h2>
          <p>{t("vocabularyTipDetail")}</p>
        </section>
      </aside>
    </div>
  );
}
