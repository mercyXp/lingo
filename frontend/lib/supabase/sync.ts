import type { SupabaseClient } from "@supabase/supabase-js";
import type { LanguageCode } from "@/lib/languages";
import type { LearningActivity, LearningData, VocabularyWord } from "@/lib/learning-data";
import type { PronunciationAssessmentResult } from "@/lib/pronunciation-assessment";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type ReadingMaterialPage = {
  number: number;
  text: string;
  paragraphs?: {
    text: string;
    style: string;
    runs: { text: string; bold: boolean | null; italic: boolean | null }[];
  }[];
};

export type SavedReadingMaterial = {
  id: string;
  title: string;
  kind: "pdf" | "docx" | "text" | "webpage";
  targetLanguage: LanguageCode;
  storagePath: string | null;
  sourceUrl: string | null;
  excerpt: string;
  pageCount: number;
  pages: ReadingMaterialPage[];
  createdAt: string;
};

type CloudActivityRow = {
  client_id: string;
  kind: "reading" | "writing" | "speaking";
  words: number;
  occurred_at: string;
};

type CloudVocabularyRow = {
  id: string;
  client_id: string | null;
  word: string;
  translation: string;
  definition: string;
  example: string;
  target_language: LanguageCode;
  original_language: LanguageCode;
  created_at: string;
  due_at: string;
  interval_days: number;
  review_count: number;
};

type CloudReadingMaterialRow = {
  id: string;
  title: string;
  kind: "pdf" | "docx" | "text" | "webpage";
  target_language: LanguageCode;
  storage_path: string | null;
  source_url: string | null;
  excerpt: string;
  page_count: number;
  pages_json: ReadingMaterialPage[] | null;
  created_at: string;
};

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
  return cleaned.slice(0, 80) || "document";
}

async function getSignedInContext(): Promise<{ supabase: SupabaseClient; userId: string } | null> {
  if (typeof window === "undefined") return null;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return { supabase, userId: data.user.id };
}

export async function fetchProfilePreferences(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ original: LanguageCode; target: LanguageCode } | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("original_language, target_language")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    original: data.original_language as LanguageCode,
    target: data.target_language as LanguageCode,
  };
}

export async function saveProfilePreferencesToCloud(
  original: LanguageCode,
  target: LanguageCode,
): Promise<void> {
  const context = await getSignedInContext();
  if (!context) return;
  await context.supabase.from("profiles").upsert({
    id: context.userId,
    original_language: original,
    target_language: target,
    updated_at: new Date().toISOString(),
  });
}

export async function mergeAndFetchLearningData(
  supabase: SupabaseClient,
  userId: string,
  targetLanguage: LanguageCode,
  localData: LearningData,
): Promise<LearningData> {
  if (localData.activities.length > 0) {
    const activityRows = localData.activities.map((activity) => ({
      user_id: userId,
      client_id: activity.id,
      kind: activity.kind,
      words: activity.words,
      target_language: targetLanguage,
      occurred_at: new Date(activity.occurredAt).toISOString(),
    }));
    await supabase
      .from("learning_activities")
      .upsert(activityRows, { onConflict: "user_id,client_id", ignoreDuplicates: true });
  }

  if (localData.words.length > 0) {
    const wordRows = localData.words.map((word) => ({
      user_id: userId,
      client_id: word.id,
      word: word.word,
      translation: word.translation,
      definition: word.definition,
      example: word.example,
      target_language: word.target,
      original_language: word.original,
      due_at: new Date(word.dueAt).toISOString(),
      interval_days: word.intervalDays,
      review_count: word.reviewCount,
      created_at: new Date(word.createdAt).toISOString(),
    }));
    await supabase
      .from("vocabulary_words")
      .upsert(wordRows, { onConflict: "user_id,target_language,word_normalized", ignoreDuplicates: true });
  }

  const [{ data: cloudActivities, error: activityError }, { data: cloudWords, error: wordError }] = await Promise.all([
    supabase
      .from("learning_activities")
      .select("client_id, kind, words, occurred_at")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: true })
      .limit(500),
    supabase
      .from("vocabulary_words")
      .select("id, client_id, word, translation, definition, example, target_language, original_language, created_at, due_at, interval_days, review_count")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(1000),
  ]);

  if (activityError || wordError) {
    throw new Error(activityError?.message || wordError?.message || "Sync failed");
  }

  const activities: LearningActivity[] = ((cloudActivities ?? []) as CloudActivityRow[]).map((row) => ({
    id: row.client_id,
    kind: row.kind,
    words: row.words,
    occurredAt: new Date(row.occurred_at).getTime(),
  }));

  const words: VocabularyWord[] = ((cloudWords ?? []) as CloudVocabularyRow[]).map((row) => ({
    id: row.client_id || row.id,
    word: row.word,
    translation: row.translation,
    definition: row.definition,
    example: row.example,
    target: row.target_language,
    original: row.original_language,
    createdAt: new Date(row.created_at).getTime(),
    dueAt: new Date(row.due_at).getTime(),
    intervalDays: row.interval_days,
    reviewCount: row.review_count,
  }));

  return { activities, words };
}

export async function pushActivityToCloud(activity: LearningActivity, targetLanguage?: LanguageCode): Promise<void> {
  const context = await getSignedInContext();
  if (!context) return;
  await context.supabase.from("learning_activities").upsert({
    user_id: context.userId,
    client_id: activity.id,
    kind: activity.kind,
    words: activity.words,
    target_language: targetLanguage ?? null,
    occurred_at: new Date(activity.occurredAt).toISOString(),
  }, { onConflict: "user_id,client_id" });
}

export async function pushVocabularyWordsToCloud(words: VocabularyWord[]): Promise<void> {
  if (!words.length) return;
  const context = await getSignedInContext();
  if (!context) return;
  await context.supabase.from("vocabulary_words").upsert(
    words.map((word) => ({
      user_id: context.userId,
      client_id: word.id,
      word: word.word,
      translation: word.translation,
      definition: word.definition,
      example: word.example,
      target_language: word.target,
      original_language: word.original,
      due_at: new Date(word.dueAt).toISOString(),
      interval_days: word.intervalDays,
      review_count: word.reviewCount,
      created_at: new Date(word.createdAt).toISOString(),
      updated_at: new Date().toISOString(),
    })),
    { onConflict: "user_id,target_language,word_normalized" },
  );
}

export async function updateVocabularyWordInCloud(word: VocabularyWord): Promise<void> {
  const context = await getSignedInContext();
  if (!context) return;
  await context.supabase
    .from("vocabulary_words")
    .update({
      translation: word.translation,
      definition: word.definition,
      example: word.example,
      due_at: new Date(word.dueAt).toISOString(),
      interval_days: word.intervalDays,
      review_count: word.reviewCount,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", context.userId)
    .eq("target_language", word.target)
    .eq("word_normalized", word.word.trim().toLocaleLowerCase());
}

export async function deleteVocabularyWordInCloud(word: VocabularyWord): Promise<void> {
  const context = await getSignedInContext();
  if (!context) return;
  await context.supabase
    .from("vocabulary_words")
    .delete()
    .eq("user_id", context.userId)
    .eq("target_language", word.target)
    .eq("word_normalized", word.word.trim().toLocaleLowerCase());
}

export async function savePronunciationAttemptToCloud(
  languageCode: LanguageCode,
  passage: string,
  assessment: PronunciationAssessmentResult,
): Promise<void> {
  const context = await getSignedInContext();
  if (!context) return;
  await context.supabase.from("pronunciation_attempts").insert({
    user_id: context.userId,
    language_code: languageCode,
    passage_excerpt: passage.slice(0, 280),
    overall_score: assessment.assessable ? assessment.overall : null,
    accuracy_score: assessment.assessable ? assessment.accuracy : null,
    fluency_score: assessment.assessable ? assessment.fluency : null,
    completeness_score: assessment.assessable ? assessment.completeness : null,
    assessable: assessment.assessable,
  });
}

export async function saveReadingMaterialToCloud(input: {
  title: string;
  kind: "pdf" | "docx" | "text" | "webpage";
  targetLanguage: LanguageCode;
  pages: ReadingMaterialPage[];
  sourceUrl?: string;
  file?: File;
}): Promise<SavedReadingMaterial | null> {
  const context = await getSignedInContext();
  if (!context) return null;

  let storagePath: string | null = null;
  if (input.file) {
    const objectPath = `${context.userId}/${Date.now()}-${sanitizeFilename(input.file.name)}`;
    const { error: uploadError } = await context.supabase.storage
      .from("reading-materials")
      .upload(objectPath, input.file, { upsert: false, contentType: input.file.type || undefined });
    if (uploadError) {
      throw new Error(uploadError.message);
    }
    storagePath = objectPath;
  }

  const firstPageText = input.pages.find((page) => page.text.trim())?.text.trim() ?? "";
  const excerpt = firstPageText.slice(0, 220);

  const { data, error } = await context.supabase
    .from("reading_materials")
    .insert({
      user_id: context.userId,
      title: input.title.slice(0, 180),
      kind: input.kind,
      target_language: input.targetLanguage,
      storage_path: storagePath,
      source_url: input.sourceUrl ?? null,
      excerpt,
      page_count: input.pages.length || 1,
      pages_json: input.pages.slice(0, 100),
    })
    .select("id, title, kind, target_language, storage_path, source_url, excerpt, page_count, pages_json, created_at")
    .single();

  if (error || !data) {
    if (storagePath) {
      await context.supabase.storage.from("reading-materials").remove([storagePath]);
    }
    throw new Error(error?.message || "Could not save reading material");
  }

  const row = data as CloudReadingMaterialRow;
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    targetLanguage: row.target_language,
    storagePath: row.storage_path,
    sourceUrl: row.source_url,
    excerpt: row.excerpt,
    pageCount: row.page_count,
    pages: Array.isArray(row.pages_json) ? row.pages_json : [],
    createdAt: row.created_at,
  };
}

export async function fetchReadingMaterialsFromCloud(): Promise<SavedReadingMaterial[]> {
  const context = await getSignedInContext();
  if (!context) return [];
  const { data, error } = await context.supabase
    .from("reading_materials")
    .select("id, title, kind, target_language, storage_path, source_url, excerpt, page_count, pages_json, created_at")
    .eq("user_id", context.userId)
    .order("created_at", { ascending: false })
    .limit(25);

  if (error || !data) return [];
  return (data as CloudReadingMaterialRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    kind: row.kind,
    targetLanguage: row.target_language,
    storagePath: row.storage_path,
    sourceUrl: row.source_url,
    excerpt: row.excerpt,
    pageCount: row.page_count,
    pages: Array.isArray(row.pages_json) ? row.pages_json : [],
    createdAt: row.created_at,
  }));
}

export async function getSignedReadingFileUrl(storagePath: string): Promise<string | null> {
  const context = await getSignedInContext();
  if (!context) return null;
  const { data, error } = await context.supabase.storage
    .from("reading-materials")
    .createSignedUrl(storagePath, 300);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function deleteReadingMaterialFromCloud(id: string, storagePath: string | null): Promise<void> {
  const context = await getSignedInContext();
  if (!context) return;
  if (storagePath) {
    await context.supabase.storage.from("reading-materials").remove([storagePath]);
  }
  await context.supabase
    .from("reading_materials")
    .delete()
    .eq("id", id)
    .eq("user_id", context.userId);
}
