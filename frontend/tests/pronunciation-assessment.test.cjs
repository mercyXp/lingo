const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const typescript = require("typescript");

const source = readFileSync(join(__dirname, "../lib/pronunciation-assessment.ts"), "utf8");
const compiled = typescript.transpileModule(source, {
  compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2020 },
}).outputText;
const compiledModule = { exports: {} };
new Function("exports", "require", "module", compiled)(compiledModule.exports, require, compiledModule);

test("provider verdict flags, not accuracy thresholds, decide word feedback", () => {
  assert.equal(compiledModule.exports.getPronunciationWordStatus({ is_error: false, is_scored: true, accuracy: 0.2 }), "correct");
  assert.equal(compiledModule.exports.getPronunciationWordStatus({ is_error: true, is_scored: true, accuracy: 0.95 }), "error");
  assert.equal(compiledModule.exports.getPronunciationWordStatus({ is_error: false, is_scored: false, accuracy: 0 }), "unscored");
  assert.equal(compiledModule.exports.getPronunciationWordStatus({ is_error: null, is_scored: null }), "unscored");
  assert.equal(compiledModule.exports.getPronunciationWordStatus({ is_error: true, is_scored: null }), "unscored");
});

test("assessment parser guard accepts a valid response and rejects missing verdict data", () => {
  const response = {
    text: "Привет",
    overall: 0.9,
    accuracy: 0.85,
    fluency: null,
    assessable: true,
    words: [{
      text: "Привет",
      accuracy: 0.8,
      completeness: 1,
      start_ms: 0,
      end_ms: 700,
      is_error: false,
      is_scored: true,
      char_start: 0,
      char_end: 6,
      hesitation_ms: null,
      reading: null,
      syllables: [],
    }],
    completeness: 1,
    speaking_rate: 3,
    target_speaking_rate: 3,
    model_version: "test-model",
    reason: null,
    transcript: "Привет",
    quota: { limit: "15", remaining: "14" },
  };

  assert.equal(compiledModule.exports.isPronunciationAssessmentResult(response), true);
  assert.equal(compiledModule.exports.isPronunciationAssessmentResult({ ...response, overall: 1.2 }), false);
  assert.equal(compiledModule.exports.isPronunciationAssessmentResult({ ...response, words: "missing" }), false);
});