"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Layers,
  Mic,
  Play,
  Rocket,
} from "lucide-react";
import { useAuth } from "@/app/auth-provider";
import { useLanguage } from "@/app/language-provider";
import { AuthModal } from "@/components/auth-modal";
import { SiteFooter } from "@/components/site-footer";
import { languages, type LanguageCode } from "@/lib/languages";

export function LandingPage() {
  const { t, preferences, setPreferences } = useLanguage();
  const { user, isDemo, signInAsDemo, openAuthModal } = useAuth();
  const router = useRouter();

  function handleTryDemo() {
    signInAsDemo();
    router.push("/dashboard");
  }

  function handleStartLearning() {
    router.push("/dashboard");
  }

  function handleSelectLanguageChip(code: LanguageCode) {
    if (code !== preferences.original) {
      setPreferences({ ...preferences, target: code });
    }
    router.push("/dashboard");
  }

  const featureCards = [
    {
      href: "/reading",
      icon: BookOpen,
      title: t("reading"),
      description: t("moduleReadingIntro"),
    },
    {
      href: "/speaking",
      icon: Mic,
      title: t("speaking"),
      description: t("moduleSpeakingIntro"),
    },
    {
      href: "/resources",
      icon: AudioLines,
      title: t("resources"),
      description: t("moduleResourcesIntro"),
    },
    {
      href: "/vocabulary",
      icon: Layers,
      title: t("vocabulary"),
      description: t("moduleVocabularyIntro"),
    },
  ] as const;

  return (
    <div className="landing-page-shell" id="top">
      <header className="landing-topbar">
        <div className="landing-topbar-inner">
          <Link aria-label={t("productName")} className="landing-brand" href="/">
            <Image alt="Lingo" className="brand-logo" height={1024} priority src="/lingo_logo.png" width={1536} />
          </Link>

          <nav aria-label="Landing navigation" className="landing-topnav">
            <a className="landing-topnav-link active" href="#top">{t("landingNavHome")}</a>
            <a className="landing-topnav-link" href="#features">{t("landingNavFeatures")}</a>
            <Link className="landing-topnav-link" href="/resources">{t("resources")}</Link>
            <a className="landing-topnav-link" href="#about">{t("landingNavAbout")}</a>
          </nav>

          <div className="landing-top-actions">
            <button className="landing-top-signin" onClick={openAuthModal} type="button">
              {user || isDemo ? (isDemo ? t("demoBadge") : t("cloudAccountTitle")) : t("authSignIn")}
            </button>
            <button className="landing-top-cta" onClick={handleStartLearning} type="button">
              <span>{user || isDemo ? t("landingOpenWorkspace") : t("landingGetStarted")}</span>
              <ArrowRight aria-hidden="true" size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="landing-page-main">
        {/* Hero Section */}
        <section className="landing-hero-band">
          <div className="landing-hero-grid">
            <div className="landing-hero-copy">
              <h1 className="landing-hero-title">
                {t("landingHeroPrefix")}{" "}
                <span className="landing-hero-blue">{t("landingHeroHighlight")}</span>{" "}
                {t("landingHeroSuffix")}
              </h1>
              <p className="landing-hero-tagline">{t("landingHeroTagline")}</p>
              <p className="landing-hero-body">{t("landingHeroBody")}</p>

              <div className="landing-hero-cta">
                <button className="landing-blue-cta" onClick={handleStartLearning} type="button">
                  <span>{t("landingStartLearning")}</span>
                  <ArrowRight aria-hidden="true" size={18} />
                </button>
                <button className="landing-demo-cta" onClick={handleTryDemo} type="button">
                  <span aria-hidden="true" className="landing-demo-play blue">
                    <Play fill="currentColor" size={11} />
                  </span>
                  <span>{t("landingTryDemo")}</span>
                </button>
              </div>
            </div>

            <div className="landing-hero-visual">
              <div className="landing-globe-frame">
                <Image
                  alt="Global greetings globe: Hello, Привет, Bonjour, Hallo, Habari, Hola"
                  className="landing-globe-image"
                  height={1024}
                  priority
                  src="/img/Global Greetings Globe.png"
                  width={1536}
                />
              </div>
            </div>
          </div>
          <div aria-hidden="true" className="landing-hero-wave" />
        </section>

        {/* Features Section (feat.png) */}
        <section className="landing-section landing-features-section" id="features">
          <div className="landing-features-banner">
            <div className="landing-features-copy">
              <h2>
                {t("landingFeaturesPrefix")}{" "}
                <span className="landing-underline-blue">{t("landingFeaturesHighlight")}</span>
              </h2>
              <p>{t("landingFeaturesSubtitle")}</p>
            </div>
            <div className="landing-features-art">
              <Image
                alt="Lingo reading, speaking, pronunciation, and translation features"
                className="landing-feat-image"
                height={480}
                src="/img/feat.png"
                width={960}
              />
            </div>
          </div>

          <div className="landing-feature-grid">
            {featureCards.map(({ href, icon: Icon, title, description }) => (
              <Link className="landing-feature-card" href={href} key={href}>
                <span aria-hidden="true" className="landing-feat-icon"><Icon size={20} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Resources Showcase & Language Selector (resources.png) */}
        <section className="landing-section landing-resources-showcase" id="languages">
          <div className="landing-resources-banner">
            <div className="landing-resources-copy">
              <span className="landing-resources-badge">
                <BookOpen aria-hidden="true" size={13} />
                {t("resources")}
              </span>
              <h2>
                {t("landingResourcesPrefix")}{" "}
                <span className="landing-hero-blue">{t("landingResourcesAccent")}</span>
              </h2>
              <p>{t("landingResourcesSubtitle")}</p>
              <Link className="landing-blue-cta landing-resources-btn" href="/resources">
                <span>{t("landingExploreResources")}</span>
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>

            <div className="landing-resources-art">
              <Image
                alt="Lingo inbuilt learning resources: stories, grammar guides, and study collections"
                className="landing-resources-image"
                height={540}
                src="/img/resources.png"
                width={1400}
              />
            </div>
          </div>

          <div className="landing-choose-lang-block">
            <div className="landing-choose-lang-head">
              <h3>{t("landingChooseLanguageTitle")}</h3>
              <p>{t("landingChooseLanguageSubtitle")}</p>
            </div>
            <div className="landing-language-pills centered">
              {languages.map((lang) => (
                <button
                  className={`landing-lang-chip${lang.code === preferences.target ? " is-featured" : ""}`}
                  key={lang.code}
                  onClick={() => handleSelectLanguageChip(lang.code)}
                  type="button"
                >
                  <span className="landing-lang-flag">{lang.flag}</span>
                  <strong>{lang.nativeName}</strong>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Ready to Start CTA Section (cta.png) */}
        <section className="landing-section" id="about">
          <div className="landing-cta-card">
            <div className="landing-cta-copy">
              <span className="landing-cta-kicker">
                <Rocket aria-hidden="true" size={13} />
                {t("landingCtaKicker")}
              </span>
              <h2>
                {t("landingCtaPrefix")}{" "}
                <span className="landing-cta-lingo">{t("landingCtaHighlight")}</span>
              </h2>
              <p>{t("landingCtaBody")}</p>
              <div className="landing-hero-cta">
                <button className="landing-blue-cta" onClick={handleStartLearning} type="button">
                  <span>{t("landingCtaPrimary")}</span>
                  <ArrowRight aria-hidden="true" size={17} />
                </button>
                <button className="landing-demo-cta" onClick={handleTryDemo} type="button">
                  <span aria-hidden="true" className="landing-demo-play blue">
                    <Play fill="currentColor" size={11} />
                  </span>
                  <span>{t("landingTryDemo")}</span>
                </button>
              </div>
            </div>

            <div className="landing-cta-art">
              <Image
                alt="Ready to start learning with Lingo"
                className="landing-cta-image"
                height={620}
                src="/img/cta.png"
                width={740}
              />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <AuthModal />
    </div>
  );
}
