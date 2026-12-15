"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useLanguage } from "@/app/language-provider";
import { DEMO_USER_PROFILE, getDemoLearningData } from "@/lib/demo-seed";
import {
  getLearningData,
  registerLearningDataSyncListener,
  replaceLearningData,
} from "@/lib/learning-data";
import {
  getDemoResourcesState,
  getResourcesState,
  hydrateResourcesStateFromCloud,
  saveResourcesState,
} from "@/lib/resources-state";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteVocabularyWordInCloud,
  fetchProfilePreferences,
  mergeAndFetchLearningData,
  pushActivityToCloud,
  pushVocabularyWordsToCloud,
  saveProfilePreferencesToCloud,
  updateVocabularyWordInCloud,
} from "@/lib/supabase/sync";

export type CloudSyncStatus = "unconfigured" | "local" | "demo" | "syncing" | "synced" | "error";

type AuthResult = {
  ok: boolean;
  message?: string;
  needsEmailConfirmation?: boolean;
};

type AuthContextValue = {
  configured: boolean;
  user: User | null;
  isDemo: boolean;
  activeEmail: string | null;
  activeDisplayName: string | null;
  loading: boolean;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  signInAsDemo: () => void;
  resetDemoData: () => void;
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  signUpWithPassword: (email: string, password: string, displayName?: string) => Promise<AuthResult>;
  sendMagicLink: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
};

const DEMO_SESSION_KEY = "lingo.demo-session.v1";
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { preferences, applySyncedPreferences, completeSetup } = useLanguage();
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState<boolean>(configured);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(configured ? "local" : "unconfigured");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const syncedUserIdRef = useRef<string | null>(null);

  const performCloudSync = useCallback(async (activeUser: User) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSyncStatus("syncing");
    setSyncError(null);
    try {
      const localData = getLearningData();
      const mergedData = await mergeAndFetchLearningData(supabase, activeUser.id, preferences.target, localData);
      replaceLearningData(mergedData);

      const profilePrefs = await fetchProfilePreferences(supabase, activeUser.id);
      if (profilePrefs && profilePrefs.original !== profilePrefs.target) {
        applySyncedPreferences(profilePrefs);
      } else {
        await saveProfilePreferencesToCloud(preferences.original, preferences.target);
      }
      await hydrateResourcesStateFromCloud();

      setSyncStatus("synced");
      setLastSyncedAt(Date.now());
    } catch (error) {
      setSyncStatus("error");
      setSyncError(error instanceof Error ? error.message : "Cloud sync failed");
    }
  }, [applySyncedPreferences, preferences.original, preferences.target]);

  useEffect(() => {
    let restoredDemo = false;
    try {
      restoredDemo = window.localStorage.getItem(DEMO_SESSION_KEY) === "true";
    } catch {
      restoredDemo = false;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setIsDemo(restoredDemo);
      setLoading(false);
      setSyncStatus(restoredDemo ? "demo" : "unconfigured");
      return;
    }

    let mounted = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const currentUser = data.user ?? null;
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        setIsDemo(false);
        try {
          window.localStorage.removeItem(DEMO_SESSION_KEY);
        } catch {
          // Ignore storage error.
        }
        if (syncedUserIdRef.current !== currentUser.id) {
          syncedUserIdRef.current = currentUser.id;
          void performCloudSync(currentUser);
        }
      } else if (restoredDemo) {
        setIsDemo(true);
        setSyncStatus("demo");
      } else {
        setSyncStatus("local");
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setLoading(false);
      if (nextUser) {
        setIsDemo(false);
        try {
          window.localStorage.removeItem(DEMO_SESSION_KEY);
        } catch {
          // Ignore storage error.
        }
        if (syncedUserIdRef.current !== nextUser.id) {
          syncedUserIdRef.current = nextUser.id;
          void performCloudSync(nextUser);
        }
      } else {
        syncedUserIdRef.current = null;
        setLastSyncedAt(null);
        setSyncStatus((prev) => (prev === "demo" ? "demo" : "local"));
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [performCloudSync]);

  useEffect(() => {
    if (!user) return;
    return registerLearningDataSyncListener((mutation) => {
      setSyncStatus("syncing");
      const promise = (() => {
        switch (mutation.type) {
          case "activity":
            return pushActivityToCloud(mutation.activity, mutation.targetLanguage ?? preferences.target);
          case "words-added":
            return pushVocabularyWordsToCloud(mutation.words);
          case "word-updated":
            return updateVocabularyWordInCloud(mutation.word);
          case "word-deleted":
            return deleteVocabularyWordInCloud(mutation.word);
        }
      })();
      void promise
        .then(() => {
          setSyncStatus("synced");
          setLastSyncedAt(Date.now());
          setSyncError(null);
        })
        .catch((error) => {
          setSyncStatus("error");
          setSyncError(error instanceof Error ? error.message : "Cloud sync failed");
        });
    });
  }, [preferences.target, user]);

  const signInAsDemo = useCallback(() => {
    try {
      window.localStorage.setItem(DEMO_SESSION_KEY, "true");
    } catch {
      // Continue in memory if storage is blocked.
    }
    const current = getLearningData();
    if (current.activities.length === 0 && current.words.length === 0) {
      replaceLearningData(getDemoLearningData());
    }
    const currentResources = getResourcesState();
    if (currentResources.savedIds.length === 0 && currentResources.recentlyViewed.length === 0) {
      saveResourcesState(getDemoResourcesState());
    }
    completeSetup();
    setIsDemo(true);
    setSyncStatus("demo");
    setSyncError(null);
    setAuthModalOpen(false);
  }, [completeSetup]);

  const resetDemoData = useCallback(() => {
    replaceLearningData(getDemoLearningData());
    saveResourcesState(getDemoResourcesState());
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, message: error.message };
    setIsDemo(false);
    setAuthModalOpen(false);
    return { ok: true };
  }, []);

  const signUpWithPassword = useCallback(async (email: string, password: string, displayName?: string): Promise<AuthResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
        data: displayName?.trim() ? { display_name: displayName.trim() } : undefined,
      },
    });
    if (error) return { ok: false, message: error.message };
    if (!data.session) {
      return { ok: true, needsEmailConfirmation: true };
    }
    setIsDemo(false);
    setAuthModalOpen(false);
    return { ok: true };
  }, []);

  const sendMagicLink = useCallback(async (email: string): Promise<AuthResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
      },
    });
    if (error) return { ok: false, message: error.message };
    return { ok: true, needsEmailConfirmation: true };
  }, []);

  const signOut = useCallback(async () => {
    try {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // Ignore storage error.
    }
    setIsDemo(false);
    const supabase = getSupabaseBrowserClient();
    if (supabase && user) {
      await supabase.auth.signOut();
    }
    syncedUserIdRef.current = null;
    setUser(null);
    setSyncStatus(configured ? "local" : "unconfigured");
    setLastSyncedAt(null);
  }, [configured, user]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await performCloudSync(user);
  }, [performCloudSync, user]);

  const activeEmail = user?.email ?? (isDemo ? DEMO_USER_PROFILE.email : null);
  const activeDisplayName = (user?.user_metadata?.display_name as string | undefined)
    ?? (isDemo ? DEMO_USER_PROFILE.displayName : null);

  const value = useMemo<AuthContextValue>(() => ({
    configured,
    user,
    isDemo,
    activeEmail,
    activeDisplayName,
    loading,
    syncStatus,
    syncError,
    lastSyncedAt,
    authModalOpen,
    openAuthModal: () => setAuthModalOpen(true),
    closeAuthModal: () => setAuthModalOpen(false),
    signInAsDemo,
    resetDemoData,
    signInWithPassword,
    signUpWithPassword,
    sendMagicLink,
    signOut,
    syncNow,
  }), [
    activeDisplayName,
    activeEmail,
    authModalOpen,
    configured,
    isDemo,
    lastSyncedAt,
    loading,
    resetDemoData,
    sendMagicLink,
    signInAsDemo,
    signInWithPassword,
    signOut,
    signUpWithPassword,
    syncError,
    syncNow,
    syncStatus,
    user,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
