const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const typescript = require("typescript");

function loadTypeScript(filePath) {
  const source = readFileSync(filePath, "utf8");
  const compiled = typescript.transpileModule(source, {
    compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  new Function("exports", "require", "module", compiled)(module.exports, require, module);
  return module.exports;
}

const { languages } = loadTypeScript(join(__dirname, "../lib/languages.ts"));
const { translations } = loadTypeScript(join(__dirname, "../i18n/translations.ts"));

test("each supported interface language provides every English translation key", () => {
  const expectedKeys = Object.keys(translations.en);
  for (const { code } of languages) {
    assert.ok(translations[code], `Missing dictionary for ${code}`);
    for (const key of expectedKeys) {
      assert.equal(typeof translations[code][key], "string", `Missing ${key} translation for ${code}`);
      assert.ok(translations[code][key].trim(), `Empty ${key} translation for ${code}`);
    }
  }
});