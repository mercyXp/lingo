"use client";

import { useState } from "react";
import { CheckCircle2, Info, Sparkles } from "lucide-react";
import { useLanguage } from "@/app/language-provider";
import { recordLearningActivity } from "@/lib/learning-data";
import type { LanguageCode } from "@/lib/languages";

type WritingTopic = "daily" | "place" | "memory";

const prompts: Record<LanguageCode, Record<WritingTopic, string>> = {
  en: {
    daily: "Describe your usual morning and one thing you enjoy about it.",
    place: "Describe a place where you feel comfortable. What makes it special?",
    memory: "Write about a small moment that made you happy recently.",
  },
  ru: {
    daily: "Опиши своё обычное утро и то, что тебе в нём нравится.",
    place: "Опиши место, где ты чувствуешь себя спокойно. Чем оно особенное?",
    memory: "Расскажи о небольшом событии, которое недавно тебя порадовало.",
  },
  de: {
    daily: "Beschreibe deinen üblichen Morgen und was dir daran gefällt.",
    place: "Beschreibe einen Ort, an dem du dich wohlfühlst. Was macht ihn besonders?",
    memory: "Schreibe über einen kleinen Moment, der dich kürzlich glücklich gemacht hat.",
  },
  es: {
    daily: "Describe tu mañana habitual y algo que te guste de ella.",
    place: "Describe un lugar donde te sientas a gusto. ¿Qué lo hace especial?",
    memory: "Escribe sobre un pequeño momento que te haya alegrado hace poco.",
  },
  fr: {
    daily: "Décris ton matin habituel et une chose que tu apprécies.",
    place: "Décris un endroit où tu te sens bien. Qu'est-ce qui le rend spécial ?",
    memory: "Raconte un petit moment qui t'a fait plaisir récemment.",
  },
};

export function WritingPractice() {
  const { preferences, t } = useLanguage();
  const [topic, setTopic] = useState<WritingTopic>("daily");
  const [draft, setDraft] = useState("");
  const [showReflection, setShowReflection] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const wordCount = draft.trim() ? draft.trim().split(/\s+/u).length : 0;

  function completePractice() {
    if (recorded || !draft.trim()) return;
    const saved = recordLearningActivity("writing", wordCount, preferences.target);
    setRecorded(saved);
    setStorageUnavailable(!saved);
  }

  return (
    <section aria-labelledby="writing-practice-heading" className="module-panel writing-practice">
      <div className="section-heading">
        <div>
          <h2 id="writing-practice-heading">{t("writingPracticeTitle")}</h2>
          <p>{t("writingWorkflowDetail")}</p>
        </div>
        <span className="status-badge"><span />{t("phaseLabel")}</span>
      </div>

      <div className="writing-topic-row">
        <div>
          <label className="practice-field-label" htmlFor="writing-topic">{t("writingTopicLabel")}</label>
          <select className="practice-select" id="writing-topic" onChange={(event) => setTopic(event.target.value as WritingTopic)} value={topic}>
            <option value="daily">{t("practiceTopicDaily")}</option>
            <option value="place">{t("practiceTopicPlace")}</option>
            <option value="memory">{t("practiceTopicMemory")}</option>
          </select>
        </div>
        <span className="writing-step-number" aria-hidden="true">1</span>
      </div>

      <div className="writing-prompt">
        <span><Sparkles aria-hidden="true" size={14} /> {t("writingPromptLabel")}</span>
        <p lang={preferences.target}>{prompts[preferences.target][topic]}</p>
      </div>

      <label className="practice-field-label writing-draft-label" htmlFor="writing-draft">
        <span className="writing-step-number" aria-hidden="true">2</span>{t("writingDraftLabel")}
      </label>
      <textarea
        className="practice-textarea"
        id="writing-draft"
        lang={preferences.target}
        maxLength={20_000}
        onChange={(event) => {
          setDraft(event.target.value);
          setShowReflection(false);
          setRecorded(false);
          setStorageUnavailable(false);
        }}
        placeholder={t("writingDraftPlaceholder")}
        value={draft}
      />
      <div className="practice-actions">
        <span className="word-count">{t("writingWordCount").replace("{count}", String(wordCount))}</span>
        <button className="primary-button" disabled={!draft.trim()} onClick={() => setShowReflection(true)} type="button">
          {t("writingReviewDraft")}
        </button>
      </div>

      {showReflection ? (
        <div aria-live="polite" className="writing-reflection">
          <h3><span className="writing-step-number" aria-hidden="true">3</span>{t("writingReflectionTitle")}</h3>
          <ul>
            <li>{t("writingReflectionSpelling")}</li>
            <li>{t("writingReflectionGrammar")}</li>
            <li>{t("writingReflectionNaturalness")}</li>
          </ul>
          <p className="module-notice"><Info aria-hidden="true" size={15} /><span>{t("writingAssessmentUnavailable")}</span></p>
          <button className={recorded ? "secondary-button recorded-button" : "secondary-button"} disabled={recorded} onClick={completePractice} type="button">
            {recorded ? <CheckCircle2 aria-hidden="true" size={15} /> : null}
            {recorded ? t("writingPracticeRecorded") : t("writingCompletePractice")}
          </button>
          {storageUnavailable ? <p aria-live="polite" className="privacy-callout" role="status">{t("learningStorageUnavailable")}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
