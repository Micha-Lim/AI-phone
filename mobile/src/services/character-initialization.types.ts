import type { SQLiteDatabase } from 'expo-sqlite';

import type { DefaultModelPreference } from '../preferences/default-model-preference';
import type {
  ModelConfig,
  PreparedModelConfigRepositoryContract,
} from '../repositories/model-config.repository';
import type { CharacterInitializationRepositoryContract } from '../repositories/character-initialization.repository';

export type ModelReference = Pick<DefaultModelPreference, 'provider_code' | 'model_id'>;

export interface CharacterInitializationInput {
  name: string;
  profile: {
    nickname: string;
    signature?: string | null;
  };
  temporaryModelSelection?: ModelReference;
}

export interface CharacterInitializationResult {
  characterId: string;
  contactId: string;
  characterProfileId: string;
  characterProfileHistoryId: string;
  conversationId: string;
  rootBranchId: string;
  worldbookId: string;
  characterDiaryId: string;
  modelConfig: ModelConfig;
  modelSelectionSource: 'app_default' | 'temporary';
}

export interface CharacterInitializationServiceContract {
  initialize(input: CharacterInitializationInput): Promise<CharacterInitializationResult>;
}

export interface DefaultModelPreferenceReader {
  getDefaultModelPreference(): Promise<DefaultModelPreference | null>;
}

export type ModelValidationResult =
  | { status: 'available' }
  | { status: 'unavailable'; reason?: string }
  | { status: 'not_implemented' };

export interface ModelValidator {
  validateModel(model: ModelReference): Promise<ModelValidationResult>;
}

export interface ModelCatalog<TModel extends ModelReference = ModelReference> {
  listModels(): Promise<readonly TModel[]>;
}

export interface CharacterInitializationDependencies {
  database: SQLiteDatabase;
  defaultModelPreferenceReader: DefaultModelPreferenceReader;
  modelValidator: ModelValidator;
  createCharacterInitializationRepository(
    database: SQLiteDatabase,
  ): CharacterInitializationRepositoryContract;
  createModelConfigRepository(
    database: SQLiteDatabase,
  ): PreparedModelConfigRepositoryContract;
}

export interface CharacterInitializationPreparedIds {
  characterId: string;
  contactId: string;
  characterProfileId: string;
  characterProfileHistoryId: string;
  conversationId: string;
  rootBranchId: string;
  worldbookId: string;
  characterDiaryId: string;
  modelConfigId: string;
}

export interface CharacterInitializationPreparedTimestamps {
  createdAt: string;
  updatedAt: string;
}

export interface CharacterInitializationPreparedValues {
  ids: CharacterInitializationPreparedIds;
  timestamps: CharacterInitializationPreparedTimestamps;
}

export interface AIChatService<TRequest, TResponse> {
  generateReply(request: TRequest): Promise<TResponse>;
}

export interface AIProviderAdapter<TRequest, TResponse> {
  generateReply(request: TRequest): Promise<TResponse>;
}

export type CharacterInitializationErrorCode =
  | 'invalid_input'
  | 'default_model_preference_read_failed'
  | 'default_model_preference_missing'
  | 'model_validation_not_implemented'
  | 'model_unavailable'
  | 'model_validation_failed'
  | 'persistence_conflict'
  | 'database_failed'
  | 'integrity_check_failed';

export class CharacterInitializationError extends Error {
  readonly cause: unknown;

  constructor(
    readonly code: CharacterInitializationErrorCode,
    message: string,
    cause?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    this.cause = cause;
  }
}

export class CharacterInitializationInputError extends CharacterInitializationError {
  constructor(message: string) {
    super('invalid_input', message);
  }
}

export class DefaultModelPreferenceReadError extends CharacterInitializationError {
  constructor(cause: unknown) {
    super('default_model_preference_read_failed', 'Unable to read the default model preference.', cause);
  }
}

export class DefaultModelPreferenceMissingError extends CharacterInitializationError {
  constructor() {
    super('default_model_preference_missing', 'No default model is configured.');
  }
}

export class ModelValidationNotImplementedError extends CharacterInitializationError {
  constructor() {
    super('model_validation_not_implemented', 'Model validation is not implemented.');
  }
}

export class ModelUnavailableError extends CharacterInitializationError {
  constructor(model: ModelReference, reason?: string) {
    super(
      'model_unavailable',
      reason ?? `Model "${model.provider_code}/${model.model_id}" is unavailable.`,
    );
  }
}

export class ModelValidationServiceError extends CharacterInitializationError {
  constructor(cause: unknown) {
    super('model_validation_failed', 'Model validation service failed.', cause);
  }
}

export class CharacterInitializationConflictError extends CharacterInitializationError {
  constructor(message: string, cause?: unknown) {
    super('persistence_conflict', message, cause);
  }
}

export class CharacterInitializationDatabaseError extends CharacterInitializationError {
  constructor(cause: unknown) {
    super('database_failed', 'Character initialization database operation failed.', cause);
  }
}

export class CharacterInitializationIntegrityError extends CharacterInitializationError {
  constructor(message: string, cause?: unknown) {
    super('integrity_check_failed', message, cause);
  }
}
