"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/app/language-provider";
import type { TranslationKey } from "@/i18n/translations";
import { addReviewWords, recordLearningActivity } from "@/lib/learning-data";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { alignReadingWords, splitReadingSentences, tokenizeReadingWords, type ReadingWordStatus } from "@/lib/reading-alignment";

type RecognitionAlternative = { transcript: string };
type RecognitionResult = { isFinal: boolean; length: number; [index: number]: RecognitionAlternative };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { error: string };

type SpeechRecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;
type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

type ReadingMode = "sentence" | "passage";
type SessionStatus = "ready" | "recording" | "paused" | "sentence-feedback" | "complete" | "error";

const wordStateLabels: Record<ReadingWordStatus, TranslationKey> = {
  correct: "readingWordCorrect",
  uncertain: "readingWordUncertain",
  missed: "readingWordMissed",
  pending: "readingWordPending",
};

function getRecognitionConstructor() {
  const browser = window as SpeechWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export function ReadingSession({
  passage,
  title,
  target,
  original,
}: {
  passage: string;
  title: string;
  target: LanguageCode;
  original: LanguageCode;
}) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<ReadingMode>("passage");
  const [status, setStatus] = useState<SessionStatus>("ready");
  const [countdown, setCountdown] = useState<number | "go" | null>(null);
  const [consent, setConsent] = useState(false);
  const [recognitionSupported, setRecognitionSupported] = useState<boolean | null>(null);
  const [transcript, setTranscript] = useState("");
  const [sentenceTranscript, setSentenceTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef("");
  const sentenceTranscriptRef = useRef("");
  const completedSentenceTranscriptsRef = useRef<string[]>([]);
  const finishRequestedRef = useRef(false);
  const recognitionErrorRef = useRef(false);
  const completionRecordedRef = useRef(false);

  const sentences = useMemo(() => splitReadingSentences(passage), [passage]);
  const currentSentence = sentences[Math.min(sentenceIndex, Math.max(sentences.length - 1, 0))] ?? passage;

  const startRecognition = useCallback(() => {
    const Recognition = getRecognitionConstructor();
    if (!Recognition) {
      setErrorKey("readingRecognitionUnsupported");
      setStatus("error");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = getLanguage(target).speechLocale;
    recognition.continuous = mode === "passage";
    recognition.interimResults = true;
    finishRequestedRef.current = false;
    recognitionErrorRef.current = false;
    setErrorKey(null);
    setInterimTranscript("");

    recognition.onresult = (event) => {
      let nextFinal = "";
      let nextInterim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript?.trim();
        if (!text) continue;
        if (result.isFinal) nextFinal = `${nextFinal} ${text}`.trim();
        else nextInterim = `${nextInterim} ${text}`.trim();
      }

      if (nextFinal) {
        if (mode === "sentence") {
          sentenceTranscriptRef.current = `${sentenceTranscriptRef.current} ${nextFinal}`.trim();
          setSentenceTranscript(sentenceTranscriptRef.current);
          setTranscript([...completedSentenceTranscriptsRef.current, sentenceTranscriptRef.current].filter(Boolean).join(" "));
        } else {
          transcriptRef.current = `${transcriptRef.current} ${nextFinal}`.trim();
          setTranscript(transcriptRef.current);
        }
      }
      setInterimTranscript(nextInterim);
    };

    recognition.onerror = (event) => {
      recognitionErrorRef.current = true;
      setErrorKey(event.error === "not-allowed" || event.error === "service-not-allowed" ? "readingPermissionError" : "readingRecognitionError");
      setStatus("error");
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (recognitionErrorRef.current) return;
      if (mode === "sentence") {
        completedSentenceTranscriptsRef.current[sentenceIndex] = sentenceTranscriptRef.current;
        transcriptRef.current = completedSentenceTranscriptsRef.current.filter(Boolean).join(" ");
        setTranscript(transcriptRef.current);
        setStatus(finishRequestedRef.current ? "complete" : "sentence-feedback");
      } else {
        setStatus(finishRequestedRef.current ? "complete" : "paused");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setStatus("recording");
    } catch {
      recognitionRef.current = null;
      setErrorKey("readingRecognitionError");
      setStatus("error");
    }
  }, [mode, sentenceIndex, target]);

  useEffect(() => {
    setRecognitionSupported(Boolean(getRecognitionConstructor()));
    return () => {
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === "go") {
      const timeout = window.setTimeout(() => {
        setCountdown(null);
        startRecognition();
      }, 500);
      return () => window.clearTimeout(timeout);
    }

    const timeout = window.setTimeout(() => {
      setCountdown(countdown === 1 ? "go" : countdown - 1);
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [countdown, startRecognition]);

  const startCountdown = useCallback(() => {
    if (!consent) return;
    if (!getRecognitionConstructor()) {
      setErrorKey("readingRecognitionUnsupported");
      setStatus("error");
      return;
    }
    setErrorKey(null);
    setStatus("ready");
    setCountdown(3);
  }, [consent]);

  function pauseReading() {
    if (mode !== "passage" || !recognitionRef.current) return;
    finishRequestedRef.current = false;
    recognitionRef.current.stop();
  }

  function finishReading() {
    setCountdown(null);
    finishRequestedRef.current = true;
    if (mode === "sentence" && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    if (mode === "passage" && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    setStatus("complete");
  }

  function continueToNextSentence() {
    if (sentenceIndex + 1 >= sentences.length) {
      setStatus("complete");
      return;
    }
    const nextIndex = sentenceIndex + 1;
    completedSentenceTranscriptsRef.current[sentenceIndex] = sentenceTranscriptRef.current;
    setSentenceIndex(nextIndex);
    sentenceTranscriptRef.current = "";
    setSentenceTranscript("");
    setInterimTranscript("");
    setErrorKey(null);
    setCountdown(3);
    setStatus("ready");
  }

  function retrySentence() {
    completedSentenceTranscriptsRef.current[sentenceIndex] = "";
    transcriptRef.current = completedSentenceTranscriptsRef.current.filter(Boolean).join(" ");
    setTranscript(transcriptRef.current);
    sentenceTranscriptRef.current = "";
    setSentenceTranscript("");
    setInterimTranscript("");
    startCountdown();
  }

  function restartSession() {
    completionRecordedRef.current = false;
    transcriptRef.current = "";
    sentenceTranscriptRef.current = "";
    completedSentenceTranscriptsRef.current = [];
    setTranscript("");
    setSentenceTranscript("");
    setInterimTranscript("");
    setSentenceIndex(0);
    setErrorKey(null);
    setStatus("ready");
    startCountdown();
  }

  function speakWord(word: string) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      setErrorKey("readingTextToSpeechUnavailable");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = getLanguage(target).speechLocale;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  const isComplete = status === "complete";
  const showWholePassage = mode === "passage" || isComplete;
  const displayedText = showWholePassage ? passage : currentSentence;
  const displayedTranscript = showWholePassage ? transcript : sentenceTranscript;
  const wordStatuses = useMemo(
    () => alignReadingWords(displayedText, displayedTranscript, interimTranscript, isComplete || status === "sentence-feedback"),
    [displayedText, displayedTranscript, interimTranscript, isComplete, status],
  );
  const displayedWords = useMemo(() => tokenizeReadingWords(displayedText), [displayedText]);
  const matchedCount = wordStatuses.filter((wordStatus) => wordStatus === "correct").length;
  const uncertainCount = wordStatuses.filter((wordStatus) => wordStatus === "uncertain").length;
  const missedCount = wordStatuses.filter((wordStatus) => wordStatus === "missed").length;
  const needsReview = useMemo(() => {
    const reviewText = showWholePassage ? passage : currentSentence;
    const reviewTranscript = showWholePassage ? transcript : sentenceTranscript;
    const reviewStatuses = alignReadingWords(reviewText, reviewTranscript, "", isComplete || status === "sentence-feedback");
    const uniqueWords = new Set<string>();
    return tokenizeReadingWords(reviewText)
      .filter((_, index) => reviewStatuses[index] === "uncertain" || reviewStatuses[index] === "missed")
      .filter(({ word }) => {
        const normalized = word.toLocaleLowerCase();
        if (uniqueWords.has(normalized)) return false;
        uniqueWords.add(normalized);
        return true;
      })
      .slice(0, 12);
  }, [showWholePassage, passage, currentSentence, transcript, sentenceTranscript, isComplete, status]);

  useEffect(() => {
    if (!isComplete || completionRecordedRef.current) return;
    completionRecordedRef.current = true;
    const activitySaved = recordLearningActivity("reading", tokenizeReadingWords(passage).length);
    const reviewWordsSaved = addReviewWords(needsReview.map(({ word }) => word), target, original);
    setStorageUnavailable(!activitySaved || !reviewWordsSaved);
  }, [isComplete, needsReview, passage, target, original]);

  let cursor = 0;
  const highlightedText = displayedWords.map((word, index) => {
    const leadingText = displayedText.slice(cursor, word.start);
    cursor = word.end;
    const wordStatus = wordStatuses[index] ?? "pending";
    return (
      <Fragment key={`${word.start}-${word.word}`}>
        {leadingText}
        <span aria-label={`${word.word}: ${t(wordStateLabels[wordStatus])}`} className={`reading-word reading-word-${wordStatus}`} title={t(wordStateLabels[wordStatus])}>
          {word.word}
        </span>
      </Fragment>
    );
  });

  return (
    <section aria-label={t("readingSessionReady")} className="reading-session-panel reading-live-session">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t("readingSessionReady")}</p>
          <h2>{title}</h2>
        </div>
        {status === "recording" ? <span className="recording-indicator" role="status">{t("readingRecording")}</span> : null}
      </div>

      <div className="reading-session-languages">
        <span>{t("originalLanguage")} <strong>{getLanguage(original).nativeName}</strong></span>
        <span aria-hidden="true">→</span>
        <span>{t("targetLanguage")} <strong>{getLanguage(target).nativeName}</strong></span>
      </div>

      <p className="reading-session-instructions">{t("readingSessionInstructions")}</p>

      <fieldset className="reading-mode-options" disabled={status === "recording" || countdown !== null || status === "sentence-feedback" || isComplete}>
        <legend>{t("readingModeLabel")}</legend>
        <label><input checked={mode === "sentence"} name="reading-mode" onChange={() => setMode("sentence")} type="radio" />{t("readingModeSentence")}</label>
        <label><input checked={mode === "passage"} name="reading-mode" onChange={() => setMode("passage")} type="radio" />{t("readingModePassage")}</label>
      </fieldset>

      <label className="reading-consent">
        <input checked={consent} disabled={status === "recording" || countdown !== null} onChange={(event) => setConsent(event.target.checked)} type="checkbox" />
        <span><strong>{t("readingSpeechConsentTitle")}</strong><span>{t("readingSpeechConsentText")}</span></span>
      </label>
      <p className="reading-hint reading-privacy-hint">{t("readingSpeechPrivacy")}</p>

      <div aria-live="assertive" className={`reading-countdown${countdown !== null ? " visible" : ""}`}>
        {countdown === "go" ? t("readingGo") : typeof countdown === "number" ? t("readingCountdown").replace("{count}", String(countdown)) : ""}
      </div>

      <div className="reading-session-controls">
        {status === "recording" ? (
          <>
            {mode === "passage" ? <button className="secondary-button" onClick={pauseReading} type="button">{t("readingPauseRecording")}</button> : null}
            <button className="stop-recording-button" onClick={finishReading} type="button">{t("readingFinishRecording")}</button>
          </>
        ) : null}
        {countdown !== null ? <button className="secondary-button" onClick={() => setCountdown(null)} type="button">{t("readingCancelCountdown")}</button> : null}
        {status === "ready" || status === "error" ? (
          <button className="primary-button" disabled={!consent || recognitionSupported === false} onClick={startCountdown} type="button">
            {t("readingStartRecording")}
          </button>
        ) : null}
        {status === "paused" ? <button className="primary-button" onClick={startCountdown} type="button">{t("readingResumeRecording")}</button> : null}
        {status === "sentence-feedback" ? (
          <>
            <button className="secondary-button" onClick={retrySentence} type="button">{t("readingRetrySentence")}</button>
            <button className="primary-button" onClick={continueToNextSentence} type="button">{t("readingContinueSentence")}</button>
            <button className="secondary-button" onClick={finishReading} type="button">{t("readingFinishRecording")}</button>
          </>
        ) : null}
        {isComplete ? <button className="primary-button" onClick={restartSession} type="button">{t("readingRestartSession")}</button> : null}
      </div>

      {recognitionSupported === false ? <p className="reading-error" role="alert">{t("readingRecognitionUnsupported")}</p> : null}
      {errorKey ? <p aria-live="polite" className="reading-error" role="alert">{t(errorKey)}</p> : null}
      {isComplete && storageUnavailable ? <p aria-live="polite" className="module-notice" role="status">{t("learningStorageUnavailable")}</p> : null}
      {status === "sentence-feedback" ? <p className="reading-hint">{t("readingSentenceLabel").replace("{current}", String(sentenceIndex + 1)).replace("{total}", String(sentences.length))}. {t("readingSentenceFeedback")}</p> : null}

      <p className="reading-session-passage reading-highlighted-passage" lang={target}>
        {highlightedText}{displayedText.slice(cursor)}
      </p>

      <div aria-label={t("readingFeedbackTitle")} className="reading-feedback-summary" role="group">
        <span className="reading-word-legend reading-word-correct">{t("readingMatchedCount").replace("{count}", String(matchedCount))}</span>
        <span className="reading-word-legend reading-word-uncertain">{t("readingUncertainCount").replace("{count}", String(uncertainCount))}</span>
        {isComplete || status === "sentence-feedback" ? <span className="reading-word-legend reading-word-missed">{t("readingMissedCount").replace("{count}", String(missedCount))}</span> : null}
      </div>

      <p className="reading-alignment-notice">{t("readingAlignmentNotice")}</p>

      <section aria-labelledby="reading-transcript-heading" className="reading-transcript-panel">
        <h3 id="reading-transcript-heading">{t("readingTranscriptTitle")}</h3>
        <p aria-live="polite" lang={target}>{transcript || interimTranscript || t("readingTranscriptEmpty")}{interimTranscript && transcript ? ` ${interimTranscript}` : ""}</p>
      </section>

      {needsReview.length > 0 && (isComplete || status === "sentence-feedback") ? (
        <section aria-labelledby="reading-difficult-words-heading" className="reading-difficult-words">
          <h3 id="reading-difficult-words-heading">{t("readingDifficultWordsTitle")}</h3>
          <p>{t("readingDifficultWordsIntro")}</p>
          <ul>
            {needsReview.map(({ word, start }) => (
              <li key={`${start}-${word}`}>
                <span lang={target}>{word}</span>
                <button aria-label={`${t("readingSpeakWord")}: ${word}`} className="secondary-button" onClick={() => speakWord(word)} type="button">{t("readingSpeakWord")}</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {isComplete ? <p className="reading-session-complete">{t("readingSessionComplete")}</p> : null}
      <p className="module-notice reading-ai-notice"><span aria-hidden="true">✧</span>{t("readingAiNotice")}</p>
      <p className="module-notice reading-ai-notice"><span aria-hidden="true">✧</span>{t("readingComprehensionNotice")}</p>
    </section>
  );
}