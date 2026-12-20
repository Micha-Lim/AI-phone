import { randomUUID } from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';
import { CharacterInitializationRepository } from '@/repositories/character-initialization.repository';
import { ModelConfigRepository } from '@/repositories/model-config.repository';
import { getDefaultModelPreference } from '@/preferences/default-model-preference';
import { CharacterInitializationService } from '@/services/character-initialization.service';

interface TestCharacter {
  id: string;
  name: string;
  deleted_at: string | null;
}

interface TestContact {
  id: string;
  character_id: string;
}

interface TestProfile {
  id: string;
  character_id: string;
  nickname: string;
  signature: string | null;
}

interface TestProfileHistory {
  id: string;
  character_profile_id: string;
  version_number: number;
  snapshot_data: string;
}

interface TestConversation {
  id: string;
  character_id: string;
}

interface TestBranch {
  id: string;
  conversation_id: string;
  parent_branch_id: string | null;
  fork_message_id: string | null;
}

interface TestOwnedRecord {
  id: string;
  character_id: string;
}

interface TestModelConfig extends TestOwnedRecord {
  provider_code: string;
  model_id: string;
}

export default function CharacterInitializationDeviceTestScreen() {
  const database = useSQLiteContext();
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState('尚未运行。此开发测试会创建并清理本次生成的临时记录。');
  const runLock = useRef(false);

  const runTest = async () => {
    if (runLock.current) {
      return;
    }

    runLock.current = true;
    setRunning(true);
    setReport('正在使用 SQLiteProvider 数据库执行测试…');
    let result: Awaited<
      ReturnType<CharacterInitializationService['initialize']>
    > | null = null;
    let testError: unknown = null;
    const lines: string[] = [];
    const probeRecords: Array<[string, string]> = [];

    try {
      const defaultPreferenceBefore = await getDefaultModelPreference();
      let serviceDefaultPreferenceReads = 0;
      const service = new CharacterInitializationService({
        database,
        defaultModelPreferenceReader: {
          async getDefaultModelPreference() {
            serviceDefaultPreferenceReads += 1;
            return getDefaultModelPreference();
          },
        },
        modelValidator: {
          async validateModel() {
            return { status: 'available' };
          },
        },
        createCharacterInitializationRepository: (db) => {
          if (db !== database) {
            throw new Error('Initialization repository did not receive SQLiteProvider database.');
          }
          return new CharacterInitializationRepository(db);
        },
        createModelConfigRepository: (db) => {
          if (db !== database) {
            throw new Error('ModelConfigRepository did not receive SQLiteProvider database.');
          }
          return new ModelConfigRepository(db);
        },
      });

      result = await service.initialize({
        name: 'Temporary Android DB acceptance test',
        profile: {
          nickname: 'Temporary Android DB acceptance test',
          signature: 'Development-only test record',
        },
        temporaryModelSelection: {
          provider_code: 'development-test',
          model_id: 'not-a-real-model',
        },
      });
      lines.push('PASS: service created the role using the SQLiteProvider connection.');
      lines.push('PASS: temporary model selected; production model validation is not exercised.');
      assert(serviceDefaultPreferenceReads === 0, 'Service must not read the global preference for a temporary choice.');

      const character = await database.getFirstAsync<TestCharacter>(
        `SELECT id, name, deleted_at
         FROM characters
         WHERE id = ?;`,
        result.characterId,
      );
      if (character === null) {
        throw new Error('Character row is missing.');
      }
      assert(character.id === result.characterId, 'Character ID does not match.');
      assert(character.name === 'Temporary Android DB acceptance test', 'Character fields do not match.');
      assert(character.deleted_at === null, 'New Character must not be deleted.');

      const contact = await database.getFirstAsync<TestContact>(
        'SELECT id, character_id FROM contacts WHERE id = ?;',
        result.contactId,
      );
      if (contact === null) {
        throw new Error('Contact row is missing.');
      }
      assert(contact.character_id === result.characterId, 'Contact is not linked to the Character.');

      const profile = await database.getFirstAsync<TestProfile>(
        `SELECT id, character_id, nickname, signature
         FROM character_profiles
         WHERE id = ?;`,
        result.characterProfileId,
      );
      if (profile === null) {
        throw new Error('CharacterProfile row is missing.');
      }
      assert(profile.character_id === result.characterId, 'CharacterProfile ownership is incorrect.');
      assert(profile.nickname === 'Temporary Android DB acceptance test', 'CharacterProfile nickname is incorrect.');
      assert(profile.signature === 'Development-only test record', 'CharacterProfile signature is incorrect.');

      const history = await database.getFirstAsync<TestProfileHistory>(
        `SELECT id, character_profile_id, version_number, snapshot_data
         FROM character_profile_histories
         WHERE id = ?;`,
        result.characterProfileHistoryId,
      );
      if (history === null) {
        throw new Error('CharacterProfileHistory row is missing.');
      }
      assert(history.character_profile_id === result.characterProfileId, 'ProfileHistory ownership is incorrect.');
      assert(history.version_number === 1, 'Initial ProfileHistory is not version 1.');
      assert(
        JSON.stringify(JSON.parse(history.snapshot_data)) ===
          JSON.stringify({
            nickname: profile.nickname,
            signature: profile.signature,
          }),
        'ProfileHistory snapshot does not match the complete profile.',
      );

      const conversation = await database.getFirstAsync<TestConversation>(
        'SELECT id, character_id FROM conversations WHERE id = ?;',
        result.conversationId,
      );
      if (conversation === null) {
        throw new Error('Conversation row is missing.');
      }
      assert(conversation.character_id === result.characterId, 'Conversation ownership is incorrect.');

      const branch = await database.getFirstAsync<TestBranch>(
        `SELECT id, conversation_id, parent_branch_id, fork_message_id
         FROM branches
         WHERE id = ?;`,
        result.rootBranchId,
      );
      if (branch === null) {
        throw new Error('Root Branch row is missing.');
      }
      assert(branch.conversation_id === result.conversationId, 'Root Branch ownership is incorrect.');
      assert(branch.parent_branch_id === null, 'Root Branch parent_branch_id must be NULL.');
      assert(branch.fork_message_id === null, 'Root Branch fork_message_id must be NULL.');

      const worldbook = await database.getFirstAsync<TestOwnedRecord>(
        'SELECT id, character_id FROM worldbooks WHERE id = ?;',
        result.worldbookId,
      );
      if (worldbook === null) {
        throw new Error('Worldbook row is missing.');
      }
      assert(worldbook.character_id === result.characterId, 'Worldbook ownership is incorrect.');

      const diary = await database.getFirstAsync<TestOwnedRecord>(
        'SELECT id, character_id FROM character_diaries WHERE id = ?;',
        result.characterDiaryId,
      );
      if (diary === null) {
        throw new Error('CharacterDiary row is missing.');
      }
      assert(diary.character_id === result.characterId, 'CharacterDiary ownership is incorrect.');

      const modelConfig = await database.getFirstAsync<TestModelConfig>(
        `SELECT id, character_id, provider_code, model_id
         FROM model_configs
         WHERE id = ?;`,
        result.modelConfig.id,
      );
      if (modelConfig === null) {
        throw new Error('ModelConfig row is missing.');
      }
      assert(modelConfig.character_id === result.characterId, 'ModelConfig ownership is incorrect.');
      assert(modelConfig.provider_code === 'development-test', 'ModelConfig provider is incorrect.');
      assert(modelConfig.model_id === 'not-a-real-model', 'ModelConfig model is incorrect.');
      await verifyOwnedRowCounts(database, result);
      lines.push('PASS: independently queried all nine rows and verified their ownership and snapshot.');

      await verifyUniqueConstraints(database, result, probeRecords);
      lines.push('PASS: tested all nine table primary/unique constraints and one-root partial unique index.');

      await verifyDeferredForeignKeys(database, probeRecords);
      lines.push('PASS: tested deferred foreign keys for all eight related tables and rollback.');

      const foreignKeyViolations =
        await database.getAllAsync<{ table: string }>('PRAGMA foreign_key_check;');
      assert(foreignKeyViolations.length === 0, 'PRAGMA foreign_key_check returned violations.');

      const defaultPreferenceAfter = await getDefaultModelPreference();
      assert(
        JSON.stringify(defaultPreferenceAfter) === JSON.stringify(defaultPreferenceBefore),
        'Temporary selection changed the App default-model preference.',
      );
      lines.push('PASS: global default-model preference is unchanged.');
      lines.push('PASS: PRAGMA foreign_key_check returned no violations.');
    } catch (error) {
      testError = error;
    }

    if (result !== null) {
      try {
        await cleanupTestRecords(database, result, probeRecords);
        lines.push('PASS: cleaned only the nine records created by this test run.');
      } catch (error) {
        testError = combineErrors(testError, error);
        lines.push(`CLEANUP FAILED; retain this Character ID for manual inspection: ${result.characterId}`);
      }
    }

    runLock.current = false;
    setRunning(false);
    if (testError !== null) {
      setReport(`FAIL\n${formatError(testError)}\n\n${lines.join('\n')}`);
      return;
    }
    setReport(lines.join('\n'));
  };

  if (!__DEV__) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.text}>This test is available only in development builds.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Character Initialization DB Test
        </Text>
        <Text style={styles.notice}>
          Development-only route. It uses a test ModelValidator, never calls an AI API, does not
          change the global model preference, and removes only records created by this run.
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={running}
          onPress={() => void runTest()}
          style={({ pressed }) => [
            styles.button,
            (pressed || running) && styles.buttonPressed,
          ]}>
          <Text style={styles.buttonText}>{running ? '测试中…' : '运行 SQLite 验收测试'}</Text>
        </Pressable>
        <View accessibilityLiveRegion="polite" style={styles.report}>
          <Text selectable style={styles.reportText}>
            {report}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

async function verifyUniqueConstraints(
  database: ReturnType<typeof useSQLiteContext>,
  result: Awaited<ReturnType<CharacterInitializationService['initialize']>>,
  probeRecords: Array<[string, string]>,
): Promise<void> {
  const now = result.modelConfig.created_at;
  const uniqueAttempts: Array<[string, string, string[], number?]> = [
    [
      'characters',
      'INSERT INTO characters (id, name, deleted_at) VALUES (?, ?, NULL);',
      [result.characterId, 'duplicate'],
      1,
    ],
    [
      'contacts',
      'INSERT INTO contacts (id, character_id, display_name_override) VALUES (?, ?, NULL);',
      [randomUUID(), result.characterId],
    ],
    [
      'character_profiles',
      'INSERT INTO character_profiles (id, character_id, nickname, signature) VALUES (?, ?, ?, NULL);',
      [randomUUID(), result.characterId, 'duplicate'],
    ],
    [
      'character_profile_histories',
      `INSERT INTO character_profile_histories
         (id, character_profile_id, version_number, snapshot_data, created_at)
       VALUES (?, ?, 1, '{}', ?);`,
      [randomUUID(), result.characterProfileId, now],
    ],
    [
      'conversations',
      'INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?);',
      [randomUUID(), result.characterId, now],
    ],
    [
      'branches',
      `INSERT INTO branches
         (id, conversation_id, parent_branch_id, fork_message_id, created_at)
       VALUES (?, ?, NULL, NULL, ?);`,
      [randomUUID(), result.conversationId, now],
    ],
    [
      'worldbooks',
      'INSERT INTO worldbooks (id, character_id, created_at) VALUES (?, ?, ?);',
      [randomUUID(), result.characterId, now],
    ],
    [
      'character_diaries',
      'INSERT INTO character_diaries (id, character_id, created_at) VALUES (?, ?, ?);',
      [randomUUID(), result.characterId, now],
    ],
    [
      'model_configs',
      `INSERT INTO model_configs
         (id, character_id, provider_code, model_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [randomUUID(), result.characterId, 'duplicate', 'duplicate', now, now],
    ],
  ];

  for (const [table, sql, params, expectedRows = 0] of uniqueAttempts) {
    if (table !== 'characters') {
      const probeId = params[0];
      if (probeId === undefined) {
        throw new Error(`Missing unique-probe ID for ${table}.`);
      }
      probeRecords.push([table, probeId]);
    }
    await expectConstraintFailure(
      database,
      table,
      sql,
      params,
      /unique/i,
      expectedRows,
    );
  }
}

async function verifyOwnedRowCounts(
  database: ReturnType<typeof useSQLiteContext>,
  result: Awaited<ReturnType<CharacterInitializationService['initialize']>>,
): Promise<void> {
  const checks: Array<[string, string, string]> = [
    ['characters', 'SELECT COUNT(*) AS count FROM characters WHERE id = ?;', result.characterId],
    ['contacts', 'SELECT COUNT(*) AS count FROM contacts WHERE character_id = ?;', result.characterId],
    ['character_profiles', 'SELECT COUNT(*) AS count FROM character_profiles WHERE character_id = ?;', result.characterId],
    ['character_profile_histories', 'SELECT COUNT(*) AS count FROM character_profile_histories WHERE character_profile_id = ?;', result.characterProfileId],
    ['conversations', 'SELECT COUNT(*) AS count FROM conversations WHERE character_id = ?;', result.characterId],
    ['branches', `SELECT COUNT(*) AS count FROM branches
       WHERE conversation_id = ? AND parent_branch_id IS NULL AND fork_message_id IS NULL;`, result.conversationId],
    ['worldbooks', 'SELECT COUNT(*) AS count FROM worldbooks WHERE character_id = ?;', result.characterId],
    ['character_diaries', 'SELECT COUNT(*) AS count FROM character_diaries WHERE character_id = ?;', result.characterId],
    ['model_configs', 'SELECT COUNT(*) AS count FROM model_configs WHERE character_id = ?;', result.characterId],
  ];

  for (const [table, sql, ownerId] of checks) {
    const row = await database.getFirstAsync<{ count: number }>(sql, ownerId);
    assert(row?.count === 1, `Expected exactly one initialized ${table} row.`);
  }
}

async function verifyDeferredForeignKeys(
  database: ReturnType<typeof useSQLiteContext>,
  probeRecords: Array<[string, string]>,
): Promise<void> {
  const now = new Date().toISOString();
  const invalidAttempts: Array<[string, string, string[]]> = [
    [
      'contacts',
      `INSERT INTO contacts (id, character_id, display_name_override)
       VALUES (?, 'missing-test-character', NULL);`,
      [randomUUID()],
    ],
    [
      'character_profiles',
      `INSERT INTO character_profiles (id, character_id, nickname, signature)
       VALUES (?, 'missing-test-character', 'test', NULL);`,
      [randomUUID()],
    ],
    [
      'character_profile_histories',
      `INSERT INTO character_profile_histories
         (id, character_profile_id, version_number, snapshot_data, created_at)
       VALUES (?, 'missing-test-profile', 1, '{}', ?);`,
      [randomUUID(), now],
    ],
    [
      'conversations',
      `INSERT INTO conversations (id, character_id, created_at)
       VALUES (?, 'missing-test-character', ?);`,
      [randomUUID(), now],
    ],
    [
      'branches',
      `INSERT INTO branches
         (id, conversation_id, parent_branch_id, fork_message_id, created_at)
       VALUES (?, 'missing-test-conversation', NULL, NULL, ?);`,
      [randomUUID(), now],
    ],
    [
      'worldbooks',
      `INSERT INTO worldbooks (id, character_id, created_at)
       VALUES (?, 'missing-test-character', ?);`,
      [randomUUID(), now],
    ],
    [
      'character_diaries',
      `INSERT INTO character_diaries (id, character_id, created_at)
       VALUES (?, 'missing-test-character', ?);`,
      [randomUUID(), now],
    ],
    [
      'model_configs',
      `INSERT INTO model_configs
         (id, character_id, provider_code, model_id, created_at, updated_at)
       VALUES (?, 'missing-test-character', 'test', 'test', ?, ?);`,
      [randomUUID(), now, now],
    ],
  ];

  for (const [table, sql, params] of invalidAttempts) {
    const probeId = params[0];
    if (probeId === undefined) {
      throw new Error(`Missing foreign-key-probe ID for ${table}.`);
    }
    probeRecords.push([table, probeId]);
    await expectConstraintFailure(
      database,
      table,
      sql,
      params,
      /foreign key/i,
    );
  }
}

async function expectConstraintFailure(
  database: ReturnType<typeof useSQLiteContext>,
  table: string,
  sql: string,
  params: string[],
  expectedError: RegExp,
  expectedRows = 0,
): Promise<void> {
  const id = params[0];
  if (id === undefined) {
    throw new Error(`Missing test row ID for ${table} constraint probe.`);
  }
  let failure: unknown;
  try {
    await database.withTransactionAsync(async () => {
      await database.runAsync(sql, ...params);
    });
  } catch (error) {
    failure = error;
  }

  const row = await database.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM ${table} WHERE id = ?;`,
    id,
  );
  if (row?.count !== expectedRows) {
    if (expectedRows === 0 && (row?.count ?? 0) > 0) {
      await database.runAsync(`DELETE FROM ${table} WHERE id = ?;`, id);
    }
    throw new Error(`${table} constraint probe changed the test row count unexpectedly.`);
  }
  if (failure === undefined) {
    throw new Error(`Expected ${table} constraint failure, but the transaction succeeded.`);
  }
  const message = failure instanceof Error ? failure.message : String(failure);
  if (!expectedError.test(message)) {
    throw new Error(`Unexpected ${table} constraint error: ${message}`);
  }
}

async function cleanupTestRecords(
  database: ReturnType<typeof useSQLiteContext>,
  result: Awaited<ReturnType<CharacterInitializationService['initialize']>>,
  probeRecords: Array<[string, string]>,
): Promise<void> {
  const deletions: Array<[string, string]> = [
    ['model_configs', result.modelConfig.id],
    ['character_diaries', result.characterDiaryId],
    ['worldbooks', result.worldbookId],
    ['branches', result.rootBranchId],
    ['conversations', result.conversationId],
    ['character_profile_histories', result.characterProfileHistoryId],
    ['character_profiles', result.characterProfileId],
    ['contacts', result.contactId],
    ['characters', result.characterId],
  ];

  await database.withTransactionAsync(async () => {
    for (const [table, id] of probeRecords) {
      const deleted = await database.runAsync(`DELETE FROM ${table} WHERE id = ?;`, id);
      if (deleted.changes > 1) {
        throw new Error(`Unexpectedly deleted multiple ${table} test rows.`);
      }
    }
    for (const [table, id] of deletions) {
      const result = await database.runAsync(`DELETE FROM ${table} WHERE id = ?;`, id);
      if (result.changes !== 1) {
        throw new Error(`Could not clean the temporary ${table} test row.`);
      }
    }
  });
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function combineErrors(primary: unknown, cleanup: unknown): Error {
  return new Error(
    `${formatError(primary)}\nCleanup also failed: ${formatError(cleanup)}`,
  );
}

function formatError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    flexGrow: 1,
    padding: Spacing.four,
  },
  title: {
    marginBottom: Spacing.three,
    color: Colors.dark.text,
    fontSize: 22,
    fontWeight: '700',
  },
  notice: {
    marginBottom: Spacing.four,
    color: Colors.dark.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 14,
    backgroundColor: '#315B9A',
  },
  buttonPressed: {
    opacity: 0.65,
  },
  buttonText: {
    color: Colors.dark.text,
    fontSize: 15,
    fontWeight: '600',
  },
  report: {
    marginTop: Spacing.three,
    padding: Spacing.three,
    borderRadius: 14,
    backgroundColor: Colors.dark.backgroundElement,
  },
  reportText: {
    color: Colors.dark.text,
    fontSize: 13,
    lineHeight: 20,
  },
  text: {
    color: Colors.dark.text,
  },
});
