"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Globe, Heart, Mail, MessageSquare, Share2, Sparkles, X } from "lucide-react";
import { useLanguage } from "@/app/language-provider";
import { languages, type LanguageCode } from "@/lib/languages";

type FooterDialogTopic =
  | "pricing"
  | "help"
  | "faqs"
  | "contact"
  | "feedback"
  | "privacy"
  | "terms"
  | "cookies"
  | "disclaimer"
  | "community";

const dialogContent: Record<FooterDialogTopic, { title: string; body: string }> = {
  pricing: {
    title: "Lingo Pricing — Free Preview & Buildathon Access",
    body: "All core learning modules — Reading Assistant, Pronunciation Assessment, Speaking Practice, Vocabulary Flashcards, and the Inbuilt Stories & Grammar Library — are completely free to explore during the Lingo preview.",
  },
  help: {
    title: "Help Center",
    body: "Start by choosing the language you understand and the language you want to learn in the top bar. Open Reading to paste text or upload PDF/DOCX files, or visit Resources to read level-graded stories and grammar guides.",
  },
  faqs: {
    title: "Frequently Asked Questions",
    body: "Do I need an account? You can explore the workspace locally or use the one-click Demo Sign-In. Creating a Supabase account syncs your vocabulary, progress, and bookmarks across devices.",
  },
  contact: {
    title: "Contact Lingo",
    body: "For buildathon inquiries, feedback, or language requests, reach the Lingo team through your signed-in workspace settings or submit a note via the Feedback dialog.",
  },
  feedback: {
    title: "Share Feedback",
    body: "Lingo is actively evolving toward full AI tutoring, live conversational speaking, and additional world languages. Thank you for testing the platform!",
  },
  privacy: {
    title: "Privacy Policy",
    body: "Lingo respects learner privacy. Microphone capture requires explicit consent, raw audio recordings are not stored on Lingo servers, and synced account records are isolated per user via Supabase Row Level Security.",
  },
  terms: {
    title: "Terms of Service",
    body: "Lingo is provided for educational language-learning practice. AI-assisted feedback and automated pronunciation scores serve as learning guidance rather than certified language exams.",
  },
  cookies: {
    title: "Cookie & Storage Policy",
    body: "Lingo uses browser storage and essential session cookies strictly to remember your language pair, learning progress, and authentication state.",
  },
  disclaimer: {
    title: "Disclaimer",
    body: "Pronunciation scoring and speech recognition estimates depend on microphone clarity and browser/provider availability and should be treated as supportive study feedback.",
  },
  community: {
    title: "Lingo Community",
    body: "Connect with fellow learners exploring English, Russian, French, German, and Spanish directly inside the Lingo platform.",
  },
};

export function SiteFooter() {
  const { preferences, setPreferences, t } = useLanguage();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [activeDialog, setActiveDialog] = useState<FooterDialogTopic | null>(null);

  function handleSubscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  }

  const activeInfo = activeDialog ? dialogContent[activeDialog] : null;

  return (
    <footer className="site-footer">
      <div className="site-footer-wave" aria-hidden="true" />
      <div className="site-footer-inner">
        <div className="site-footer-grid">
          <div className="footer-brand-col">
            <Link aria-label={t("productName")} className="footer-logo-link" href="/">
              <Image alt="Lingo" className="brand-logo" height={1024} src="/lingo_logo.png" width={1536} />
            </Link>
            <p className="footer-brand-tagline">{t("footerBrandTagline")}</p>
            <p className="footer-brand-desc">{t("footerBrandDesc")}</p>
            <div className="footer-social-row">
              {(["YouTube", "Community", "X", "LinkedIn", "GitHub"] as const).map((label) => (
                <button
                  aria-label={label}
                  className="footer-social-pill"
                  key={label}
                  onClick={() => setActiveDialog("community")}
                  title={label}
                  type="button"
                >
                  {label === "Community" ? <MessageSquare size={14} /> : <Share2 size={14} />}
                </button>
              ))}
            </div>
          </div>

          <div className="footer-link-col">
            <h3>{t("footerColProduct")}</h3>
            <ul>
              <li><Link href="/#features">{t("landingNavFeatures")}</Link></li>
              <li><Link href="/resources">{t("resources")}</Link></li>
              <li><button onClick={() => setActiveDialog("pricing")} type="button">{t("footerLinkPricing")}</button></li>
              <li><Link href="/#about">{t("landingNavAbout")}</Link></li>
            </ul>
          </div>

          <div className="footer-link-col">
            <h3>{t("footerColSupport")}</h3>
            <ul>
              <li><button onClick={() => setActiveDialog("help")} type="button">{t("footerLinkHelp")}</button></li>
              <li><button onClick={() => setActiveDialog("faqs")} type="button">{t("footerLinkFaqs")}</button></li>
              <li><button onClick={() => setActiveDialog("contact")} type="button">{t("footerLinkContact")}</button></li>
              <li><button onClick={() => setActiveDialog("feedback")} type="button">{t("footerLinkFeedback")}</button></li>
            </ul>
          </div>

          <div className="footer-link-col">
            <h3>{t("footerColLegal")}</h3>
            <ul>
              <li><button onClick={() => setActiveDialog("privacy")} type="button">{t("footerLinkPrivacy")}</button></li>
              <li><button onClick={() => setActiveDialog("terms")} type="button">{t("footerLinkTerms")}</button></li>
              <li><button onClick={() => setActiveDialog("cookies")} type="button">{t("footerLinkCookies")}</button></li>
              <li><button onClick={() => setActiveDialog("disclaimer")} type="button">{t("footerLinkDisclaimer")}</button></li>
            </ul>
          </div>

          <div className="footer-newsletter-col">
            <div className="footer-newsletter-head">
              <span aria-hidden="true" className="footer-mail-icon"><Mail size={18} /></span>
              <h3>{t("footerNewsletterTitle")}</h3>
            </div>
            <p>{t("footerNewsletterDesc")}</p>
            <form className="footer-newsletter-form" onSubmit={handleSubscribe}>
              <div className="footer-newsletter-input">
                <Mail aria-hidden="true" size={15} />
                <input
                  aria-label={t("footerEmailPlaceholder")}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setSubscribed(false);
                  }}
                  placeholder={t("footerEmailPlaceholder")}
                  required
                  type="email"
                  value={email}
                />
              </div>
              <button className="footer-subscribe-btn" type="submit">
                {t("footerSubscribe")}
              </button>
            </form>
            {subscribed ? (
              <p className="footer-subscribe-success" role="status">
                <CheckCircle2 aria-hidden="true" size={14} />
                <span>{t("footerSubscribed")}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="site-footer-bottom">
          <p className="footer-copyright">{t("footerCopyright")}</p>
          <div className="footer-bottom-meta">
            <label className="footer-lang-picker">
              <Globe aria-hidden="true" size={14} />
              <select
                aria-label={t("originalLanguage")}
                onChange={(event) => {
                  const nextOriginal = event.target.value as LanguageCode;
                  const nextTarget = nextOriginal === preferences.target ? preferences.original : preferences.target;
                  setPreferences({ original: nextOriginal, target: nextTarget });
                }}
                value={preferences.original}
              >
                {languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>{lang.nativeName}</option>
                ))}
              </select>
            </label>
            <span className="footer-divider-pipe">|</span>
            <span className="footer-made-with">
              {t("footerMadeWithPrefix")} <Heart aria-hidden="true" className="footer-heart" fill="currentColor" size={13} /> {t("footerMadeWithSuffix")}
            </span>
          </div>
        </div>
      </div>

      {activeInfo ? (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setActiveDialog(null);
          }}
        >
          <section aria-modal="true" className="auth-modal-card footer-info-modal" role="dialog">
            <button aria-label={t("close")} className="modal-close-button" onClick={() => setActiveDialog(null)} type="button">
              <X size={18} />
            </button>
            <div className="auth-modal-header">
              <span aria-hidden="true" className="auth-modal-badge"><Sparkles size={18} /></span>
              <div>
                <h2>{activeInfo.title}</h2>
                <p>{activeInfo.body}</p>
              </div>
            </div>
            <button className="primary-button" onClick={() => setActiveDialog(null)} type="button">
              {t("close")}
            </button>
          </section>
        </div>
      ) : null}
    </footer>
  );
}
