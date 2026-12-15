const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const typescript = require("typescript");

function loadTypeScript(filePath, resolve = require) {
  const source = readFileSync(filePath, "utf8");
  const compiled = typescript.transpileModule(source, {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  new Function("exports", "require", "module", compiled)(module.exports, resolve, module);
  return module.exports;
}

const languages = loadTypeScript(join(__dirname, "../lib/languages.ts"));
const learningData = loadTypeScript(
  join(__dirname, "../lib/learning-data.ts"),
  (specifier) => specifier === "@/lib/languages" ? languages : require(specifier),
);

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function setBrowserStorage(storage = createStorage()) {
  global.window = { localStorage: storage, dispatchEvent: () => true };
  return storage;
}

test("reads malformed browser data as an empty learning record", () => {
  const storage = createStorage();
  storage.setItem("lingo.learning-data.v1", "not-json");
  assert.deepEqual(learningData.readLearningData(storage), { activities: [], words: [] });
});

test("records completed activity and deduplicates saved and review words", () => {
  const storage = setBrowserStorage();
  assert.equal(learningData.recordLearningActivity("reading", 84), true);
  assert.equal(learningData.addVocabularyWord({ word: "Привет", target: "ru", original: "en" }), "saved");
  assert.equal(learningData.addVocabularyWord({ word: "привет", target: "ru", original: "en" }), "duplicate");
  learningData.addReviewWords([" привет ", "мир", "мир"], "ru", "en");

  const saved = learningData.readLearningData(storage);
  assert.equal(saved.activities.length, 1);
  assert.equal(saved.activities[0].words, 84);
  assert.deepEqual(saved.words.map((word) => word.word), ["Привет", "мир"]);

  const removedId = saved.words[0].id;
  assert.equal(learningData.deleteVocabularyWord(removedId), true);
  assert.deepEqual(learningData.readLearningData(storage).words.map((word) => word.word), ["мир"]);
});

test("notifies registered sync listeners when learning data mutates", () => {
  setBrowserStorage();
  const events = [];
  const unsubscribe = learningData.registerLearningDataSyncListener((event) => events.push(event.type));
  assert.equal(learningData.recordLearningActivity("speaking", 0, "ru"), true);
  assert.equal(learningData.addVocabularyWord({ word: "Спасибо", target: "ru", original: "en" }), "saved");
  unsubscribe();
  assert.deepEqual(events, ["activity", "words-added"]);
});

test("reports when browser storage cannot persist learning data", () => {
  const storage = setBrowserStorage();
  assert.equal(learningData.addVocabularyWord({ word: "Привет", target: "ru", original: "en" }), "saved");
  const savedWordId = learningData.readLearningData(storage).words[0].id;
  storage.setItem = () => { throw new Error("storage quota exceeded"); };

  assert.equal(learningData.recordLearningActivity("writing", 12), false);
  assert.equal(learningData.addVocabularyWord({ word: "Мир", target: "ru", original: "en" }), "storage-unavailable");
  assert.equal(learningData.addReviewWords(["друг"], "ru", "en"), false);
  assert.equal(learningData.updateVocabularyWord(savedWordId, { translation: "hello", definition: "greeting", example: "Привет!" }), false);
  assert.equal(learningData.reviewVocabularyWord(savedWordId, true), false);
});

test("spaces remembered cards and makes forgotten cards due again soon", () => {
  const card = {
    id: "word-1", word: "hola", translation: "hello", definition: "greeting", example: "Hola!",
    target: "es", original: "en", createdAt: 0, dueAt: 0, intervalDays: 0, reviewCount: 0,
  };
  const firstReview = learningData.scheduleVocabularyReview(card, true, 1_000);
  assert.equal(firstReview.intervalDays, 1);
  assert.equal(firstReview.dueAt, 86_401_000);
  assert.equal(firstReview.reviewCount, 1);

  const again = learningData.scheduleVocabularyReview(firstReview, false, 2_000);
  assert.equal(again.intervalDays, 0);
  assert.equal(again.dueAt, 302_000);
  assert.equal(again.reviewCount, 2);
});

test("ignores malformed activity and invalid language codes in stored cards", () => {
  const storage = createStorage();
  storage.setItem("lingo.learning-data.v1", JSON.stringify({
    activities: [{ id: "bad", kind: "reading", occurredAt: Number.NaN, words: 4 }],
    words: [{
      id: "bad", word: "word", translation: "", definition: "", example: "", target: "xx", original: "en",
      createdAt: 0, dueAt: 0, intervalDays: 0, reviewCount: 0,
    }],
  }));
  assert.deepEqual(learningData.readLearningData(storage), { activities: [], words: [] });
});