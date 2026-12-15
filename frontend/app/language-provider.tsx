"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { languages, type LanguageCode } from "@/lib/languages";
import { translate, type TranslationKey } from "@/i18n/translations";
import { saveProfilePreferencesToCloud } from "@/lib/supabase/sync";

export type LanguagePreferences = {
  original: LanguageCode;
  target: LanguageCode;
};

type LanguageContextValue = {
  preferences: LanguagePreferences;
  setPreferences: (preferences: LanguagePreferences) => void;
  applySyncedPreferences: (preferences: LanguagePreferences) => void;
  t: (key: TranslationKey) => string;
  isReady: boolean;
  hasCompletedSetup: boolean;
  completeSetup: () => void;
};

const STORAGE_KEY = "lingo.language-preferences.v1";
const LanguageContext = createContext<LanguageContextValue | null>(null);

function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && languages.some((language) => language.code === value);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferencesState] = useState<LanguagePreferences>({ original: "en", target: "ru" });
  const [hasCompletedSetup, setHasCompletedSetup] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (typeof parsed === "object" && parsed !== null && "original" in parsed && "target" in parsed) {
          const value = parsed as { original: unknown; target: unknown; setupComplete?: unknown };
          if (isLanguageCode(value.original) && isLanguageCode(value.target)) {
            setPreferencesState({ original: value.original, target: value.target });
            setHasCompletedSetup(value.setupComplete === true);
          }
        }
      }
    } catch {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore unavailable browser storage and continue with session defaults.
      }
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = preferences.original;
  }, [preferences.original]);

  const persistLocal = useCallback((next: LanguagePreferences, setupComplete: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, setupComplete }));
    } catch {
      // Preferences remain available for this session if browser storage is unavailable.
    }
  }, []);

  const setPreferences = useCallback((next: LanguagePreferences) => {
    if (next.original === next.target) return;
    setPreferencesState(next);
    persistLocal(next, hasCompletedSetup);
    void saveProfilePreferencesToCloud(next.original, next.target).catch(() => undefined);
  }, [hasCompletedSetup, persistLocal]);

  const applySyncedPreferences = useCallback((next: LanguagePreferences) => {
    if (next.original === next.target) return;
    setPreferencesState(next);
    setHasCompletedSetup(true);
    persistLocal(next, true);
  }, [persistLocal]);

  const completeSetup = useCallback(() => {
    setHasCompletedSetup(true);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const storedPreferences = saved ? JSON.parse(saved) as LanguagePreferences : preferences;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...storedPreferences, setupComplete: true }));
    } catch {
      // Setup can still continue for this session without persistent storage.
    }
    void saveProfilePreferencesToCloud(preferences.original, preferences.target).catch(() => undefined);
  }, [preferences]);

  const value = useMemo<LanguageContextValue>(() => ({
    preferences,
    setPreferences,
    applySyncedPreferences,
    t: (key) => translate(preferences.original, key),
    isReady,
    hasCompletedSetup,
    completeSetup,
  }), [preferences, setPreferences, applySyncedPreferences, isReady, hasCompletedSetup, completeSetup]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
