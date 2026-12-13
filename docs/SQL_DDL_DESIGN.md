# AI-phone SQLite 正式 DDL 设计

## 1. 用途、依据与状态

本文将 MVP SQLite 表结构整理为可供人工审核的 SQL DDL 设计，并提出初始 Migration 与初始化事务方案。本文不是已执行的建表脚本；不创建数据库、Migration 文件、Repository 或 Service。

业务规则以 [DATA_MODEL.md](./DATA_MODEL.md) 第 1—9 节为准；[SQLITE_SCHEMA.md](./SQLITE_SCHEMA.md) 是本次表字段和约束设计依据；`DATA_MODEL_GROUP_01_IDENTITY.md` 至 `DATA_MODEL_GROUP_05_SYSTEM.md` 仅作辅助。发现冲突时不以辅助文档覆盖全局业务规则或最新 Schema。

**约束状态约定：**DDL 中直接写出的约束是本设计提案，不意味着每项都是已确认的业务规则或已经在目标 Android / Expo SQLite 环境逐项验证。Schema 明确为候选的唯一性、枚举或数值检查，在本文的待确认事项中继续标记为候选。没有为 Pending 字段设计类型、值域、默认值或约束。

用户报告已在目标 Android 环境通过以下六项测试：SQLite 编译选项、事务与失败回滚、UNIQUE / CHECK、部分唯一索引、延迟外键、复杂外键关系（含相互关联表的创建和约束）。该结果仅适用于上述测试，不表示本文每条 DDL、所有约束组合或未测试的 SQLite 能力都已通过验证。

## 2. DDL 设计原则

- 所有表及字段使用 `snake_case`；所有主键为 `id TEXT NOT NULL PRIMARY KEY`，值由应用生成 UUID v4。SQL 不生成 UUID。
- 数据库时间戳列使用 `TEXT NOT NULL`（可选时间列允许 `NULL`），写入值必须是 UTC ISO 8601。SQLite 列类型本身不保证字符串符合该格式；创建、更新和时区转换由数据访问层负责。`diary_entries.entry_date` 是本地日历日期 `TEXT`，不是 UTC 时间戳。
- 不添加未由 Schema 明确规定的数据库默认值；包括时间、ID、状态和布尔值，均由写入流程提供。唯一例外是固定业务值字段 `user_profiles.singleton_key`：调用方必须写入 `1`，表约束禁止其他值。
- SQLite 布尔候选字段使用 `INTEGER`，并在本提案中以 `CHECK (column IN (0, 1))` 限制取值。各功能是否默认启用由应用明确传值，不靠 SQL 默认值。
- 外键不配置 `ON DELETE CASCADE`。软删除、恢复、文件引用处理和 DiaryNote 物理删除按业务流程显式执行；父记录仍有引用时，由外键阻止无意的物理删除。
- JSON 候选字段用 `TEXT` 保存；本版不使用 `json_valid()` 检查，也不把未确认字段或文件二进制塞入 JSON。
- 外键字段及常用列表 / 反向关联列建立索引。SQLite 不会自动为所有外键创建索引；主键和 UNIQUE 约束自身会创建索引。
- 不用数据库默认时间表达式，不对 ISO 8601 字符串作不完整的 `GLOB` 格式校验。

## 3. MVP 表及创建顺序

共设计 **29 张 MVP 表**。顺序先建被引用实体，再建关联实体；Branch 对 Message 的分叉锚点以及 BackupJob / BackupRecord 的相互引用采用延迟外键，可在同一 Migration 中定义。

1. `user_profiles`
2. `characters`
3. `external_service_connections`
4. `files`
5. `contacts`
6. `character_profiles`
7. `character_profile_histories`
8. `conversations`
9. `branches`
10. `messages`
11. `message_attachments`
12. `worldbooks`
13. `worldbook_entries`
14. `character_diaries`
15. `diary_entries`
16. `diary_notes`
17. `memories`
18. `shared_experiences`
19. `shared_experience_messages`
20. `memory_messages`
21. `memory_shared_experiences`
22. `model_configs`
23. `backup_policies`
24. `backup_jobs`
25. `backup_records`
26. `app_capability_settings`
27. `character_capability_grants`
28. `device_action_logs`
29. `system_operation_logs`

`branches.fork_message_id` 引用稍后建立的 `messages`。SQLite 允许先声明指向后建表的外键；执行 Migration 时仍须在提交前创建完被引用表。备份两表之间也是表定义互相引用，列名严格使用最新 Schema 的 `backup_jobs.source_backup_record_id` 与 `backup_records.backup_job_id`。

## 4. 各表 SQL DDL

以下语句仅为设计稿；不应直接在本任务中执行。

### 4.1 基础身份

```sql
CREATE TABLE user_profiles (
  id TEXT NOT NULL PRIMARY KEY,
  singleton_key INTEGER NOT NULL UNIQUE CHECK (singleton_key = 1),
  nickname TEXT NOT NULL,
  signature TEXT
);

CREATE TABLE characters (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE contacts (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  display_name_override TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE character_profiles (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  signature TEXT,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE character_profile_histories (
  id TEXT NOT NULL PRIMARY KEY,
  character_profile_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  snapshot_data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (character_profile_id, version_number),
  FOREIGN KEY (character_profile_id) REFERENCES character_profiles(id)
    DEFERRABLE INITIALLY DEFERRED
);
```

### 4.2 聊天

```sql
CREATE TABLE conversations (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE branches (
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
);

CREATE TABLE messages (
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
);

CREATE TABLE message_attachments (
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
);
```

`branches` 的复合外键确保父 Branch 与子 Branch 属于同一 Conversation；`UNIQUE (id, conversation_id)` 是该复合外键的父键。根支部分唯一索引和其余查询索引列在第 5 节。父支可见祖先锚点、无环和消息至少有正文或附件，不能由上述单表约束完整表达，须由同一事务中的 Repository / Service 校验。

### 4.3 角色内容

```sql
CREATE TABLE worldbooks (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE worldbook_entries (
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
);

CREATE TABLE character_diaries (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE diary_entries (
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
);

CREATE TABLE diary_notes (
  id TEXT NOT NULL PRIMARY KEY,
  diary_entry_id TEXT NOT NULL,
  author_type TEXT NOT NULL CHECK (author_type IN ('user', 'character')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (diary_entry_id) REFERENCES diary_entries(id)
    DEFERRABLE INITIALLY DEFERRED
);
```

DiaryNote 的删除是删除其自身行，不删除所属 DiaryEntry。`entry_date` 按本地 `YYYY-MM-DD` 语义由写入层校验；不与 UTC 时间戳混用。

### 4.4 互动数据

```sql
CREATE TABLE memories (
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
);

CREATE TABLE shared_experiences (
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
);

CREATE TABLE shared_experience_messages (
  id TEXT NOT NULL PRIMARY KEY,
  shared_experience_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  UNIQUE (shared_experience_id, message_id),
  FOREIGN KEY (shared_experience_id) REFERENCES shared_experiences(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (message_id) REFERENCES messages(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE memory_messages (
  id TEXT NOT NULL PRIMARY KEY,
  memory_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  UNIQUE (memory_id, message_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (message_id) REFERENCES messages(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE memory_shared_experiences (
  id TEXT NOT NULL PRIMARY KEY,
  memory_id TEXT NOT NULL,
  shared_experience_id TEXT NOT NULL,
  UNIQUE (memory_id, shared_experience_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (shared_experience_id) REFERENCES shared_experiences(id)
    DEFERRABLE INITIALLY DEFERRED
);
```

`importance` is deliberately absent. It is not replaced with a guessed integer, real number, JSON value, default, or check. `shared_experiences.started_at` and `ended_at` are also absent from MVP.

### 4.5 系统、文件和备份

```sql
CREATE TABLE external_service_connections (
  id TEXT NOT NULL PRIMARY KEY,
  service_type TEXT NOT NULL,
  display_name TEXT NOT NULL,
  base_url TEXT,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE files (
  id TEXT NOT NULL PRIMARY KEY,
  display_name TEXT NOT NULL,
  file_category TEXT NOT NULL,
  mime_type TEXT,
  size_bytes INTEGER,
  storage_type TEXT NOT NULL,
  storage_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE model_configs (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL UNIQUE,
  provider_code TEXT NOT NULL,
  model_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE backup_policies (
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
);

CREATE TABLE backup_jobs (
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
);

CREATE TABLE backup_records (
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
);

CREATE TABLE app_capability_settings (
  id TEXT NOT NULL PRIMARY KEY,
  capability_code TEXT NOT NULL UNIQUE,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE character_capability_grants (
  id TEXT NOT NULL PRIMARY KEY,
  character_id TEXT NOT NULL,
  capability_code TEXT NOT NULL,
  is_enabled INTEGER NOT NULL CHECK (is_enabled IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (character_id, capability_code),
  FOREIGN KEY (character_id) REFERENCES characters(id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE device_action_logs (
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
);

CREATE TABLE system_operation_logs (
  id TEXT NOT NULL PRIMARY KEY,
  operation_type TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  target_type TEXT,
  result_status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

备份关系中 `backup_jobs.source_backup_record_id` 表示恢复任务的既有来源；`backup_records.backup_job_id` 表示生成该备份记录的任务。`backup_type` 限制为 `full`；模块选择只用于从完整包恢复部分模块，不能据此生成部分备份包。`backup_job_id` 的 UNIQUE 是对“一个成功备份任务最多生成一个 BackupRecord”这一 Schema 候选关系的 DDL 提案，仍需审核确认。

### 4.6 `Memory.importance` 字段状态

`memories` 表不包含 `importance`。该字段的 SQLite 类型、可空性、是否必填、范围、默认值和评分来源均 Pending。确认后应通过后续版本 Migration 增列或采用经审核的替代结构；在确认前不得在 Repository / Service 中假设其可写入。

## 5. 索引与约束说明

### 5.1 额外索引 DDL

UNIQUE、PRIMARY KEY 约束已提供相应索引。以下索引服务列表筛选、外键检查或反向关联查询：

```sql
CREATE UNIQUE INDEX ux_branches_one_root_per_conversation
  ON branches(conversation_id)
  WHERE parent_branch_id IS NULL AND fork_message_id IS NULL;

CREATE INDEX idx_branches_conversation_id
  ON branches(conversation_id);

CREATE INDEX idx_branches_parent_branch_id_conversation_id
  ON branches(parent_branch_id, conversation_id);

CREATE INDEX idx_branches_fork_message_id
  ON branches(fork_message_id);

CREATE INDEX idx_message_attachments_message_id
  ON message_attachments(message_id);

CREATE INDEX idx_message_attachments_file_id
  ON message_attachments(file_id);

CREATE INDEX idx_worldbook_entries_worldbook_deleted_enabled
  ON worldbook_entries(worldbook_id, deleted_at, is_enabled);

CREATE INDEX idx_diary_entries_diary_id_created_at
  ON diary_entries(character_diary_id, created_at);

CREATE INDEX idx_diary_entries_branch_id
  ON diary_entries(branch_id);

CREATE INDEX idx_diary_notes_diary_entry_id
  ON diary_notes(diary_entry_id);

CREATE INDEX idx_memories_character_branch_deleted
  ON memories(character_id, branch_id, deleted_at);

CREATE INDEX idx_shared_experiences_character_branch_deleted
  ON shared_experiences(character_id, branch_id, deleted_at);

CREATE INDEX idx_shared_experience_messages_message_id
  ON shared_experience_messages(message_id);

CREATE INDEX idx_memory_messages_message_id
  ON memory_messages(message_id);

CREATE INDEX idx_memory_shared_experiences_shared_experience_id
  ON memory_shared_experiences(shared_experience_id);

CREATE INDEX idx_backup_policies_external_service_connection_id
  ON backup_policies(external_service_connection_id);

CREATE INDEX idx_backup_jobs_source_backup_record_id
  ON backup_jobs(source_backup_record_id);

CREATE INDEX idx_backup_jobs_status_created_at
  ON backup_jobs(status, created_at);

CREATE INDEX idx_backup_records_file_id
  ON backup_records(file_id);

CREATE INDEX idx_character_capability_grants_character_id
  ON character_capability_grants(character_id);

CREATE INDEX idx_device_action_logs_character_created_at
  ON device_action_logs(character_id, created_at);

CREATE INDEX idx_system_operation_logs_created_at
  ON system_operation_logs(created_at);

CREATE INDEX idx_external_service_connections_type_enabled
  ON external_service_connections(service_type, is_enabled);
```

根分支唯一部分索引只保证每个 Conversation **至多**一条根 Branch；初始化事务负责至少创建一条。`idx_branches_conversation_id` 与唯一部分索引有部分重复，但前者覆盖所有分支查询，后者只覆盖根分支唯一性，保留这两种用途。最终应以实际查询计划确认是否需要删减索引，不影响业务正确性。

### 5.2 数据库约束负责的范围

- `PRIMARY KEY` / 外键：稳定身份与引用记录存在；外键必须在每个数据库连接启用。
- `UNIQUE`：Contact、CharacterProfile、Conversation、Worldbook、CharacterDiary、ModelConfig 对角色的至多一条约束；UserProfile 单例键；主页快照版本号；分支本地消息序号；候选多对多去重；角色能力授权唯一性。
- `CHECK`：UserProfile 固定单例键；Branch 根 / 子字段空值组合；Message 的 sender/status 组合；MessageAttachment 类型与 link/file payload 组合；SQLite 布尔字段取值；MVP BackupRecord 只能表示完整备份。
- 部分唯一索引：每个 Conversation 至多一条根 Branch。
- 不使用级联删除；不凭普通外键推断所有权一致性。

### 5.3 Repository / Service 必须在事务中保证的规则

- 初始化流程确保 UserProfile、每个角色的 Contact、CharacterProfile、Conversation、根 Branch、Worldbook、CharacterDiary、ModelConfig 等必需记录至少存在。UNIQUE 外键只保证“至多一个”；单例唯一键也不能阻止最后一行被删除。
- 一个新角色的必需关联实体全部同成同败，且所选模型配置来自当时有效的 App 默认模型。不存在有效默认模型时先要求用户配置或选择模型，不创建虚假配置。
- Branch 分叉锚点必须属于父 Branch 的可见历史（可来自更早祖先支），分支图不得成环，且分支关系创建后按业务规则保持不变。不要以只允许锚点直接属于父 Branch 的外键破坏祖先可见历史。
- DiaryEntry 的可选 Branch 必须属于其日记角色；Memory / SharedExperience 的角色与 Branch 必须一致；来源 Message 及关联的 Memory / SharedExperience 必须属于正确角色并满足分支可见历史。MVP Memory 仅在其所属当前 Branch 使用，不自动继承祖先或兄弟分支记忆。
- 写入纯附件 Message 时至少存在一条有效附件；这是跨 `messages` 与 `message_attachments` 的校验，不能用普通 CHECK 表达。
- DiaryNote 作者必须是当前用户或该 DiaryEntry 所属角色；授权和“只能删除自己的备注”由应用层核验。删除备注仅物理删除目标 DiaryNote，不删除 DiaryEntry。
- 消息重试必须更新同一逻辑消息，保留 `id` 和首次 `created_at`，更新 `updated_at`，并遵循已确认状态流转；CHECK 只限制状态组合，不实现状态机。
- 角色软删除只设置 `characters.deleted_at`，关联查询沿父级过滤；撤销角色设备授权，不恢复旧授权。不得级联物理删除业务数据。
- File 回收站 / 恢复 / 永久删除必须协调业务引用；回收站期间保留引用但不可用，永久删除前处理有效引用，永久清除二进制后仍保留历史附件占位。下述 File 状态列仍 Pending，DDL 单独不能完整区分可用文件和已清理文件。
- 备份记录只指向完整备份包；完整包范围包含经确认的业务数据、Files 本体和非秘密当前 ModelConfig，排除秘密和设备授权状态。模块选择只用于恢复；恢复前验证依赖闭包、冲突策略和引用完整性。
- WorldbookEntry 软删除且停用 / 删除项不参与 AI 读取；恢复后默认停用。DiaryEntry 原文不可覆盖；主页资料更新与完整历史快照应原子写入。

## 6. 延迟外键

本文对可在单一事务中暂时出现未满足引用的外键声明 `DEFERRABLE INITIALLY DEFERRED`。在事务提交时，所有引用必须有效；延迟检查不会让无效引用变为有效，也不会省略外键启用步骤。

- `branches(parent_branch_id, conversation_id)` 延迟自引用复合外键，保证子支父支属于同一会话；`fork_message_id` 外键也延迟，以容许分支和其锚点在同一原子变更中写入。锚点可见祖先历史不由该 FK 保证。
- `backup_jobs.source_backup_record_id` 与 `backup_records.backup_job_id` 形成两个表定义上的相互引用，均延迟并允许先创建表结构再在事务提交时检查行引用。业务语义仍分别是恢复来源和生成任务，不表示同一备份任务需要引用自身产物。
- 其他延迟外键便于业务事务按自身插入顺序写入；所有父子行须在事务提交前存在。

数据库连接配置须在事务外启用外键并验证状态（`PRAGMA foreign_keys = ON` 后读取 `PRAGMA foreign_keys`）。用户报告已通过延迟外键与复杂外键相关 Android 测试；仍需在实际 Expo 连接生命周期中确认外键启用对每个新连接生效，并以完整本设计的 Migration / 数据顺序验证。

## 7. 初始 Migration 与初始化事务方案

### 7.1 Migration 版本管理

建议以 SQLite 内置 `PRAGMA user_version` 记录已成功应用的整数 Schema 版本，不额外增加一张不在 MVP 清单中的 Migration 表。

1. 新数据库 `user_version = 0`；版本 1 建立本文 29 张表、全部索引和约束。
2. 每个后续 Migration 使用递增版本号，只执行从当前版本到目标版本之间的变更；版本只能在该 Migration 全部成功后写入。
3. 一个 Migration 的 DDL、必要数据转换和版本更新放进同一数据库事务。任一步失败则回滚该 Migration；错误必须向启动层显式报告，不吞掉错误、不静默重建或删除数据库。
4. 启动时读取版本：版本低于当前版本则顺序升级；版本高于 App 支持版本时停止写入并报告不兼容，不降级或重置用户数据。
5. 不以 `CREATE TABLE IF NOT EXISTS` 代替版本管理，避免既有结构不一致时被静默当成成功。
6. `PRAGMA user_version` 在目标 Expo SQLite 连接、事务及失败回滚中的具体行为需纳入实施验证；用户报告的事务回滚测试不自动证明该 PRAGMA 与所有 DDL 同事务回滚。

### 7.2 初始版本与 UserProfile 初始化

版本 1 Migration 在单个事务中创建第 4 节全部表和第 5.1 节所有索引，全部成功后才标记版本 1。应用首次资料设置时，取得明确的昵称后，在事务中检查 `user_profiles`：

- 若不存在记录，生成 UUID v4 并插入 `singleton_key = 1`、昵称和可选签名。
- 若已有一条记录，保留原值，不重复插入、不覆盖用户资料。
- 不以空字符串或虚构默认值伪造昵称；若尚无可用昵称，先由产品流程提供有效值再完成 UserProfile 初始化。
- `UNIQUE` + `CHECK` 保证至多一行且 singleton key 固定为 1；启动初始化负责至少一行。若发现多行 / 非法数据或不一致，应明确报错，不做静默修复。

Profile 初始化事务失败时不留下半条 Profile 记录，可在修复输入或错误后重试。Schema Migration 本身失败时其 DDL、索引和版本号须整体回滚。若两阶段之间进程退出，已完成的 Schema Migration 可保留，下一次启动再幂等执行缺失的 Profile 初始化；“幂等”指按版本和单例记录检查，不代表忽略约束错误。

### 7.3 新角色的单一初始化事务

先确认有效 App 默认模型或取得用户明确选择；在事务外准备需要的 UUID v4 与 UTC 时间值，然后在同一写事务内按依赖顺序插入：

1. `characters`
2. `contacts`（`character_id` 指向刚插入的角色；不在 Character 存 `contact_id`）
3. `character_profiles`
4. `character_profile_histories` 初始完整快照 v1（`version_number = 1`）
5. `conversations`
6. 唯一根 `branches`（`parent_branch_id`、`fork_message_id` 均为 `NULL`）
7. `worldbooks`、`character_diaries`
8. `model_configs`（使用有效默认模型的非秘密 `provider_code` 与 `model_id`）

只在事务全部成功后提交。任何插入、约束或提交失败均回滚该角色的全部记录并将错误显式返回；不能留下半初始化角色。唯一约束可拦截重复的一对一子记录，根支部分唯一索引可拦截重复根 Branch。不可将 `INSERT OR IGNORE` 用作成功兜底。

### 7.4 外键、重复初始化与失败处理

- 每个打开的 SQLite 连接启用并核实外键；连接未启用外键时不开始写入。
- Migration 仅按 `user_version` 决定是否执行；角色初始化用新 UUID 和数据库唯一约束拒绝重复创建；Profile 初始化通过单例检查和唯一键保护。
- Migration / 初始化异常应保留原始错误上下文供调用方处理。若事务已开始，显式回滚；若事务 API 自行回滚，也需确认后再报告失败，不能伪装成初始化成功。
- 不删除数据库文件、不执行 destructive reset、不自动清空既有记录来恢复失败。
- 备份恢复事务和数据暂存 / 冲突处理不属于本次 Migration 设计范围；完整备份包中选择性恢复的依赖闭包仍须在备份实现前设计。

## 8. Pending 字段与待确认事项

### 8.1 不进入本版 DDL 的 Pending 字段

| 实体 / 字段 | 本版处理 |
|---|---|
| `Memory.importance` | 整列不创建。类型、可空性、是否必填、值域、默认值、评分来源均未决定。 |
| `File.lifecycle_status`、`File.deleted_at`、`File.purged_at` | 不创建。业务要求文件回收站 / 恢复 / 永久删除和历史占位，但具体持久化状态仍 Pending。 |
| `SharedExperience.started_at`、`SharedExperience.ended_at` | 不创建，不从创建时间推导活动起止时间。 |
| `BackupJob.conflict_resolution_json` | 不创建；冲突交互及其存储结构待确认。 |
| `BackupPolicy.schedule_data` | 不创建；不擅自增加复杂调度结构。 |
| `ModelConfig.external_service_connection_id`、`model_parameters_json`、`response_policy_json` | 不创建；按最新 Schema 只含角色、服务商代码、模型 ID 与时间字段。 |
| `CharacterProfileHistory.change_source`、`restored_from_history_id` | 不创建；不保存未确认的来源信息。 |
| `DiaryEntry.message_id`、`shared_experience_id`、`generation_source` | 不创建；仅保留现有 MVP 的可选 `branch_id`。 |
| `AndroidPermissionState`、`AppSetting`、`MemoryRevision`、`MemorySyncTask`、`DiaryEntrySharedExperience` | 不属于本次 29 张 MVP 表。 |
| 日志目标关联、权限快照 / 逐次确认字段及外部引擎专属结构 | 不创建；均非当前定稿字段。 |

### 8.2 DDL 中仍属候选、需审核的约束 / 值域

- `backup_records.backup_job_id UNIQUE`、三张互动关联表的复合 UNIQUE、能力代码唯一性及角色能力组合唯一性，源于 Schema 的候选约束；本文作为建议实现写入 DDL，需人工批准后才算定稿。
- Worldbook `category` / `rule_strength`、File `file_category` / `storage_type`、SharedExperience `activity_type`、创建主体、备份任务状态 / trigger、能力代码和日志状态等候选枚举未写成 CHECK。候选枚举不等于已批准全集。
- `BackupPolicy` 是否全局单例、`retention_count` 的正数 / 范围约束、File 大小非负约束、载荷 / 状态的其他跨字段条件仍待明确；本文未加入这些约束。
- 外部服务连接与备份 / 模型配置的权威来源和备份范围、备份模块命名及依赖闭包、冲突解决、JSON 格式版本均未由 DDL 代替决定。
- UTC ISO 8601 的值格式、UUID v4 的生成与验证、日记本地日期格式、JSON 内容正确性不由当前 SQL CHECK 完整保证。

### 8.3 仍需实现或验证

- 本文完整 29 表与索引的建表顺序、前向外键、延迟约束组合及回滚行为尚未由本次执行验证；用户报告的六项测试只按其明确范围记录。
- Expo SQLite 每个新连接的外键开关、`PRAGMA user_version` 与 DDL 同事务行为需实测。
- File 状态 Pending 意味着仅凭当前列无法标记文件二进制已永久清理；后续必须先确认不违背历史附件占位规则的方案，再通过单独审阅和 Migration 加入字段或关联结构。
- 角色初始化事务内外键约束提交、唯一根索引、复合 Branch 外键以及备份循环表定义应使用完整候选 DDL 做集成验证；不应推断测试覆盖到文档未实际测试的路径。

## 9. 规则冲突检查

- **Character / Contact：**采用用户本次明确要求的单向 `contacts.character_id UNIQUE NOT NULL REFERENCES characters(id)`，不在 `characters` 增加 `contact_id`。这是对辅助身份文档中早期双向关系字段的明确取舍；最新 Schema 已记录该方向。
- **Conversation / Branch：**每角色一份 Conversation；部分唯一索引限制每个会话至多一条根 Branch，角色初始化事务创建唯一根支以满足至少一条。
- **分支锚点：**锚点允许位于父支可见祖先历史，不设置要求 `fork_message_id` 直接属于 `parent_branch_id` 的复合外键；递归可见性和无环由应用事务校验。
- **删除、记忆和体验：**DiaryNote 物理删除；File 永久删除二进制后保留历史附件占位；`importance` Pending；SharedExperience 起止字段排除；不把外部记忆引擎数据结构纳入核心数据库。
- **备份：**遵循最新 Schema 的 `source_backup_record_id` / `backup_job_id` 字段方向；MVP 只生成完整包，部分模块选择仅用于恢复。
- 未发现需要修改权威业务文档才能完成本版 DDL 的新增冲突。File 永久删除后的具体 tombstone / 状态实现仍是 Schema 已标记的 Pending，不在本文擅自补齐。
