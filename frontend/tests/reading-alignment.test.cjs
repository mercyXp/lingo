const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const typescript = require("typescript");

const helperSource = readFileSync(join(__dirname, "../lib/reading-alignment.ts"), "utf8");
const compiledHelper = typescript.transpileModule(helperSource, {
  compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2020 },
}).outputText;
const helperModule = { exports: {} };
new Function("exports", "require", "module", compiledHelper)(helperModule.exports, require, helperModule);
const { alignReadingWords, splitReadingSentences } = helperModule.exports;

test("matches recognized words while leaving unread words neutral", () => {
  assert.deepEqual(alignReadingWords("One two three", "one two"), ["correct", "correct", "pending"]);
});

test("marks gaps uncertain during reading and missed only when the passage ends", () => {
  assert.deepEqual(alignReadingWords("One two three", "one three"), ["correct", "uncertain", "correct"]);
  assert.deepEqual(alignReadingWords("One two three", "one three", "", true), ["correct", "missed", "correct"]);
});

test("does not treat interim recognition as a confirmed match", () => {
  assert.deepEqual(alignReadingWords("Привет мир", "", "Привет"), ["uncertain", "pending"]);
});

test("splits common sentence punctuation, including Cyrillic punctuation", () => {
  assert.deepEqual(splitReadingSentences("Hello! Как дела? Хорошо."), ["Hello!", "Как дела?", "Хорошо."]);
});