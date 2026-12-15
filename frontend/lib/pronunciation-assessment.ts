export type PronunciationSyllable = {
  text: string;
  accuracy: number | null;
  completeness: number | null;
  expected_ipa: string | null;
  detected_ipa: string | null;
  start_ms: number | null;
  end_ms: number | null;
  duration_ms: number | null;
  is_missing: boolean | null;
  is_extra: boolean | null;
  is_scored: boolean | null;
  is_error: boolean | null;
  reading: string | null;
  prosody: {
    kind: "tone" | "pitch";
    expected: string;
    heard: string;
    score: number;
    is_error: boolean;
  } | null;
};

export type PronunciationWord = {
  text: string;
  accuracy: number | null;
  completeness: number | null;
  start_ms: number | null;
  end_ms: number | null;
  char_start: number | null;
  char_end: number | null;
  is_scored: boolean | null;
  is_error: boolean | null;
  hesitation_ms: number | null;
  reading: string | null;
  syllables: PronunciationSyllable[];
};

export type PronunciationAssessmentResult = {
  text: string;
  overall: number;
  accuracy: number;
  fluency: number | null;
  completeness: number;
  speaking_rate: number;
  target_speaking_rate: number | null;
  model_version: string | null;
  assessable: boolean;
  reason: string | null;
  transcript: string | null;
  quota: { limit: string | null; remaining: string | null };
  words: PronunciationWord[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isNonnegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isNullableScore(value: unknown): value is number | null {
  return value === null || isScore(value);
}

function isNullableInteger(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isInteger(value));
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableBoolean(value: unknown): value is boolean | null {
  return value === null || typeof value === "boolean";
}

function isProsody(value: unknown): value is NonNullable<PronunciationSyllable["prosody"]> | null {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  return (value.kind === "tone" || value.kind === "pitch")
    && typeof value.expected === "string"
    && typeof value.heard === "string"
    && isScore(value.score)
    && typeof value.is_error === "boolean";
}

function isSyllable(value: unknown): value is PronunciationSyllable {
  if (!isRecord(value)) return false;
  return typeof value.text === "string"
    && isNullableScore(value.accuracy)
    && isNullableScore(value.completeness)
    && isNullableString(value.expected_ipa)
    && isNullableString(value.detected_ipa)
    && isNullableInteger(value.start_ms)
    && isNullableInteger(value.end_ms)
    && isNullableInteger(value.duration_ms)
    && isNullableBoolean(value.is_missing)
    && isNullableBoolean(value.is_extra)
    && isNullableBoolean(value.is_scored)
    && isNullableBoolean(value.is_error)
    && isNullableString(value.reading)
    && isProsody(value.prosody);
}

function isWord(value: unknown): value is PronunciationWord {
  if (!isRecord(value)) return false;
  return typeof value.text === "string"
    && isNullableScore(value.accuracy)
    && isNullableScore(value.completeness)
    && isNullableInteger(value.start_ms)
    && isNullableInteger(value.end_ms)
    && isNullableInteger(value.char_start)
    && isNullableInteger(value.char_end)
    && isNullableBoolean(value.is_scored)
    && isNullableBoolean(value.is_error)
    && isNullableInteger(value.hesitation_ms)
    && isNullableString(value.reading)
    && Array.isArray(value.syllables)
    && value.syllables.every(isSyllable);
}

export function isPronunciationAssessmentResult(value: unknown): value is PronunciationAssessmentResult {
  if (!isRecord(value)) return false;
  return typeof value.text === "string"
    && isScore(value.overall)
    && isScore(value.accuracy)
    && (value.fluency === null || isScore(value.fluency))
    && isScore(value.completeness)
    && isNonnegativeNumber(value.speaking_rate)
    && (value.target_speaking_rate === null || isNonnegativeNumber(value.target_speaking_rate))
    && isNullableString(value.model_version)
    && typeof value.assessable === "boolean"
    && isNullableString(value.reason)
    && isNullableString(value.transcript)
    && isRecord(value.quota)
    && isNullableString(value.quota.limit)
    && isNullableString(value.quota.remaining)
    && Array.isArray(value.words)
    && value.words.every(isWord);
}

export function getPronunciationWordStatus(
  word: Pick<PronunciationWord, "is_error" | "is_scored">,
): "correct" | "error" | "unscored" {
  if (word.is_scored !== true || word.is_error === null) return "unscored";
  return word.is_error ? "error" : "correct";
}