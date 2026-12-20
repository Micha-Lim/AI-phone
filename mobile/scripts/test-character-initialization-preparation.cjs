const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const modulePath = path.join(
  __dirname,
  '..',
  'src',
  'services',
  'character-initialization-preparation.ts',
);
const source = fs.readFileSync(modulePath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const ids = Array.from({ length: 9 }, (_, index) =>
  `123e4567-e89b-42d3-a456-${(426614174000 + index).toString()}`,
);
let calls = 0;
const moduleExports = {};
const mockedRequire = (moduleName) => {
  if (moduleName === 'expo-crypto') {
    return { randomUUID: () => ids[calls++] };
  }
  return require(moduleName);
};
new Function('exports', 'require', compiled)(moduleExports, mockedRequire);

const prepared = moduleExports.prepareCharacterInitializationValues();
const generatedIds = Object.values(prepared.ids);

assert.equal(generatedIds.length, 9);
assert.equal(calls, 9);
assert.equal(new Set(generatedIds).size, 9);
for (const id of generatedIds) {
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
}
assert.equal(new Date(prepared.timestamps.createdAt).toISOString(), prepared.timestamps.createdAt);
assert.equal(prepared.timestamps.updatedAt, prepared.timestamps.createdAt);
console.log('PASS: preparation creates nine distinct UUID v4 values and UTC ISO timestamps before persistence');
