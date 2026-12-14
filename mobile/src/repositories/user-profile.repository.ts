import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface UserProfile {
  id: string;
  singleton_key: 1;
  nickname: string;
  signature: string | null;
}

export interface CreateUserProfileInput {
  nickname: string;
  signature?: string | null;
}

export interface UpdateUserProfileInput {
  nickname?: string;
  signature?: string | null;
}

export class UserProfileRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UserProfileNotFoundError extends UserProfileRepositoryError {
  constructor() {
    super('User profile does not exist.');
  }
}

export class UserProfileSingletonConflictError extends UserProfileRepositoryError {
  constructor() {
    super('A UserProfile already exists; the singleton cannot be created twice.');
  }
}

export class UserProfileValidationError extends UserProfileRepositoryError {
  constructor(message: string) {
    super(message);
  }
}

export class UserProfileDatabaseError extends UserProfileRepositoryError {
  readonly cause: unknown;

  constructor(operation: string, cause: unknown) {
    super(`UserProfile database ${operation} failed.`);
    this.cause = cause;
  }
}

interface UserProfileRow {
  id: string;
  singleton_key: number;
  nickname: string;
  signature: string | null;
}

export class UserProfileRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async getUserProfile(): Promise<UserProfile | null> {
    let row: UserProfileRow | null;
    try {
      row = await this.db.getFirstAsync<UserProfileRow>(
        `SELECT id, singleton_key, nickname, signature
         FROM user_profiles
         WHERE singleton_key = 1;`,
      );
    } catch (error) {
      throw new UserProfileDatabaseError('query', error);
    }

    if (row === null) {
      return null;
    }
    if (
      typeof row.id !== 'string' ||
      row.singleton_key !== 1 ||
      typeof row.nickname !== 'string' ||
      (row.signature !== null && typeof row.signature !== 'string')
    ) {
      throw new UserProfileDatabaseError('read', new Error('Stored UserProfile has invalid values.'));
    }

    return {
      id: row.id,
      singleton_key: 1,
      nickname: row.nickname,
      signature: row.signature,
    };
  }

  async createUserProfile(input: CreateUserProfileInput): Promise<UserProfile> {
    validateCreateInput(input);

    if (await this.getUserProfile()) {
      throw new UserProfileSingletonConflictError();
    }

    const id = randomUUID();
    try {
      await this.db.runAsync(
        `INSERT INTO user_profiles (id, singleton_key, nickname, signature)
         VALUES (?, 1, ?, ?);`,
        id,
        input.nickname,
        input.signature ?? null,
      );
    } catch (error) {
      if (isSingletonConstraintError(error)) {
        throw new UserProfileSingletonConflictError();
      }
      throw new UserProfileDatabaseError('insert', error);
    }

    const profile = await this.getUserProfile();
    if (!profile) {
      throw new UserProfileDatabaseError(
        'insert',
        new Error('Inserted UserProfile could not be read back.'),
      );
    }
    return profile;
  }

  async updateUserProfile(input: UpdateUserProfileInput): Promise<UserProfile> {
    validateUpdateInput(input);

    const assignments: string[] = [];
    const values: (string | null)[] = [];
    if (input.nickname !== undefined) {
      assignments.push('nickname = ?');
      values.push(input.nickname);
    }
    if (input.signature !== undefined) {
      assignments.push('signature = ?');
      values.push(input.signature);
    }

    if (assignments.length === 0) {
      const current = await this.getUserProfile();
      if (!current) {
        throw new UserProfileNotFoundError();
      }
      return current;
    }

    let changes: number;
    try {
      const result = await this.db.runAsync(
        `UPDATE user_profiles
         SET ${assignments.join(', ')}
         WHERE singleton_key = 1;`,
        ...values,
      );
      changes = result.changes;
    } catch (error) {
      throw new UserProfileDatabaseError('update', error);
    }

    if (changes === 0) {
      throw new UserProfileNotFoundError();
    }

    const profile = await this.getUserProfile();
    if (!profile) {
      throw new UserProfileNotFoundError();
    }
    return profile;
  }
}

function validateCreateInput(input: CreateUserProfileInput): void {
  if (input == null || typeof input.nickname !== 'string') {
    throw new UserProfileValidationError('nickname must be a string.');
  }
  if (input.signature !== undefined && input.signature !== null && typeof input.signature !== 'string') {
    throw new UserProfileValidationError('signature must be a string or null.');
  }
}

function validateUpdateInput(input: UpdateUserProfileInput): void {
  if (input == null || typeof input !== 'object') {
    throw new UserProfileValidationError('Update input must be an object.');
  }
  if (input.nickname !== undefined && typeof input.nickname !== 'string') {
    throw new UserProfileValidationError('nickname must be a string when provided.');
  }
  if (input.signature !== undefined && input.signature !== null && typeof input.signature !== 'string') {
    throw new UserProfileValidationError('signature must be a string or null when provided.');
  }
}

function isSingletonConstraintError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /unique constraint failed:\s*user_profiles\.singleton_key/i.test(message);
}
