import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type ResourceRecentEntry = {
  id: string;
  viewedAt: number;
};

export type ResourcesUserState = {
  savedIds: string[];
  completedIds: string[];
  recentlyViewed: ResourceRecentEntry[];
};

const STORAGE_KEY = "lingo.resources-state.v1";
export const RESOURCES_STATE_EVENT = "lingo:resources-state-change";

export function emptyResourcesState(): ResourcesUserState {
  return { savedIds: [], completedIds: [], recentlyViewed: [] };
}

export function getDemoResourcesState(now = Date.now()): ResourcesUserState {
  return {
    savedIds: ["ru-story-morning-cafe", "ru-grammar-cases", "en-story-city-garden"],
    completedIds: ["es-grammar-ser-estar"],
    recentlyViewed: [
      { id: "ru-story-train-kazan", viewedAt: now - 3600_000 },
      { id: "ru-grammar-cases", viewedAt: now - 7200_000 },
    ],
  };
}

export function getResourcesState(): ResourcesUserState {
  if (typeof window === "undefined") return emptyResourcesState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyResourcesState();
    const parsed = JSON.parse(raw) as Partial<ResourcesUserState>;
    return {
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds.filter((v): v is string => typeof v === "string") : [],
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds.filter((v): v is string => typeof v === "string") : [],
      recentlyViewed: Array.isArray(parsed.recentlyViewed)
        ? parsed.recentlyViewed.filter((item): item is ResourceRecentEntry =>
            typeof item === "object" && item !== null && typeof item.id === "string" && typeof item.viewedAt === "number")
        : [],
    };
  } catch {
    return emptyResourcesState();
  }
}

export function saveResourcesState(state: ResourcesUserState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(RESOURCES_STATE_EVENT));
    return true;
  } catch {
    return false;
  }
}

async function upsertResourceProgressInCloud(resourceId: string, patch: {
  is_saved?: boolean;
  is_completed?: boolean;
  last_viewed_at?: string;
}) {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase.from("resource_progress").upsert({
    user_id: data.user.id,
    resource_id: resourceId,
    ...patch,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,resource_id" });
}

export function toggleResourceSaved(resourceId: string): ResourcesUserState {
  const current = getResourcesState();
  const exists = current.savedIds.includes(resourceId);
  const next: ResourcesUserState = {
    ...current,
    savedIds: exists
      ? current.savedIds.filter((id) => id !== resourceId)
      : [resourceId, ...current.savedIds],
  };
  saveResourcesState(next);
  void upsertResourceProgressInCloud(resourceId, { is_saved: !exists }).catch(() => undefined);
  return next;
}

export function toggleResourceCompleted(resourceId: string): ResourcesUserState {
  const current = getResourcesState();
  const exists = current.completedIds.includes(resourceId);
  const next: ResourcesUserState = {
    ...current,
    completedIds: exists
      ? current.completedIds.filter((id) => id !== resourceId)
      : [resourceId, ...current.completedIds],
  };
  saveResourcesState(next);
  void upsertResourceProgressInCloud(resourceId, { is_completed: !exists }).catch(() => undefined);
  return next;
}

export function markResourceViewed(resourceId: string): ResourcesUserState {
  const current = getResourcesState();
  const now = Date.now();
  const next: ResourcesUserState = {
    ...current,
    recentlyViewed: [
      { id: resourceId, viewedAt: now },
      ...current.recentlyViewed.filter((item) => item.id !== resourceId),
    ].slice(0, 12),
  };
  saveResourcesState(next);
  void upsertResourceProgressInCloud(resourceId, { last_viewed_at: new Date(now).toISOString() }).catch(() => undefined);
  return next;
}

export async function hydrateResourcesStateFromCloud(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return;

  const { data, error } = await supabase
    .from("resource_progress")
    .select("resource_id, is_saved, is_completed, last_viewed_at")
    .eq("user_id", userData.user.id);

  if (error || !data) return;

  const local = getResourcesState();
  const savedSet = new Set(local.savedIds);
  const completedSet = new Set(local.completedIds);
  const recentMap = new Map<string, number>();
  local.recentlyViewed.forEach((item) => recentMap.set(item.id, item.viewedAt));

  for (const row of data as { resource_id: string; is_saved: boolean; is_completed: boolean; last_viewed_at: string | null }[]) {
    if (row.is_saved) savedSet.add(row.resource_id);
    if (row.is_completed) completedSet.add(row.resource_id);
    if (row.last_viewed_at) {
      const ts = new Date(row.last_viewed_at).getTime();
      const prev = recentMap.get(row.resource_id) ?? 0;
      if (ts > prev) recentMap.set(row.resource_id, ts);
    }
  }

  saveResourcesState({
    savedIds: [...savedSet],
    completedIds: [...completedSet],
    recentlyViewed: [...recentMap.entries()]
      .map(([id, viewedAt]) => ({ id, viewedAt }))
      .sort((a, b) => b.viewedAt - a.viewedAt)
      .slice(0, 12),
  });
}
