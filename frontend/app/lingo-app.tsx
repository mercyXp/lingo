"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Cloud,
  CloudOff,
  Compass,
  FileText,
  Flame,
  FolderOpen,
  Globe,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mic,
  PenLine,
  RefreshCw,
  RotateCw,
  Settings,
  Sparkles,
  Trash2,
  TrendingUp,
  UploadCloud,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/app/auth-provider";
import { useLanguage } from "@/app/language-provider";
import { AuthModal } from "@/components/auth-modal";
import { SiteFooter } from "@/components/site-footer";
import { ProgressOverview } from "@/features/progress/progress-overview";
import { ReadingSession } from "@/features/reading/reading-session";
import { READING_HANDOFF_KEY, ResourcesHub } from "@/features/resources/resources-hub";
import { SpeakingPractice } from "@/features/speaking/speaking-practice";
import { VocabularyLibrary } from "@/features/vocabulary/vocabulary-library";
import { WritingPractice } from "@/features/writing/writing-practice";
import { getDemoReadingMaterials } from "@/lib/demo-seed";
import { getLanguage, languages, type LanguageCode } from "@/lib/languages";
import {
  deleteReadingMaterialFromCloud,
  fetchReadingMaterialsFromCloud,
  getSignedReadingFileUrl,
  saveReadingMaterialToCloud,
  type SavedReadingMaterial,
} from "@/lib/supabase/sync";
import { useLearningData } from "@/lib/use-learning-data";
import type { TranslationKey } from "@/i18n/translations";

type Section = "dashboard" | "reading" | "writing" | "speaking" | "vocabulary" | "progress" | "resources" | "settings";

const navigation: { id: Section; key: TranslationKey; icon: LucideIcon }[] = [
  { id: "dashboard", key: "dashboard", icon: LayoutDashboard },
  { id: "reading", key: "reading", icon: BookOpen },
  { id: "writing", key: "writing", icon: PenLine },
  { id: "speaking", key: "speaking", icon: Mic },
  { id: "vocabulary", key: "vocabulary", icon: Layers },
  { id: "progress", key: "progress", icon: TrendingUp },
  { id: "resources", key: "resources", icon: Compass },
  { id: "settings", key: "settings", icon: Settings },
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
            <ArrowRight aria-hidden="true" size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}

function Dashboard() {
  const { preferences, t } = useLanguage();
  const { user, isDemo, activeEmail, syncStatus, openAuthModal, resetDemoData } = useAuth();
  const learningData = useLearningData();

  const originalLang = getLanguage(preferences.original);
  const targetLang = getLanguage(preferences.target);

  const readingWords = learningData.activities
    .filter((item) => item.kind === "reading")
    .reduce((total, item) => total + item.words, 0);
  const targetWords = learningData.words.filter((word) => word.target === preferences.target);
  const dueWords = targetWords.filter((word) => word.dueAt <= Date.now()).length;

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const activeDays = new Set(
    learningData.activities
      .filter((item) => item.occurredAt >= sevenDaysAgo)
      .map((item) => new Date(item.occurredAt).toDateString()),
  ).size;

  const recentActivities = [...learningData.activities]
    .sort((a, b) => b.occurredAt - a.occurredAt)
    .slice(0, 4);

  const shortcuts: {
    section: Exclude<Section, "dashboard" | "settings" | "progress">;
    description: TranslationKey;
    icon: LucideIcon;
    tone: string;
  }[] = [
    { section: "reading", description: "moduleReadingIntro", icon: BookOpen, tone: "blue" },
    { section: "writing", description: "moduleWritingIntro", icon: PenLine, tone: "violet" },
    { section: "speaking", description: "moduleSpeakingIntro", icon: Mic, tone: "emerald" },
    { section: "vocabulary", description: "moduleVocabularyIntro", icon: Layers, tone: "amber" },
  ];

  const kpis = [
    { label: t("progressWordsPracticed"), value: readingWords, icon: BookOpen, tone: "blue" },
    { label: t("progressSavedWords"), value: targetWords.length, icon: Layers, tone: "amber" },
    { label: t("dashboardDueLabel"), value: dueWords, icon: RotateCw, tone: "violet" },
    { label: t("dashboardStreakLabel"), value: activeDays, icon: Flame, tone: "emerald" },
  ] as const;

  return (
    <div className="dashboard-view">
      <section className="welcome-card">
        <div className="welcome-card-copy">
          <div className="welcome-pair-pill">
            <span>{originalLang.flag} {originalLang.nativeName}</span>
            <ArrowRight aria-hidden="true" size={13} />
            <span>{targetLang.flag} {targetLang.nativeName}</span>
          </div>
          <h1>{t("welcome")}</h1>
          <p>{t("welcomeDetail")}</p>
          <div className="welcome-cta-row">
            <Link className="primary-button" href="/reading">
              <BookOpen aria-hidden="true" size={16} />
              {t("startReading")}
            </Link>
            <Link className="secondary-button" href="/vocabulary">
              <Layers aria-hidden="true" size={15} />
              {t("vocabulary")}
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="welcome-illustration">
          <div className="illustration-orbit" />
          <div className="illustration-tile tile-front">
            <span>{targetLang.flag}</span>
            <strong>{targetLang.code.toUpperCase()}</strong>
          </div>
          <div className="illustration-tile tile-back">
            <span>{originalLang.flag}</span>
            <strong>{originalLang.code.toUpperCase()}</strong>
          </div>
          <Sparkles className="spark spark-one" size={18} />
          <Sparkles className="spark spark-two" size={14} />
        </div>
      </section>

      <div className="dashboard-kpi-grid">
        {kpis.map(({ label, value, icon: Icon, tone }) => (
          <section className={`dashboard-kpi-card tone-${tone}`} key={label}>
            <span aria-hidden="true" className="kpi-icon-badge"><Icon size={18} /></span>
            <div>
              <span className="kpi-label">{label}</span>
              <strong className="kpi-value">{value}</strong>
            </div>
          </section>
        ))}
      </div>

      <section aria-labelledby="learning-tools-heading" className="learning-tools">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{t("homeEyebrow")}</p>
            <h2 id="learning-tools-heading">{t("learningShortcuts")}</h2>
          </div>
          <Link className="text-link inline-header-link" href="/progress">
            {t("progress")} <ArrowRight aria-hidden="true" size={14} />
          </Link>
        </div>
        <div className="shortcut-grid shortcut-grid-4">
          {shortcuts.map(({ section, description, icon: Icon, tone }) => (
            <Link className={`shortcut-card tone-${tone}`} href={`/${section}`} key={section}>
              <span aria-hidden="true" className="shortcut-icon"><Icon size={19} /></span>
              <h3>{t(section)}</h3>
              <p>{t(description)}</p>
              <span className="text-link">{t("openPractice")} <ArrowRight aria-hidden="true" size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <div className="bottom-grid">
        <section className="recommend-card">
          <div className="card-heading">
            <h3>{t("yourActivity")}</h3>
            <span aria-hidden="true" className="card-symbol"><Clock3 size={16} /></span>
          </div>
          {recentActivities.length > 0 ? (
            <ul className="dashboard-activity-feed">
              {recentActivities.map((activity) => {
                const Icon = activity.kind === "reading" ? BookOpen : activity.kind === "writing" ? PenLine : Mic;
                return (
                  <li key={activity.id}>
                    <span aria-hidden="true" className="feed-icon"><Icon size={14} /></span>
                    <strong>{t(activity.kind)}</strong>
                    {activity.words > 0 ? <span className="feed-words">{activity.words} w</span> : null}
                    <time dateTime={new Date(activity.occurredAt).toISOString()}>
                      {new Intl.DateTimeFormat(preferences.original, { month: "short", day: "numeric" }).format(activity.occurredAt)}
                    </time>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty-copy">{t("activityEmpty")}</p>
          )}
          <Link className="text-link" href="/reading">
            {t("exploreReading")} <ArrowRight aria-hidden="true" size={14} />
          </Link>
        </section>

        <section className="personal-card cloud-highlight-card">
          <div className="card-heading">
            <h3>{t("cloudAccountTitle")}</h3>
            <span aria-hidden="true" className={`card-symbol${user || isDemo ? " is-synced" : ""}`}>
              {user || isDemo ? <Cloud size={16} /> : <CloudOff size={16} />}
            </span>
          </div>
          {user ? (
            <>
              <p>{t("cloudAccountSignedInAs")} <strong>{user.email}</strong></p>
              <div className="cloud-pill-row">
                <span className={`sync-status-pill status-${syncStatus}`}>
                  <span className="sync-dot" />
                  {syncStatus === "syncing" ? t("cloudSyncSyncing") : syncStatus === "error" ? t("cloudSyncOffline") : t("cloudSyncSynced")}
                </span>
              </div>
              <Link className="text-link" href="/settings">
                {t("openSettings")} <ArrowRight aria-hidden="true" size={14} />
              </Link>
            </>
          ) : isDemo ? (
            <>
              <p>{t("demoSignedInLabel")} · <strong>{activeEmail}</strong></p>
              <div className="cloud-pill-row">
                <span className="demo-pill-badge">
                  <Sparkles aria-hidden="true" size={12} />
                  {t("demoBadge")}
                </span>
              </div>
              <div className="welcome-cta-row">
                <button className="secondary-button" onClick={resetDemoData} type="button">
                  <RefreshCw aria-hidden="true" size={14} />
                  {t("demoResetData")}
                </button>
              </div>
            </>
          ) : (
            <>
              <p>{t("cloudAccountLocalCopy")}</p>
              <button className="secondary-button cloud-cta-button" onClick={openAuthModal} type="button">
                <LogIn aria-hidden="true" size={15} />
                {t("authSignIn")}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function SettingsPage() {
  const { preferences, setPreferences, t } = useLanguage();
  const { configured, user, isDemo, activeEmail, syncStatus, syncError, signOut, syncNow, resetDemoData, openAuthModal } = useAuth();
  const [savedToast, setSavedToast] = useState(false);

  function updateOriginal(original: LanguageCode) {
    setPreferences({ ...preferences, original });
    setSavedToast(true);
  }

  function updateTarget(target: LanguageCode) {
    setPreferences({ ...preferences, target });
    setSavedToast(true);
  }

  return (
    <>
      <PageHeading description="settingsDetail" section="settings" />
      <div className="settings-grid">
        <section className="settings-panel">
          <div className="settings-panel-header">
            <h2>{t("chooseLanguages")}</h2>
            <button
              className="secondary-button"
              onClick={() => {
                setPreferences({ original: preferences.target, target: preferences.original });
                setSavedToast(true);
              }}
              type="button"
            >
              <ArrowLeftRight aria-hidden="true" size={14} />
              {t("swapLanguages")}
            </button>
          </div>
          <LanguageFields
            original={preferences.original}
            target={preferences.target}
            onOriginalChange={updateOriginal}
            onTargetChange={updateTarget}
          />
          {savedToast ? (
            <p className="saved-message" role="status">
              <CheckCircle2 aria-hidden="true" size={15} />
              {t("settingsSaved")}
            </p>
          ) : null}
          <p className="privacy-note">{user ? t("cloudSyncSynced") : t("privacyNote")}</p>
        </section>

        <section className="settings-panel cloud-settings-panel">
          <div className="settings-panel-header">
            <h2>{t("cloudAccountTitle")}</h2>
            <span className={`sync-status-pill status-${syncStatus}`}>
              <span className="sync-dot" />
              {syncStatus === "synced"
                ? t("cloudSyncSynced")
                : syncStatus === "syncing"
                  ? t("cloudSyncSyncing")
                  : syncStatus === "error"
                    ? t("cloudSyncOffline")
                    : t("cloudSyncLocal")}
            </span>
          </div>

          {user ? (
            <div className="cloud-account-body">
              <div className="cloud-user-card">
                <div className="cloud-avatar">{(user.email?.[0] ?? "L").toUpperCase()}</div>
                <div>
                  <span className="cloud-label">{t("cloudAccountSignedInAs")}</span>
                  <strong>{user.email}</strong>
                </div>
              </div>
              {syncError ? <p className="reading-error" role="alert">{syncError}</p> : null}
              <div className="cloud-account-actions">
                <button className="secondary-button" disabled={syncStatus === "syncing"} onClick={() => void syncNow()} type="button">
                  <RefreshCw aria-hidden="true" size={14} />
                  {t("cloudSyncNow")}
                </button>
                <button className="danger-ghost-button" onClick={() => void signOut()} type="button">
                  <LogOut aria-hidden="true" size={14} />
                  {t("authSignOut")}
                </button>
              </div>
            </div>
          ) : isDemo ? (
            <div className="cloud-account-body">
              <div className="cloud-user-card">
                <div className="cloud-avatar">D</div>
                <div>
                  <span className="cloud-label">{t("demoSignedInLabel")}</span>
                  <strong>{activeEmail}</strong>
                </div>
              </div>
              <div className="cloud-account-actions">
                <button className="secondary-button" onClick={resetDemoData} type="button">
                  <RefreshCw aria-hidden="true" size={14} />
                  {t("demoResetData")}
                </button>
                <button className="secondary-button" onClick={openAuthModal} type="button">
                  <LogIn aria-hidden="true" size={14} />
                  {t("authSignIn")}
                </button>
                <button className="danger-ghost-button" onClick={() => void signOut()} type="button">
                  <LogOut aria-hidden="true" size={14} />
                  {t("authSignOut")}
                </button>
              </div>
            </div>
          ) : !configured ? (
            <div className="auth-unconfigured-box" role="status">
              <CloudOff size={18} />
              <div>
                <p>{t("authUnconfiguredNotice")}</p>
                <code>NEXT_PUBLIC_SUPABASE_URL &amp; NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>
              </div>
            </div>
          ) : (
            <div className="cloud-account-body">
              <p className="cloud-local-copy">{t("cloudAccountLocalCopy")}</p>
              <button className="primary-button" onClick={openAuthModal} type="button">
                <LogIn aria-hidden="true" size={15} />
                {t("authSignIn")}
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function PageHeading({ section, description }: { section: Exclude<Section, "dashboard">; description: TranslationKey }) {
  const { t } = useLanguage();
  const icons: Record<Exclude<Section, "dashboard">, LucideIcon> = {
    reading: BookOpen,
    writing: PenLine,
    speaking: Mic,
    vocabulary: Layers,
    progress: TrendingUp,
    resources: Compass,
    settings: Settings,
  };
  const Icon = icons[section];
  return (
    <section aria-labelledby={`${section}-page-title`} className={`module-hero module-hero-${section}`}>
      <span aria-hidden="true" className="module-hero-icon"><Icon size={34} /></span>
      <div className="module-hero-copy">
        <p className="eyebrow">{t("homeEyebrow")}</p>
        <h1 className="page-title" id={`${section}-page-title`}>{t(section)}</h1>
        <p className="page-subtitle">{t(description)}</p>
      </div>
    </section>
  );
}

type ReadingDocumentPage = {
  number: number;
  text: string;
  paragraphs?: { text: string; style: string; runs: { text: string; bold: boolean | null; italic: boolean | null }[] }[];
};
type ImportedReadingDocument = {
  title: string;
  kind: "pdf" | "docx" | "text" | "webpage";
  pages: ReadingDocumentPage[];
  text_available?: boolean;
  sourceUrl?: string;
};
type ReadingSource = "paste" | "file" | "url";

const readingApiUrl = (process.env.NEXT_PUBLIC_LINGO_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const passageMinimumWords = 50;
const passageMaximumWords = 250;

function countWords(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

function ReadingPage() {
  const { preferences, t } = useLanguage();
  const { user, isDemo, openAuthModal } = useAuth();
  const [source, setSource] = useState<ReadingSource>("paste");
  const [pastedText, setPastedText] = useState("");
  const [webpageUrl, setWebpageUrl] = useState("");
  const [readingDocument, setReadingDocument] = useState<ImportedReadingDocument | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [passageDraft, setPassageDraft] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [savedMaterials, setSavedMaterials] = useState<SavedReadingMaterial[]>([]);
  const [savingToLibrary, setSavingToLibrary] = useState(false);
  const [savedLibrarySuccess, setSavedLibrarySuccess] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const lastUploadedFileRef = useRef<File | undefined>(undefined);

  const loadCloudLibrary = useCallback(async () => {
    if (user) {
      const items = await fetchReadingMaterialsFromCloud();
      setSavedMaterials(items);
      return;
    }
    if (isDemo) {
      setSavedMaterials(getDemoReadingMaterials());
      return;
    }
    setSavedMaterials([]);
  }, [isDemo, user]);

  useEffect(() => {
    void loadCloudLibrary();
  }, [loadCloudLibrary]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("handoff") === "1") {
      try {
        const raw = window.sessionStorage.getItem(READING_HANDOFF_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { title?: string; text?: string };
          if (parsed.text) {
            setSource("paste");
            setPastedText(parsed.text);
            setReadingDocument({
              title: parsed.title || "Lingo Story",
              kind: "text",
              pages: [{ number: 1, text: parsed.text }],
            });
            setPassageDraft(parsed.text);
            setCurrentPage(1);
          }
          window.sessionStorage.removeItem(READING_HANDOFF_KEY);
        }
      } catch {
        // Ignore unavailable sessionStorage.
      }
      return;
    }
    const initialUrl = params.get("url")?.trim();
    if (initialUrl) {
      setSource("url");
      setWebpageUrl(initialUrl);
    }
  }, []);

  useEffect(() => () => {
    if (pdfPreviewUrl && pdfPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(pdfPreviewUrl);
  }, [pdfPreviewUrl]);

  const page = readingDocument?.pages[currentPage - 1];
  const wordCount = countWords(passageDraft);
  const passageIsValid = wordCount >= passageMinimumWords && wordCount <= passageMaximumWords;

  async function importContent(path: string, options: RequestInit, uploadedFile?: File, sourceUrl?: string) {
    setIsImporting(true);
    setUploadProgress(uploadedFile ? 0 : null);
    setErrorKey(null);
    setSessionReady(false);
    setSavedLibrarySuccess(false);
    setLibraryError(null);
    lastUploadedFileRef.current = uploadedFile;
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
      const document = { ...(result as ImportedReadingDocument), sourceUrl };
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
    }, undefined, webpageUrl.trim());
  }

  async function saveCurrentToCloud() {
    if (!readingDocument) return;
    if (isDemo && !user) {
      const demoSaved: SavedReadingMaterial = {
        id: `demo-mat-${Date.now()}`,
        title: readingDocument.title,
        kind: readingDocument.kind,
        targetLanguage: preferences.target,
        storagePath: null,
        sourceUrl: readingDocument.sourceUrl ?? null,
        excerpt: readingDocument.pages[0]?.text.slice(0, 180) ?? "",
        pageCount: readingDocument.pages.length,
        pages: readingDocument.pages,
        createdAt: new Date().toISOString(),
      };
      setSavedMaterials((prev) => [demoSaved, ...prev]);
      setSavedLibrarySuccess(true);
      return;
    }
    if (!user) {
      openAuthModal();
      return;
    }
    setSavingToLibrary(true);
    setLibraryError(null);
    try {
      const saved = await saveReadingMaterialToCloud({
        title: readingDocument.title,
        kind: readingDocument.kind,
        targetLanguage: preferences.target,
        pages: readingDocument.pages,
        sourceUrl: readingDocument.sourceUrl,
        file: lastUploadedFileRef.current,
      });
      if (saved) {
        setSavedMaterials((prev) => [saved, ...prev]);
        setSavedLibrarySuccess(true);
      }
    } catch (error) {
      setLibraryError(error instanceof Error ? error.message : "Could not save reading material.");
    } finally {
      setSavingToLibrary(false);
    }
  }

  async function openSavedMaterial(item: SavedReadingMaterial) {
    setReadingDocument({
      title: item.title,
      kind: item.kind,
      pages: item.pages.length ? item.pages : [{ number: 1, text: item.excerpt }],
      sourceUrl: item.sourceUrl ?? undefined,
    });
    setCurrentPage(1);
    setPassageDraft("");
    setSelectedText("");
    setSessionReady(false);
    setSavedLibrarySuccess(true);
    if (item.kind === "pdf" && item.storagePath) {
      const signed = await getSignedReadingFileUrl(item.storagePath);
      setPdfPreviewUrl(signed);
    } else {
      setPdfPreviewUrl(null);
    }
  }

  async function removeSavedMaterial(item: SavedReadingMaterial) {
    if (user) {
      await deleteReadingMaterialFromCloud(item.id, item.storagePath);
    }
    setSavedMaterials((prev) => prev.filter((entry) => entry.id !== item.id));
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
    setSavedLibrarySuccess(false);
    lastUploadedFileRef.current = undefined;
  }

  return (
    <>
      <section aria-labelledby="reading-page-title" className="reading-page-hero">
        <div aria-hidden="true" className="reading-hero-icon"><BookOpen size={34} /></div>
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
              const icons: Record<ReadingSource, LucideIcon> = {
                paste: FileText,
                file: UploadCloud,
                url: Globe,
              };
              const TabIcon = icons[item];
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
                  <TabIcon aria-hidden="true" className="reading-source-icon" size={15} />
                  {t(labels[item])}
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
                className={`reading-file-dropzone${isDragging ? " is-dragging" : ""}`}
                onDragLeave={() => setIsDragging(false)}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                  importFile(event.dataTransfer.files[0]);
                }}
              >
                <span aria-hidden="true" className="reading-upload-icon"><UploadCloud size={26} /></span>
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
          <h2 id="reading-how-heading"><Sparkles aria-hidden="true" size={18} />{t("readingHowItWorks")}</h2>
          <ol>
            <li><span>1</span>{t("readingStepImport")}</li>
            <li><span>2</span>{t("readingStepSelect")}</li>
            <li><span>3</span>{t("readingStepRead")}</li>
            <li><span>4</span>{t("readingStepReview")}</li>
          </ol>
          <div className="reading-how-wave" aria-hidden="true">
            <span className="mini-wave"><i /><i /><i /><i /><i /></span>
          </div>
          <p>{t("readingHowNote")}</p>
        </aside>
      </div>

      <section aria-labelledby="reading-library-heading" className="reading-library-panel">
        <div className="reading-library-header">
          <div>
            <h2 id="reading-library-heading"><FolderOpen aria-hidden="true" size={17} /> {t("readingLibraryTitle")}</h2>
            {!user && !isDemo ? <p>{t("readingLibrarySignInHint")}</p> : null}
          </div>
          {!user && !isDemo ? (
            <button className="secondary-button" onClick={openAuthModal} type="button">
              <LogIn aria-hidden="true" size={14} />
              {t("authSignIn")}
            </button>
          ) : null}
        </div>
        {user || isDemo ? (
          savedMaterials.length > 0 ? (
            <div className="reading-library-grid">
              {savedMaterials.map((item) => (
                <article className="reading-library-item" key={item.id}>
                  <div className="library-item-top">
                    <span className="library-kind-badge">{item.kind.toUpperCase()}</span>
                    <span className="library-lang-badge">{getLanguage(item.targetLanguage).flag}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.excerpt || "—"}</p>
                  <div className="library-item-actions">
                    <button className="secondary-button" onClick={() => void openSavedMaterial(item)} type="button">
                      {t("readingOpenSaved")}
                    </button>
                    <button aria-label={t("readingDeleteSaved")} className="danger-ghost-button" onClick={() => void removeSavedMaterial(item)} type="button">
                      <Trash2 aria-hidden="true" size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="reading-hint">{t("readingLibraryEmpty")}</p>
          )
        ) : null}
      </section>

      {readingDocument ? (
        <section aria-labelledby="reading-preview-heading" className="reading-preview-panel">
          <div className="reading-preview-heading">
            <div>
              <p className="eyebrow">{t("readingDocumentPreview")}</p>
              <h2 id="reading-preview-heading">{readingDocument.title}</h2>
            </div>
            <div className="reading-preview-actions">
              <button
                className={savedLibrarySuccess ? "secondary-button recorded-button" : "secondary-button"}
                disabled={savingToLibrary || savedLibrarySuccess}
                onClick={() => void saveCurrentToCloud()}
                type="button"
              >
                {savedLibrarySuccess ? <CheckCircle2 aria-hidden="true" size={14} /> : <Bookmark aria-hidden="true" size={14} />}
                {savingToLibrary ? t("readingSavingToLibrary") : savedLibrarySuccess ? t("readingSavedToLibrary") : t("readingSaveToLibrary")}
              </button>
              <button className="secondary-button" onClick={clearDocument} type="button">{t("readingChooseNew")}</button>
            </div>
          </div>
          {libraryError ? <p className="reading-error" role="alert">{libraryError}</p> : null}
          {readingDocument.kind === "pdf" && pdfPreviewUrl ? (
            <div className="pdf-preview-wrap">
              <iframe className="pdf-preview" src={`${pdfPreviewUrl}#page=${currentPage}`} title={`${readingDocument.title} PDF preview`} />
              <p className="reading-hint">{t("readingPdfPreviewHint")}</p>
            </div>
          ) : null}
          <div className="reading-page-controls">
            <button aria-label={t("readingPreviousPage")} className="secondary-button" disabled={currentPage <= 1} onClick={() => setCurrentPage((pageNumber) => Math.max(1, pageNumber - 1))} type="button">
              <ChevronLeft aria-hidden="true" size={15} /> {t("readingPreviousPage")}
            </button>
            <label htmlFor="reading-page-number">{t("readingPageLabel")}</label>
            <input id="reading-page-number" max={readingDocument.pages.length} min={1} onChange={(event) => {
              const nextPage = Number(event.target.value);
              if (Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= readingDocument.pages.length) setCurrentPage(nextPage);
            }} type="number" value={currentPage} />
            <span>{t("readingPageOf").replace("{total}", String(readingDocument.pages.length))}</span>
            <button aria-label={t("readingNextPage")} className="secondary-button" disabled={currentPage >= readingDocument.pages.length} onClick={() => setCurrentPage((pageNumber) => Math.min(readingDocument.pages.length, pageNumber + 1))} type="button">
              {t("readingNextPage")} <ChevronRight aria-hidden="true" size={15} />
            </button>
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
            <span aria-hidden="true" className="module-tip-icon"><Sparkles size={17} /></span>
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
            <h2 id="speaking-tips-heading"><Sparkles aria-hidden="true" size={18} />{t("speakingTipsTitle")}</h2>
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

function ResourcesPage() {
  return <ResourcesHub />;
}

function ModulePage({ section }: { section: Exclude<Section, "dashboard" | "settings"> }) {
  switch (section) {
    case "reading": return <ReadingPage />;
    case "writing": return <WritingPage />;
    case "speaking": return <SpeakingPage />;
    case "vocabulary": return <VocabularyPage />;
    case "progress": return <ProgressPage />;
    case "resources": return <ResourcesPage />;
  }
}

function AppLink({ section, compact = false }: { section: Section; compact?: boolean }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const item = navigation.find((link) => link.id === section)!;
  const Icon = item.icon;
  const href = `/${section}`;
  const active = pathname === href || (section === "dashboard" && pathname === "/");

  return (
    <Link aria-current={active ? "page" : undefined} className={`${compact ? "bottom-link" : "nav-link"}${active ? " active" : ""}`} href={href}>
      <span aria-hidden="true" className={compact ? "bottom-link-icon" : "nav-icon"}><Icon size={compact ? 17 : 18} /></span>
      <span>{t(item.key)}</span>
    </Link>
  );
}

export function LingoApp({ section: rawSection }: { section?: string }) {
  const { preferences, setPreferences, t, isReady, hasCompletedSetup } = useLanguage();
  const { user, isDemo, activeEmail, syncStatus, openAuthModal } = useAuth();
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
          <button className={`sidebar-sync-card status-${syncStatus}`} onClick={openAuthModal} type="button">
            <span className="sync-dot" />
            <div className="sidebar-sync-copy">
              <strong>
                {user ? (user.email ?? t("cloudAccountTitle")) : isDemo ? t("demoBadge") : t("authSignIn")}
              </strong>
              <span>
                {syncStatus === "synced"
                  ? t("cloudSyncSynced")
                  : syncStatus === "demo"
                    ? (activeEmail ?? t("demoSignedInLabel"))
                    : syncStatus === "syncing"
                      ? t("cloudSyncSyncing")
                      : syncStatus === "error"
                        ? t("cloudSyncOffline")
                        : t("cloudSyncLocal")}
              </span>
            </div>
            <Cloud aria-hidden="true" size={15} />
          </button>
          <AppLink section="settings" />
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <Link aria-label={t("productName")} className="mobile-brand" href="/">
            <Image alt="" className="brand-logo" height={1024} src="/lingo_logo.png" width={1536} />
          </Link>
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
            <button
              aria-label={t("swapLanguages")}
              className="swap-language-button"
              onClick={() => setPreferences({ original: preferences.target, target: preferences.original })}
              title={t("swapLanguages")}
              type="button"
            >
              <ArrowLeftRight aria-hidden="true" size={14} />
            </button>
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
          <button className={`topbar-account-pill${user ? " is-signed-in" : isDemo ? " is-demo" : ""}`} onClick={openAuthModal} type="button">
            <span className={`sync-dot status-${syncStatus}`} />
            {user ? (
              <span className="topbar-user-email">{user.email?.split("@")[0]}</span>
            ) : isDemo ? (
              <span className="topbar-user-email">{t("demoBadge")}</span>
            ) : (
              <span>{t("authSignIn")}</span>
            )}
          </button>
        </header>

        <main className="content">
          {section === "dashboard" ? <Dashboard /> : null}
          {section === "settings" ? <SettingsPage /> : null}
          {section !== "dashboard" && section !== "settings" ? <ModulePage section={section} /> : null}
        </main>
        <SiteFooter />
      </div>

      <nav aria-label={t("dashboard")} className="bottom-nav">
        {navigation.map(({ id }) => <AppLink key={id} compact section={id} />)}
      </nav>
      {isReady && !hasCompletedSetup && !isDemo && !user ? <Onboarding /> : null}
      <AuthModal />
    </div>
  );
}
