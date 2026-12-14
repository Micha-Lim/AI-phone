import type { SQLiteDatabase } from 'expo-sqlite';

import { applyInitialSchema } from './migrations/001_initial_schema';

export const DATABASE_NAME = 'ai_phone.db';
export const DATABASE_VERSION = 1;

const EXPECTED_TABLE_COUNT = 29;
const EXPECTED_INDEX_COUNT = 23;

interface UserVersionRow {
  user_version: number;
}

interface ForeignKeysRow {
  foreign_keys: number;
}

interface CountRow {
  count: number;
}

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  try {
    await initializeDatabaseConnection(db);
  } catch (error) {
    try {
      await db.closeAsync();
    } catch (closeError) {
      console.error('Unable to close the database after initialization failed.', closeError);
    }
    throw error;
  }
}

async function initializeDatabaseConnection(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const foreignKeys = await db.getFirstAsync<ForeignKeysRow>('PRAGMA foreign_keys;');
  if (foreignKeys?.foreign_keys !== 1) {
    throw new Error('SQLite foreign-key enforcement could not be enabled.');
  }

  const currentVersion = await getUserVersion(db);
  assertSupportedVersion(currentVersion);
  if (currentVersion === DATABASE_VERSION) {
    return;
  }
  if (currentVersion !== 0) {
    throw new Error(`No database migration is available from version ${currentVersion}.`);
  }

  // Keep the migration on this connection; Expo's exclusive transaction opens another connection.
  await db.withTransactionAsync(async () => {
    const transactionVersion = await getUserVersion(db);
    assertSupportedVersion(transactionVersion);
    if (transactionVersion === DATABASE_VERSION) {
      return;
    }
    if (transactionVersion !== 0) {
      throw new Error(`No database migration is available from version ${transactionVersion}.`);
    }

    await applyInitialSchema(db);
    await verifyInitialSchema(db);

    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION};`);
    const migratedVersion = await getUserVersion(db);
    if (migratedVersion !== DATABASE_VERSION) {
      throw new Error(`SQLite database version was not updated to ${DATABASE_VERSION}.`);
    }
  });
}

async function getUserVersion(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<UserVersionRow>('PRAGMA user_version;');
  if (row == null || !Number.isInteger(row.user_version)) {
    throw new Error('SQLite returned an invalid database version.');
  }
  return row.user_version;
}

function assertSupportedVersion(version: number): void {
  if (version > DATABASE_VERSION) {
    throw new Error(
      `Database version ${version} is newer than this app supports (version ${DATABASE_VERSION}).`,
    );
  }
  if (version < 0) {
    throw new Error(`SQLite returned an invalid database version: ${version}.`);
  }
}

async function verifyInitialSchema(db: SQLiteDatabase): Promise<void> {
  const tables = await db.getFirstAsync<CountRow>(
    `SELECT COUNT(*) AS count
     FROM sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%';`,
  );
  const indexes = await db.getFirstAsync<CountRow>(
    `SELECT COUNT(*) AS count
     FROM sqlite_master
     WHERE type = 'index' AND sql IS NOT NULL;`,
  );

  if (tables?.count !== EXPECTED_TABLE_COUNT || indexes?.count !== EXPECTED_INDEX_COUNT) {
    throw new Error(
      `Initial schema verification failed: expected ${EXPECTED_TABLE_COUNT} tables and ` +
        `${EXPECTED_INDEX_COUNT} explicit indexes, found ${tables?.count ?? 'none'} tables and ` +
        `${indexes?.count ?? 'none'} indexes.`,
    );
  }
}
