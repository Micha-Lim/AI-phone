import type { SQLiteDatabase } from 'expo-sqlite';

export interface Contact {
  id: string;
  character_id: string;
  display_name_override: string | null;
}

export class ContactRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ContactNotFoundError extends ContactRepositoryError {
  constructor(contactId: string) {
    super(`Contact "${contactId}" does not exist.`);
  }
}

export class ContactValidationError extends ContactRepositoryError {
  constructor(message: string) {
    super(message);
  }
}

export class ContactDatabaseError extends ContactRepositoryError {
  readonly cause: unknown;

  constructor(operation: 'query' | 'read' | 'update', cause: unknown) {
    super(`Contact database ${operation} failed.`);
    this.cause = cause;
  }
}

interface ContactRow {
  id: string;
  character_id: string;
  display_name_override: string | null;
}

export class ContactRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async getById(contactId: string): Promise<Contact | null> {
    validateContactId(contactId);

    let row: ContactRow | null;
    try {
      row = await this.db.getFirstAsync<ContactRow>(
        `SELECT id, character_id, display_name_override
         FROM contacts
         WHERE id = ?;`,
        contactId,
      );
    } catch (error) {
      throw new ContactDatabaseError('query', error);
    }

    return row === null ? null : mapContactRow(row);
  }

  async getByCharacterId(characterId: string): Promise<Contact | null> {
    validateCharacterId(characterId);

    let row: ContactRow | null;
    try {
      row = await this.db.getFirstAsync<ContactRow>(
        `SELECT id, character_id, display_name_override
         FROM contacts
         WHERE character_id = ?;`,
        characterId,
      );
    } catch (error) {
      throw new ContactDatabaseError('query', error);
    }

    return row === null ? null : mapContactRow(row);
  }

  async updateDisplayNameOverride(
    contactId: string,
    value: string | null,
  ): Promise<Contact> {
    validateContactId(contactId);
    if (value !== null && typeof value !== 'string') {
      throw new ContactValidationError('display_name_override must be a string or null.');
    }

    let changes: number;
    try {
      const result = await this.db.runAsync(
        `UPDATE contacts
         SET display_name_override = ?
         WHERE id = ?;`,
        value,
        contactId,
      );
      changes = result.changes;
    } catch (error) {
      throw new ContactDatabaseError('update', error);
    }

    if (changes === 0) {
      throw new ContactNotFoundError(contactId);
    }

    const contact = await this.getById(contactId);
    if (contact === null) {
      throw new ContactNotFoundError(contactId);
    }
    return contact;
  }
}

function mapContactRow(row: ContactRow): Contact {
  if (
    typeof row.id !== 'string' ||
    typeof row.character_id !== 'string' ||
    (row.display_name_override !== null &&
      typeof row.display_name_override !== 'string')
  ) {
    throw new ContactDatabaseError('read', new Error('Stored Contact has invalid values.'));
  }

  return {
    id: row.id,
    character_id: row.character_id,
    display_name_override: row.display_name_override,
  };
}

function validateContactId(contactId: string): void {
  if (typeof contactId !== 'string') {
    throw new ContactValidationError('contactId must be a string.');
  }
}

function validateCharacterId(characterId: string): void {
  if (typeof characterId !== 'string') {
    throw new ContactValidationError('characterId must be a string.');
  }
}
