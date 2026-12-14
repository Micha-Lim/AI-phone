import type { SQLiteDatabase } from 'expo-sqlite';

// DDL statements copied from docs/SQL_DDL_VALIDATION.sql without its transaction wrapper.
const initialSchemaStatements = [
  String.raw`CREATE TABLE user_profiles (
  id TEXT NOT NULL PRIMARY KEY,
  singleton_key INTEGER NOT NULL UNIQUE CHECK (singleton_key = 1),
  nickname TEXT NOT NULL,
  signature TEXT
);`,

  String.raw`CREATE TABLE characters (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  deleted_at TEXT
);`,

  String.raw`CREATE TABLE external_service_connections (
  id TEXT NOT NULL PRIMARY KEY,
  service_type TEXT NOT NULL,
  display_name TEXT NOT NULL,
  base_url TEXT,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`,

  String.raw`CREATE TABLE files (
  id TEXT NOT NULL PRIMARY KEY,
  display_name TEXT NOT NULL,
  file_category TEXT NOT NULL,
  mime_type TEXT,
  size_bytes INTEGER,
  storage_type TEXT NOT NULL,
  storage_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`,

  String.raw`CREATE TABLE contacts (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  display_name_override TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE character_profiles (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  signature TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE character_profile_histories (
  id TEXT NOT NULL PRIMARY KEY,
  character_profile_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  snapshot_data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (character_profile_id, version_number),
  FOREIGN KEY (character_profile_id) REFERENCES character_profiles(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE conversations (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE branches (
  id TEXT NOT NULL PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  parent_branch_id TEXT,
  fork_message_id TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (id, conversation_id),
  CHECK (
    (parent_branch_id IS NULL AND fork_message_id IS NULL)
    OR
    (parent_branch_id IS NOT NULL AND fork_message_id IS NOT NULL)
  ),
  FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (parent_branch_id, conversation_id)
    REFERENCES branches(id, conversation_id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (fork_message_id) REFERENCES messages(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE messages (
  id TEXT NOT NULL PRIMARY KEY,
  branch_id TEXT NOT NULL,
  sequence_number INTEGER NOT NULL,
  sender_type TEXT NOT NULL,
  body_text TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (branch_id, sequence_number),
  CHECK (
    (sender_type = 'user' AND status IN ('sending', 'sent', 'failed'))
    OR
    (sender_type = 'character' AND status IN ('generating', 'completed', 'failed'))
    OR
    (sender_type = 'system' AND status = 'completed')
  ),
  FOREIGN KEY (branch_id) REFERENCES branches(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE message_attachments (
  id TEXT NOT NULL PRIMARY KEY,
  message_id TEXT NOT NULL,
  attachment_type TEXT NOT NULL,
  link_url TEXT,
  file_id TEXT,
  display_order INTEGER NOT NULL,
  CHECK (
    (attachment_type = 'link' AND link_url IS NOT NULL AND file_id IS NULL)
    OR
    (attachment_type IN ('image', 'file') AND file_id IS NOT NULL AND link_url IS NULL)
  ),
  FOREIGN KEY (message_id) REFERENCES messages(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (file_id) REFERENCES files(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE worldbooks (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE worldbook_entries (
  id TEXT NOT NULL PRIMARY KEY,
  worldbook_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  rule_strength TEXT,
  exception_notes TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (worldbook_id) REFERENCES worldbooks(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE character_diaries (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE diary_entries (
  id TEXT NOT NULL PRIMARY KEY,
  character_diary_id TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  content TEXT NOT NULL,
  branch_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_diary_id) REFERENCES character_diaries(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (branch_id) REFERENCES branches(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE diary_notes (
  id TEXT NOT NULL PRIMARY KEY,
  diary_entry_id TEXT NOT NULL,
  author_type TEXT NOT NULL CHECK (author_type IN ('user', 'character')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (diary_entry_id) REFERENCES diary_entries(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE memories (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created_by_type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (branch_id) REFERENCES branches(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE shared_experiences (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_by_type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (branch_id) REFERENCES branches(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE shared_experience_messages (
  id TEXT NOT NULL PRIMARY KEY,
  shared_experience_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  UNIQUE (shared_experience_id, message_id),
  FOREIGN KEY (shared_experience_id) REFERENCES shared_experiences(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (message_id) REFERENCES messages(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE memory_messages (
  id TEXT NOT NULL PRIMARY KEY,
  memory_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  UNIQUE (memory_id, message_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (message_id) REFERENCES messages(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE memory_shared_experiences (
  id TEXT NOT NULL PRIMARY KEY,
  memory_id TEXT NOT NULL,
  shared_experience_id TEXT NOT NULL,
  UNIQUE (memory_id, shared_experience_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (shared_experience_id) REFERENCES shared_experiences(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE model_configs (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  provider_code TEXT NOT NULL,
  model_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE backup_policies (
  id TEXT NOT NULL PRIMARY KEY,
  automatic_backup_enabled INTEGER NOT NULL
    CHECK (automatic_backup_enabled IN (0, 1)),
  frequency_code TEXT,
  retention_count INTEGER NOT NULL,
  destination_type TEXT NOT NULL,
  external_service_connection_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (external_service_connection_id)
    REFERENCES external_service_connections(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE backup_jobs (
  id TEXT NOT NULL PRIMARY KEY,
  operation_type TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  status TEXT NOT NULL,
  source_backup_record_id TEXT,
  selected_modules_json TEXT NOT NULL,
  error_summary TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (source_backup_record_id) REFERENCES backup_records(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE backup_records (
  id TEXT NOT NULL PRIMARY KEY,
  backup_job_id TEXT NOT NULL UNIQUE,
  file_id TEXT NOT NULL,
  backup_type TEXT NOT NULL CHECK (backup_type = 'full'),
  included_modules_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (backup_job_id) REFERENCES backup_jobs(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (file_id) REFERENCES files(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE app_capability_settings (
  id TEXT NOT NULL PRIMARY KEY,
  capability_code TEXT NOT NULL UNIQUE,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`,

  String.raw`CREATE TABLE character_capability_grants (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL,
  capability_code TEXT NOT NULL,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (character_id, capability_code),
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE device_action_logs (
  id TEXT NOT NULL PRIMARY KEY,
  initiator_type TEXT NOT NULL,
  character_id TEXT,
  capability_code TEXT NOT NULL,
  action_type TEXT NOT NULL,
  result_status TEXT NOT NULL,
  permission_decision TEXT NOT NULL,
  request_details_json TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);`,

  String.raw`CREATE TABLE system_operation_logs (
  id TEXT NOT NULL PRIMARY KEY,
  operation_type TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  target_type TEXT,
  result_status TEXT NOT NULL,
  created_at TEXT NOT NULL
);`,

  String.raw`CREATE UNIQUE INDEX ux_branches_one_root_per_conversation
  ON branches(conversation_id)
  WHERE parent_branch_id IS NULL AND fork_message_id IS NULL;`,

  String.raw`CREATE INDEX idx_branches_conversation_id
  ON branches(conversation_id);`,

  String.raw`CREATE INDEX idx_branches_parent_branch_id_conversation_id
  ON branches(parent_branch_id, conversation_id);`,

  String.raw`CREATE INDEX idx_branches_fork_message_id
  ON branches(fork_message_id);`,

  String.raw`CREATE INDEX idx_message_attachments_message_id
  ON message_attachments(message_id);`,

  String.raw`CREATE INDEX idx_message_attachments_file_id
  ON message_attachments(file_id);`,

  String.raw`CREATE INDEX idx_worldbook_entries_worldbook_deleted_enabled
  ON worldbook_entries(worldbook_id, deleted_at, is_enabled);`,

  String.raw`CREATE INDEX idx_diary_entries_diary_id_created_at
  ON diary_entries(character_diary_id, created_at);`,

  String.raw`CREATE INDEX idx_diary_entries_branch_id
  ON diary_entries(branch_id);`,

  String.raw`CREATE INDEX idx_diary_notes_diary_entry_id
  ON diary_notes(diary_entry_id);`,

  String.raw`CREATE INDEX idx_memories_character_branch_deleted
  ON memories(character_id, branch_id, deleted_at);`,

  String.raw`CREATE INDEX idx_shared_experiences_character_branch_deleted
  ON shared_experiences(character_id, branch_id, deleted_at);`,

  String.raw`CREATE INDEX idx_shared_experience_messages_message_id
  ON shared_experience_messages(message_id);`,

  String.raw`CREATE INDEX idx_memory_messages_message_id
  ON memory_messages(message_id);`,

  String.raw`CREATE INDEX idx_memory_shared_experiences_shared_experience_id
  ON memory_shared_experiences(shared_experience_id);`,

  String.raw`CREATE INDEX idx_backup_policies_external_service_connection_id
  ON backup_policies(external_service_connection_id);`,

  String.raw`CREATE INDEX idx_backup_jobs_source_backup_record_id
  ON backup_jobs(source_backup_record_id);`,

  String.raw`CREATE INDEX idx_backup_jobs_status_created_at
  ON backup_jobs(status, created_at);`,

  String.raw`CREATE INDEX idx_backup_records_file_id
  ON backup_records(file_id);`,

  String.raw`CREATE INDEX idx_character_capability_grants_character_id
  ON character_capability_grants(character_id);`,

  String.raw`CREATE INDEX idx_device_action_logs_character_created_at
  ON device_action_logs(character_id, created_at);`,

  String.raw`CREATE INDEX idx_system_operation_logs_created_at
  ON system_operation_logs(created_at);`,

  String.raw`CREATE INDEX idx_external_service_connections_type_enabled
  ON external_service_connections(service_type, is_enabled);`,
] as const;

export async function applyInitialSchema(db: SQLiteDatabase): Promise<void> {
  for (const statement of initialSchemaStatements) {
    await db.execAsync(statement);
  }
}
