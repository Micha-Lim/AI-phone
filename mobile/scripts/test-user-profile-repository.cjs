const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

const mobileRoot = path.resolve(__dirname, '..');
const projectRoot = path.resolve(mobileRoot, '..');
const ddlPath = path.join(projectRoot, 'docs', 'SQL_DDL_VALIDATION.sql');
const repositoryPath = path.join(mobileRoot, 'src', 'repositories', 'user-profile.repository.ts');
const ddl = fs.readFileSync(ddlPath, 'utf8');
const repositorySource = fs.readFileSync(repositoryPath, 'utf8');
assert.match(repositorySource, /import\s*\{\s*randomUUID\s*\}\s*from\s*['"]expo-crypto['"]/);
const repositoryJs = ts.transpileModule(repositorySource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const repositoryModule = { exports: {} };
const expectedUuid = '123e4567-e89b-42d3-a456-426614174000';
let randomUUIDCalls = 0;
const repositoryRequire = (moduleName) => {
  if (moduleName === 'expo-crypto') {
    return {
      randomUUID() {
        randomUUIDCalls += 1;
        return expectedUuid;
      },
    };
  }
  return require(moduleName);
};
new Function('exports', 'require', repositoryJs)(repositoryModule.exports, repositoryRequire);
const {
  UserProfileDatabaseError,
  UserProfileNotFoundError,
  UserProfileRepository,
  UserProfileSingletonConflictError,
  UserProfileValidationError,
} = repositoryModule.exports;

class ExpoSQLiteMemoryAdapter {
  constructor() {
    this.database = new DatabaseSync(':memory:');
  }

  async execAsync(sql) {
    this.database.exec(sql);
  }

  async getFirstAsync(sql, ...params) {
    return this.database.prepare(sql).get(...params) ?? null;
  }

  async runAsync(sql, ...params) {
    const result = this.database.prepare(sql).run(...params);
    return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
  }

  close() {
    this.database.close();
  }
}

class FailingDatabase {
  async getFirstAsync() {
    throw new Error('injected database failure');
  }
}

function createDatabase() {
  const db = new ExpoSQLiteMemoryAdapter();
  db.database.exec(ddl);
  return db;
}

async function main() {
  const db = createDatabase();
  try {
    assert.equal((await db.getFirstAsync('PRAGMA foreign_keys;')).foreign_keys, 1);
    const repository = new UserProfileRepository(db);

    assert.equal(await repository.getUserProfile(), null);
    await assert.rejects(
      repository.updateUserProfile({ nickname: 'Not created' }),
      UserProfileNotFoundError,
    );
    assert.equal(
      (await db.getFirstAsync('SELECT COUNT(*) AS count FROM user_profiles;')).count,
      0,
    );

    const created = await repository.createUserProfile({ nickname: 'Ada' });
    assert.equal(created.id, expectedUuid);
    assert.match(created.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.equal(randomUUIDCalls, 1);
    assert.equal(created.singleton_key, 1);
    assert.equal(created.nickname, 'Ada');
    assert.equal(created.signature, null);
    assert.deepEqual(await repository.getUserProfile(), created);

    const updated = await repository.updateUserProfile({ nickname: 'Ada Lovelace' });
    assert.equal(updated.id, created.id);
    assert.equal(updated.singleton_key, 1);
    assert.equal(updated.nickname, 'Ada Lovelace');
    assert.equal(updated.signature, null);

    const withSignature = await repository.updateUserProfile({ signature: 'Mathematician' });
    assert.equal(withSignature.id, created.id);
    assert.equal(withSignature.singleton_key, 1);
    assert.equal(withSignature.nickname, 'Ada Lovelace');
    assert.equal(withSignature.signature, 'Mathematician');

    await assert.rejects(
      repository.createUserProfile({ nickname: 'Second profile' }),
      UserProfileSingletonConflictError,
    );
    assert.equal(randomUUIDCalls, 1);
    assert.equal(
      (await db.getFirstAsync('SELECT COUNT(*) AS count FROM user_profiles;')).count,
      1,
    );

    assert.equal(
      (await db.getFirstAsync("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")).count,
      29,
    );
    assert.equal(
      (await db.getFirstAsync("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='index' AND sql IS NOT NULL;")).count,
      23,
    );
    assert.deepEqual(db.database.prepare('PRAGMA foreign_key_check;').all(), []);
    assert.equal((await db.getFirstAsync('SELECT COUNT(*) AS count FROM characters;')).count, 0);

    await assert.rejects(
      repository.createUserProfile({ nickname: null }),
      UserProfileValidationError,
    );

    console.log('PASS: empty lookup returns null; create and read preserve UUID v4 and singleton fields');
    console.log('PASS: partial updates preserve omitted values and cannot change id or singleton_key');
    console.log('PASS: duplicate creation is rejected and only one UserProfile remains');
    console.log('PASS: updating a missing profile does not create one');
    console.log('PASS: invalid input is reported explicitly');
    console.log('PASS: all 29 tables/23 indexes remain; foreign_keys=1 and foreign_key_check is clean');
  } finally {
    db.close();
  }

  await assert.rejects(
    new UserProfileRepository(new FailingDatabase()).getUserProfile(),
    UserProfileDatabaseError,
  );
  console.log('PASS: database errors are surfaced as UserProfileDatabaseError, not null');
}

main().catch((error) => {
  console.error('FAIL: UserProfileRepository validation failed.');
  console.error(error);
  process.exitCode = 1;
});
