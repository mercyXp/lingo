"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mic, Pause, Play, RotateCcw, Sparkles, Square, Volume2 } from "lucide-react";
import { useLanguage } from "@/app/language-provider";
import type { TranslationKey } from "@/i18n/translations";
import { addReviewWords, recordLearningActivity } from "@/lib/learning-data";
import { getLanguage, type LanguageCode } from "@/lib/languages";
import { getPronunciationWordStatus, isPronunciationAssessmentResult, type PronunciationAssessmentResult } from "@/lib/pronunciation-assessment";
import { alignReadingWords, splitReadingSentences, tokenizeReadingWords, type ReadingWordStatus } from "@/lib/reading-alignment";
import { savePronunciationAttemptToCloud } from "@/lib/supabase/sync";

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

const readingApiUrl = (process.env.NEXT_PUBLIC_LINGO_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const maximumAudioBytes = 10 * 1024 * 1024;
const maximumRecordingDurationMs = 58_000;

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
  const [microphonePending, setMicrophonePending] = useState(false);
  const [recognitionSupported, setRecognitionSupported] = useState<boolean | null>(null);
  const [mediaRecordingSupported, setMediaRecordingSupported] = useState<boolean | null>(null);
  const [transcript, setTranscript] = useState("");
  const [sentenceTranscript, setSentenceTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [assessment, setAssessment] = useState<PronunciationAssessmentResult | null>(null);
  const [assessmentPending, setAssessmentPending] = useState(false);
  const [assessmentErrorKey, setAssessmentErrorKey] = useState<TranslationKey | null>(null);
  const [assessmentRetryAfter, setAssessmentRetryAfter] = useState<number | null>(null);
  const [audioFinalized, setAudioFinalized] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordedBytesRef = useRef(0);
  const recordedDurationRef = useRef(0);
  const recordingStartedAtRef = useRef<number | null>(null);
  const recordingLimitTimerRef = useRef<number | null>(null);
  const recordingAbortReasonRef = useRef<TranslationKey | null>(null);
  const transcriptRef = useRef("");
  const sentenceTranscriptRef = useRef("");
  const completedSentenceTranscriptsRef = useRef<string[]>([]);
  const finishRequestedRef = useRef(false);
  const recognitionErrorRef = useRef(false);
  const completionRecordedRef = useRef(false);

  const sentences = useMemo(() => splitReadingSentences(passage), [passage]);
  const currentSentence = sentences[Math.min(sentenceIndex, Math.max(sentences.length - 1, 0))] ?? passage;

  function pauseRecordingTimer() {
    if (recordingLimitTimerRef.current !== null) {
      window.clearTimeout(recordingLimitTimerRef.current);
      recordingLimitTimerRef.current = null;
    }
    if (recordingStartedAtRef.current !== null) {
      recordedDurationRef.current += Date.now() - recordingStartedAtRef.current;
      recordingStartedAtRef.current = null;
    }
  }

  function startRecordingTimer() {
    if (recordingStartedAtRef.current !== null) return;
    const remaining = maximumRecordingDurationMs - recordedDurationRef.current;
    recordingStartedAtRef.current = Date.now();
    recordingLimitTimerRef.current = window.setTimeout(() => {
      recordingLimitTimerRef.current = null;
      recordedDurationRef.current = maximumRecordingDurationMs;
      recordingStartedAtRef.current = null;
      recordingAbortReasonRef.current = "readingAssessmentTooLong";
      finishReading();
    }, Math.max(0, remaining));
  }

  function pauseAudioRecording() {
    pauseRecordingTimer();
    if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.pause();
  }

  function stopAudioRecording() {
    pauseRecordingTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
      return;
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }

  async function submitAssessment(blob: Blob) {
    const baseMimeType = blob.type.split(";")[0] || "audio/webm";
    const extensions: Record<string, string> = {
      "audio/webm": "webm",
      "audio/ogg": "ogg",
      "audio/mp4": "m4a",
      "audio/wav": "wav",
      "audio/mpeg": "mp3",
      "audio/flac": "flac",
    };
    const extension = extensions[baseMimeType];
    if (!extension) {
      setAssessmentErrorKey("readingAssessmentInvalidAudio");
      return;
    }

    setAssessmentPending(true);
    setAssessmentErrorKey(null);
    setAssessmentRetryAfter(null);
    const formData = new FormData();
    formData.append("audio", blob, `reading.${extension}`);
    formData.append("sentence", passage);
    formData.append("language_code", target);

    try {
      const response = await fetch(`${readingApiUrl}/reading/pronunciation-assessment`, {
        method: "POST",
        body: formData,
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = typeof payload === "object" && payload !== null && "detail" in payload && typeof payload.detail === "string"
          ? payload.detail
          : "";
        if (response.status === 429) {
          const retryAfter = Number.parseInt(response.headers.get("Retry-After") ?? "", 10);
          if (Number.isFinite(retryAfter) && retryAfter >= 0) setAssessmentRetryAfter(retryAfter);
        }
        const errorKeys: Record<string, TranslationKey> = {
          pronunciation_not_configured: "readingAssessmentNotConfigured",
          pronunciation_provider_auth_error: "readingAssessmentNotConfigured",
          pronunciation_quota_exceeded: "readingAssessmentQuotaExceeded",
          pronunciation_subscription_required: "readingAssessmentSubscriptionRequired",
          pronunciation_rate_limited: "readingAssessmentRateLimited",
          pronunciation_audio_too_large: "readingAssessmentTooLarge",
          pronunciation_invalid_audio: "readingAssessmentInvalidAudio",
          pronunciation_service_unavailable: "readingAssessmentUnavailable",
          pronunciation_provider_error: "readingAssessmentUnavailable",
          pronunciation_invalid_provider_response: "readingAssessmentError",
        };
        setAssessmentErrorKey(errorKeys[detail] ?? (response.status === 429
          ? "readingAssessmentRateLimited"
          : response.status === 413
            ? "readingAssessmentTooLarge"
            : response.status >= 500
              ? "readingAssessmentUnavailable"
              : "readingAssessmentError"));
        return;
      }
      if (!isPronunciationAssessmentResult(payload)) {
        setAssessmentErrorKey("readingAssessmentError");
        return;
      }
      setAssessment(payload);
      void savePronunciationAttemptToCloud(target, passage, payload).catch(() => undefined);
    } catch {
      setAssessmentErrorKey("readingAssessmentUnavailable");
    } finally {
      setAssessmentPending(false);
    }
  }

  const startRecognition = useCallback(async () => {
    setMicrophonePending(true);
    const Recognition = getRecognitionConstructor();
    try {
      let stream = mediaStreamRef.current;
      if (!stream) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        recordedChunksRef.current = [];
        recordedBytesRef.current = 0;
        recordedDurationRef.current = 0;
        recordingAbortReasonRef.current = null;
        const supportedMimeType = typeof MediaRecorder.isTypeSupported === "function"
          ? ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((mimeType) => MediaRecorder.isTypeSupported(mimeType))
          : undefined;
        const recorder = new MediaRecorder(stream, supportedMimeType ? { mimeType: supportedMimeType } : undefined);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data.size === 0) return;
          recordedChunksRef.current.push(event.data);
          recordedBytesRef.current += event.data.size;
          if (recordedBytesRef.current > maximumAudioBytes) {
            recordingAbortReasonRef.current = "readingAssessmentTooLarge";
            finishRequestedRef.current = true;
            recognitionRef.current?.stop();
            setStatus("complete");
            stopAudioRecording();
          }
        };
        recorder.onstop = () => {
          mediaRecorderRef.current = null;
          mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
          mediaStreamRef.current = null;
          const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || "audio/webm" });
          setAudioFinalized(true);
          if (recordingAbortReasonRef.current) {
            setAssessmentErrorKey(recordingAbortReasonRef.current);
            return;
          }
          if (finishRequestedRef.current && blob.size > 0) void submitAssessment(blob);
          else if (finishRequestedRef.current) setAssessmentErrorKey("readingAssessmentUnassessable");
        };
        recorder.start(1000);
        startRecordingTimer();
      } else if (mediaRecorderRef.current?.state === "paused") {
        mediaRecorderRef.current.resume();
        startRecordingTimer();
      }

      finishRequestedRef.current = false;
      recognitionErrorRef.current = false;
      setErrorKey(null);
      setInterimTranscript("");

      if (Recognition) {
        const recognition = new Recognition();
        recognition.lang = getLanguage(target).speechLocale;
        recognition.continuous = mode === "passage";
        recognition.interimResults = true;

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
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          if (recognitionErrorRef.current) {
            if (finishRequestedRef.current) {
              setStatus("complete");
              stopAudioRecording();
            }
            return;
          }
          if (mode === "sentence") {
            completedSentenceTranscriptsRef.current[sentenceIndex] = sentenceTranscriptRef.current;
            transcriptRef.current = completedSentenceTranscriptsRef.current.filter(Boolean).join(" ");
            setTranscript(transcriptRef.current);
            if (finishRequestedRef.current) {
              setStatus("complete");
              stopAudioRecording();
            } else {
              pauseAudioRecording();
              setStatus("sentence-feedback");
            }
          } else if (finishRequestedRef.current) {
            setStatus("complete");
            stopAudioRecording();
          } else {
            pauseAudioRecording();
            setStatus("paused");
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          recognitionRef.current = null;
          recognitionErrorRef.current = true;
          setErrorKey("readingRecognitionError");
        }
      }
      setStatus("recording");
    } catch (error) {
      stopAudioRecording();
      const errorName = error instanceof DOMException ? error.name : "";
      setErrorKey(errorName === "NotAllowedError" || errorName === "SecurityError" ? "readingPermissionError" : "readingRecordingUnsupported");
      setStatus("error");
    } finally {
      setMicrophonePending(false);
    }
  }, [mode, passage, sentenceIndex, target]);

  useEffect(() => {
    setRecognitionSupported(Boolean(getRecognitionConstructor()));
    setMediaRecordingSupported(
      typeof navigator.mediaDevices?.getUserMedia === "function" && typeof MediaRecorder !== "undefined",
    );
    return () => {
      recognitionRef.current?.abort();
      if (recordingLimitTimerRef.current !== null) window.clearTimeout(recordingLimitTimerRef.current);
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        if (recorder.state !== "inactive") recorder.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === "go") {
      const timeout = window.setTimeout(() => {
        setCountdown(null);
        void startRecognition();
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
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorKey("readingRecordingUnsupported");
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
    pauseAudioRecording();
    recognitionRef.current.stop();
  }

  function finishReading() {
    setCountdown(null);
    finishRequestedRef.current = true;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      if (recognitionErrorRef.current) {
        setStatus("complete");
        stopAudioRecording();
      }
      return;
    }
    setStatus("complete");
    stopAudioRecording();
  }

  function continueToNextSentence() {
    if (sentenceIndex + 1 >= sentences.length) {
      finishReading();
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
    setAssessment(null);
    setAssessmentPending(false);
    setAssessmentErrorKey(null);
    setAssessmentRetryAfter(null);
    setAudioFinalized(false);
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
  const displayedWords = useMemo(() => tokenizeReadingWords(displayedText), [displayedText]);
  const wordStatuses = useMemo<ReadingWordStatus[]>(() => {
    if (assessment) {
      if (!assessment.assessable) return displayedWords.map(() => "pending");
      return displayedWords.map((word) => {
        const finding = assessment.words.find((candidate) =>
          candidate.char_start !== null
          && candidate.char_end !== null
          && candidate.char_start >= 0
          && candidate.char_start < word.end
          && candidate.char_end > word.start,
        );
        if (!finding) return "pending";
        const providerStatus = getPronunciationWordStatus(finding);
        if (providerStatus === "error") return "missed";
        if (providerStatus === "correct") return "correct";
        return "pending";
      });
    }
    if (recognitionSupported === false) return displayedWords.map(() => "pending");
    return alignReadingWords(displayedText, displayedTranscript, interimTranscript, isComplete || status === "sentence-feedback");
  }, [assessment, displayedWords, displayedText, displayedTranscript, interimTranscript, isComplete, recognitionSupported, status]);
  const matchedCount = wordStatuses.filter((wordStatus) => wordStatus === "correct").length;
  const uncertainCount = wordStatuses.filter((wordStatus) => wordStatus === "uncertain").length;
  const missedCount = wordStatuses.filter((wordStatus) => wordStatus === "missed").length;
  const needsReview = useMemo(() => {
    if (assessment) {
      if (!assessment.assessable) return [];
      const uniqueWords = new Set<string>();
      return tokenizeReadingWords(passage)
        .filter((word) => assessment.words.some((finding) =>
          finding.is_scored !== false
          && finding.is_error === true
          && finding.char_start !== null
          && finding.char_end !== null
          && finding.char_start >= 0
          && finding.char_start < word.end
          && finding.char_end > word.start,
        ))
        .filter(({ word }) => {
          const normalized = word.toLocaleLowerCase();
          if (uniqueWords.has(normalized)) return false;
          uniqueWords.add(normalized);
          return true;
        })
        .slice(0, 12);
    }
    if (isComplete || recognitionSupported === false) return [];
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
  }, [assessment, showWholePassage, passage, currentSentence, transcript, sentenceTranscript, isComplete, recognitionSupported, status]);

  useEffect(() => {
    if (!isComplete || !audioFinalized || assessmentPending || completionRecordedRef.current) return;
    completionRecordedRef.current = true;
    const activitySaved = recordLearningActivity("reading", tokenizeReadingWords(passage).length, target);
    const reviewWordsSaved = addReviewWords(needsReview.map(({ word }) => word), target, original);
    setStorageUnavailable(!activitySaved || !reviewWordsSaved);
  }, [isComplete, audioFinalized, assessmentPending, needsReview, passage, target, original]);

  let cursor = 0;
  const highlightedText = displayedWords.map((word, index) => {
    const leadingText = displayedText.slice(cursor, word.start);
    cursor = word.end;
    const wordStatus = wordStatuses[index] ?? "pending";
    const wordLabel = assessment && assessment.assessable
      ? getPronunciationWordStatus(assessment.words.find((finding) =>
        finding.char_start !== null
        && finding.char_end !== null
        && finding.char_start >= 0
        && finding.char_start < word.end
        && finding.char_end > word.start,
      ) ?? { is_error: null, is_scored: null }) === "unscored"
        ? t("readingWordUnscored")
        : t(wordStateLabels[wordStatus])
      : t(wordStateLabels[wordStatus]);
    return (
      <Fragment key={`${word.start}-${word.word}`}>
        {leadingText}
        <span aria-label={`${word.word}: ${wordLabel}`} className={`reading-word reading-word-${wordStatus}`} title={wordLabel}>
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

      <fieldset className="reading-mode-options" disabled={microphonePending || status === "recording" || countdown !== null || status === "sentence-feedback" || isComplete}>
        <legend>{t("readingModeLabel")}</legend>
        <label><input checked={mode === "sentence"} name="reading-mode" onChange={() => setMode("sentence")} type="radio" />{t("readingModeSentence")}</label>
        <label><input checked={mode === "passage"} name="reading-mode" onChange={() => setMode("passage")} type="radio" />{t("readingModePassage")}</label>
      </fieldset>

      <label className="reading-consent">
        <input checked={consent} disabled={microphonePending || status === "recording" || countdown !== null} onChange={(event) => setConsent(event.target.checked)} type="checkbox" />
        <span><strong>{t("readingSpeechConsentTitle")}</strong><span>{t("readingSpeechConsentText")}</span></span>
      </label>
      <p className="reading-hint reading-privacy-hint">{t("readingSpeechPrivacy")}</p>
      <p className="reading-hint reading-privacy-hint">{t("readingAssessmentMaxDuration")}</p>

      <div aria-live="assertive" className={`reading-countdown${countdown !== null ? " visible" : ""}`}>
        {countdown === "go" ? t("readingGo") : typeof countdown === "number" ? t("readingCountdown").replace("{count}", String(countdown)) : ""}
      </div>

      <div className="reading-session-controls">
        {status === "recording" ? (
          <>
            {mode === "passage" ? <button className="secondary-button" onClick={pauseReading} type="button"><Pause aria-hidden="true" size={14} />{t("readingPauseRecording")}</button> : null}
            <button className="stop-recording-button" onClick={finishReading} type="button"><Square aria-hidden="true" size={13} />{t("readingFinishRecording")}</button>
          </>
        ) : null}
        {countdown !== null ? <button className="secondary-button" onClick={() => setCountdown(null)} type="button">{t("readingCancelCountdown")}</button> : null}
        {status === "ready" || status === "error" ? (
          <button className="primary-button" disabled={!consent || mediaRecordingSupported === false || microphonePending} onClick={startCountdown} type="button">
            <Mic aria-hidden="true" size={16} />
            {t("readingStartRecording")}
          </button>
        ) : null}
        {status === "paused" ? <button className="primary-button" onClick={startCountdown} type="button"><Play aria-hidden="true" size={15} />{t("readingResumeRecording")}</button> : null}
        {status === "sentence-feedback" ? (
          <>
            <button className="secondary-button" onClick={retrySentence} type="button">{t("readingRetrySentence")}</button>
            <button className="primary-button" onClick={continueToNextSentence} type="button">{t("readingContinueSentence")}</button>
            <button className="secondary-button" onClick={finishReading} type="button">{t("readingFinishRecording")}</button>
          </>
        ) : null}
        {isComplete ? <button className="primary-button" disabled={assessmentPending} onClick={restartSession} type="button"><RotateCcw aria-hidden="true" size={15} />{t("readingRestartSession")}</button> : null}
      </div>

      {recognitionSupported === false ? <p className="reading-hint" role="status">{t("readingRecognitionUnsupported")}</p> : null}
      {mediaRecordingSupported === false ? <p className="reading-error" role="alert">{t("readingRecordingUnsupported")}</p> : null}
      {microphonePending ? <p className="reading-assessment-status" role="status">{t("readingMicrophoneRequesting")}</p> : null}
      {errorKey ? <p aria-live="polite" className="reading-error" role="alert">{t(errorKey)}</p> : null}
      {isComplete && storageUnavailable ? <p aria-live="polite" className="module-notice" role="status">{t("learningStorageUnavailable")}</p> : null}
      {status === "sentence-feedback" ? <p className="reading-hint">{t("readingSentenceLabel").replace("{current}", String(sentenceIndex + 1)).replace("{total}", String(sentences.length))}. {t("readingSentenceFeedback")}</p> : null}
      {assessmentPending ? <p className="reading-assessment-status" role="status">{t("readingAssessmentLoading")}</p> : null}
      {assessmentErrorKey ? <p className="reading-error" role="alert">{t(assessmentErrorKey)}</p> : null}
      {assessmentRetryAfter !== null ? <p className="reading-hint" role="status">{t("readingAssessmentRetryAfter").replace("{seconds}", String(assessmentRetryAfter))}</p> : null}

      <p className="reading-session-passage reading-highlighted-passage" lang={target}>
        {highlightedText}{displayedText.slice(cursor)}
      </p>

      {!assessment ? (
        <div aria-label={t("readingFeedbackTitle")} className="reading-feedback-summary" role="group">
          <span className="reading-word-legend reading-word-correct">{t("readingMatchedCount").replace("{count}", String(matchedCount))}</span>
          <span className="reading-word-legend reading-word-uncertain">{t("readingUncertainCount").replace("{count}", String(uncertainCount))}</span>
          {isComplete || status === "sentence-feedback" ? <span className="reading-word-legend reading-word-missed">{t("readingMissedCount").replace("{count}", String(missedCount))}</span> : null}
        </div>
      ) : null}

      {!assessment ? <p className="reading-alignment-notice">{t("readingAlignmentNotice")}</p> : null}

      <section aria-labelledby="reading-transcript-heading" className="reading-transcript-panel">
        <h3 id="reading-transcript-heading">{t("readingTranscriptTitle")}</h3>
        <p aria-live="polite" lang={target}>{transcript || interimTranscript || t("readingTranscriptEmpty")}{interimTranscript && transcript ? ` ${interimTranscript}` : ""}</p>
      </section>

      {assessment ? (
        <section aria-labelledby="reading-assessment-heading" className="reading-pronunciation-assessment">
          <h3 id="reading-assessment-heading">{t("readingAssessmentTitle")}</h3>
          {!assessment.assessable ? (
            <p className="reading-assessment-unassessable" role="status">
              {assessment.reason === "no_speech" ? t("readingAssessmentNoSpeech") : assessment.reason === "noisy" ? t("readingAssessmentNoisy") : assessment.reason === "mismatch" ? t("readingAssessmentMismatch") : t("readingAssessmentUnassessable")}
            </p>
          ) : (
            <>
              <div className="reading-assessment-scores">
                <div className="reading-assessment-overall">
                  <span>{t("readingAssessmentOverall")}</span>
                  <strong>{Math.round(assessment.overall * 100)}%</strong>
                </div>
                <div><span>{t("readingAssessmentAccuracy")}</span><strong>{Math.round(assessment.accuracy * 100)}%</strong></div>
                {assessment.fluency !== null ? <div><span>{t("readingAssessmentFluency")}</span><strong>{Math.round(assessment.fluency * 100)}%</strong></div> : null}
                <div><span>{t("readingAssessmentCompleteness")}</span><strong>{Math.round(assessment.completeness * 100)}%</strong></div>
              </div>
              {assessment.quota.limit !== null && assessment.quota.remaining !== null ? (
                <p className="reading-assessment-quota">{t("readingAssessmentQuotaRemaining").replace("{remaining}", assessment.quota.remaining).replace("{limit}", assessment.quota.limit)}</p>
              ) : null}
              {assessment.transcript ? (
                <div className="reading-assessment-transcript">
                  <h4>{t("readingAssessmentTranscript")}</h4>
                  <p lang={target}>{assessment.transcript}</p>
                </div>
              ) : null}
              <p className="reading-assessment-notice">{t("readingAssessmentNotice")}</p>
              <div className="reading-assessment-word-list">
                {assessment.words.map((word, index) => {
                  const wordStatus = getPronunciationWordStatus(word);
                  return (
                    <details className="reading-assessment-word" key={`${word.start_ms ?? "x"}-${word.text}-${index}`}>
                      <summary>
                        <span lang={target}>{word.text}</span>
                        {wordStatus === "error" ? <span className="assessment-error-badge">{t("readingAssessmentWordError")}</span> : null}
                        {wordStatus === "unscored" ? <span className="assessment-neutral-badge">{t("readingAssessmentWordUnscored")}</span> : null}
                        {word.accuracy !== null && word.is_scored === true ? <strong>{Math.round(word.accuracy * 100)}%</strong> : null}
                      </summary>
                      {word.syllables.length > 0 ? (
                        <div className="reading-assessment-syllables">
                          <h4>{t("readingAssessmentSyllables")}</h4>
                          {word.syllables.map((syllable, syllableIndex) => (
                            <div className={`reading-assessment-syllable${syllable.is_scored === true && (syllable.is_error === true || syllable.prosody?.is_error) ? " is-error" : syllable.is_scored === true && syllable.accuracy !== null && syllable.accuracy < 0.7 ? " is-hint" : ""}`} key={`${syllable.start_ms ?? "x"}-${syllable.text}-${syllableIndex}`}>
                              <strong lang={target}>{syllable.text}{syllable.reading ? ` (${syllable.reading})` : ""}</strong>
                              <span>{t("readingAssessmentExpected")}: {syllable.expected_ipa ?? "—"}</span>
                              <span>{t("readingAssessmentHeard")}: {syllable.detected_ipa ?? "—"}</span>
                              {syllable.start_ms !== null && syllable.end_ms !== null ? <span>{t("readingAssessmentTiming")}: {(syllable.start_ms / 1000).toFixed(2)}–{(syllable.end_ms / 1000).toFixed(2)} s</span> : null}
                              {syllable.accuracy !== null && syllable.is_scored === true ? <span>{Math.round(syllable.accuracy * 100)}%</span> : <span>{t("readingAssessmentWordUnscored")}</span>}
                              {syllable.is_scored === true && syllable.prosody?.is_error ? <span>{`${syllable.prosody.kind}: ${syllable.prosody.heard} / ${syllable.prosody.expected}`}</span> : null}
                            </div>
                          ))}
                        </div>
                      ) : wordStatus === "unscored" ? <p className="reading-assessment-unscored">{t("readingAssessmentWordUnscored")}</p> : null}
                    </details>
                  );
                })}
              </div>
            </>
          )}
        </section>
      ) : null}

      {needsReview.length > 0 && (isComplete || status === "sentence-feedback") ? (
        <section aria-labelledby="reading-difficult-words-heading" className="reading-difficult-words">
          <h3 id="reading-difficult-words-heading">{t("readingDifficultWordsTitle")}</h3>
          <p>{t("readingDifficultWordsIntro")}</p>
          <ul>
            {needsReview.map(({ word, start }) => (
              <li key={`${start}-${word}`}>
                <span lang={target}>{word}</span>
                <button aria-label={`${t("readingSpeakWord")}: ${word}`} className="secondary-button" onClick={() => speakWord(word)} type="button">
                  <Volume2 aria-hidden="true" size={14} />
                  {t("readingSpeakWord")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {isComplete ? <p className="reading-session-complete">{t("readingSessionComplete")}</p> : null}
      <p className="module-notice reading-ai-notice"><Sparkles aria-hidden="true" size={15} /><span>{t("readingAiNotice")}</span></p>
      <p className="module-notice reading-ai-notice"><Sparkles aria-hidden="true" size={15} /><span>{t("readingComprehensionNotice")}</span></p>
    </section>
  );
}