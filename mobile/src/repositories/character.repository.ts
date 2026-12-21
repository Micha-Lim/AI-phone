import type { SQLiteDatabase } from 'expo-sqlite';

export interface Character {
  id: string;
  name: string;
  deleted_at: string | null;
}

export class CharacterRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class CharacterValidationError extends CharacterRepositoryError {
  constructor(message: string) {
    super(message);
  }
}

export class CharacterNotFoundError extends CharacterRepositoryError {
  constructor(characterId: string) {
    super(`Character "${characterId}" does not exist.`);
  }
}

export class CharacterDatabaseError extends CharacterRepositoryError {
  readonly cause: unknown;

  constructor(operation: 'query' | 'read' | 'update', cause: unknown) {
    super(`Character database ${operation} failed.`);
    this.cause = cause;
  }
}

interface CharacterRow {
  id: string;
  name: string;
  deleted_at: string | null;
}

export class CharacterRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async getById(characterId: string): Promise<Character | null> {
    validateCharacterId(characterId);

    let row: CharacterRow | null;
    try {
      row = await this.db.getFirstAsync<CharacterRow>(
        `SELECT id, name, deleted_at
         FROM characters
         WHERE id = ?;`,
        characterId,
      );
    } catch (error) {
      throw new CharacterDatabaseError('query', error);
    }

    return row === null ? null : mapCharacterRow(row);
  }

  async listActiveCharacters(): Promise<Character[]> {
    const rows = await this.queryCharacters(
      `SELECT id, name, deleted_at
       FROM characters
       WHERE deleted_at IS NULL;`,
    );
    return rows.map(mapCharacterRow);
  }

  async listDeletedCharacters(): Promise<Character[]> {
    const rows = await this.queryCharacters(
      `SELECT id, name, deleted_at
       FROM characters
       WHERE deleted_at IS NOT NULL;`,
    );
    return rows.map(mapCharacterRow);
  }

  async softDeleteCharacter(characterId: string): Promise<Character> {
    validateCharacterId(characterId);

    try {
      const result = await this.db.runAsync(
        `UPDATE characters
         SET deleted_at = ?
         WHERE id = ?;`,
        new Date().toISOString(),
        characterId,
      );
      if (result.changes === 0) {
        throw new CharacterNotFoundError(characterId);
      }
    } catch (error) {
      if (error instanceof CharacterNotFoundError) {
        throw error;
      }
      throw new CharacterDatabaseError('update', error);
    }

    const character = await this.getById(characterId);
    if (character === null) {
      throw new CharacterNotFoundError(characterId);
    }
    return character;
  }

  async restoreCharacter(characterId: string): Promise<Character> {
    validateCharacterId(characterId);

    try {
      const result = await this.db.runAsync(
        `UPDATE characters
         SET deleted_at = NULL
         WHERE id = ?;`,
        characterId,
      );
      if (result.changes === 0) {
        throw new CharacterNotFoundError(characterId);
      }
    } catch (error) {
      if (error instanceof CharacterNotFoundError) {
        throw error;
      }
      throw new CharacterDatabaseError('update', error);
    }

    const character = await this.getById(characterId);
    if (character === null) {
      throw new CharacterNotFoundError(characterId);
    }
    return character;
  }

  private async queryCharacters(sql: string): Promise<CharacterRow[]> {
    try {
      return await this.db.getAllAsync<CharacterRow>(sql);
    } catch (error) {
      throw new CharacterDatabaseError('query', error);
    }
  }
}

function mapCharacterRow(row: CharacterRow): Character {
  if (
    typeof row.id !== 'string' ||
    typeof row.name !== 'string' ||
    (row.deleted_at !== null && typeof row.deleted_at !== 'string')
  ) {
    throw new CharacterDatabaseError('read', new Error('Stored Character has invalid values.'));
  }

  return {
    id: row.id,
    name: row.name,
    deleted_at: row.deleted_at,
  };
}

function validateCharacterId(characterId: string): void {
  if (typeof characterId !== 'string') {
    throw new CharacterValidationError('characterId must be a string.');
  }
}
