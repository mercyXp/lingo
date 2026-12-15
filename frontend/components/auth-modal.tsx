"use client";

import { useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Cloud, Lock, Mail, Sparkles, User as UserIcon, X } from "lucide-react";
import { useAuth } from "@/app/auth-provider";
import { useLanguage } from "@/app/language-provider";

type AuthMode = "signin" | "signup" | "magic";

export function AuthModal() {
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const {
    configured,
    authModalOpen,
    closeAuthModal,
    signInAsDemo,
    signInWithPassword,
    signUpWithPassword,
    sendMagicLink,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!authModalOpen) return null;

  function handleDemoSignIn() {
    signInAsDemo();
    if (pathname === "/") {
      router.push("/dashboard");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || busy) return;
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const result = mode === "signin"
        ? await signInWithPassword(email, password)
        : mode === "signup"
          ? await signUpWithPassword(email, password, displayName)
          : await sendMagicLink(email);

      if (!result.ok) {
        setErrorMessage(result.message || "Authentication failed.");
      } else if (result.needsEmailConfirmation) {
        setSuccessMessage(t("authCheckEmail"));
      } else if (pathname === "/") {
        router.push("/dashboard");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeAuthModal();
      }}
    >
      <section aria-labelledby="auth-modal-heading" aria-modal="true" className="auth-modal-card" role="dialog">
        <button aria-label={t("close")} className="modal-close-button" onClick={closeAuthModal} type="button">
          <X size={18} />
        </button>

        <div className="auth-modal-header">
          <span aria-hidden="true" className="auth-modal-badge">
            <Cloud size={20} />
          </span>
          <div>
            <h2 id="auth-modal-heading">{t("authModalTitle")}</h2>
            <p>{t("authModalSubtitle")}</p>
          </div>
        </div>

        <div className="demo-access-card">
          <div className="demo-access-top">
            <span className="demo-pill-badge">
              <Sparkles aria-hidden="true" size={12} />
              {t("demoBadge")}
            </span>
          </div>
          <h3>{t("demoBannerTitle")}</h3>
          <p>{t("demoBannerBody")}</p>
          <button className="demo-signin-button" onClick={handleDemoSignIn} type="button">
            {t("demoSignInButton")}
            <ArrowRight aria-hidden="true" size={16} />
          </button>
        </div>

        <div className="auth-divider"><span>{t("demoOrAccount")}</span></div>

        {!configured ? (
          <div className="auth-unconfigured-box" role="status">
            <Sparkles size={18} />
            <div>
              <p>{t("authUnconfiguredNotice")}</p>
              <code>NEXT_PUBLIC_SUPABASE_URL &amp; NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>
            </div>
          </div>
        ) : (
          <>
            <div aria-label={t("cloudAccountTitle")} className="auth-mode-tabs" role="tablist">
              {(["signin", "signup", "magic"] as const).map((item) => (
                <button
                  aria-selected={mode === item}
                  className={`auth-mode-tab${mode === item ? " active" : ""}`}
                  key={item}
                  onClick={() => {
                    setMode(item);
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  role="tab"
                  type="button"
                >
                  {item === "signin" ? t("authSignIn") : item === "signup" ? t("authCreateAccount") : t("authMagicLink")}
                </button>
              ))}
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === "signup" ? (
                <label className="auth-field">
                  <span>{t("authDisplayNameLabel")}</span>
                  <div className="auth-input-wrap">
                    <UserIcon aria-hidden="true" size={16} />
                    <input
                      autoComplete="name"
                      onChange={(event) => setDisplayName(event.target.value)}
                      placeholder="Alex"
                      type="text"
                      value={displayName}
                    />
                  </div>
                </label>
              ) : null}

              <label className="auth-field">
                <span>{t("authEmailLabel")}</span>
                <div className="auth-input-wrap">
                  <Mail aria-hidden="true" size={16} />
                  <input
                    autoComplete="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={email}
                  />
                </div>
              </label>

              {mode !== "magic" ? (
                <label className="auth-field">
                  <span>{t("authPasswordLabel")}</span>
                  <div className="auth-input-wrap">
                    <Lock aria-hidden="true" size={16} />
                    <input
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      minLength={6}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="••••••••"
                      required
                      type="password"
                      value={password}
                    />
                  </div>
                </label>
              ) : null}

              {errorMessage ? <p className="reading-error" role="alert">{errorMessage}</p> : null}
              {successMessage ? <p className="auth-success-banner" role="status">{successMessage}</p> : null}

              <button className="primary-button auth-submit-button" disabled={busy} type="submit">
                {busy
                  ? t("authWorking")
                  : mode === "signin"
                    ? t("authSignInAction")
                    : mode === "signup"
                      ? t("authSignUpAction")
                      : t("authSendLinkAction")}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
