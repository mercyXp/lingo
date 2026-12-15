import { languages, type LanguageCode } from "@/lib/languages";

export type LearningActivity = {
  id: string;
  kind: "reading" | "writing" | "speaking";
  occurredAt: number;
  words: number;
};

export type VocabularyWord = {
  id: string;
  word: string;
  translation: string;
  definition: string;
  example: string;
  target: LanguageCode;
  original: LanguageCode;
  createdAt: number;
  dueAt: number;
  intervalDays: number;
  reviewCount: number;
};

export type LearningData = {
  activities: LearningActivity[];
  words: VocabularyWord[];
};

export type LearningDataMutation =
  | { type: "activity"; activity: LearningActivity; targetLanguage?: LanguageCode }
  | { type: "words-added"; words: VocabularyWord[] }
  | { type: "word-updated"; word: VocabularyWord }
  | { type: "word-deleted"; word: VocabularyWord };

type LearningDataSyncListener = (mutation: LearningDataMutation) => void;
type StorageLike = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "lingo.learning-data.v1";
export const LEARNING_DATA_EVENT = "lingo:learning-data-change";
const syncListeners = new Set<LearningDataSyncListener>();

export function registerLearningDataSyncListener(listener: LearningDataSyncListener): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

function notifySyncListeners(mutation: LearningDataMutation) {
  syncListeners.forEach((listener) => {
    try {
      listener(mutation);
    } catch {
      // Cloud sync listeners handle their own errors.
    }
  });
}

export function emptyLearningData(): LearningData {
  return { activities: [], words: [] };
}

export function readLearningData(storage: StorageLike): LearningData {
  try {
    const saved = storage.getItem(STORAGE_KEY);
    if (!saved) return emptyLearningData();
    const value: unknown = JSON.parse(saved);
    if (typeof value !== "object" || value === null || !("activities" in value) || !("words" in value)) {
      return emptyLearningData();
    }
    const data = value as LearningData;
    return {
      activities: Array.isArray(data.activities) ? data.activities.filter(isActivity).slice(-500) : [],
      words: Array.isArray(data.words) ? data.words.filter(isVocabularyWord).slice(-1000) : [],
    };
  } catch {
    return emptyLearningData();
  }
}

export function writeLearningData(storage: StorageLike, data: LearningData): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({
      activities: data.activities.slice(-500),
      words: data.words.slice(-1000),
    }));
    return true;
  } catch {
    return false;
  }
}

export function getLearningData(): LearningData {
  if (typeof window === "undefined") return emptyLearningData();
  try {
    return readLearningData(window.localStorage);
  } catch {
    return emptyLearningData();
  }
}

function saveLearningData(data: LearningData): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (!writeLearningData(window.localStorage, data)) return false;
    window.dispatchEvent(new Event(LEARNING_DATA_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function replaceLearningData(data: LearningData): boolean {
  return saveLearningData(data);
}

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function recordLearningActivity(kind: LearningActivity["kind"], words = 0, targetLanguage?: LanguageCode): boolean {
  const data = getLearningData();
  const activity: LearningActivity = {
    id: createId(),
    kind,
    occurredAt: Date.now(),
    words: Math.max(0, words),
  };
  data.activities.push(activity);
  const saved = saveLearningData(data);
  if (saved) notifySyncListeners({ type: "activity", activity, targetLanguage });
  return saved;
}

export function addVocabularyWord(input: {
  word: string;
  translation?: string;
  definition?: string;
  example?: string;
  target: LanguageCode;
  original: LanguageCode;
}): "saved" | "duplicate" | "storage-unavailable" | "invalid" {
  const word = input.word.trim();
  if (!word) return "invalid";
  const data = getLearningData();
  if (data.words.some((item) => item.target === input.target && item.word.toLocaleLowerCase() === word.toLocaleLowerCase())) {
    return "duplicate";
  }
  const now = Date.now();
  const newWord: VocabularyWord = {
    id: createId(),
    word,
    translation: input.translation?.trim() ?? "",
    definition: input.definition?.trim() ?? "",
    example: input.example?.trim() ?? "",
    target: input.target,
    original: input.original,
    createdAt: now,
    dueAt: now,
    intervalDays: 0,
    reviewCount: 0,
  };
  data.words.push(newWord);
  const saved = saveLearningData(data);
  if (saved) notifySyncListeners({ type: "words-added", words: [newWord] });
  return saved ? "saved" : "storage-unavailable";
}

export function addReviewWords(words: string[], target: LanguageCode, original: LanguageCode): boolean {
  const data = getLearningData();
  const knownWords = new Set(data.words
    .filter((item) => item.target === target)
    .map((item) => item.word.toLocaleLowerCase()));
  const now = Date.now();
  const addedWords: VocabularyWord[] = [];
  for (const rawWord of words) {
    const word = rawWord.trim();
    const normalized = word.toLocaleLowerCase();
    if (!word || knownWords.has(normalized)) continue;
    knownWords.add(normalized);
    const entry: VocabularyWord = {
      id: createId(), word, translation: "", definition: "", example: "", target, original,
      createdAt: now, dueAt: now, intervalDays: 0, reviewCount: 0,
    };
    addedWords.push(entry);
    data.words.push(entry);
  }
  if (data.words.length > 1000) data.words = data.words.slice(-1000);
  if (!addedWords.length) return true;
  const saved = saveLearningData(data);
  if (saved) notifySyncListeners({ type: "words-added", words: addedWords });
  return saved;
}

export function updateVocabularyWord(id: string, changes: Pick<VocabularyWord, "translation" | "definition" | "example">): boolean {
  const data = getLearningData();
  let updatedWord: VocabularyWord | null = null;
  if (!data.words.some((word) => word.id === id)) return false;
  data.words = data.words.map((word) => {
    if (word.id !== id) return word;
    updatedWord = { ...word, ...changes };
    return updatedWord;
  });
  const saved = saveLearningData(data);
  if (saved && updatedWord) notifySyncListeners({ type: "word-updated", word: updatedWord });
  return saved;
}

export function deleteVocabularyWord(id: string): boolean {
  const data = getLearningData();
  const targetWord = data.words.find((word) => word.id === id);
  if (!targetWord) return false;
  data.words = data.words.filter((word) => word.id !== id);
  const saved = saveLearningData(data);
  if (saved) notifySyncListeners({ type: "word-deleted", word: targetWord });
  return saved;
}

export function reviewVocabularyWord(id: string, remembered: boolean): boolean {
  const data = getLearningData();
  let updatedWord: VocabularyWord | null = null;
  if (!data.words.some((word) => word.id === id)) return false;
  data.words = data.words.map((word) => {
    if (word.id !== id) return word;
    updatedWord = scheduleVocabularyReview(word, remembered);
    return updatedWord;
  });
  const saved = saveLearningData(data);
  if (saved && updatedWord) notifySyncListeners({ type: "word-updated", word: updatedWord });
  return saved;
}

export function scheduleVocabularyReview(word: VocabularyWord, remembered: boolean, now = Date.now()): VocabularyWord {
  const intervalDays = remembered ? Math.max(1, word.intervalDays * 2) : 0;
  const dueAt = remembered ? now + intervalDays * 24 * 60 * 60 * 1000 : now + 5 * 60 * 1000;
  return { ...word, intervalDays, dueAt, reviewCount: word.reviewCount + 1 };
}

function isActivity(value: unknown): value is LearningActivity {
  if (typeof value !== "object" || value === null) return false;
  const activity = value as Partial<LearningActivity>;
  return typeof activity.id === "string"
    && (activity.kind === "reading" || activity.kind === "writing" || activity.kind === "speaking")
    && typeof activity.occurredAt === "number" && Number.isFinite(activity.occurredAt)
    && typeof activity.words === "number" && Number.isFinite(activity.words) && activity.words >= 0;
}

function isVocabularyWord(value: unknown): value is VocabularyWord {
  if (typeof value !== "object" || value === null) return false;
  const word = value as Partial<VocabularyWord>;
  return typeof word.id === "string"
    && typeof word.word === "string"
    && typeof word.translation === "string"
    && typeof word.definition === "string"
    && typeof word.example === "string"
    && typeof word.target === "string" && isLanguageCode(word.target)
    && typeof word.original === "string" && isLanguageCode(word.original)
    && typeof word.createdAt === "number" && Number.isFinite(word.createdAt)
    && typeof word.dueAt === "number" && Number.isFinite(word.dueAt)
    && typeof word.intervalDays === "number" && Number.isFinite(word.intervalDays) && word.intervalDays >= 0
    && typeof word.reviewCount === "number" && Number.isFinite(word.reviewCount) && word.reviewCount >= 0;
}

function isLanguageCode(value: string): value is LanguageCode {
  return languages.some((language) => language.code === value);
}
