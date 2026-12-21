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
  'character.repository.ts',
);
const source = fs.readFileSync(repositoryPath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const moduleExports = {};
new Function('exports', 'require', compiled)(moduleExports, require);

const {
  CharacterDatabaseError,
  CharacterNotFoundError,
  CharacterRepository,
  CharacterValidationError,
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

  close() {
    this.database.close();
  }
}

class FailingDatabase {
  async getFirstAsync() {
    throw new Error('injected query failure');
  }

  async getAllAsync() {
    throw new Error('injected list query failure');
  }

  async runAsync() {
    throw new Error('injected write failure');
  }
}

function createDatabase() {
  const database = new ExpoSQLiteMemoryAdapter();
  database.database.exec(
    `INSERT INTO characters (id, name, deleted_at)
     VALUES ('active-1', 'Active One', NULL),
            ('active-2', 'Active Two', NULL),
            ('deleted-1', 'Deleted One', '2026-01-02T03:04:05.000Z');`,
  );
  return database;
}

async function testGetById() {
  const database = createDatabase();
  try {
    const repository = new CharacterRepository(database);
    assert.deepEqual(await repository.getById('active-1'), {
      id: 'active-1',
      name: 'Active One',
      deleted_at: null,
    });
    assert.deepEqual(await repository.getById('deleted-1'), {
      id: 'deleted-1',
      name: 'Deleted One',
      deleted_at: '2026-01-02T03:04:05.000Z',
    });
    assert.equal(await repository.getById('missing'), null);
    console.log('PASS: ID lookup returns active/deleted rows and null for a missing ID');
  } finally {
    database.close();
  }
}

async function testActiveAndDeletedLists() {
  const database = createDatabase();
  try {
    const repository = new CharacterRepository(database);
    const active = await repository.listActiveCharacters();
    const deleted = await repository.listDeletedCharacters();

    assert.deepEqual(
      active.map((character) => character.id).sort(),
      ['active-1', 'active-2'],
    );
    assert.ok(active.every((character) => character.deleted_at === null));
    assert.deepEqual(deleted, [
      {
        id: 'deleted-1',
        name: 'Deleted One',
        deleted_at: '2026-01-02T03:04:05.000Z',
      },
    ]);
    console.log('PASS: active and deleted lists filter only by deleted_at state');
  } finally {
    database.close();
  }
}

async function testSoftDeleteAndRestorePreserveChildRows() {
  const database = createDatabase();
  try {
    await database.runAsync(
      `INSERT INTO conversations (id, character_id, created_at)
       VALUES ('conversation-1', 'active-1', '2026-01-01T00:00:00.000Z');`,
    );
    await database.runAsync(
      `INSERT INTO branches
         (id, conversation_id, parent_branch_id, fork_message_id, created_at)
       VALUES ('branch-1', 'conversation-1', NULL, NULL, '2026-01-01T00:00:00.000Z');`,
    );
    await database.runAsync(
      `INSERT INTO memories
         (id, character_id, branch_id, content, created_by_type,
          created_at, updated_at, deleted_at)
       VALUES ('memory-1', 'active-1', 'branch-1', 'Existing memory', 'user',
          '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z',
          '2026-01-02T03:04:05.000Z');`,
    );
    const repository = new CharacterRepository(database);

    const deleted = await repository.softDeleteCharacter('active-1');
    assert.equal(deleted.id, 'active-1');
    assert.equal(deleted.name, 'Active One');
    assert.equal(new Date(deleted.deleted_at).toISOString(), deleted.deleted_at);
    assert.ok(deleted.deleted_at.endsWith('Z'));

    const memoryAfterDelete = await database.getFirstAsync(
      `SELECT id, character_id, branch_id, content, deleted_at
       FROM memories WHERE id = 'memory-1';`,
    );
    assert.deepEqual({ ...memoryAfterDelete }, {
      id: 'memory-1',
      character_id: 'active-1',
      branch_id: 'branch-1',
      content: 'Existing memory',
      deleted_at: '2026-01-02T03:04:05.000Z',
    });
    assert.equal(
      (await database.getFirstAsync(
        `SELECT COUNT(*) AS count
         FROM conversations WHERE character_id = 'active-1';`,
      )).count,
      1,
    );
    assert.equal(await repository.getById('active-1').then((row) => row.deleted_at), deleted.deleted_at);

    const restored = await repository.restoreCharacter('active-1');
    assert.equal(restored.id, 'active-1');
    assert.equal(restored.name, 'Active One');
    assert.equal(restored.deleted_at, null);
    const memoryAfterRestore = await database.getFirstAsync(
      `SELECT deleted_at FROM memories WHERE id = 'memory-1';`,
    );
    assert.equal(memoryAfterRestore.deleted_at, '2026-01-02T03:04:05.000Z');
    assert.equal(
      (await database.getFirstAsync(
        `SELECT COUNT(*) AS count
         FROM conversations WHERE character_id = 'active-1';`,
      )).count,
      1,
    );
    console.log('PASS: soft delete and restore read back Character state without changing child data');
  } finally {
    database.close();
  }
}

async function testMissingCharactersAndValidation() {
  const database = createDatabase();
  try {
    const repository = new CharacterRepository(database);
    await assert.rejects(
      repository.softDeleteCharacter('missing'),
      CharacterNotFoundError,
    );
    await assert.rejects(
      repository.restoreCharacter('missing'),
      CharacterNotFoundError,
    );
    await assert.rejects(repository.getById(null), CharacterValidationError);
    await assert.rejects(
      repository.softDeleteCharacter(null),
      CharacterValidationError,
    );
    await assert.rejects(
      repository.restoreCharacter(null),
      CharacterValidationError,
    );
    assert.deepEqual(
      (await database.getFirstAsync(
        `SELECT deleted_at FROM characters WHERE id = 'active-1';`,
      )).deleted_at,
      null,
    );
    console.log('PASS: missing rows and invalid IDs use specific errors without changing data');
  } finally {
    database.close();
  }
}

async function testDatabaseErrors() {
  const repository = new CharacterRepository(new FailingDatabase());
  await assert.rejects(repository.getById('active-1'), CharacterDatabaseError);
  await assert.rejects(repository.listActiveCharacters(), CharacterDatabaseError);
  await assert.rejects(repository.listDeletedCharacters(), CharacterDatabaseError);
  await assert.rejects(
    repository.softDeleteCharacter('active-1'),
    CharacterDatabaseError,
  );
  await assert.rejects(
    repository.restoreCharacter('active-1'),
    CharacterDatabaseError,
  );

  const database = createDatabase();
  try {
    const repositoryWithReadbackFailure = new CharacterRepository({
      getFirstAsync: async () => {
        throw new Error('injected read-back failure');
      },
      getAllAsync: database.getAllAsync.bind(database),
      runAsync: database.runAsync.bind(database),
    });
    await assert.rejects(
      repositoryWithReadbackFailure.softDeleteCharacter('active-1'),
      CharacterDatabaseError,
    );
    const persisted = await database.getFirstAsync(
      `SELECT deleted_at FROM characters WHERE id = 'active-1';`,
    );
    assert.ok(typeof persisted.deleted_at === 'string');
  } finally {
    database.close();
  }
  console.log('PASS: query, write, and post-update read-back failures surface as CharacterDatabaseError');
}

async function main() {
  await testGetById();
  await testActiveAndDeletedLists();
  await testSoftDeleteAndRestorePreserveChildRows();
  await testMissingCharactersAndValidation();
  await testDatabaseErrors();
}

main().catch((error) => {
  console.error('FAIL: CharacterRepository validation failed.');
  console.error(error);
  process.exitCode = 1;
});
