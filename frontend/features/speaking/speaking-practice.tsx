"use client";

import { useState } from "react";
import { CheckCircle2, Info, Mic, Volume2 } from "lucide-react";
import { useLanguage } from "@/app/language-provider";
import { recordLearningActivity } from "@/lib/learning-data";
import { getLanguage, type LanguageCode } from "@/lib/languages";

type SpeakingTopic = "daily" | "place" | "memory";
type SpeakingLevel = "beginner" | "intermediate" | "advanced";

const prompts: Record<LanguageCode, Record<SpeakingTopic, string>> = {
  en: {
    daily: "What is one thing you enjoy doing every day?",
    place: "Tell me about a place you would like to visit.",
    memory: "What is a happy memory you often think about?",
  },
  ru: {
    daily: "Что тебе нравится делать каждый день?",
    place: "Расскажи о месте, которое ты хотел(а) бы посетить.",
    memory: "Какое радостное воспоминание ты часто вспоминаешь?",
  },
  de: {
    daily: "Was machst du jeden Tag besonders gern?",
    place: "Erzähl von einem Ort, den du gern besuchen würdest.",
    memory: "An welches schöne Erlebnis denkst du oft zurück?",
  },
  es: {
    daily: "¿Qué te gusta hacer todos los días?",
    place: "Cuéntame sobre un lugar que te gustaría visitar.",
    memory: "¿Qué recuerdo feliz te viene a menudo a la mente?",
  },
  fr: {
    daily: "Qu'aimes-tu faire chaque jour ?",
    place: "Parle-moi d'un endroit que tu aimerais visiter.",
    memory: "À quel souvenir heureux penses-tu souvent ?",
  },
};

export function SpeakingPractice() {
  const { preferences, t } = useLanguage();
  const [topic, setTopic] = useState<SpeakingTopic>("daily");
  const [level, setLevel] = useState<SpeakingLevel>("beginner");
  const [recorded, setRecorded] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);
  const prompt = prompts[preferences.target][topic];

  function speakPrompt() {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      setSpeechUnavailable(true);
      return;
    }
    setSpeechUnavailable(false);
    const utterance = new SpeechSynthesisUtterance(prompt);
    utterance.lang = getLanguage(preferences.target).speechLocale;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  return (
    <section aria-labelledby="speaking-practice-heading" className="module-panel speaking-practice">
      <div className="section-heading">
        <div>
          <h2 id="speaking-practice-heading">{t("speakingSetupTitle")}</h2>
          <p>{t("speakingDemonstration")}</p>
        </div>
        <span className="status-badge"><span />{t("phaseLabel")}</span>
      </div>

      <div className="practice-control-grid">
        <div>
          <label className="practice-field-label" htmlFor="speaking-topic">{t("speakingTopicLabel")}</label>
          <select className="practice-select" id="speaking-topic" onChange={(event) => { setTopic(event.target.value as SpeakingTopic); setRecorded(false); }} value={topic}>
            <option value="daily">{t("practiceTopicDaily")}</option>
            <option value="place">{t("practiceTopicPlace")}</option>
            <option value="memory">{t("practiceTopicMemory")}</option>
          </select>
        </div>
        <div>
          <label className="practice-field-label" htmlFor="speaking-level">{t("speakingDifficultyLabel")}</label>
          <select className="practice-select" id="speaking-level" onChange={(event) => setLevel(event.target.value as SpeakingLevel)} value={level}>
            <option value="beginner">{t("speakingLevelBeginner")}</option>
            <option value="intermediate">{t("speakingLevelIntermediate")}</option>
            <option value="advanced">{t("speakingLevelAdvanced")}</option>
          </select>
        </div>
      </div>

      <div aria-hidden="true" className="speaking-visual">
        <div className="speaking-mic-orbit"><span><Mic size={30} /></span></div>
        <div className="speaking-visual-wave"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
      </div>
      <h3 className="speaking-start-heading">{t("speakingPracticeHeading")}</h3>

      <div className="speaking-prompt-card">
        <span className="speaking-prompt-kicker">{t("speakingPromptTitle")}</span>
        <p lang={preferences.target}>{prompt}</p>
        <div className="speaking-prompt-actions">
          <button className="secondary-button" onClick={speakPrompt} type="button">
            <Volume2 aria-hidden="true" size={15} />
            {t("speakingSpeakPrompt")}
          </button>
          <span className="privacy-callout">{t(`speakingChallenge${level[0].toUpperCase()}${level.slice(1)}` as "speakingChallengeBeginner" | "speakingChallengeIntermediate" | "speakingChallengeAdvanced")}</span>
        </div>
      </div>

      <p className="module-notice"><Info aria-hidden="true" size={15} /><span>{t("speakingNotConnected")}</span></p>
      {speechUnavailable ? <p aria-live="polite" className="privacy-callout">{t("readingTextToSpeechUnavailable")}</p> : null}
      <p className="privacy-callout speaking-privacy-note">{t("speakingNoRecording")}</p>
      <button
        className="primary-button"
        disabled={recorded}
        onClick={() => {
          const saved = recordLearningActivity("speaking", 0, preferences.target);
          setRecorded(saved);
          setStorageUnavailable(!saved);
        }}
        type="button"
      >
        {recorded ? <CheckCircle2 aria-hidden="true" size={16} /> : null}
        {recorded ? t("speakingPracticeRecorded") : t("speakingPracticeComplete")}
      </button>
      {storageUnavailable ? <p aria-live="polite" className="privacy-callout" role="status">{t("learningStorageUnavailable")}</p> : null}
    </section>
  );
}
