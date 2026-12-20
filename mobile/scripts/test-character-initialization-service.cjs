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

let uuidCounter = 0;
const uuidV4 = () =>
  `00000000-0000-4000-8000-${(uuidCounter++).toString(16).padStart(12, '0')}`;

function loadTypeScript(relativePath, dependencies = {}) {
  const modulePath = path.join(mobileRoot, 'src', relativePath);
  const source = fs.readFileSync(modulePath, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const moduleExports = {};
  const mockedRequire = (moduleName) => {
    if (Object.hasOwn(dependencies, moduleName)) {
      return dependencies[moduleName];
    }
    if (moduleName === 'expo-crypto') {
      return { randomUUID: uuidV4 };
    }
    return require(moduleName);
  };
  new Function('exports', 'require', compiled)(moduleExports, mockedRequire);
  return moduleExports;
}

const typeModule = loadTypeScript('services/character-initialization.types.ts');
const preparationModule = loadTypeScript(
  'services/character-initialization-preparation.ts',
);
const modelConfigModule = loadTypeScript('repositories/model-config.repository.ts');
const initializationRepositoryModule = loadTypeScript(
  'repositories/character-initialization.repository.ts',
);
const serviceModule = loadTypeScript('services/character-initialization.service.ts', {
  './character-initialization.types': typeModule,
  './character-initialization-preparation': preparationModule,
  '../repositories/model-config.repository': modelConfigModule,
  '../repositories/character-initialization.repository': initializationRepositoryModule,
});

const {
  CharacterInitializationService,
} = serviceModule;
const {
  CharacterInitializationRepository,
} = initializationRepositoryModule;
const {
  ModelConfigRepository,
} = modelConfigModule;
const {
  CharacterInitializationError,
} = typeModule;

class ExpoSQLiteMemoryAdapter {
  constructor(onTransactionStart) {
    this.database = new DatabaseSync(':memory:');
    this.database.exec('PRAGMA foreign_keys = ON;');
    this.database.exec(ddl);
    this.transactionCount = 0;
    this.onTransactionStart = onTransactionStart;
  }

  async getFirstAsync(sql, ...params) {
    return this.database.prepare(sql).get(...params) ?? null;
  }

  async getAllAsync(sql, ...params) {
    return this.database.prepare(sql).all(...params);
  }

  async runAsync(sql, ...params) {
    const result = this.database.prepare(sql).run(...params);
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  async withTransactionAsync(task) {
    this.transactionCount += 1;
    this.onTransactionStart?.();
    this.database.exec('BEGIN;');
    try {
      await task();
      this.database.exec('COMMIT;');
    } catch (error) {
      if (this.database.isTransaction) {
        this.database.exec('ROLLBACK;');
      }
      throw error;
    }
  }

  count(tableName) {
    return this.database.prepare(`SELECT COUNT(*) AS count FROM ${tableName};`).get().count;
  }

  close() {
    this.database.close();
  }
}

function createService(database, options = {}) {
  const events = options.events ?? [];
  const repository = options.initializationRepository ??
    new CharacterInitializationRepository(database);
  const modelConfigRepository = options.modelConfigRepository ??
    new ModelConfigRepository(database);

  return {
    service: new CharacterInitializationService({
      database,
      defaultModelPreferenceReader: {
        async getDefaultModelPreference() {
          events.push('preference');
          if (options.readPreference) {
            return options.readPreference();
          }
          return { provider_code: 'provider-default', model_id: 'model-default' };
        },
      },
      modelValidator: {
        async validateModel(model) {
          events.push('validate');
          if (options.validateModel) {
            return options.validateModel(model);
          }
          return { status: 'available' };
        },
      },
      createCharacterInitializationRepository(db) {
        assert.equal(db, database);
        return repository;
      },
      createModelConfigRepository(db) {
        assert.equal(db, database);
        return modelConfigRepository;
      },
    }),
    events,
  };
}

function assertAllCharacterTablesEmpty(database) {
  for (const table of [
    'characters',
    'contacts',
    'character_profiles',
    'character_profile_histories',
    'conversations',
    'branches',
    'worldbooks',
    'character_diaries',
    'model_configs',
  ]) {
    assert.equal(database.count(table), 0, `${table} should be empty after rollback`);
  }
}

async function testSuccessfulInitialization() {
  const events = [];
  const startingUuid = uuidCounter;
  const database = new ExpoSQLiteMemoryAdapter(() =>
    events.push(`transaction:${uuidCounter - startingUuid}`),
  );
  const { service } = createService(database, { events });
  try {
    const result = await service.initialize({
      name: 'Ada',
      profile: { nickname: 'Ada', signature: 'Analytical engine' },
    });

    assert.equal(database.transactionCount, 1);
    assert.deepEqual(events, ['preference', 'validate', 'transaction:9']);
    assert.equal(result.modelSelectionSource, 'app_default');
    assert.equal(result.modelConfig.provider_code, 'provider-default');
    assert.equal(result.modelConfig.model_id, 'model-default');
    for (const table of [
      'characters',
      'contacts',
      'character_profiles',
      'character_profile_histories',
      'conversations',
      'branches',
      'worldbooks',
      'character_diaries',
      'model_configs',
    ]) {
      assert.equal(database.count(table), 1, `${table} should have one initialized row`);
    }

    const contact = await database.getFirstAsync(
      'SELECT id, character_id FROM contacts WHERE id = ?;',
      result.contactId,
    );
    assert.equal(contact.character_id, result.characterId);

    const history = await database.getFirstAsync(
      `SELECT character_profile_id, version_number, snapshot_data
       FROM character_profile_histories WHERE id = ?;`,
      result.characterProfileHistoryId,
    );
    assert.equal(history.version_number, 1);
    assert.equal(history.character_profile_id, result.characterProfileId);
    assert.deepEqual(JSON.parse(history.snapshot_data), {
      nickname: 'Ada',
      signature: 'Analytical engine',
    });

    const root = await database.getFirstAsync(
      `SELECT conversation_id, parent_branch_id, fork_message_id
       FROM branches WHERE id = ?;`,
      result.rootBranchId,
    );
    assert.equal(root.parent_branch_id, null);
    assert.equal(root.fork_message_id, null);
    await assertUniqueConstraints(database, result);
    assert.equal(
      (await database.getAllAsync('PRAGMA foreign_key_check;')).length,
      0,
    );
    console.log('PASS: success creates and independently queries all nine tables and their relationships');
    console.log('PASS: unique constraints reject duplicate role-initialization records without changing data');
  } finally {
    database.close();
  }
}

async function assertUniqueConstraints(database, result) {
  const now = result.modelConfig.created_at;
  const alternateId = uuidV4();
  const attempts = [
    [
      'characters',
      'INSERT INTO characters (id, name, deleted_at) VALUES (?, ?, NULL);',
      result.characterId,
      'Duplicate',
    ],
    [
      'contacts',
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, ?, NULL);`,
      alternateId,
      result.characterId,
    ],
    [
      'character_profiles',
      `INSERT INTO character_profiles (id, character_id, nickname, signature)
       VALUES (?, ?, ?, NULL);`,
      uuidV4(),
      result.characterId,
      'Duplicate',
    ],
    [
      'character_profile_histories',
      `INSERT INTO character_profile_histories
         (id, character_profile_id, version_number, snapshot_data, created_at)
       VALUES (?, ?, 1, ?, ?);`,
      uuidV4(),
      result.characterProfileId,
      '{}',
      now,
    ],
    [
      'conversations',
      'INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?);',
      uuidV4(),
      result.characterId,
      now,
    ],
    [
      'branches',
      `INSERT INTO branches
         (id, conversation_id, parent_branch_id, fork_message_id, created_at)
       VALUES (?, ?, NULL, NULL, ?);`,
      uuidV4(),
      result.conversationId,
      now,
    ],
    [
      'worldbooks',
      'INSERT INTO worldbooks (id, character_id, created_at) VALUES (?, ?, ?);',
      uuidV4(),
      result.characterId,
      now,
    ],
    [
      'character_diaries',
      'INSERT INTO character_diaries (id, character_id, created_at) VALUES (?, ?, ?);',
      uuidV4(),
      result.characterId,
      now,
    ],
    [
      'model_configs',
      `INSERT INTO model_configs
         (id, character_id, provider_code, model_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?);`,
      uuidV4(),
      result.characterId,
      'provider-duplicate',
      'model-duplicate',
      now,
      now,
    ],
  ];

  for (const [table, sql, ...params] of attempts) {
    await assert.rejects(database.runAsync(sql, ...params), /UNIQUE constraint failed/i);
    assert.equal(database.count(table), 1, `${table} duplicate should not add a row`);
  }
}

async function testTemporaryModelSelection() {
  const database = new ExpoSQLiteMemoryAdapter();
  let validatedModel;
  let preferenceReads = 0;
  const { service } = createService(database, {
    readPreference() {
      preferenceReads += 1;
      throw new Error('temporary model must bypass App preference');
    },
    validateModel(model) {
      validatedModel = model;
      return { status: 'available' };
    },
  });
  try {
    const result = await service.initialize({
      name: 'Grace',
      profile: { nickname: 'Grace' },
      temporaryModelSelection: {
        provider_code: 'provider-temporary',
        model_id: 'model-temporary',
      },
    });
    assert.equal(preferenceReads, 0);
    assert.deepEqual(validatedModel, {
      provider_code: 'provider-temporary',
      model_id: 'model-temporary',
    });
    assert.equal(result.modelSelectionSource, 'temporary');
    assert.equal(result.modelConfig.provider_code, 'provider-temporary');
    console.log('PASS: temporary model is validated and persisted without reading App preference');
  } finally {
    database.close();
  }
}

async function testValidationFailuresPreventWrites() {
  const scenarios = [
    {
      name: 'unimplemented validator',
      validateModel: () => ({ status: 'not_implemented' }),
      expectedCode: 'model_validation_not_implemented',
    },
    {
      name: 'unavailable model',
      validateModel: () => ({ status: 'unavailable', reason: 'offline' }),
      expectedCode: 'model_unavailable',
    },
    {
      name: 'validator exception',
      validateModel: () => {
        throw new Error('validator failure');
      },
      expectedCode: 'model_validation_failed',
    },
  ];

  for (const scenario of scenarios) {
    const database = new ExpoSQLiteMemoryAdapter();
    const { service } = createService(database, {
      validateModel: scenario.validateModel,
    });
    try {
      await assert.rejects(
        service.initialize({ name: 'Test', profile: { nickname: 'Test' } }),
        (error) => {
          assert.ok(error instanceof CharacterInitializationError);
          assert.equal(error.code, scenario.expectedCode);
          return true;
        },
      );
      assert.equal(database.transactionCount, 0);
      assertAllCharacterTablesEmpty(database);
    } finally {
      database.close();
    }
  }
  console.log('PASS: unavailable, unimplemented, and failed model validation prevent database writes');
}

async function testMissingOrUnreadableDefaultPreventsWrites() {
  const scenarios = [
    {
      label: 'missing default',
      readPreference: () => null,
      expectedCode: 'default_model_preference_missing',
    },
    {
      label: 'default read failure',
      readPreference: () => {
        throw new Error('injected preference read failure');
      },
      expectedCode: 'default_model_preference_read_failed',
    },
  ];

  for (const scenario of scenarios) {
    const database = new ExpoSQLiteMemoryAdapter();
    const { service } = createService(database, {
      readPreference: scenario.readPreference,
    });
    try {
      await assert.rejects(
        service.initialize({ name: 'Test', profile: { nickname: 'Test' } }),
        (error) => {
          assert.ok(error instanceof CharacterInitializationError);
          assert.equal(error.code, scenario.expectedCode, scenario.label);
          return true;
        },
      );
      assert.equal(database.transactionCount, 0);
      assertAllCharacterTablesEmpty(database);
    } finally {
      database.close();
    }
  }
  console.log('PASS: missing default and preference read failure are distinct and prevent writes');
}

async function testWriteFailureRollsBack() {
  const repositoryStages = [
    'createCharacter',
    'createContact',
    'createCharacterProfile',
    'createInitialProfileHistory',
    'createConversation',
    'createRootBranch',
    'createWorldbook',
    'createCharacterDiary',
  ];

  for (const stage of repositoryStages) {
    const database = new ExpoSQLiteMemoryAdapter();
    const repository = new CharacterInitializationRepository(database);
    const original = repository[stage].bind(repository);
    repository[stage] = async (input) => {
      await original(input);
      throw new Error(`injected failure after ${stage}`);
    };
    const { service } = createService(database, {
      initializationRepository: repository,
    });

    try {
      await assert.rejects(
        service.initialize({ name: 'Rollback', profile: { nickname: 'Rollback' } }),
        (error) => error.code === 'database_failed',
      );
      assert.equal(database.transactionCount, 1);
      assertAllCharacterTablesEmpty(database);
    } finally {
      database.close();
    }
  }

  const database = new ExpoSQLiteMemoryAdapter();
  const modelConfigRepository = new ModelConfigRepository(database);
  const originalCreateModelConfig =
    modelConfigRepository.createModelConfigWithPreparedValues.bind(modelConfigRepository);
  modelConfigRepository.createModelConfigWithPreparedValues = async (input) => {
    await originalCreateModelConfig(input);
    throw new Error('injected failure after createModelConfigWithPreparedValues');
  };
  const { service } = createService(database, { modelConfigRepository });
  try {
    await assert.rejects(
      service.initialize({ name: 'Rollback', profile: { nickname: 'Rollback' } }),
      (error) => error.code === 'database_failed',
    );
    assert.equal(database.transactionCount, 1);
    assertAllCharacterTablesEmpty(database);
    console.log('PASS: failures after each of the nine writes roll back every table');
  } finally {
    database.close();
  }
}

async function testIntegrityVerificationFailureRollsBack() {
  const database = new ExpoSQLiteMemoryAdapter();
  const repository = new CharacterInitializationRepository(database);
  repository.verifyInitialization = async () => {
    throw new initializationRepositoryModule.CharacterInitializationRepositoryIntegrityError(
      'injected integrity verification failure',
    );
  };
  const { service } = createService(database, {
    initializationRepository: repository,
  });

  try {
    await assert.rejects(
      service.initialize({ name: 'Integrity', profile: { nickname: 'Integrity' } }),
      (error) => error.code === 'integrity_check_failed',
    );
    assert.equal(database.transactionCount, 1);
    assertAllCharacterTablesEmpty(database);
    console.log('PASS: an injected final integrity-check failure rolls back every table');
  } finally {
    database.close();
  }
}

async function testDeferredForeignKeyConstraintsForRoleTables() {
  const database = new ExpoSQLiteMemoryAdapter();
  const now = new Date().toISOString();
  const id = () => uuidV4();
  const attempts = [
    [
      'contacts',
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, 'missing-character', NULL);`,
      [id()],
    ],
    [
      'character_profiles',
      `INSERT INTO character_profiles (id, character_id, nickname, signature)
       VALUES (?, 'missing-character', 'Nickname', NULL);`,
      [id()],
    ],
    [
      'character_profile_histories',
      `INSERT INTO character_profile_histories
         (id, character_profile_id, version_number, snapshot_data, created_at)
       VALUES (?, 'missing-profile', 1, '{}', ?);`,
      [id(), now],
    ],
    [
      'conversations',
      `INSERT INTO conversations (id, character_id, created_at)
       VALUES (?, 'missing-character', ?);`,
      [id(), now],
    ],
    [
      'branches',
      `INSERT INTO branches
         (id, conversation_id, parent_branch_id, fork_message_id, created_at)
       VALUES (?, 'missing-conversation', NULL, NULL, ?);`,
      [id(), now],
    ],
    [
      'worldbooks',
      `INSERT INTO worldbooks (id, character_id, created_at)
       VALUES (?, 'missing-character', ?);`,
      [id(), now],
    ],
    [
      'character_diaries',
      `INSERT INTO character_diaries (id, character_id, created_at)
       VALUES (?, 'missing-character', ?);`,
      [id(), now],
    ],
    [
      'model_configs',
      `INSERT INTO model_configs
         (id, character_id, provider_code, model_id, created_at, updated_at)
       VALUES (?, 'missing-character', 'provider', 'model', ?, ?);`,
      [id(), now, now],
    ],
  ];

  try {
    for (const [table, sql, params] of attempts) {
      const rowId = params[0];
      await assert.rejects(
        database.withTransactionAsync(async () => {
          await database.runAsync(sql, ...params);
        }),
        /FOREIGN KEY constraint failed/i,
      );
      assert.equal(
        await database.getFirstAsync(
          `SELECT COUNT(*) AS count FROM ${table} WHERE id = ?;`,
          rowId,
        ).then((row) => row.count),
        0,
        `${table} deferred foreign-key failure should roll back the row`,
      );
    }
    assert.deepEqual(await database.getAllAsync('PRAGMA foreign_key_check;'), []);
    console.log('PASS: deferred foreign keys for all eight related tables fail at commit and roll back');
  } finally {
    database.close();
  }
}

async function testDeferredForeignKeyCommitFailurePropagates() {
  const database = new ExpoSQLiteMemoryAdapter();
  const repository = new CharacterInitializationRepository(database);
  const originalVerify = repository.verifyInitialization.bind(repository);
  repository.verifyInitialization = async (input) => {
    await originalVerify(input);
    await database.runAsync(
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, ?, NULL);`,
      'deferred-invalid-contact',
      'missing-character',
    );
  };
  const { service } = createService(database, {
    initializationRepository: repository,
  });

  try {
    await assert.rejects(
      service.initialize({ name: 'Commit', profile: { nickname: 'Commit' } }),
      (error) => error.code === 'integrity_check_failed',
    );
    assert.equal(database.transactionCount, 1);
    assertAllCharacterTablesEmpty(database);
    console.log('PASS: deferred foreign-key commit failure propagates and rolls back');
  } finally {
    database.close();
  }
}

async function main() {
  await testSuccessfulInitialization();
  await testTemporaryModelSelection();
  await testValidationFailuresPreventWrites();
  await testMissingOrUnreadableDefaultPreventsWrites();
  await testWriteFailureRollsBack();
  await testIntegrityVerificationFailureRollsBack();
  await testDeferredForeignKeyConstraintsForRoleTables();
  await testDeferredForeignKeyCommitFailurePropagates();
}

main().catch((error) => {
  console.error('FAIL: CharacterInitializationService validation failed.');
  console.error(error);
  process.exitCode = 1;
});
