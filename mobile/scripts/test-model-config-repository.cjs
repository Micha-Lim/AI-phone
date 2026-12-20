const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

const mobileRoot = path.resolve(__dirname, '..');
const projectRoot = path.resolve(mobileRoot, '..');
const ddl = fs.readFileSync(
  path.join(projectRoot, 'docs', 'SQL_DDL_VALIDATION.sql'),
  'utf8',
);
const repositoryPath = path.join(
  mobileRoot,
  'src',
  'repositories',
  'model-config.repository.ts',
);
const repositorySource = fs.readFileSync(repositoryPath, 'utf8');
assert.match(repositorySource, /import\s*\{\s*randomUUID\s*\}\s*from\s*['"]expo-crypto['"]/);

const expectedUuids = [
  '123e4567-e89b-42d3-a456-426614174000',
  '123e4567-e89b-42d3-a456-426614174001',
  '123e4567-e89b-42d3-a456-426614174002',
  '123e4567-e89b-42d3-a456-426614174003',
];
let uuidCalls = 0;
const compiled = ts.transpileModule(repositorySource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const moduleExports = {};
const mockedRequire = (moduleName) => {
  if (moduleName === 'expo-crypto') {
    return { randomUUID: () => expectedUuids[uuidCalls++] };
  }
  return require(moduleName);
};
new Function('exports', 'require', compiled)(moduleExports, mockedRequire);

const {
  ModelConfigAlreadyExistsError,
  ModelConfigDatabaseError,
  ModelConfigNotFoundError,
  ModelConfigRepository,
  ModelConfigValidationError,
} = moduleExports;

class ExpoSQLiteMemoryAdapter {
  constructor() {
    this.database = new DatabaseSync(':memory:');
    this.database.exec('PRAGMA foreign_keys = ON;');
    this.database.exec(ddl);
  }

  async getFirstAsync(sql, ...params) {
    return this.database.prepare(sql).get(...params) ?? null;
  }

  async runAsync(sql, ...params) {
    const result = this.database.prepare(sql).run(...params);
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  close() {
    this.database.close();
  }
}

class FailingDatabase {
  async getFirstAsync() {
    throw new Error('injected query failure');
  }

  async runAsync() {
    throw new Error('injected write failure');
  }
}

async function main() {
  const db = new ExpoSQLiteMemoryAdapter();
  try {
    await db.runAsync('INSERT INTO characters (id, name, deleted_at) VALUES (?, ?, NULL);', 'char-1', 'Ada');
    await db.runAsync('INSERT INTO characters (id, name, deleted_at) VALUES (?, ?, NULL);', 'char-2', 'Grace');

    const repository = new ModelConfigRepository(db);
    assert.equal(await repository.getByCharacterId('char-1'), null);
    await assert.rejects(
      repository.updateModelConfig('char-1', { model_id: 'model-x' }),
      ModelConfigNotFoundError,
    );

    const created = await repository.createModelConfig({
      character_id: 'char-1',
      provider_code: 'provider-a',
      model_id: 'model-1',
    });
    assert.equal(created.id, expectedUuids[0]);
    assert.match(created.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.equal(created.character_id, 'char-1');
    assert.equal(created.provider_code, 'provider-a');
    assert.equal(created.model_id, 'model-1');
    assert.equal(new Date(created.created_at).toISOString(), created.created_at);
    assert.equal(created.created_at, created.updated_at);
    assert.deepEqual(await repository.getByCharacterId('char-1'), created);

    await assert.rejects(
      repository.createModelConfig({
        character_id: 'char-1',
        provider_code: 'provider-b',
        model_id: 'model-duplicate',
      }),
      ModelConfigAlreadyExistsError,
    );
    assert.equal(
      (await db.getFirstAsync('SELECT COUNT(*) AS count FROM model_configs WHERE character_id = ?;', 'char-1')).count,
      1,
    );

    await new Promise((resolve) => setTimeout(resolve, 10));
    const updated = await repository.updateModelConfig('char-1', {
      provider_code: 'provider-b',
      model_id: 'model-2',
    });
    assert.equal(updated.id, created.id);
    assert.equal(updated.character_id, created.character_id);
    assert.equal(updated.provider_code, 'provider-b');
    assert.equal(updated.model_id, 'model-2');
    assert.equal(new Date(updated.updated_at).toISOString(), updated.updated_at);
    assert.ok(updated.updated_at > created.updated_at);

    const preparedId = '123e4567-e89b-42d3-a456-426614174003';
    const preparedCreatedAt = '2026-12-20T10:00:00.000Z';
    const preparedUpdatedAt = '2026-12-20T10:00:01.000Z';
    const preparedConfig = await repository.createModelConfigWithPreparedValues({
      id: preparedId,
      character_id: 'char-2',
      provider_code: 'provider-c',
      model_id: 'model-prepared',
      created_at: preparedCreatedAt,
      updated_at: preparedUpdatedAt,
    });
    assert.equal(preparedConfig.id, preparedId);
    assert.equal(preparedConfig.created_at, preparedCreatedAt);
    assert.equal(preparedConfig.updated_at, preparedUpdatedAt);
    assert.equal(uuidCalls, 2);

    await assert.rejects(
      repository.createModelConfig({
        character_id: 'missing-character',
        provider_code: 'provider-a',
        model_id: 'model-1',
      }),
      ModelConfigDatabaseError,
    );
    assert.equal(
      (await db.getFirstAsync('SELECT COUNT(*) AS count FROM model_configs;')).count,
      2,
    );
    assert.equal(uuidCalls, 3);

    await assert.rejects(
      repository.createModelConfig({
        character_id: 'char-2',
        provider_code: null,
        model_id: 'model-1',
      }),
      ModelConfigValidationError,
    );
    await assert.rejects(repository.updateModelConfig('char-1', {}), ModelConfigValidationError);

    console.log('PASS: lookup returns null when no ModelConfig exists');
    console.log('PASS: create stores UUID v4, exact schema fields, and UTC ISO timestamps');
    console.log('PASS: duplicate character configuration is rejected and does not add a row');
    console.log('PASS: update preserves identity and refreshes updated_at');
    console.log('PASS: prepared create persists caller-provided UUID and timestamps without generating replacements');
    console.log('PASS: missing Character FK and invalid inputs are surfaced without partial writes');
  } finally {
    db.close();
  }

  const failingRepository = new ModelConfigRepository(new FailingDatabase());
  await assert.rejects(
    failingRepository.getByCharacterId('char-1'),
    ModelConfigDatabaseError,
  );
  await assert.rejects(
    failingRepository.createModelConfig({
      character_id: 'char-1',
      provider_code: 'provider-a',
      model_id: 'model-1',
    }),
    ModelConfigDatabaseError,
  );
  await assert.rejects(
    failingRepository.updateModelConfig('char-1', { model_id: 'model-2' }),
    ModelConfigDatabaseError,
  );
  console.log('PASS: query and write database failures are surfaced as ModelConfigDatabaseError');
}

main().catch((error) => {
  console.error('FAIL: ModelConfigRepository validation failed.');
  console.error(error);
  process.exitCode = 1;
});
