"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock3,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Volume2,
} from "lucide-react";
import { useAuth } from "@/app/auth-provider";
import { useLanguage } from "@/app/language-provider";
import { getLanguage, languages, type LanguageCode } from "@/lib/languages";
import { addVocabularyWord } from "@/lib/learning-data";
import {
  INBUILT_RESOURCES,
  type InbuiltGrammarResource,
  type InbuiltResource,
  type InbuiltStoryResource,
  type ResourceKind,
  type ResourceLevel,
  type ResourceTopic,
} from "@/lib/resources-catalog";
import {
  emptyResourcesState,
  getResourcesState,
  markResourceViewed,
  RESOURCES_STATE_EVENT,
  toggleResourceCompleted,
  toggleResourceSaved,
  type ResourcesUserState,
} from "@/lib/resources-state";
import { useLearningData } from "@/lib/use-learning-data";

export const READING_HANDOFF_KEY = "lingo.reading-handoff.v1";

export function ResourcesHub() {
  const { preferences, t } = useLanguage();
  const { user, isDemo, loading: authLoading, openAuthModal, signInAsDemo } = useAuth();
  const learningData = useLearningData();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState<LanguageCode | "all">("all");
  const [kindFilter, setKindFilter] = useState<ResourceKind | "all">("all");
  const [levelFilter, setLevelFilter] = useState<ResourceLevel | "all">("all");
  const [topicFilter, setTopicFilter] = useState<ResourceTopic | "all">("all");
  const [userState, setUserState] = useState<ResourcesUserState>(emptyResourcesState);

  const [activeResourceId, setActiveResourceId] = useState<string | null>(null);
  const [showTranslations, setShowTranslations] = useState(true);
  const [quizSelections, setQuizSelections] = useState<Record<number, number>>({});
  const [savedVocabFeedback, setSavedVocabFeedback] = useState<Record<string, "saved" | "duplicate">>({});

  useEffect(() => {
    const refresh = () => setUserState(getResourcesState());
    refresh();
    window.addEventListener(RESOURCES_STATE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(RESOURCES_STATE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const activeResource = useMemo(
    () => INBUILT_RESOURCES.find((item) => item.id === activeResourceId) ?? null,
    [activeResourceId],
  );

  const hasActiveFilters = Boolean(
    query.trim()
    || languageFilter !== "all"
    || kindFilter !== "all"
    || levelFilter !== "all"
    || topicFilter !== "all",
  );

  const filteredResources = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return INBUILT_RESOURCES.filter((item) => {
      if (languageFilter !== "all" && item.language !== languageFilter) return false;
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (levelFilter !== "all" && item.level !== levelFilter) return false;
      if (topicFilter !== "all" && item.topic !== topicFilter) return false;
      if (q) {
        const haystack = `${item.title} ${item.subtitle} ${item.topic} ${item.language} ${item.level}`.toLocaleLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [kindFilter, languageFilter, levelFilter, query, topicFilter]);

  const displayedResources = useMemo(
    () => (hasActiveFilters ? filteredResources : INBUILT_RESOURCES),
    [filteredResources, hasActiveFilters],
  );

  const recommendedLevel: ResourceLevel = learningData.activities.length >= 8
    ? "B1"
    : learningData.activities.length >= 3
      ? "A2"
      : "A1";

  const personalRecommendations = useMemo(() => {
    const matchingTarget = INBUILT_RESOURCES.filter((item) => item.language === preferences.target);
    const ordered = [
      ...matchingTarget.filter((item) => item.level === recommendedLevel),
      ...matchingTarget.filter((item) => item.level !== recommendedLevel),
      ...INBUILT_RESOURCES.filter((item) => item.language !== preferences.target),
    ];
    return ordered.slice(0, 2);
  }, [preferences.target, recommendedLevel]);

  const savedResources = useMemo(
    () => userState.savedIds
      .map((id) => INBUILT_RESOURCES.find((item) => item.id === id))
      .filter((item): item is InbuiltResource => Boolean(item)),
    [userState.savedIds],
  );

  const recentResources = useMemo(
    () => userState.recentlyViewed
      .map((entry) => INBUILT_RESOURCES.find((item) => item.id === entry.id))
      .filter((item): item is InbuiltResource => Boolean(item)),
    [userState.recentlyViewed],
  );

  function resetFilters() {
    setQuery("");
    setLanguageFilter("all");
    setKindFilter("all");
    setLevelFilter("all");
    setTopicFilter("all");
  }

  function openResourceReader(resource: InbuiltResource) {
    setActiveResourceId(resource.id);
    setQuizSelections({});
    setSavedVocabFeedback({});
    setUserState(markResourceViewed(resource.id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function speakText(text: string, language: LanguageCode) {
    if (typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getLanguage(language).speechLocale;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  function sendStoryToReading(story: InbuiltStoryResource) {
    const fullText = story.paragraphs.map((p) => p.targetText).join("\n\n");
    try {
      window.sessionStorage.setItem(READING_HANDOFF_KEY, JSON.stringify({
        title: story.title,
        text: fullText,
      }));
    } catch {
      // Fallback to query or direct navigation if sessionStorage is unavailable.
    }
    router.push("/reading?handoff=1");
  }

  function saveWordFromStory(word: string, translation: string, note: string, target: LanguageCode) {
    const result = addVocabularyWord({
      word,
      translation,
      definition: note,
      target,
      original: preferences.original,
    });
    if (result === "saved" || result === "duplicate") {
      setSavedVocabFeedback((prev) => ({ ...prev, [word]: result }));
    }
  }

  // Account gate for unauthenticated visitors
  if (!authLoading && !user && !isDemo) {
    return (
      <div className="resources-hub">
        <section aria-labelledby="resources-hero-heading" className="resources-hero-banner">
          <div className="resources-hero-copy">
            <h1 id="resources-hero-heading">
              {t("resourcesHeroPrefix")}{" "}
              <span className="resources-hero-accent">{t("resourcesHeroAccent")}</span>
            </h1>
            <p>{t("resourcesHeroSubtitle")}</p>
          </div>
          <div aria-hidden="true" className="resources-hero-img-wrap">
            <Image alt="" className="resources-hero-img" height={420} src="/img/res.png" width={720} />
          </div>
        </section>

        <section aria-labelledby="resources-gate-heading" className="resources-gate-card">
          <div className="resources-gate-icon"><Lock size={26} /></div>
          <h2 id="resources-gate-heading">{t("resourcesGateTitle")}</h2>
          <p>{t("resourcesGateBody")}</p>
          <div className="resources-gate-actions">
            <button className="primary-button" onClick={openAuthModal} type="button">
              <span>{t("resourcesGateSignIn")}</span>
              <ArrowRight aria-hidden="true" size={16} />
            </button>
            <button className="secondary-button" onClick={signInAsDemo} type="button">
              <Play aria-hidden="true" size={14} />
              <span>{t("landingTryDemo")}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (activeResource) {
    const langMeta = getLanguage(activeResource.language);
    const isSaved = userState.savedIds.includes(activeResource.id);
    const isCompleted = userState.completedIds.includes(activeResource.id);

    return (
      <div className="resources-hub">
        <div className="reader-topbar">
          <button className="secondary-button" onClick={() => setActiveResourceId(null)} type="button">
            <ArrowLeft aria-hidden="true" size={15} />
            <span>{t("resourcesBackToHub")}</span>
          </button>
          <div className="reader-topbar-actions">
            <button
              className={`secondary-button${isCompleted ? " recorded-button" : ""}`}
              onClick={() => setUserState(toggleResourceCompleted(activeResource.id))}
              type="button"
            >
              <CheckCircle2 aria-hidden="true" size={15} />
              <span>{t("resourcesMarkCompleted")}</span>
            </button>
            <button
              className={`secondary-button${isSaved ? " recorded-button" : ""}`}
              onClick={() => setUserState(toggleResourceSaved(activeResource.id))}
              type="button"
            >
              <Bookmark aria-hidden="true" fill={isSaved ? "currentColor" : "none"} size={15} />
              <span>{t("resourcesSave")}</span>
            </button>
          </div>
        </div>

        <article className="inbuilt-reader-card">
          <header className="inbuilt-reader-header">
            <div className="inbuilt-reader-badges">
              <span className="resource-type-pill">
                {activeResource.kind === "story" ? t("resourcesKindStory") : t("resourcesKindGrammar")}
              </span>
              <span className="resource-level-pill">{activeResource.level}</span>
              <span className="resource-level-pill">{langMeta.flag} {langMeta.nativeName}</span>
            </div>
            <h1>{activeResource.title}</h1>
            <p>{activeResource.subtitle}</p>
          </header>

          {activeResource.kind === "story" ? (
            <InbuiltStoryView
              onPracticeReading={() => sendStoryToReading(activeResource)}
              onSaveWord={(item) => saveWordFromStory(item.word, item.translation, item.note, activeResource.language)}
              onSpeak={(text) => speakText(text, activeResource.language)}
              onToggleTranslations={() => setShowTranslations((prev) => !prev)}
              quizSelections={quizSelections}
              savedVocabFeedback={savedVocabFeedback}
              setQuizSelections={setQuizSelections}
              showTranslations={showTranslations}
              story={activeResource}
              t={t}
            />
          ) : (
            <InbuiltGrammarView
              grammar={activeResource}
              onSpeak={(text) => speakText(text, activeResource.language)}
              quizSelections={quizSelections}
              setQuizSelections={setQuizSelections}
              t={t}
            />
          )}
        </article>
      </div>
    );
  }

  function renderResourceCard(resource: InbuiltResource) {
    const isSaved = userState.savedIds.includes(resource.id);
    const isCompleted = userState.completedIds.includes(resource.id);
    const langMeta = getLanguage(resource.language);

    return (
      <article className="resource-card" key={resource.id}>
        <div className={`resource-card-cover tone-${resource.coverTone}`}>
          <span className="resource-cover-tag">
            {resource.kind === "story" ? t("resourcesKindStory").toUpperCase() : t("resourcesKindGrammar").toUpperCase()}
          </span>
          <span className="resource-cover-flag">{langMeta.flag}</span>
          <span className="resource-pricing-badge pricing-free">{resource.level} · {resource.readMinutes} min</span>
        </div>

        <div className="resource-card-body">
          <div className="resource-card-meta">
            <span className="resource-type-pill">{langMeta.nativeName}</span>
            <span className="resource-level-pill">{t("resourcesInbuiltBadge")}</span>
          </div>

          <h3 lang={resource.language}>{resource.title}</h3>
          <p className="resource-description">{resource.subtitle}</p>

          <div className="resource-card-actions">
            <button
              className="primary-button resource-open-btn"
              onClick={() => openResourceReader(resource)}
              type="button"
            >
              <span>{resource.kind === "story" ? t("resourcesReadStory") : t("resourcesStudyGrammar")}</span>
              <ArrowRight aria-hidden="true" size={14} />
            </button>

            <div className="resource-icon-actions">
              <button
                aria-label={`${t("resourcesMarkCompleted")}: ${resource.title}`}
                aria-pressed={isCompleted}
                className={`resource-icon-btn${isCompleted ? " is-completed" : ""}`}
                onClick={() => setUserState(toggleResourceCompleted(resource.id))}
                title={t("resourcesMarkCompleted")}
                type="button"
              >
                <CheckCircle2 aria-hidden="true" size={15} />
              </button>
              <button
                aria-label={`${t("resourcesSave")}: ${resource.title}`}
                aria-pressed={isSaved}
                className={`resource-icon-btn${isSaved ? " is-saved" : ""}`}
                onClick={() => setUserState(toggleResourceSaved(resource.id))}
                title={t("resourcesSave")}
                type="button"
              >
                <Bookmark aria-hidden="true" fill={isSaved ? "currentColor" : "none"} size={15} />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="resources-hub">
      <div className="resources-search-header">
        <div className="resources-search-input-wrap">
          <Search aria-hidden="true" size={17} />
          <input
            aria-label={t("resourcesSearchPlaceholder")}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("resourcesSearchPlaceholder")}
            type="search"
            value={query}
          />
        </div>
      </div>

      <section aria-labelledby="resources-hero-heading" className="resources-hero-banner">
        <div className="resources-hero-copy">
          <h1 id="resources-hero-heading">
            {t("resourcesHeroPrefix")}{" "}
            <span className="resources-hero-accent">{t("resourcesHeroAccent")}</span>
          </h1>
          <p>{t("resourcesHeroSubtitle")}</p>
          <a className="primary-button resources-browse-btn" href="#resources-catalog">
            <span>{t("resourcesBrowseCta")}</span>
            <ArrowRight aria-hidden="true" size={16} />
          </a>
        </div>

        <div aria-hidden="true" className="resources-hero-img-wrap">
          <Image alt="" className="resources-hero-img" height={420} src="/img/res.png" width={720} />
        </div>
      </section>

      <section aria-label={t("resourcesFilterTitle")} className="resources-filter-bar">
        <label className="resources-filter-item">
          <span><Globe aria-hidden="true" size={13} /> {t("resourcesFilterLanguage")}</span>
          <select onChange={(event) => setLanguageFilter(event.target.value as LanguageCode | "all")} value={languageFilter}>
            <option value="all">{t("resourcesAllLanguages")}</option>
            {languages.map((lang) => (
              <option key={lang.code} value={lang.code}>{lang.flag} {lang.nativeName}</option>
            ))}
          </select>
        </label>

        <label className="resources-filter-item">
          <span><Layers aria-hidden="true" size={13} /> {t("resourcesFilterType")}</span>
          <select onChange={(event) => setKindFilter(event.target.value as ResourceKind | "all")} value={kindFilter}>
            <option value="all">{t("resourcesAllTypes")}</option>
            <option value="story">{t("resourcesKindStory")}</option>
            <option value="grammar">{t("resourcesKindGrammar")}</option>
          </select>
        </label>

        <label className="resources-filter-item">
          <span><Sparkles aria-hidden="true" size={13} /> {t("resourcesFilterLevel")}</span>
          <select onChange={(event) => setLevelFilter(event.target.value as ResourceLevel | "all")} value={levelFilter}>
            <option value="all">{t("resourcesAllLevels")}</option>
            <option value="A1">A1 · {t("speakingLevelBeginner")}</option>
            <option value="A2">A2 · {t("speakingLevelBeginner")}+</option>
            <option value="B1">B1 · {t("speakingLevelIntermediate")}</option>
            <option value="B2">B2 · {t("speakingLevelAdvanced")}</option>
          </select>
        </label>

        <label className="resources-filter-item">
          <span><Star aria-hidden="true" size={13} /> {t("resourcesFilterTopic")}</span>
          <select onChange={(event) => setTopicFilter(event.target.value as ResourceTopic | "all")} value={topicFilter}>
            <option value="all">{t("resourcesAllTopics")}</option>
            <option value="daily">{t("practiceTopicDaily")}</option>
            <option value="travel">{t("resourcesTopicTravel")}</option>
            <option value="culture">{t("resourcesTopicCulture")}</option>
            <option value="work">{t("resourcesTopicBusiness")}</option>
            <option value="grammar">{t("resourcesKindGrammar")}</option>
          </select>
        </label>

        <button className="primary-button resources-filter-action" onClick={hasActiveFilters ? resetFilters : () => setLanguageFilter(preferences.target)} type="button">
          {hasActiveFilters ? <RotateCcw aria-hidden="true" size={14} /> : <Sparkles aria-hidden="true" size={14} />}
          <span>{hasActiveFilters ? t("resourcesResetFilters") : t("resourcesFilterByTarget")}</span>
        </button>
      </section>

      <section aria-labelledby="featured-resources-heading" className="resources-section" id="resources-catalog">
        <div className="section-heading">
          <div>
            <h2 id="featured-resources-heading">
              <Star aria-hidden="true" className="section-star" size={18} />
              {hasActiveFilters
                ? `${t("resourcesMatchingTitle")} (${displayedResources.length})`
                : `${t("resourcesFeaturedTitle")} (${displayedResources.length})`}
            </h2>
          </div>
          {hasActiveFilters ? (
            <button className="text-link inline-header-link" onClick={resetFilters} type="button">
              {t("resourcesShowAll")} <ArrowRight aria-hidden="true" size={14} />
            </button>
          ) : null}
        </div>

        {displayedResources.length > 0 ? (
          <div className="resources-card-grid">
            {displayedResources.map((item) => renderResourceCard(item))}
          </div>
        ) : (
          <div className="resources-empty-filter">
            <p>{t("resourcesNoMatches")}</p>
            <button className="secondary-button" onClick={resetFilters} type="button">{t("resourcesResetFilters")}</button>
          </div>
        )}
      </section>

      <div className="resources-lower-split">
        <section aria-labelledby="browse-category-heading" className="resources-categories-panel">
          <div className="section-heading">
            <h2 id="browse-category-heading">{t("resourcesBrowseCategories")}</h2>
          </div>
          <div className="resources-category-grid">
            <button
              className={`resources-category-tile${kindFilter === "story" ? " active" : ""}`}
              onClick={() => setKindFilter(kindFilter === "story" ? "all" : "story")}
              type="button"
            >
              <span aria-hidden="true" className="category-tile-icon"><BookOpen size={22} /></span>
              <strong>{t("resourcesKindStory")}</strong>
              <span className="category-tile-link">{t("openPractice")} <ArrowRight aria-hidden="true" size={13} /></span>
            </button>
            <button
              className={`resources-category-tile${kindFilter === "grammar" ? " active" : ""}`}
              onClick={() => setKindFilter(kindFilter === "grammar" ? "all" : "grammar")}
              type="button"
            >
              <span aria-hidden="true" className="category-tile-icon"><GraduationCap size={22} /></span>
              <strong>{t("resourcesKindGrammar")}</strong>
              <span className="category-tile-link">{t("openPractice")} <ArrowRight aria-hidden="true" size={13} /></span>
            </button>
            <button
              className={`resources-category-tile${languageFilter === preferences.target ? " active" : ""}`}
              onClick={() => setLanguageFilter(languageFilter === preferences.target ? "all" : preferences.target)}
              type="button"
            >
              <span aria-hidden="true" className="category-tile-icon"><Globe size={22} /></span>
              <strong>{getLanguage(preferences.target).nativeName}</strong>
              <span className="category-tile-link">{t("openPractice")} <ArrowRight aria-hidden="true" size={13} /></span>
            </button>
          </div>
        </section>

        <section aria-labelledby="personal-recs-heading" className="resources-recommendations-panel">
          <div className="section-heading">
            <h2 id="personal-recs-heading"><Sparkles aria-hidden="true" size={17} /> {t("resourcesRecommendedTitle")}</h2>
          </div>
          <div className="resources-rec-list">
            {personalRecommendations.map((item) => (
              <div className="resources-rec-card" key={item.id}>
                <div className="rec-thumb">
                  <span>{getLanguage(item.language).flag}</span>
                </div>
                <div className="rec-copy">
                  <h3 lang={item.language}>{item.title}</h3>
                  <p>{item.subtitle}</p>
                  <div className="rec-footer">
                    <span className="resource-level-pill">{item.level}</span>
                    <button
                      className="primary-button rec-view-btn"
                      onClick={() => openResourceReader(item)}
                      type="button"
                    >
                      {t("resourcesView")}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section aria-labelledby="saved-resources-heading" className="resources-saved-section">
        <div className="section-heading">
          <h2 id="saved-resources-heading"><Bookmark aria-hidden="true" size={17} /> {t("resourcesSavedTitle")}</h2>
        </div>
        {savedResources.length > 0 ? (
          <div className="resources-saved-strip">
            {savedResources.map((item) => (
              <div className="resources-saved-chip" key={item.id}>
                <div className={`saved-chip-thumb tone-${item.coverTone}`}>{item.level}</div>
                <button className="saved-chip-button" onClick={() => openResourceReader(item)} type="button">
                  <strong lang={item.language}>{item.title}</strong>
                  <span>{getLanguage(item.language).nativeName} · {item.kind === "story" ? t("resourcesKindStory") : t("resourcesKindGrammar")}</span>
                </button>
                <button
                  aria-label={`${t("resourcesSave")}: ${item.title}`}
                  className="resource-icon-btn is-saved"
                  onClick={() => setUserState(toggleResourceSaved(item.id))}
                  type="button"
                >
                  <Bookmark aria-hidden="true" fill="currentColor" size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="reading-hint">{t("resourcesSavedEmpty")}</p>
        )}
      </section>

      {recentResources.length > 0 ? (
        <section aria-labelledby="recent-resources-heading" className="resources-saved-section">
          <div className="section-heading">
            <h2 id="recent-resources-heading"><Clock3 aria-hidden="true" size={17} /> {t("resourcesRecentTitle")}</h2>
          </div>
          <div className="resources-saved-strip">
            {recentResources.map((item) => (
              <button
                className="resources-saved-chip saved-chip-click"
                key={item.id}
                onClick={() => openResourceReader(item)}
                type="button"
              >
                <div className={`saved-chip-thumb tone-${item.coverTone}`}>{item.level}</div>
                <div className="saved-chip-copy">
                  <strong lang={item.language}>{item.title}</strong>
                  <span>{getLanguage(item.language).nativeName} · {item.readMinutes} min</span>
                </div>
                <ArrowRight aria-hidden="true" size={14} />
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function InbuiltStoryView({
  story,
  showTranslations,
  onToggleTranslations,
  onSpeak,
  onSaveWord,
  onPracticeReading,
  savedVocabFeedback,
  quizSelections,
  setQuizSelections,
  t,
}: {
  story: InbuiltStoryResource;
  showTranslations: boolean;
  onToggleTranslations: () => void;
  onSpeak: (text: string) => void;
  onSaveWord: (item: { word: string; translation: string; note: string }) => void;
  onPracticeReading: () => void;
  savedVocabFeedback: Record<string, "saved" | "duplicate">;
  quizSelections: Record<number, number>;
  setQuizSelections: (updater: (prev: Record<number, number>) => Record<number, number>) => void;
  t: (key: never) => string;
}) {
  const fullText = story.paragraphs.map((p) => p.targetText).join(" ");

  return (
    <div className="inbuilt-story-body">
      <div className="reader-toolbar">
        <button className="secondary-button" onClick={() => onSpeak(fullText)} type="button">
          <Volume2 aria-hidden="true" size={15} />
          <span>{t("resourcesListenStory" as never)}</span>
        </button>
        <button className="secondary-button" onClick={onToggleTranslations} type="button">
          <span>{showTranslations ? t("resourcesHideTranslations" as never) : t("resourcesShowTranslations" as never)}</span>
        </button>
        <button className="primary-button" onClick={onPracticeReading} type="button">
          <span>{t("resourcesUseInReading" as never)}</span>
          <ArrowRight aria-hidden="true" size={15} />
        </button>
      </div>

      <div className="story-paragraphs">
        {story.paragraphs.map((paragraph, index) => (
          <div className="story-paragraph-card" key={index}>
            <div className="story-paragraph-top">
              <p className="story-target-text" lang={story.language}>{paragraph.targetText}</p>
              <button
                aria-label={t("readingSpeakWord" as never)}
                className="resource-icon-btn"
                onClick={() => onSpeak(paragraph.targetText)}
                type="button"
              >
                <Volume2 aria-hidden="true" size={15} />
              </button>
            </div>
            {showTranslations ? <p className="story-translation-text">{paragraph.translation}</p> : null}
          </div>
        ))}
      </div>

      <section className="reader-vocab-section">
        <h2>{t("resourcesKeyVocabulary" as never)}</h2>
        <div className="reader-vocab-grid">
          {story.vocabulary.map((item) => {
            const state = savedVocabFeedback[item.word];
            return (
              <div className="reader-vocab-card" key={item.word}>
                <div>
                  <strong lang={story.language}>{item.word}</strong>
                  <span>{item.translation}</span>
                  <small>{item.note}</small>
                </div>
                <button
                  className={`secondary-button${state ? " recorded-button" : ""}`}
                  disabled={Boolean(state)}
                  onClick={() => onSaveWord(item)}
                  type="button"
                >
                  {state === "saved" ? <CheckCircle2 aria-hidden="true" size={14} /> : <Plus aria-hidden="true" size={14} />}
                  <span>{state === "saved" ? t("vocabularySaved" as never) : state === "duplicate" ? t("vocabularyDuplicate" as never) : t("vocabularySaveWord" as never)}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <InbuiltQuizBlock quiz={story.quiz} quizSelections={quizSelections} setQuizSelections={setQuizSelections} t={t} />
    </div>
  );
}

function InbuiltGrammarView({
  grammar,
  onSpeak,
  quizSelections,
  setQuizSelections,
  t,
}: {
  grammar: InbuiltGrammarResource;
  onSpeak: (text: string) => void;
  quizSelections: Record<number, number>;
  setQuizSelections: (updater: (prev: Record<number, number>) => Record<number, number>) => void;
  t: (key: never) => string;
}) {
  return (
    <div className="inbuilt-grammar-body">
      <p className="grammar-summary-box">{grammar.summary}</p>

      <div className="grammar-rules-list">
        {grammar.rules.map((rule) => (
          <div className="grammar-rule-row" key={rule.label}>
            <div className="grammar-rule-head">
              <strong>{rule.label}</strong>
              <code>{rule.form}</code>
            </div>
            <div className="grammar-rule-example">
              <div>
                <p lang={grammar.language}>{rule.example}</p>
                <span>{rule.translation}</span>
              </div>
              <button
                aria-label={t("readingSpeakWord" as never)}
                className="resource-icon-btn"
                onClick={() => onSpeak(rule.example)}
                type="button"
              >
                <Volume2 aria-hidden="true" size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="grammar-tip-callout">
        <Sparkles aria-hidden="true" size={16} />
        <p>{grammar.tip}</p>
      </div>

      <InbuiltQuizBlock quiz={grammar.quiz} quizSelections={quizSelections} setQuizSelections={setQuizSelections} t={t} />
    </div>
  );
}

function InbuiltQuizBlock({
  quiz,
  quizSelections,
  setQuizSelections,
  t,
}: {
  quiz: InbuiltStoryResource["quiz"];
  quizSelections: Record<number, number>;
  setQuizSelections: (updater: (prev: Record<number, number>) => Record<number, number>) => void;
  t: (key: never) => string;
}) {
  return (
    <section className="reader-quiz-section">
      <h2>{t("resourcesQuickCheck" as never)}</h2>
      <div className="reader-quiz-list">
        {quiz.map((item, qIndex) => {
          const selected = quizSelections[qIndex];
          return (
            <div className="reader-quiz-card" key={item.question}>
              <p className="reader-quiz-question">{item.question}</p>
              <div className="reader-quiz-options">
                {item.options.map((option, oIndex) => {
                  const isPicked = selected === oIndex;
                  const isCorrect = oIndex === item.correctIndex;
                  const stateClass = selected === undefined
                    ? ""
                    : isCorrect
                      ? " is-correct"
                      : isPicked
                        ? " is-wrong"
                        : "";
                  return (
                    <button
                      className={`reader-quiz-option${stateClass}`}
                      key={option}
                      onClick={() => setQuizSelections((prev) => ({ ...prev, [qIndex]: oIndex }))}
                      type="button"
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
