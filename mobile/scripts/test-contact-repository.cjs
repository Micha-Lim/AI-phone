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
  'contact.repository.ts',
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
  ContactDatabaseError,
  ContactNotFoundError,
  ContactRepository,
  ContactValidationError,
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

  async withTransactionAsync(task) {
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

  close() {
    this.database.close();
  }
}

class FailingDatabase {
  async getFirstAsync() {
    throw new Error('injected query failure');
  }

  async runAsync() {
    throw new Error('injected update failure');
  }
}

function createDatabase() {
  const database = new ExpoSQLiteMemoryAdapter();
  database.database.exec(
    `INSERT INTO characters (id, name, deleted_at)
     VALUES ('character-1', 'Character One', NULL),
            ('character-2', 'Character Two', NULL);`,
  );
  return database;
}

async function testQueries() {
  const database = createDatabase();
  try {
    assert.equal((await database.getFirstAsync('PRAGMA foreign_keys;')).foreign_keys, 1);
    const repository = new ContactRepository(database);

    assert.equal(await repository.getById('contact-1'), null);
    assert.equal(await repository.getByCharacterId('character-1'), null);

    await database.runAsync(
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, ?, ?);`,
      'contact-1',
      'character-1',
      'Ada',
    );
    const expected = {
      id: 'contact-1',
      character_id: 'character-1',
      display_name_override: 'Ada',
    };
    assert.deepEqual(await repository.getById('contact-1'), expected);
    assert.deepEqual(await repository.getByCharacterId('character-1'), expected);
    console.log('PASS: ID and Character queries return persisted contacts; missing records return null');
  } finally {
    database.close();
  }
}

async function testUpdateAndClearOverride() {
  const database = createDatabase();
  try {
    await database.runAsync(
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, ?, ?);`,
      'contact-1',
      'character-1',
      null,
    );
    const repository = new ContactRepository(database);

    const updated = await repository.updateDisplayNameOverride(
      'contact-1',
      '  ',
    );
    assert.deepEqual(updated, {
      id: 'contact-1',
      character_id: 'character-1',
      display_name_override: '  ',
    });
    assert.deepEqual(
      { ...(await database.getFirstAsync(
        `SELECT id, character_id, display_name_override
         FROM contacts WHERE id = ?;`,
        'contact-1',
      )) },
      updated,
    );

    const cleared = await repository.updateDisplayNameOverride('contact-1', null);
    assert.deepEqual(cleared, {
      id: 'contact-1',
      character_id: 'character-1',
      display_name_override: null,
    });
    assert.deepEqual(
      { ...(await database.getFirstAsync(
        `SELECT id, character_id, display_name_override
         FROM contacts WHERE id = ?;`,
        'contact-1',
      )) },
      cleared,
    );
    console.log('PASS: update persists the exact value, preserves identity, and null clears the override');
  } finally {
    database.close();
  }
}

async function testNotFoundAndValidation() {
  const database = createDatabase();
  try {
    const repository = new ContactRepository(database);
    await assert.rejects(
      repository.updateDisplayNameOverride('missing-contact', 'Name'),
      ContactNotFoundError,
    );
    await assert.rejects(repository.getById(null), ContactValidationError);
    await assert.rejects(repository.getByCharacterId(null), ContactValidationError);
    await assert.rejects(
      repository.updateDisplayNameOverride('contact-1', 42),
      ContactValidationError,
    );
    assert.equal(
      (await database.getFirstAsync('SELECT COUNT(*) AS count FROM contacts;')).count,
      0,
    );
    console.log('PASS: missing contact and invalid arguments use their specific errors without writes');
  } finally {
    database.close();
  }
}

async function testDatabaseErrors() {
  const repository = new ContactRepository(new FailingDatabase());
  await assert.rejects(repository.getById('contact-1'), ContactDatabaseError);
  await assert.rejects(
    repository.getByCharacterId('character-1'),
    ContactDatabaseError,
  );
  await assert.rejects(
    repository.updateDisplayNameOverride('contact-1', 'Name'),
    ContactDatabaseError,
  );

  const database = createDatabase();
  try {
    await database.runAsync(
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES ('contact-1', 'character-1', NULL);`,
    );
    const repositoryWithReadFailure = new ContactRepository({
      getFirstAsync: async () => {
        throw new Error('injected read-back failure');
      },
      runAsync: database.runAsync.bind(database),
    });
    await assert.rejects(
      repositoryWithReadFailure.updateDisplayNameOverride('contact-1', 'Name'),
      ContactDatabaseError,
    );
  } finally {
    database.close();
  }
  console.log('PASS: query, update, and post-update read errors surface as ContactDatabaseError');
}

async function testPrimaryKeyAndCharacterUniqueConstraints() {
  const database = createDatabase();
  try {
    await database.runAsync(
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES ('contact-1', 'character-1', NULL);`,
    );

    await assert.rejects(
      database.runAsync(
        `INSERT INTO contacts (id, character_id, display_name_override)
         VALUES ('contact-1', 'character-2', NULL);`,
      ),
      /UNIQUE constraint failed: contacts\.id/i,
    );
    await assert.rejects(
      database.runAsync(
        `INSERT INTO contacts (id, character_id, display_name_override)
         VALUES ('contact-2', 'character-1', NULL);`,
      ),
      /UNIQUE constraint failed: contacts\.character_id/i,
    );
    assert.equal(
      (await database.getFirstAsync('SELECT COUNT(*) AS count FROM contacts;')).count,
      1,
    );
    console.log('PASS: contacts primary key and character_id UNIQUE constraints reject duplicates');
  } finally {
    database.close();
  }
}

async function testDeferredCharacterForeignKey() {
  const database = createDatabase();
  try {
    const foreignKeys = await database.getFirstAsync('PRAGMA foreign_keys;');
    assert.equal(foreignKeys.foreign_keys, 1);

    await assert.rejects(
      database.withTransactionAsync(async () => {
        await database.runAsync(
          `INSERT INTO contacts (id, character_id, display_name_override)
           VALUES ('orphan-contact', 'missing-character', NULL);`,
        );
        assert.equal(
          (await database.getFirstAsync(
            `SELECT COUNT(*) AS count
             FROM contacts WHERE id = 'orphan-contact';`,
          )).count,
          1,
        );
      }),
      /FOREIGN KEY constraint failed/i,
    );
    assert.equal(
      (await database.getFirstAsync(
        `SELECT COUNT(*) AS count
         FROM contacts WHERE id = 'orphan-contact';`,
      )).count,
      0,
    );
    assert.deepEqual(database.database.prepare('PRAGMA foreign_key_check;').all(), []);
    console.log('PASS: deferred Character FK fails at commit and rolls back the orphan Contact');
  } finally {
    database.close();
  }
}

async function main() {
  await testQueries();
  await testUpdateAndClearOverride();
  await testNotFoundAndValidation();
  await testDatabaseErrors();
  await testPrimaryKeyAndCharacterUniqueConstraints();
  await testDeferredCharacterForeignKey();
}

main().catch((error) => {
  console.error('FAIL: ContactRepository validation failed.');
  console.error(error);
  process.exitCode = 1;
});
