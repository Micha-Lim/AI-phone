const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const modulePath = path.join(
  __dirname,
  '..',
  'src',
  'preferences',
  'default-model-preference.ts',
);
const source = fs.readFileSync(modulePath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    esModuleInterop: true,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const storage = new Map();
const failures = {};
const asyncStorageMock = {
  async getItem(key) {
    if (failures.read) {
      throw failures.read;
    }
    return storage.has(key) ? storage.get(key) : null;
  },
  async setItem(key, value) {
    if (failures.write) {
      throw failures.write;
    }
    storage.set(key, value);
  },
  async removeItem(key) {
    if (failures.clear) {
      throw failures.clear;
    }
    storage.delete(key);
  },
};

const moduleExports = {};
const mockedRequire = (moduleName) => {
  if (moduleName === '@react-native-async-storage/async-storage') {
    return { __esModule: true, default: asyncStorageMock };
  }
  return require(moduleName);
};
new Function('exports', 'require', compiled)(moduleExports, mockedRequire);

const {
  clearDefaultModelPreference,
  DEFAULT_MODEL_PREFERENCE_STORAGE_KEY,
  DefaultModelPreferenceFormatError,
  DefaultModelPreferenceStorageError,
  DefaultModelPreferenceValidationError,
  getDefaultModelPreference,
  saveDefaultModelPreference,
} = moduleExports;

function reset() {
  storage.clear();
  for (const key of Object.keys(failures)) {
    delete failures[key];
  }
}

async function main() {
  reset();
  assert.equal(await getDefaultModelPreference(), null);

  const first = { provider_code: 'provider-a', model_id: 'model-1' };
  await saveDefaultModelPreference(first);
  assert.deepEqual(await getDefaultModelPreference(), first);
  assert.equal(storage.has(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY), true);
  await saveDefaultModelPreference({
    provider_code: first.provider_code,
    model_id: first.model_id,
    access_token: 'test-secret',
  });
  assert.equal(storage.get(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY).includes('test-secret'), false);

  const updated = { provider_code: 'provider-b', model_id: 'model-2' };
  await saveDefaultModelPreference(updated);
  assert.deepEqual(await getDefaultModelPreference(), updated);

  await clearDefaultModelPreference();
  assert.equal(await getDefaultModelPreference(), null);
  console.log('PASS: empty lookup, save/read, update, and clear');

  reset();
  storage.set(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY, '{invalid');
  await assert.rejects(getDefaultModelPreference(), DefaultModelPreferenceFormatError);
  for (const invalidValue of [
    '{}',
    JSON.stringify({ model_id: 'model-1' }),
    JSON.stringify({ provider_code: 3, model_id: 'model-1' }),
    JSON.stringify({ provider_code: 'provider-a', model_id: null }),
  ]) {
    storage.set(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY, invalidValue);
    await assert.rejects(getDefaultModelPreference(), DefaultModelPreferenceFormatError);
  }
  console.log('PASS: malformed JSON, missing fields, and invalid field types are rejected');

  reset();
  await assert.rejects(
    saveDefaultModelPreference({ provider_code: 'provider-a', model_id: null }),
    DefaultModelPreferenceValidationError,
  );
  console.log('PASS: invalid write input is rejected');

  reset();
  failures.read = new Error('injected read failure');
  await assert.rejects(
    getDefaultModelPreference(),
    (error) =>
      error instanceof DefaultModelPreferenceStorageError &&
      error.operation === 'read' &&
      error.cause === failures.read,
  );

  failures.read = null;
  failures.write = new Error('injected write failure');
  await assert.rejects(
    saveDefaultModelPreference({ provider_code: 'provider-a', model_id: 'model-1' }),
    (error) =>
      error instanceof DefaultModelPreferenceStorageError &&
      error.operation === 'write' &&
      error.cause === failures.write,
  );

  failures.write = null;
  failures.clear = new Error('injected clear failure');
  await assert.rejects(
    clearDefaultModelPreference(),
    (error) =>
      error instanceof DefaultModelPreferenceStorageError &&
      error.operation === 'clear' &&
      error.cause === failures.clear,
  );
  console.log('PASS: read, write, and clear storage failures are surfaced with causes');
}

main().catch((error) => {
  console.error('FAIL: default model preference validation failed.');
  console.error(error);
  process.exitCode = 1;
});
