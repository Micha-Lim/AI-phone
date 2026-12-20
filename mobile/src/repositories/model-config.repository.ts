import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface ModelConfig {
  id: string;
  character_id: string;
  provider_code: string;
  model_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateModelConfigInput {
  character_id: string;
  provider_code: string;
  model_id: string;
}

export interface CreateModelConfigWithPreparedValuesInput extends CreateModelConfigInput {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface UpdateModelConfigInput {
  provider_code?: string;
  model_id?: string;
}

export interface ModelConfigRepositoryContract {
  getByCharacterId(characterId: string): Promise<ModelConfig | null>;
  createModelConfig(input: CreateModelConfigInput): Promise<ModelConfig>;
  updateModelConfig(
    characterId: string,
    input: UpdateModelConfigInput,
  ): Promise<ModelConfig>;
}

export interface PreparedModelConfigRepositoryContract
  extends ModelConfigRepositoryContract {
  createModelConfigWithPreparedValues(
    input: CreateModelConfigWithPreparedValuesInput,
  ): Promise<ModelConfig>;
}

export class ModelConfigRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ModelConfigNotFoundError extends ModelConfigRepositoryError {
  constructor(characterId: string) {
    super(`ModelConfig for character "${characterId}" does not exist.`);
  }
}

export class ModelConfigAlreadyExistsError extends ModelConfigRepositoryError {
  constructor(characterId: string) {
    super(`A ModelConfig already exists for character "${characterId}".`);
  }
}

export class ModelConfigValidationError extends ModelConfigRepositoryError {
  constructor(message: string) {
    super(message);
  }
}

export class ModelConfigDatabaseError extends ModelConfigRepositoryError {
  readonly cause: unknown;

  constructor(operation: 'query' | 'create' | 'update' | 'read', cause: unknown) {
    super(`ModelConfig database ${operation} failed.`);
    this.cause = cause;
  }
}

interface ModelConfigRow {
  id: string;
  character_id: string;
  provider_code: string;
  model_id: string;
  created_at: string;
  updated_at: string;
}

export class ModelConfigRepository implements PreparedModelConfigRepositoryContract {
  constructor(private readonly db: SQLiteDatabase) {}

  async getByCharacterId(characterId: string): Promise<ModelConfig | null> {
    validateCharacterId(characterId);

    let row: ModelConfigRow | null;
    try {
      row = await this.db.getFirstAsync<ModelConfigRow>(
        `SELECT id, character_id, provider_code, model_id, created_at, updated_at
         FROM model_configs
         WHERE character_id = ?;`,
        characterId,
      );
    } catch (error) {
      throw new ModelConfigDatabaseError('query', error);
    }

    return row === null ? null : mapModelConfigRow(row);
  }

  async createModelConfig(input: CreateModelConfigInput): Promise<ModelConfig> {
    validateCreateInput(input);

    const timestamp = new Date().toISOString();
    return this.createModelConfigWithPreparedValues({
      ...input,
      id: randomUUID(),
      created_at: timestamp,
      updated_at: timestamp,
    });
  }

  async createModelConfigWithPreparedValues(
    input: CreateModelConfigWithPreparedValuesInput,
  ): Promise<ModelConfig> {
    validatePreparedCreateInput(input);

    try {
      await this.db.runAsync(
        `INSERT INTO model_configs
           (id, character_id, provider_code, model_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?);`,
        input.id,
        input.character_id,
        input.provider_code,
        input.model_id,
        input.created_at,
        input.updated_at,
      );
    } catch (error) {
      if (isCharacterConfigUniqueError(error)) {
        throw new ModelConfigAlreadyExistsError(input.character_id);
      }
      throw new ModelConfigDatabaseError('create', error);
    }

    const config = await this.getByCharacterId(input.character_id);
    if (config === null) {
      throw new ModelConfigDatabaseError(
        'read',
        new Error('Inserted ModelConfig could not be read back.'),
      );
    }
    return config;
  }

  async updateModelConfig(
    characterId: string,
    input: UpdateModelConfigInput,
  ): Promise<ModelConfig> {
    validateUpdateInput(characterId, input);

    const assignments: string[] = [];
    const values: string[] = [];
    if (input.provider_code !== undefined) {
      assignments.push('provider_code = ?');
      values.push(input.provider_code);
    }
    if (input.model_id !== undefined) {
      assignments.push('model_id = ?');
      values.push(input.model_id);
    }
    assignments.push('updated_at = ?');
    values.push(new Date().toISOString(), characterId);

    try {
      const result = await this.db.runAsync(
        `UPDATE model_configs
         SET ${assignments.join(', ')}
         WHERE character_id = ?;`,
        ...values,
      );
      if (result.changes === 0) {
        throw new ModelConfigNotFoundError(characterId);
      }
    } catch (error) {
      if (error instanceof ModelConfigNotFoundError) {
        throw error;
      }
      throw new ModelConfigDatabaseError('update', error);
    }

    const config = await this.getByCharacterId(characterId);
    if (config === null) {
      throw new ModelConfigNotFoundError(characterId);
    }
    return config;
  }
}

function mapModelConfigRow(row: ModelConfigRow): ModelConfig {
  if (
    typeof row.id !== 'string' ||
    typeof row.character_id !== 'string' ||
    typeof row.provider_code !== 'string' ||
    typeof row.model_id !== 'string' ||
    typeof row.created_at !== 'string' ||
    typeof row.updated_at !== 'string'
  ) {
    throw new ModelConfigDatabaseError('read', new Error('Stored ModelConfig has invalid values.'));
  }

  return {
    id: row.id,
    character_id: row.character_id,
    provider_code: row.provider_code,
    model_id: row.model_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function validateCreateInput(input: CreateModelConfigInput): void {
  if (input == null || typeof input !== 'object') {
    throw new ModelConfigValidationError('Create input must be an object.');
  }
  validateCharacterId(input.character_id);
  if (typeof input.provider_code !== 'string' || typeof input.model_id !== 'string') {
    throw new ModelConfigValidationError('provider_code and model_id must be strings.');
  }
}

function validatePreparedCreateInput(input: CreateModelConfigWithPreparedValuesInput): void {
  validateCreateInput(input);
  if (
    typeof input.id !== 'string' ||
    typeof input.created_at !== 'string' ||
    typeof input.updated_at !== 'string'
  ) {
    throw new ModelConfigValidationError(
      'id, created_at, and updated_at must be strings when provided.',
    );
  }
}

function validateUpdateInput(characterId: string, input: UpdateModelConfigInput): void {
  validateCharacterId(characterId);
  if (input == null || typeof input !== 'object') {
    throw new ModelConfigValidationError('Update input must be an object.');
  }
  if (input.provider_code !== undefined && typeof input.provider_code !== 'string') {
    throw new ModelConfigValidationError('provider_code must be a string when provided.');
  }
  if (input.model_id !== undefined && typeof input.model_id !== 'string') {
    throw new ModelConfigValidationError('model_id must be a string when provided.');
  }
  if (input.provider_code === undefined && input.model_id === undefined) {
    throw new ModelConfigValidationError('At least one ModelConfig field must be provided.');
  }
}

function validateCharacterId(characterId: string): void {
  if (typeof characterId !== 'string') {
    throw new ModelConfigValidationError('character_id must be a string.');
  }
}

function isCharacterConfigUniqueError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /unique constraint failed:\s*model_configs\.character_id/i.test(message);
}
