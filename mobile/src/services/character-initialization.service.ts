import { ModelConfigAlreadyExistsError } from '../repositories/model-config.repository';
import type { CharacterInitializationPersistenceSet } from '../repositories/character-initialization.repository';
import { CharacterInitializationRepositoryIntegrityError } from '../repositories/character-initialization.repository';
import { prepareCharacterInitializationValues } from './character-initialization-preparation';
import {
  CharacterInitializationConflictError,
  CharacterInitializationDatabaseError,
  CharacterInitializationError,
  CharacterInitializationInputError,
  CharacterInitializationIntegrityError,
  DefaultModelPreferenceMissingError,
  DefaultModelPreferenceReadError,
  ModelUnavailableError,
  ModelValidationNotImplementedError,
  ModelValidationServiceError,
  type CharacterInitializationDependencies,
  type CharacterInitializationInput,
  type CharacterInitializationResult,
  type CharacterInitializationServiceContract,
  type ModelReference,
  type ModelValidationResult,
} from './character-initialization.types';

interface ResolvedModelSelection {
  model: ModelReference;
  source: 'app_default' | 'temporary';
}

export class CharacterInitializationService
  implements CharacterInitializationServiceContract
{
  constructor(private readonly dependencies: CharacterInitializationDependencies) {}

  async initialize(
    input: CharacterInitializationInput,
  ): Promise<CharacterInitializationResult> {
    validateInput(input);
    const selection = await this.resolveAndValidateModel(input.temporaryModelSelection);
    const prepared = prepareCharacterInitializationValues();
    const records = createPersistenceSet(input, selection.model, prepared);

    const initializationRepository =
      this.dependencies.createCharacterInitializationRepository(
        this.dependencies.database,
      );
    const modelConfigRepository = this.dependencies.createModelConfigRepository(
      this.dependencies.database,
    );
    let modelConfig: CharacterInitializationResult['modelConfig'] | null = null;

    try {
      await this.dependencies.database.withTransactionAsync(async () => {
        await initializationRepository.createCharacter(records.character);
        await initializationRepository.createContact(records.contact);
        await initializationRepository.createCharacterProfile(records.character_profile);
        await initializationRepository.createInitialProfileHistory(records.profile_history);
        await initializationRepository.createConversation(records.conversation);
        await initializationRepository.createRootBranch(records.root_branch);
        await initializationRepository.createWorldbook(records.worldbook);
        await initializationRepository.createCharacterDiary(records.character_diary);
        modelConfig = await modelConfigRepository.createModelConfigWithPreparedValues(
          records.model_config,
        );
        if (
          modelConfig == null ||
          modelConfig.id !== records.model_config.id ||
          modelConfig.character_id !== records.model_config.character_id ||
          modelConfig.provider_code !== records.model_config.provider_code ||
          modelConfig.model_id !== records.model_config.model_id
        ) {
          throw new CharacterInitializationIntegrityError(
            'ModelConfigRepository returned data that does not match the initialized model.',
          );
        }
        await initializationRepository.verifyInitialization(records);
      });
    } catch (error) {
      throw mapPersistenceError(error);
    }

    if (modelConfig === null) {
      throw new CharacterInitializationIntegrityError(
        'Character initialization transaction completed without a ModelConfig result.',
      );
    }

    return {
      characterId: records.character.id,
      contactId: records.contact.id,
      characterProfileId: records.character_profile.id,
      characterProfileHistoryId: records.profile_history.id,
      conversationId: records.conversation.id,
      rootBranchId: records.root_branch.id,
      worldbookId: records.worldbook.id,
      characterDiaryId: records.character_diary.id,
      modelConfig,
      modelSelectionSource: selection.source,
    };
  }

  private async resolveAndValidateModel(
    temporaryModelSelection?: ModelReference,
  ): Promise<ResolvedModelSelection> {
    let model: ModelReference;
    let source: ResolvedModelSelection['source'];

    if (temporaryModelSelection !== undefined) {
      validateModelReference(temporaryModelSelection);
      model = temporaryModelSelection;
      source = 'temporary';
    } else {
      let preference;
      try {
        preference = await this.dependencies.defaultModelPreferenceReader
          .getDefaultModelPreference();
      } catch (error) {
        throw new DefaultModelPreferenceReadError(error);
      }

      if (preference === null) {
        throw new DefaultModelPreferenceMissingError();
      }
      validateModelReference(preference);
      model = preference;
      source = 'app_default';
    }

    let validation: ModelValidationResult;
    try {
      validation = await this.dependencies.modelValidator.validateModel(model);
    } catch (error) {
      throw new ModelValidationServiceError(error);
    }

    if (validation == null || typeof validation !== 'object') {
      throw new ModelValidationServiceError(
        new TypeError('ModelValidator returned an invalid result.'),
      );
    }

    switch (validation.status) {
      case 'available':
        return { model, source };
      case 'unavailable':
        throw new ModelUnavailableError(model, validation.reason);
      case 'not_implemented':
        throw new ModelValidationNotImplementedError();
      default:
        throw new ModelValidationServiceError(
          new TypeError('ModelValidator returned an unknown status.'),
        );
    }
  }
}

function createPersistenceSet(
  input: CharacterInitializationInput,
  model: ModelReference,
  prepared: ReturnType<typeof prepareCharacterInitializationValues>,
): CharacterInitializationPersistenceSet {
  const { ids, timestamps } = prepared;
  const signature = input.profile.signature ?? null;
  const snapshot = JSON.stringify({
    nickname: input.profile.nickname,
    signature,
  });

  return {
    character: {
      id: ids.characterId,
      name: input.name,
    },
    contact: {
      id: ids.contactId,
      character_id: ids.characterId,
    },
    character_profile: {
      id: ids.characterProfileId,
      character_id: ids.characterId,
      nickname: input.profile.nickname,
      signature,
    },
    profile_history: {
      id: ids.characterProfileHistoryId,
      character_profile_id: ids.characterProfileId,
      version_number: 1,
      snapshot_data: snapshot,
      created_at: timestamps.createdAt,
    },
    conversation: {
      id: ids.conversationId,
      character_id: ids.characterId,
      created_at: timestamps.createdAt,
    },
    root_branch: {
      id: ids.rootBranchId,
      conversation_id: ids.conversationId,
      parent_branch_id: null,
      fork_message_id: null,
      created_at: timestamps.createdAt,
    },
    worldbook: {
      id: ids.worldbookId,
      character_id: ids.characterId,
      created_at: timestamps.createdAt,
    },
    character_diary: {
      id: ids.characterDiaryId,
      character_id: ids.characterId,
      created_at: timestamps.createdAt,
    },
    model_config: {
      id: ids.modelConfigId,
      character_id: ids.characterId,
      provider_code: model.provider_code,
      model_id: model.model_id,
      created_at: timestamps.createdAt,
      updated_at: timestamps.updatedAt,
    },
  };
}

function validateInput(input: CharacterInitializationInput): void {
  if (input == null || typeof input !== 'object') {
    throw new CharacterInitializationInputError('Initialization input must be an object.');
  }
  if (typeof input.name !== 'string') {
    throw new CharacterInitializationInputError('name must be a string.');
  }
  if (input.profile == null || typeof input.profile !== 'object') {
    throw new CharacterInitializationInputError('profile must be an object.');
  }
  if (typeof input.profile.nickname !== 'string') {
    throw new CharacterInitializationInputError('profile.nickname must be a string.');
  }
  if (
    input.profile.signature !== undefined &&
    input.profile.signature !== null &&
    typeof input.profile.signature !== 'string'
  ) {
    throw new CharacterInitializationInputError(
      'profile.signature must be a string or null when provided.',
    );
  }
  if (
    input.temporaryModelSelection !== undefined &&
    (input.temporaryModelSelection === null ||
      typeof input.temporaryModelSelection !== 'object')
  ) {
    throw new CharacterInitializationInputError(
      'temporaryModelSelection must be a model reference when provided.',
    );
  }
}

function validateModelReference(model: ModelReference): void {
  if (
    model == null ||
    typeof model !== 'object' ||
    typeof model.provider_code !== 'string' ||
    typeof model.model_id !== 'string'
  ) {
    throw new CharacterInitializationInputError(
      'provider_code and model_id must be strings.',
    );
  }
}

function mapPersistenceError(error: unknown): CharacterInitializationError {
  if (error instanceof CharacterInitializationError) {
    return error;
  }
  if (error instanceof CharacterInitializationRepositoryIntegrityError) {
    return new CharacterInitializationIntegrityError(error.message, error);
  }
  if (error instanceof ModelConfigAlreadyExistsError || hasConstraintError(error, 'UNIQUE')) {
    return new CharacterInitializationConflictError(
      'A role initialization record already conflicts with existing data.',
      error,
    );
  }
  if (
    hasConstraintError(error, 'FOREIGN KEY') ||
    hasConstraintError(error, 'CHECK')
  ) {
    return new CharacterInitializationIntegrityError(
      'A database constraint rejected the character initialization.',
      error,
    );
  }
  return new CharacterInitializationDatabaseError(error);
}

function hasConstraintError(error: unknown, constraint: 'UNIQUE' | 'FOREIGN KEY' | 'CHECK'): boolean {
  let current = error;
  const seen = new Set<unknown>();
  while (current != null && !seen.has(current)) {
    seen.add(current);
    const message = current instanceof Error ? current.message : String(current);
    if (message.toUpperCase().includes(`${constraint} CONSTRAINT FAILED`)) {
      return true;
    }
    current =
      typeof current === 'object' && current !== null && 'cause' in current
        ? current.cause
        : null;
  }
  return false;
}
