"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/app/language-provider";
import { ProgressOverview } from "@/features/progress/progress-overview";
import { ReadingSession } from "@/features/reading/reading-session";
import { SpeakingPractice } from "@/features/speaking/speaking-practice";
import { VocabularyLibrary } from "@/features/vocabulary/vocabulary-library";
import { WritingPractice } from "@/features/writing/writing-practice";
import { getLanguage, languages, type LanguageCode } from "@/lib/languages";
import { useLearningData } from "@/lib/use-learning-data";
import type { TranslationKey } from "@/i18n/translations";

type Section = "dashboard" | "reading" | "writing" | "speaking" | "vocabulary" | "progress" | "settings";

const navigation: { id: Section; key: TranslationKey; icon: string }[] = [
  { id: "dashboard", key: "dashboard", icon: "⌂" },
  { id: "reading", key: "reading", icon: "▤" },
  { id: "writing", key: "writing", icon: "✎" },
  { id: "speaking", key: "speaking", icon: "◖" },
  { id: "vocabulary", key: "vocabulary", icon: "▧" },
  { id: "progress", key: "progress", icon: "↗" },
  { id: "settings", key: "settings", icon: "⚙" },
];

function LanguageSelect({
  value,
  onChange,
  label,
  id,
  exclude,
}: {
  value: LanguageCode;
  onChange: (value: LanguageCode) => void;
  label: string;
  id: string;
  exclude: LanguageCode;
}) {
  return (
    <select
      aria-label={label}
      className="language-select"
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value as LanguageCode)}
    >
      {languages.map((language) => (
        <option disabled={language.code === exclude} key={language.code} value={language.code}>
          {language.flag} {language.nativeName} · {language.name}
        </option>
      ))}
    </select>
  );
}

function LanguageFields({
  original,
  target,
  onOriginalChange,
  onTargetChange,
}: {
  original: LanguageCode;
  target: LanguageCode;
  onOriginalChange: (value: LanguageCode) => void;
  onTargetChange: (value: LanguageCode) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="language-fields">
      <div className="language-field">
        <label htmlFor="original-language">{t("originalLanguage")}</label>
        <p>{t("originalDescription")}</p>
        <LanguageSelect
          value={original}
          label={t("originalLanguage")}
          id="original-language"
          exclude={target}
          onChange={(value) => onOriginalChange(value === target ? original : value)}
        />
      </div>
      <div className="language-field">
        <label htmlFor="target-language">{t("targetLanguage")}</label>
        <p>{t("targetDescription")}</p>
        <LanguageSelect
          value={target}
          label={t("targetLanguage")}
          id="target-language"
          exclude={original}
          onChange={(value) => onTargetChange(value === original ? target : value)}
        />
      </div>
    </div>
  );
}

function Onboarding() {
  const { preferences, setPreferences, completeSetup, t } = useLanguage();
  const [original, setOriginal] = useState<LanguageCode>(preferences.original);
  const [target, setTarget] = useState<LanguageCode>(preferences.target);

  function startLearning() {
    if (original === target) return;
    setPreferences({ original, target });
    completeSetup();
  }

  return (
    <div className="onboarding-backdrop">
      <section aria-labelledby="onboarding-heading" aria-modal="true" className="onboarding-card" role="dialog">
        <div className="onboarding-brand">
          <Image alt={t("productName")} className="brand-logo" height={1024} src="/lingo_logo.png" width={1536} />
        </div>
        <h2 id="onboarding-heading">{t("onboardingTitle")}</h2>
        <p>{t("onboardingDetail")}</p>
        <LanguageFields
          original={original}
          target={target}
          onOriginalChange={setOriginal}
          onTargetChange={setTarget}
        />
        <div className="settings-actions">
          <span className="privacy-note">{t("privacyNote")}</span>
          <button className="primary-button" onClick={startLearning} type="button">
            {t("startJourney")}
          </button>
        </div>
      </section>
    </div>
  );
}

function Dashboard() {
  const { t } = useLanguage();
  const learningData = useLearningData();
  const shortcuts: { section: Exclude<Section, "dashboard" | "settings" | "vocabulary" | "progress">; description: TranslationKey; icon: string }[] = [
    { section: "reading", description: "moduleReadingIntro", icon: "▤" },
    { section: "writing", description: "moduleWritingIntro", icon: "✎" },
    { section: "speaking", description: "moduleSpeakingIntro", icon: "◖" },
  ];

  return (
    <>
      <p className="eyebrow">{t("homeEyebrow")}</p>
      <h1 className="page-title">{t("dashboard")}</h1>
      <section className="welcome-card">
        <div className="welcome-card-copy">
          <h2>{t("welcome")}</h2>
          <p>{t("welcomeDetail")}</p>
        </div>
        <div aria-hidden="true" className="welcome-illustration">
          <div className="illustration-orbit" />
          <div className="illustration-book">A<span />文</div>
          <i className="spark spark-one">✦</i>
          <i className="spark spark-two">✧</i>
        </div>
      </section>

      <div className="overview-grid">
        <section className="overview-card">
          <div className="card-heading">
            <h3>{t("yourActivity")}</h3>
            <span aria-hidden="true" className="card-symbol">◷</span>
          </div>
          <p className="empty-copy">{learningData.activities.length ? t("activityCount").replace("{count}", String(learningData.activities.length)) : t("activityEmpty")}</p>
        </section>
        <section className="overview-card">
          <div className="card-heading">
            <h3>{t("savedVocabulary")}</h3>
            <span aria-hidden="true" className="card-symbol">▧</span>
          </div>
          <p className="empty-copy">{learningData.words.length ? t("savedWordCount").replace("{count}", String(learningData.words.length)) : t("vocabularyEmpty")}</p>
        </section>
      </div>

      <div className="bottom-grid">
        <section className="recommend-card">
          <h3>{t("recommended")}</h3>
          <p>{t("recommendedDetail")}</p>
          <Link className="text-link" href="/reading">
            {t("exploreReading")} <span aria-hidden="true" className="link-arrow">→</span>
          </Link>
        </section>
        <section className="personal-card">
          <h3>{t("quickLinks")}</h3>
          <p>{t("quickLinksDetail")}</p>
          <Link className="text-link" href="/settings">
            {t("openSettings")} <span aria-hidden="true" className="link-arrow">→</span>
          </Link>
        </section>
      </div>

      <section aria-labelledby="learning-tools-heading" className="learning-tools">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{t("homeEyebrow")}</p>
            <h2 id="learning-tools-heading">{t("learningShortcuts")}</h2>
          </div>
          <span className="card-symbol" aria-hidden="true">✦</span>
        </div>
        <div className="shortcut-grid">
          {shortcuts.map(({ section, description, icon }) => (
            <Link className="shortcut-card" href={`/${section}`} key={section}>
              <span aria-hidden="true" className="shortcut-icon">{icon}</span>
              <h3>{t(section)}</h3>
              <p>{t(description)}</p>
              <span className="text-link">{t("openPractice")} <span aria-hidden="true" className="link-arrow">→</span></span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

function SettingsPage() {
  const { preferences, setPreferences, t } = useLanguage();
  return (
    <>
      <p className="eyebrow">{t("settings")}</p>
      <h1 className="page-title">{t("settingsTitle")}</h1>
      <p className="page-subtitle">{t("settingsDetail")}</p>
      <section className="settings-panel">
        <h2>{t("chooseLanguages")}</h2>
        <LanguageFields
          original={preferences.original}
          target={preferences.target}
          onOriginalChange={(original) => setPreferences({ ...preferences, original })}
          onTargetChange={(target) => setPreferences({ ...preferences, target })}
        />
        <p className="privacy-note">{t("privacyNote")}</p>
      </section>
    </>
  );
}

function PageHeading({ section, description }: { section: Exclude<Section, "dashboard" | "settings">; description: TranslationKey }) {
  const { t } = useLanguage();
  const icons: Record<Exclude<Section, "dashboard" | "settings">, string> = {
    reading: "▤",
    writing: "✎",
    speaking: "◖",
    vocabulary: "▧",
    progress: "↗",
  };
  return (
    <section aria-labelledby={`${section}-page-title`} className={`module-hero module-hero-${section}`}>
      <span aria-hidden="true" className="module-hero-icon">{icons[section]}</span>
      <div className="module-hero-copy">
        <p className="eyebrow">{t("homeEyebrow")}</p>
        <h1 className="page-title" id={`${section}-page-title`}>{t(section)}</h1>
        <p className="page-subtitle">{t(description)}</p>
      </div>
      <span aria-hidden="true" className="module-hero-decoration">{icons[section]}</span>
    </section>
  );
}

function LanguageContextCard() {
  const { preferences, t } = useLanguage();
  const original = getLanguage(preferences.original);
  const target = getLanguage(preferences.target);
  return (
    <div className="module-language-context">
      <span>{t("originalLanguage")} <strong>{original.flag} {original.nativeName}</strong></span>
      <span aria-hidden="true" className="pill-arrow">→</span>
      <span>{t("targetLanguage")} <strong>{target.flag} {target.nativeName}</strong></span>
    </div>
  );
}

type ReadingDocumentPage = {
  number: number;
  text: string;
  paragraphs?: { text: string; style: string; runs: { text: string; bold: boolean | null; italic: boolean | null }[] }[];
};
type ImportedReadingDocument = { title: string; kind: "pdf" | "docx" | "text" | "webpage"; pages: ReadingDocumentPage[]; text_available?: boolean };
type ReadingSource = "paste" | "file" | "url";

const readingApiUrl = (process.env.NEXT_PUBLIC_LINGO_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const passageMinimumWords = 50;
const passageMaximumWords = 250;

function countWords(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

function ReadingPage() {
  const { preferences, t } = useLanguage();
  const [source, setSource] = useState<ReadingSource>("paste");
  const [pastedText, setPastedText] = useState("");
  const [webpageUrl, setWebpageUrl] = useState("");
  const [readingDocument, setReadingDocument] = useState<ImportedReadingDocument | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [passageDraft, setPassageDraft] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => () => {
    if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
  }, [pdfPreviewUrl]);

  const page = readingDocument?.pages[currentPage - 1];
  const wordCount = countWords(passageDraft);
  const passageIsValid = wordCount >= passageMinimumWords && wordCount <= passageMaximumWords;

  async function importContent(path: string, options: RequestInit, uploadedFile?: File) {
    setIsImporting(true);
    setUploadProgress(uploadedFile ? 0 : null);
    setErrorKey(null);
    setSessionReady(false);
    try {
      const response = uploadedFile
        ? await new Promise<Response>((resolve, reject) => {
          const request = new XMLHttpRequest();
          request.open("POST", `${readingApiUrl}${path}`);
          request.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable) setUploadProgress(Math.round((event.loaded / event.total) * 100));
          });
          request.addEventListener("load", () => resolve(new Response(request.responseText, { status: request.status })));
          request.addEventListener("error", () => reject(new Error("Upload failed")));
          request.send(options.body as FormData);
        })
        : await fetch(`${readingApiUrl}${path}`, options);
      const result = await response.json() as ImportedReadingDocument | { detail?: string };
      if (!response.ok) {
        const code = "detail" in result ? result.detail : undefined;
        const errorKeys: Record<string, TranslationKey> = {
          unsupported_type: "readingErrorUnsupported",
          file_too_large: "readingErrorLarge",
          text_too_large: "readingErrorLarge",
          webpage_too_large: "readingErrorLarge",
          document_too_large: "readingErrorLarge",
          invalid_document: "readingErrorInvalid",
          empty_document: "readingErrorEmpty",
          too_many_pages: "readingErrorPages",
          unsafe_url: "readingErrorUrl",
          redirect_not_allowed: "readingErrorUrl",
          unsupported_webpage: "readingErrorWebpage",
        };
        setErrorKey((code && errorKeys[code]) || "readingErrorUnavailable");
        return;
      }
      const document = result as ImportedReadingDocument;
      setReadingDocument(document);
      setCurrentPage(1);
      setPassageDraft("");
      setSelectedText("");
      setPdfPreviewUrl(uploadedFile && document.kind === "pdf" ? URL.createObjectURL(uploadedFile) : null);
    } catch {
      setErrorKey("readingErrorUnavailable");
    } finally {
      setIsImporting(false);
      setUploadProgress(null);
    }
  }

  function importPastedText() {
    void importContent("/reading/import/text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: pastedText }),
    });
  }

  function importFile(file?: File) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setErrorKey("readingErrorLarge");
      return;
    }
    const body = new FormData();
    body.append("file", file);
    void importContent("/reading/import/file", { method: "POST", body }, file);
  }

  function importWebpage() {
    void importContent("/reading/import/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: webpageUrl }),
    });
  }

  function captureSelection() {
    const selection = window.getSelection()?.toString().trim();
    if (selection) {
      setSelectedText(selection);
      setPassageDraft(selection);
      setSessionReady(false);
    }
  }

  function chooseNewSource(nextSource: ReadingSource) {
    setSource(nextSource);
    setErrorKey(null);
  }

  function clearDocument() {
    setReadingDocument(null);
    setPdfPreviewUrl(null);
    setPassageDraft("");
    setSelectedText("");
    setErrorKey(null);
    setSessionReady(false);
  }

  return (
    <>
      <section aria-labelledby="reading-page-title" className="reading-page-hero">
        <div aria-hidden="true" className="reading-hero-icon">▤</div>
        <div className="reading-hero-copy">
          <p className="eyebrow">{t("homeEyebrow")}</p>
          <h1 className="page-title" id="reading-page-title">{t("reading")}</h1>
          <p className="page-subtitle">{t("moduleReadingIntro")}</p>
        </div>
      </section>

      <div className="reading-layout-grid">
        <section aria-labelledby="reading-sources-heading" className="reading-workflow">
          <div className="section-heading">
            <div>
              <h2 id="reading-sources-heading">{t("chooseReadingSource")}</h2>
              <p>{t("readingNext")}</p>
            </div>
            <span className="status-badge"><span />{t("readingReadyLabel")}</span>
          </div>

          <div aria-label={t("chooseReadingSource")} className="reading-source-tabs" role="tablist">
            {(["paste", "file", "url"] as const).map((item) => {
              const labels: Record<ReadingSource, TranslationKey> = {
                paste: "readingPasteTitle",
                file: "readingFileTitle",
                url: "readingWebTitle",
              };
              const icons: Record<ReadingSource, string> = { paste: "▤", file: "↑", url: "↗" };
              return (
                <button
                  aria-selected={source === item}
                  className={`reading-source-tab${source === item ? " active" : ""}`}
                  key={item}
                  disabled={isImporting}
                  onClick={() => chooseNewSource(item)}
                  role="tab"
                  type="button"
                >
                  <span aria-hidden="true" className="reading-source-icon">{icons[item]}</span>{t(labels[item])}
                </button>
              );
            })}
          </div>

          <div className="reading-import-panel">
            {source === "paste" ? (
              <div className="reading-import-content">
                <label htmlFor="reading-paste">{t("readingPasteTitle")}</label>
                <p>{t("readingPasteDetail")}</p>
                <textarea
                  id="reading-paste"
                  lang={preferences.target}
                  maxLength={200_000}
                  onChange={(event) => setPastedText(event.target.value)}
                  placeholder={t("readingPastePlaceholder")}
                  value={pastedText}
                />
                <button className="primary-button" disabled={isImporting || !pastedText.trim()} onClick={importPastedText} type="button">
                  {isImporting ? t("readingImporting") : t("readingImportText")}
                </button>
              </div>
            ) : null}
            {source === "file" ? (
              <div
                aria-label={t("readingFileTitle")}
                className="reading-file-dropzone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  importFile(event.dataTransfer.files[0]);
                }}
              >
                <span aria-hidden="true" className="reading-upload-icon">↑</span>
                <strong>{t("readingFileTitle")}</strong>
                <p>{t("readingFileDetail")}</p>
                <label className="reading-file-picker" htmlFor="reading-file">{t("readingChooseFile")}</label>
                <input aria-label={t("readingChooseFile")} className="reading-file-input" accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" disabled={isImporting} id="reading-file" onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  importFile(file);
                }} type="file" />
                <p className="reading-hint">{t("readingFileLimit")}</p>
              </div>
            ) : null}
            {source === "url" ? (
              <div className="reading-import-content">
                <label htmlFor="reading-url">{t("readingUrlLabel")}</label>
                <p>{t("readingWebDetail")}</p>
                <div className="reading-url-row">
                  <input autoComplete="url" id="reading-url" onChange={(event) => setWebpageUrl(event.target.value)} placeholder={t("readingUrlPlaceholder")} type="url" value={webpageUrl} />
                  <button className="primary-button" disabled={isImporting || !webpageUrl.trim()} onClick={importWebpage} type="button">
                    {isImporting ? t("readingImporting") : t("readingFetchPage")}
                  </button>
                </div>
                <p className="reading-hint">{t("readingUrlSafety")}</p>
              </div>
            ) : null}
            {uploadProgress !== null ? (
              <div aria-live="polite" className="reading-upload-progress">
                <progress aria-label={t("readingImporting")} max={100} value={uploadProgress} />
                <span>{t("readingUploadProgress").replace("{percent}", String(uploadProgress))}</span>
              </div>
            ) : null}
            {isImporting ? <p aria-live="polite" className="reading-loading">{t("readingImporting")}</p> : null}
            {errorKey ? <p aria-live="polite" className="reading-error" role="alert">{t(errorKey)}</p> : null}
          </div>
        </section>
        <aside aria-labelledby="reading-how-heading" className="reading-how-card">
          <h2 id="reading-how-heading"><span aria-hidden="true">✦</span>{t("readingHowItWorks")}</h2>
          <ol>
            <li><span>1</span>{t("readingStepImport")}</li>
            <li><span>2</span>{t("readingStepSelect")}</li>
            <li><span>3</span>{t("readingStepRead")}</li>
            <li><span>4</span>{t("readingStepReview")}</li>
          </ol>
          <div className="reading-how-wave" aria-hidden="true"><span>∿</span><i>●</i><span>∿</span></div>
          <p>{t("readingHowNote")}</p>
        </aside>
      </div>

      {readingDocument ? (
        <section aria-labelledby="reading-preview-heading" className="reading-preview-panel">
          <div className="reading-preview-heading">
            <div>
              <p className="eyebrow">{t("readingDocumentPreview")}</p>
              <h2 id="reading-preview-heading">{readingDocument.title}</h2>
            </div>
            <button className="secondary-button" onClick={clearDocument} type="button">{t("readingChooseNew")}</button>
          </div>
          {readingDocument.kind === "pdf" && pdfPreviewUrl ? (
            <div className="pdf-preview-wrap">
              <iframe className="pdf-preview" src={`${pdfPreviewUrl}#page=${currentPage}`} title={`${readingDocument.title} PDF preview`} />
              <p className="reading-hint">{t("readingPdfPreviewHint")}</p>
            </div>
          ) : null}
          <div className="reading-page-controls">
            <button aria-label={t("readingPreviousPage")} className="secondary-button" disabled={currentPage <= 1} onClick={() => setCurrentPage((pageNumber) => Math.max(1, pageNumber - 1))} type="button">← {t("readingPreviousPage")}</button>
            <label htmlFor="reading-page-number">{t("readingPageLabel")}</label>
            <input id="reading-page-number" max={readingDocument.pages.length} min={1} onChange={(event) => {
              const nextPage = Number(event.target.value);
              if (Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= readingDocument.pages.length) setCurrentPage(nextPage);
            }} type="number" value={currentPage} />
            <span>{t("readingPageOf").replace("{total}", String(readingDocument.pages.length))}</span>
            <button aria-label={t("readingNextPage")} className="secondary-button" disabled={currentPage >= readingDocument.pages.length} onClick={() => setCurrentPage((pageNumber) => Math.min(readingDocument.pages.length, pageNumber + 1))} type="button">{t("readingNextPage")} →</button>
          </div>
          <div className="reading-document-text" lang={preferences.target} onMouseUp={captureSelection} onTouchEnd={captureSelection}>
            <p className="reading-selection-help">{t("readingSelectHint")}</p>
            {page?.paragraphs?.length ? (
              <div className="reading-docx-text">
                {page.paragraphs.map((paragraph, index) => (
                  <p className={/^heading\s/i.test(paragraph.style) ? "reading-docx-heading" : undefined} key={`${paragraph.style}-${index}`}>
                    {paragraph.runs.length ? paragraph.runs.map((run, runIndex) => (
                      <span key={runIndex} style={{ fontWeight: run.bold ? 650 : undefined, fontStyle: run.italic ? "italic" : undefined }}>{run.text}</span>
                    )) : paragraph.text}
                  </p>
                ))}
              </div>
            ) : page?.text ? <p className="reading-page-text">{page.text}</p> : <p className="reading-empty-page">{t("readingNoExtractedText")}</p>}
          </div>

          <div className="reading-passage-editor">
            <div className="reading-passage-heading">
              <div>
                <h3>{t("readingSelectPassage")}</h3>
                <p>{t("readingSelectionDetail")}</p>
              </div>
              <span className={`word-count${passageIsValid ? " valid" : ""}`}>{t("readingWordCount").replace("{count}", String(wordCount))}</span>
            </div>
            <textarea
              aria-label={t("readingManualText")}
              lang={preferences.target}
              onChange={(event) => {
                setPassageDraft(event.target.value);
                setSessionReady(false);
              }}
              placeholder={t("readingManualText")}
              value={passageDraft}
            />
            {selectedText ? <p className="reading-hint">{t("readingTextSelected")}</p> : null}
            <div aria-live="polite" className="reading-passage-status">
              {wordCount < passageMinimumWords ? t("readingPassageTooShort") : null}
              {wordCount > passageMaximumWords ? t("readingPassageTooLong") : null}
              {passageIsValid ? t("readingPassageReady") : null}
            </div>
            <button className="primary-button" disabled={!passageIsValid} onClick={() => setSessionReady(true)} type="button">{t("readingStartSession")}</button>
          </div>
        </section>
      ) : null}

      {sessionReady && passageIsValid ? (
        <ReadingSession
          original={preferences.original}
          passage={passageDraft}
          target={preferences.target}
          title={readingDocument?.title ?? t("readingPasteTitle")}
        />
      ) : null}
    </>
  );
}

function WritingPage() {
  const { t } = useLanguage();
  const writingActivities = useLearningData().activities.filter((activity) => activity.kind === "writing");
  const wordsWritten = writingActivities.reduce((total, activity) => total + activity.words, 0);
  return (
    <>
      <PageHeading description="moduleWritingIntro" section="writing" />
      <div className="module-layout writing-page-layout">
        <WritingPractice />
        <aside aria-labelledby="writing-progress-heading" className="module-aside">
          <section className="module-side-card writing-progress-card">
            <h2 id="writing-progress-heading">{t("writingProgressTitle")}</h2>
            <div className="writing-progress-stats">
              <div><strong>{writingActivities.length}</strong><span>{t("writingSessionsRecorded")}</span></div>
              <div><strong>{wordsWritten}</strong><span>{t("writingWordsRecorded")}</span></div>
            </div>
            <p className="module-side-note">{t("progressLocalNotice")}</p>
          </section>
          <section className="module-side-card module-tip-card">
            <span aria-hidden="true" className="module-tip-icon">✦</span>
            <h2>{t("writingTipTitle")}</h2>
            <p>{t("writingTipDetail")}</p>
          </section>
        </aside>
      </div>
    </>
  );
}

function SpeakingPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageHeading description="moduleSpeakingIntro" section="speaking" />
      <div className="module-layout speaking-page-layout">
        <SpeakingPractice />
        <aside aria-labelledby="speaking-tips-heading" className="module-aside">
          <section className="module-side-card speaking-tips-card">
            <h2 id="speaking-tips-heading"><span aria-hidden="true">✦</span>{t("speakingTipsTitle")}</h2>
            <ul>
              <li>{t("speakingTipClear")}</li>
              <li>{t("speakingTipSentence")}</li>
              <li>{t("speakingTipVocabulary")}</li>
              <li>{t("speakingTipMistakes")}</li>
            </ul>
            <div aria-hidden="true" className="sound-wave"><i /><i /><i /><i /><i /><i /><i /></div>
            <p className="module-side-note">{t("speakingDemonstration")}</p>
          </section>
        </aside>
      </div>
    </>
  );
}

function VocabularyPage() {
  return (
    <>
      <PageHeading description="moduleVocabularyIntro" section="vocabulary" />
      <VocabularyLibrary />
    </>
  );
}

function ProgressPage() {
  return (
    <>
      <PageHeading description="moduleProgressIntro" section="progress" />
      <ProgressOverview />
    </>
  );
}

function ModulePage({ section }: { section: Exclude<Section, "dashboard" | "settings"> }) {
  switch (section) {
    case "reading": return <ReadingPage />;
    case "writing": return <WritingPage />;
    case "speaking": return <SpeakingPage />;
    case "vocabulary": return <VocabularyPage />;
    case "progress": return <ProgressPage />;
  }
}

function AppLink({ section, compact = false }: { section: Section; compact?: boolean }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const item = navigation.find((link) => link.id === section)!;
  const href = section === "dashboard" ? "/" : `/${section}`;
  const active = section === "dashboard" ? pathname === "/" : pathname === href;

  return (
    <Link aria-current={active ? "page" : undefined} className={`${compact ? "bottom-link" : "nav-link"}${active ? " active" : ""}`} href={href}>
      <span aria-hidden="true" className={compact ? "bottom-link-icon" : "nav-icon"}>{item.icon}</span>
      <span>{t(item.key)}</span>
    </Link>
  );
}

export function LingoApp({ section: rawSection }: { section?: string }) {
  const { preferences, setPreferences, t, isReady, hasCompletedSetup } = useLanguage();
  const validSections = navigation.map(({ id }) => id);
  const section = validSections.includes(rawSection as Section) ? rawSection as Section : "dashboard";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link aria-label={t("productName")} className="brand" href="/">
          <Image alt="" className="brand-logo" height={1024} src="/lingo_logo.png" width={1536} />
        </Link>
        <p className="brand-tagline">{t("tagline")}</p>
        <p className="nav-label">{t("homeEyebrow")}</p>
        <nav aria-label={t("dashboard")} className="nav-list">
          {navigation.filter(({ id }) => id !== "settings").map(({ id }) => <AppLink key={id} section={id} />)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><div className="note-dot" /><p>{t("footerNote")}</p></div>
          <AppLink section="settings" />
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <Link aria-label={t("productName")} className="mobile-brand" href="/">
            <Image alt="" className="brand-logo" height={1024} src="/lingo_logo.png" width={1536} />
          </Link>
          <span className="topbar-kicker">{t("tagline")}</span>
          <div className="topbar-language-controls">
            <label className="topbar-language-field">
              <span>{t("originalLanguage")}:</span>
              <LanguageSelect
                value={preferences.original}
                label={t("originalLanguage")}
                id="topbar-original-language"
                exclude={preferences.target}
                onChange={(original) => setPreferences({ ...preferences, original })}
              />
            </label>
            <span aria-hidden="true" className="pill-arrow">→</span>
            <label className="topbar-language-field">
              <span>{t("targetLanguage")}:</span>
              <LanguageSelect
                value={preferences.target}
                label={t("targetLanguage")}
                id="topbar-target-language"
                exclude={preferences.original}
                onChange={(target) => setPreferences({ ...preferences, target })}
              />
            </label>
          </div>
        </header>

        <main className="content">
          {section === "dashboard" ? <Dashboard /> : null}
          {section === "settings" ? <SettingsPage /> : null}
          {section !== "dashboard" && section !== "settings" ? <ModulePage section={section} /> : null}
          <footer className="page-footer">{t("footerNote")}</footer>
        </main>
      </div>

      <nav aria-label={t("dashboard")} className="bottom-nav">
        {navigation.map(({ id }) => <AppLink key={id} compact section={id} />)}
      </nav>
      {isReady && !hasCompletedSetup ? <Onboarding /> : null}
    </div>
  );
}