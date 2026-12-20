import type { SQLiteDatabase } from 'expo-sqlite';

export interface CharacterInitializationPersistenceSet {
  character: {
    id: string;
    name: string;
  };
  contact: {
    id: string;
    character_id: string;
  };
  character_profile: {
    id: string;
    character_id: string;
    nickname: string;
    signature: string | null;
  };
  profile_history: {
    id: string;
    character_profile_id: string;
    version_number: 1;
    snapshot_data: string;
    created_at: string;
  };
  conversation: {
    id: string;
    character_id: string;
    created_at: string;
  };
  root_branch: {
    id: string;
    conversation_id: string;
    parent_branch_id: null;
    fork_message_id: null;
    created_at: string;
  };
  worldbook: {
    id: string;
    character_id: string;
    created_at: string;
  };
  character_diary: {
    id: string;
    character_id: string;
    created_at: string;
  };
  model_config: {
    id: string;
    character_id: string;
    provider_code: string;
    model_id: string;
    created_at: string;
    updated_at: string;
  };
}

export interface CharacterInitializationRepositoryContract {
  createCharacter(input: CharacterInitializationPersistenceSet['character']): Promise<void>;
  createContact(input: CharacterInitializationPersistenceSet['contact']): Promise<void>;
  createCharacterProfile(
    input: CharacterInitializationPersistenceSet['character_profile'],
  ): Promise<void>;
  createInitialProfileHistory(
    input: CharacterInitializationPersistenceSet['profile_history'],
  ): Promise<void>;
  createConversation(
    input: CharacterInitializationPersistenceSet['conversation'],
  ): Promise<void>;
  createRootBranch(input: CharacterInitializationPersistenceSet['root_branch']): Promise<void>;
  createWorldbook(input: CharacterInitializationPersistenceSet['worldbook']): Promise<void>;
  createCharacterDiary(
    input: CharacterInitializationPersistenceSet['character_diary'],
  ): Promise<void>;
  verifyInitialization(input: CharacterInitializationPersistenceSet): Promise<void>;
}

export class CharacterInitializationRepositoryIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

interface InitializationCounts {
  character_count: number;
  contact_match_count: number;
  contact_owner_count: number;
  profile_match_count: number;
  profile_owner_count: number;
  history_match_count: number;
  history_count: number;
  conversation_match_count: number;
  conversation_owner_count: number;
  root_branch_match_count: number;
  root_branch_count: number;
  worldbook_match_count: number;
  worldbook_owner_count: number;
  diary_match_count: number;
  diary_owner_count: number;
  model_config_match_count: number;
  model_config_owner_count: number;
}

interface ForeignKeyViolation {
  table: string;
  rowid: number | null;
  parent: string;
  fkid: number;
}

export class CharacterInitializationRepository
  implements CharacterInitializationRepositoryContract
{
  constructor(private readonly db: SQLiteDatabase) {}

  async createCharacter(
    input: CharacterInitializationPersistenceSet['character'],
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO characters (id, name, deleted_at) VALUES (?, ?, NULL);',
      input.id,
      input.name,
    );
  }

  async createContact(
    input: CharacterInitializationPersistenceSet['contact'],
  ): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, ?, NULL);`,
      input.id,
      input.character_id,
    );
  }

  async createCharacterProfile(
    input: CharacterInitializationPersistenceSet['character_profile'],
  ): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO character_profiles
         (id, character_id, nickname, signature)
       VALUES (?, ?, ?, ?);`,
      input.id,
      input.character_id,
      input.nickname,
      input.signature,
    );
  }

  async createInitialProfileHistory(
    input: CharacterInitializationPersistenceSet['profile_history'],
  ): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO character_profile_histories
         (id, character_profile_id, version_number, snapshot_data, created_at)
       VALUES (?, ?, ?, ?, ?);`,
      input.id,
      input.character_profile_id,
      input.version_number,
      input.snapshot_data,
      input.created_at,
    );
  }

  async createConversation(
    input: CharacterInitializationPersistenceSet['conversation'],
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?);',
      input.id,
      input.character_id,
      input.created_at,
    );
  }

  async createRootBranch(
    input: CharacterInitializationPersistenceSet['root_branch'],
  ): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO branches
         (id, conversation_id, parent_branch_id, fork_message_id, created_at)
       VALUES (?, ?, NULL, NULL, ?);`,
      input.id,
      input.conversation_id,
      input.created_at,
    );
  }

  async createWorldbook(
    input: CharacterInitializationPersistenceSet['worldbook'],
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO worldbooks (id, character_id, created_at) VALUES (?, ?, ?);',
      input.id,
      input.character_id,
      input.created_at,
    );
  }

  async createCharacterDiary(
    input: CharacterInitializationPersistenceSet['character_diary'],
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO character_diaries (id, character_id, created_at) VALUES (?, ?, ?);',
      input.id,
      input.character_id,
      input.created_at,
    );
  }

  async verifyInitialization(
    input: CharacterInitializationPersistenceSet,
  ): Promise<void> {
    const counts = await this.db.getFirstAsync<InitializationCounts>(
      `SELECT
         (SELECT COUNT(*) FROM characters
          WHERE id = ? AND name = ? AND deleted_at IS NULL) AS character_count,
         (SELECT COUNT(*) FROM contacts
          WHERE id = ? AND character_id = ? AND display_name_override IS NULL) AS contact_match_count,
         (SELECT COUNT(*) FROM contacts WHERE character_id = ?) AS contact_owner_count,
         (SELECT COUNT(*) FROM character_profiles
          WHERE id = ? AND character_id = ? AND nickname = ? AND signature IS ?) AS profile_match_count,
         (SELECT COUNT(*) FROM character_profiles WHERE character_id = ?) AS profile_owner_count,
         (SELECT COUNT(*) FROM character_profile_histories
          WHERE id = ? AND character_profile_id = ? AND version_number = 1
            AND snapshot_data = ? AND created_at = ?) AS history_match_count,
         (SELECT COUNT(*) FROM character_profile_histories
          WHERE character_profile_id = ?) AS history_count,
         (SELECT COUNT(*) FROM conversations
          WHERE id = ? AND character_id = ? AND created_at = ?) AS conversation_match_count,
         (SELECT COUNT(*) FROM conversations WHERE character_id = ?) AS conversation_owner_count,
         (SELECT COUNT(*) FROM branches
          WHERE id = ? AND conversation_id = ? AND parent_branch_id IS NULL
            AND fork_message_id IS NULL AND created_at = ?) AS root_branch_match_count,
         (SELECT COUNT(*) FROM branches
          WHERE conversation_id = ? AND parent_branch_id IS NULL
            AND fork_message_id IS NULL) AS root_branch_count,
         (SELECT COUNT(*) FROM worldbooks
          WHERE id = ? AND character_id = ? AND created_at = ?) AS worldbook_match_count,
         (SELECT COUNT(*) FROM worldbooks WHERE character_id = ?) AS worldbook_owner_count,
         (SELECT COUNT(*) FROM character_diaries
          WHERE id = ? AND character_id = ? AND created_at = ?) AS diary_match_count,
         (SELECT COUNT(*) FROM character_diaries WHERE character_id = ?) AS diary_owner_count,
         (SELECT COUNT(*) FROM model_configs
          WHERE id = ? AND character_id = ? AND provider_code = ? AND model_id = ?
            AND created_at = ? AND updated_at = ?) AS model_config_match_count,
         (SELECT COUNT(*) FROM model_configs WHERE character_id = ?) AS model_config_owner_count;`,
      input.character.id,
      input.character.name,
      input.contact.id,
      input.contact.character_id,
      input.character.id,
      input.character_profile.id,
      input.character_profile.character_id,
      input.character_profile.nickname,
      input.character_profile.signature,
      input.character.id,
      input.profile_history.id,
      input.profile_history.character_profile_id,
      input.profile_history.snapshot_data,
      input.profile_history.created_at,
      input.character_profile.id,
      input.conversation.id,
      input.conversation.character_id,
      input.conversation.created_at,
      input.character.id,
      input.root_branch.id,
      input.root_branch.conversation_id,
      input.root_branch.created_at,
      input.conversation.id,
      input.worldbook.id,
      input.worldbook.character_id,
      input.worldbook.created_at,
      input.character.id,
      input.character_diary.id,
      input.character_diary.character_id,
      input.character_diary.created_at,
      input.character.id,
      input.model_config.id,
      input.model_config.character_id,
      input.model_config.provider_code,
      input.model_config.model_id,
      input.model_config.created_at,
      input.model_config.updated_at,
      input.character.id,
    );

    if (
      counts == null ||
      Object.values(counts).some((count) => count !== 1)
    ) {
      throw new CharacterInitializationRepositoryIntegrityError(
        'Character initialization records or ownership relationships are incomplete.',
      );
    }

    const foreignKeyViolations =
      await this.db.getAllAsync<ForeignKeyViolation>('PRAGMA foreign_key_check;');
    if (foreignKeyViolations.length > 0) {
      throw new CharacterInitializationRepositoryIntegrityError(
        `SQLite reported ${foreignKeyViolations.length} foreign-key violation(s).`,
      );
    }
  }
}
