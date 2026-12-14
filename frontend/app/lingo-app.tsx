"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/app/language-provider";
import { getLanguage, languages, type LanguageCode } from "@/lib/languages";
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
          <span aria-hidden="true" className="brand-mark">L</span>
          <span className="brand-name">lingo</span>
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
          <p className="empty-copy">{t("activityEmpty")}</p>
        </section>
        <section className="overview-card">
          <div className="card-heading">
            <h3>{t("savedVocabulary")}</h3>
            <span aria-hidden="true" className="card-symbol">▧</span>
          </div>
          <p className="empty-copy">{t("vocabularyEmpty")}</p>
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
  return (
    <div className="module-page-heading">
      <p className="eyebrow">{t("homeEyebrow")}</p>
      <h1 className="page-title">{t(section)}</h1>
      <p className="page-subtitle">{t(description)}</p>
    </div>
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

function ReadingPage() {
  const { t } = useLanguage();
  const sources = [
    { title: "readingPasteTitle", detail: "readingPasteDetail", icon: "⌨", formats: null },
    { title: "readingFileTitle", detail: "readingFileDetail", icon: "▤", formats: "PDF · DOCX · TXT · MD" },
    { title: "readingWebTitle", detail: "readingWebDetail", icon: "↗", formats: null },
  ] as const;
  return (
    <>
      <PageHeading description="moduleReadingIntro" section="reading" />
      <LanguageContextCard />
      <section aria-labelledby="reading-sources-heading" className="module-panel">
        <div className="section-heading">
          <div>
            <h2 id="reading-sources-heading">{t("chooseReadingSource")}</h2>
            <p>{t("readingNext")}</p>
          </div>
          <span className="status-badge"><span />{t("plannedFeature")}</span>
        </div>
        <div className="source-grid">
          {sources.map(({ title, detail, icon, formats }) => (
            <article className="source-card" key={title}>
              <span aria-hidden="true" className="shortcut-icon">{icon}</span>
              <h3>{t(title as TranslationKey)}</h3>
              <p>{t(detail as TranslationKey)}</p>
              {formats ? <span className="format-list">{formats}</span> : null}
            </article>
          ))}
        </div>
        <p className="module-notice"><span aria-hidden="true">✧</span>{t("moduleNotConnected")}</p>
      </section>
    </>
  );
}

function WritingPage() {
  const { t } = useLanguage();
  const steps = ["writingStepTopic", "writingStepDraft", "writingStepFeedback"] as const;
  return (
    <>
      <PageHeading description="moduleWritingIntro" section="writing" />
      <LanguageContextCard />
      <section aria-labelledby="writing-workflow-heading" className="module-panel">
        <div className="section-heading">
          <div>
            <h2 id="writing-workflow-heading">{t("writingWorkflowTitle")}</h2>
            <p>{t("writingWorkflowDetail")}</p>
          </div>
          <span className="status-badge"><span />{t("plannedFeature")}</span>
        </div>
        <ol className="workflow-steps">
          {steps.map((step, index) => (
            <li key={step}><span className="step-number">{index + 1}</span><span>{t(step)}</span></li>
          ))}
        </ol>
        <p className="module-notice"><span aria-hidden="true">✧</span>{t("writingNotConnected")}</p>
      </section>
    </>
  );
}

function SpeakingPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageHeading description="moduleSpeakingIntro" section="speaking" />
      <LanguageContextCard />
      <section aria-labelledby="speaking-setup-heading" className="speaking-panel">
        <div aria-hidden="true" className="audio-orbit"><span>◖</span></div>
        <div className="speaking-copy">
          <span className="status-badge"><span />{t("plannedFeature")}</span>
          <h2 id="speaking-setup-heading">{t("speakingSetupTitle")}</h2>
          <p>{t("speakingNotConnected")}</p>
          <p className="privacy-callout">{t("speakingNoRecording")}</p>
        </div>
      </section>
    </>
  );
}

function VocabularyPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageHeading description="moduleVocabularyIntro" section="vocabulary" />
      <LanguageContextCard />
      <section aria-labelledby="vocabulary-empty-heading" className="empty-state-panel">
        <span aria-hidden="true" className="empty-state-icon">▧</span>
        <h2 id="vocabulary-empty-heading">{t("vocabularyEmptyTitle")}</h2>
        <p>{t("vocabularyEmptyDetail")}</p>
        <span className="status-badge"><span />{t("plannedFeature")}</span>
      </section>
    </>
  );
}

function ProgressPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageHeading description="moduleProgressIntro" section="progress" />
      <section aria-labelledby="progress-empty-heading" className="empty-state-panel">
        <span aria-hidden="true" className="empty-state-icon">↗</span>
        <h2 id="progress-empty-heading">{t("progressEmptyTitle")}</h2>
        <p>{t("progressEmptyDetail")}</p>
        <span className="privacy-callout">{t("progressScope")}</span>
      </section>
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
  const { preferences, t, isReady, hasCompletedSetup } = useLanguage();
  const validSections = navigation.map(({ id }) => id);
  const section = validSections.includes(rawSection as Section) ? rawSection as Section : "dashboard";
  const original = getLanguage(preferences.original);
  const target = getLanguage(preferences.target);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link aria-label={t("productName")} className="brand" href="/">
          <span aria-hidden="true" className="brand-mark">L</span>
          <span className="brand-name">{t("productName")}</span>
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
            <span aria-hidden="true" className="brand-mark">L</span><span className="brand-name">{t("productName")}</span>
          </Link>
          <span className="topbar-kicker">{t("tagline")}</span>
          <div aria-label={`${t("originalLanguage")}: ${original.name}; ${t("targetLanguage")}: ${target.name}`} className="language-pills">
            <span className="language-pill"><span className="pill-prefix">{t("originalLanguage")}:</span><strong>{original.flag} {original.nativeName}</strong></span>
            <span aria-hidden="true" className="pill-arrow">→</span>
            <span className="language-pill"><span className="pill-prefix">{t("targetLanguage")}:</span><strong>{target.flag} {target.nativeName}</strong></span>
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