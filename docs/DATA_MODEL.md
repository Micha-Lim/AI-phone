# AI-phone 全局数据模型（Global Data Model）

## 1. 文档目标与范围

本文将五组已完成的业务数据设计整合为后续 SQLite Schema、Migration 和数据访问实现的主要业务依据。它统一呈现实体目录、跨组关系、已确认规则、阶段状态与尚待处理的问题；不表示数据库、后端或功能已经实现。

本文件按以下五组原始设计整理。各组详细设计作为历史过程追溯和字段细节参考保留在本文第 10 节：

1. [第一组：基础身份数据](./DATA_MODEL_GROUP_01_IDENTITY.md)
2. [第二组：聊天数据](./DATA_MODEL_GROUP_02_CHAT.md)
3. [第三组：角色内容数据](./DATA_MODEL_GROUP_03_CHARACTER_CONTENT.md)
4. [第四组：互动数据](./DATA_MODEL_GROUP_04_INTERACTION.md)
5. [第五组：系统管理与设备能力数据](./DATA_MODEL_GROUP_05_SYSTEM.md)

**规则优先级：**本文第 1—9 节是整合后的现行全局规则，具有最高优先级；第 10 节及其中保留的五组原始设计内容仅用于追溯历史设计过程和参考细节。若第 10 节或原始分组文档与第 1—9 节冲突，以第 1—9 节为准；若第 1—9 节内部存在冲突，或未覆盖某事项，才将该事项列入待确认问题。此优先级说明不删除五组原始文档内容。

本文件不创建 SQL、SQLite 数据库、Migration、Repository、Service、API 或 App 功能。

## 2. 全局命名规范、数据类型与阶段

### 2.1 命名和类型约定

- 数据库表名和字段名统一使用 `snake_case`；文档实体名使用 PascalCase。
- 每张表主键统一命名为 `id`，外键统一使用被关联实体名称加 `_id`。
- 涉及角色统一使用 `character_id`；涉及联系人使用 `contact_id`；其他外键明确对应实体，例如 `conversation_id`、`branch_id`、`message_id`、`file_id`。
- 创建、更新时间使用 `created_at`、`updated_at`，只在确有业务用途时添加。
- 所有数据库主键均使用 UUID v4，并在 SQLite 中以 `TEXT` 保存。所有数据库时间戳统一使用 UTC 的 ISO 8601 `TEXT`；UI 展示时转换为设备本地时间。日记 `entry_date` 保存日记所属的本地日期，与 UTC 的 `created_at` 分开。
- 各组的表名为建议的复数 snake_case；本文件实体目录中的表名映射仍是候选，不是正式 Schema。
- JSON 文本候选字段中的键也使用 `snake_case`。除文中明确列为已确认的业务 / 约束要求外，SQLite 类型、唯一性、空值与检查约束均是候选设计，目标 Expo SQLite 环境尚未整体验证。`UserProfile.singleton_key` 固定值、唯一约束和固定值检查约束是已确认要求，具体环境兼容性仍须验证。

### 2.2 阶段标记

- **MVP 必需**：第一版实现相应已确认能力时所需的数据字段 / 关系。并不代表功能已实现或所有第五组模块均必须在第一版启用。
- **未来扩展**：已规划的后续能力，不意味着第一版 SQLite 必须建表或加字段。
- **待确认**：业务范围、字段含义、技术方案或阶段尚未确定；确认前不能视为 MVP 正式要求。
- 第四组的 **待外部项目验证** 字段继续保留其原意：需先验证外部记忆引擎能力及业务责任归属，不能自动视为 MVP 或已确认实现。
- 若实体表中多个字段阶段不同，按逐字段标记执行；不要用实体“在范围内”推导其所有字段属于 MVP。

## 3. 全局数据架构概览

五组分别管理不同业务真源：

| 组别 | 范围 | 数据职责 |
|---|---|---|
| 01 基础身份 | UserProfile、Contact、Character、CharacterProfile、CharacterProfileHistory | 用户主页、角色身份、联系人关系及角色主页历史 |
| 02 聊天 | Conversation、Branch、Message、MessageAttachment | 每角色唯一聊天会话、树状分支、共享历史消息及消息附件关联 |
| 03 角色内容 | Worldbook、WorldbookEntry、CharacterDiary、DiaryEntry、DiaryNote | 用户管理的角色设定，以及角色日记原文和独立备注 |
| 04 互动 | Memory、SharedExperience 及来源关联 | 角色记忆、共同体验和聊天来源关联；保留分支边界 |
| 05 系统管理与设备能力 | Files、模型配置、应用设置、备份、权限、日志、外部连接 | 文件本体管理、系统配置、设备授权 / 操作及备份管理 |

页面 / Mock Data 不是正式数据源。分组设计中的候选字段和约束不是已实现数据库；完整结构须在业务决策和 SQLite 兼容性审查后再定稿。

## 4. 全局实体目录

下表共汇总 **34 个实体 / 候选实体**。其中第四组的 `MemoryRevision`、`MemorySyncTask` 是外部引擎验证后的候选，不是已确认 MVP 实体；第五组 `AndroidPermissionState` 是未来缓存实体候选。`DiaryEntrySharedExperience` 是已确定关系基数的未来扩展关联实体，不进入 MVP。其他实体仍需按各自阶段标记确定是否进入 MVP。表名仅为候选映射。

| 组别 | 实体 | 建议表名 | 主要归属键 / 关系 | 阶段提示 |
|---|---|---|---|---|
| 01 | `UserProfile` | `user_profiles` | UUID `id` + 固定为 `1` 的唯一 `singleton_key`；全局唯一一份，无 `User` 实体 | 昵称、签名为 MVP；头像 / 壁纸 / 照片 MVP 仅展示内置或 Mock 图片 |
| 01 | `Contact` | `contacts` | `character_id` 非空外键并具有 UNIQUE 约束；业务上与 Character 一对一 | `display_name_override` 为唯一联系人覆盖资料 |
| 01 | `Character` | `characters` | `id` 为主键；`deleted_at` 为角色级回收站标记；其他组统一引用 `character_id` | `name` 为基础身份；背景、性格、说话风格为未来扩展 |
| 01 | `CharacterProfile` | `character_profiles` | `character_id` 唯一 | 昵称、签名等持久资料；头像 / 壁纸 / 照片为 MVP 展示概念，文件关联未来扩展 |
| 01 | `CharacterProfileHistory` | `character_profile_histories` | `character_profile_id` | 每次资料变化保存完整快照；恢复旧版创建新版本 |
| 02 | `Conversation` | `conversations` | `character_id` 唯一；每角色业务上恰有一个 | 会话不保存可推导标题、摘要或当前分支 |
| 02 | `Branch` | `branches` | `conversation_id`、递归 `parent_branch_id`、`fork_message_id` | 树状分支与历史共享为核心 MVP 规则 |
| 02 | `Message` | `messages` | 创建 / 所属 `branch_id` | 每条消息只存一份；正文与分支继承分开 |
| 02 | `MessageAttachment` | `message_attachments` | `message_id`；图片 / 文件引用 `file_id` | `image`、`file`、`link` 三类关联均为 MVP；图片和普通文件本体由 Files 管理 |
| 03 | `Worldbook` | `worldbooks` | 每个 `character_id` 一本文档容器 | 角色世界书由用户管理 |
| 03 | `WorldbookEntry` | `worldbook_entries` | `worldbook_id` | 设定条目、分类、规则强度、启停和 MVP 回收站 |
| 03 | `CharacterDiary` | `character_diaries` | 每个 `character_id` 一本日记本 | 角色日记容器 |
| 03 | `DiaryEntry` | `diary_entries` | `character_diary_id`；可选 `branch_id` | 不可变日记原文；消息 / 体验关联未来扩展 |
| 03 | `DiaryNote` | `diary_notes` | `diary_entry_id` | 用户或角色独立备注，不是评论树 |
| 03 | `DiaryEntrySharedExperience` | `diary_entry_shared_experiences` | `diary_entry_id`、`shared_experience_id` | 日记与共同体验多对多关联，未来扩展 |
| 04 | `Memory` | `memories` | `character_id`、MVP `branch_id` | AI-phone 本地业务真源；外部引擎不可替代 |
| 04 | `SharedExperience` | `shared_experiences` | `character_id`、MVP `branch_id` | 活动概要，不是聊天、日记或记忆正文副本 |
| 04 | `SharedExperienceMessage` | `shared_experience_messages` | `shared_experience_id`、`message_id` | 体验与聊天来源多对多 |
| 04 | `MemoryMessage` | `memory_messages` | `memory_id`、`message_id` | 记忆与消息来源多对多 |
| 04 | `MemorySharedExperience` | `memory_shared_experiences` | `memory_id`、`shared_experience_id` | 记忆与体验来源多对多 |
| 04 | `MemoryRevision` | `memory_revisions` | `memory_id` | 待外部项目验证；不属于已确认 MVP |
| 04 | `MemorySyncTask` | `memory_sync_tasks` | 可选 `memory_id` | 同步队列候选；是否需要及由哪组管理待确认 |
| 05 | `File` | `files` | 通过业务引用复用同一文件；图片 / 文件消息附件引用文件本体 | 基础 Files 能力为 MVP；文件本体纳入备份已确认 |
| 05 | `ModelConfig` | `model_configs` | 第一版每个 `character_id` 恰有一份当前配置；新角色由有效 App 默认模型初始化；可选外部连接 | 当前角色模型配置；非秘密当前配置纳入备份；禁止秘密字段 |
| 05 | `AppSetting` | `app_settings` | 全局 `setting_key` 候选唯一 | 第一版不需完整配置表，不纳入第一版备份 |
| 05 | `BackupPolicy` | `backup_policies` | 应用级策略；可选自有服务器连接 | 频率、保留数、目的地 |
| 05 | `BackupJob` | `backup_jobs` | 恢复时关联 `backup_record_id` | 一次备份 / 恢复任务及范围、状态 |
| 05 | `BackupRecord` | `backup_records` | `backup_job_id`、备份包 `file_id` | 已完成备份快照；完整备份与部分模块恢复已确认 |
| 05 | `AppCapabilitySetting` | `app_capability_settings` | 受控 `capability_code` | App 全局能力开关 |
| 05 | `CharacterCapabilityGrant` | `character_capability_grants` | `character_id` + 能力代码 | 角色当前授权 |
| 05 | `AndroidPermissionState` | `android_permission_states` | Android 权限键 / 能力代码 | 仅未来状态缓存候选；执行时以系统实时检查为准 |
| 05 | `DeviceActionLog` | `device_action_logs` | 可选 `character_id` | 设备操作授权和执行结果审计 |
| 05 | `SystemOperationLog` | `system_operation_logs` | 重要管理操作 | 不记录普通 UI 点击 |
| 05 | `ExternalServiceConnection` | `external_service_connections` | 可被 ModelConfig / BackupPolicy 候选关联 | 非秘密连接资料；不持有密钥 |

`DeviceCapability` 目录、风险等级不是必须独立建表的实体；第五组建议以受控能力代码供权限、授权、日志引用。

## 5. 全局关系与已确认规则

### 5.1 主身份和角色模块关系

- 第一版只有一份全局 `UserProfile`，由所有角色共享；不创建 `User` 实体，不为每个角色重复创建用户主页，也不保存用户主页历史。
- 一个 `Character` 必须对应一个 `Contact`，一个 `Contact` 必须对应一个 `Character`。角色创建时必须在同一事务中创建 Character 和 Contact，并与 `CharacterProfile` 在同一创建流程中保持一致。
- 联系人显示名优先使用有效 `Contact.display_name_override`；无备注时读取 `CharacterProfile.nickname`。联系人不独立保存角色头像、签名、壁纸或照片。
- `Character.name` 是角色基础身份名字；`CharacterProfile.nickname` 是主页展示昵称，二者分开保存。
- 每个 `Character` 业务上恰有一个 `Conversation`，且该会话恰有一条根 `Branch`；另有一本 `Worldbook`、一本 `CharacterDiary` 和一份当前 `ModelConfig`。这些均是独立实体，不应合并到角色或主页记录。
- 新角色须初始化唯一 `Conversation` 和该会话唯一根 `Branch`；根支的 `parent_branch_id` 与 `fork_message_id` 均为 `NULL`。该流程还创建 `Contact`、`CharacterProfile` 及初始 v1 历史快照、`Worldbook`、`CharacterDiary`，并使用有效 App 默认模型创建独立 `ModelConfig`。任一步失败都不得留下不完整创建结果；若不存在有效默认模型，先提示用户完成配置或选择可用模型，不创建虚假的有效配置。
- `CharacterProfile` 与 `Character` 一对一。角色创建时立即生成完整主页历史快照 v1；后续每次资料变化保存完整快照。恢复旧版本产生新版本，不覆盖或删除原历史；不记录修改来源或恢复来源 ID。
- `contacts.character_id` 是指向 `characters.id` 的非空外键并具有 UNIQUE 约束，保证每个 Contact 属于一个有效 Character，且每个 Character 至多关联一个 Contact；该约束不保证每个 Character 至少有一个 Contact。业务要求的 Contact 存在性由角色初始化流程在同一事务中创建 Character 和 Contact 保证。Conversation / Worldbook / CharacterDiary 唯一外键只约束“至多一个”，各自至少一条仍需创建流程和数据库实现共同验证。

### 5.2 Conversation、Branch、Message 与互动数据

- 每个 Character 业务上恰有一个 Conversation；每个 Conversation 必须且只有一条根 Branch，根支的 `parent_branch_id` 和 `fork_message_id` 均为 `NULL`，并可继续创建无限层级树状子支。
- `Branch.parent_branch_id` 和 `fork_message_id` 描述父支与分叉锚点；`Message.branch_id` 表示消息创建 / 所属支，不表示消息仅在该支可见。
- 分支共享继承历史消息，不复制消息行。用户从用户 / 角色历史消息编辑并创建新支时，新支存修改后的起点消息，原消息及原支后续不变；新支只继承分叉起点之前的历史。
- **全局消息状态与重试规则：**状态是后端数据，不是 UI 显示状态。用户消息状态为 `sending`、`sent`、`failed`；角色消息状态为 `generating`、`completed`、`failed`；系统消息状态为 `completed`。重试更新同一条逻辑 `Message`，不创建重复的逻辑消息：用户消息失败后按 `failed → sending → sent` 或 `failed` 重试；角色消息失败后按 `failed → generating → completed` 或 `failed` 重试。重试保留原 `id` 和首次 `created_at`，更新 `updated_at`；失败状态不得当作成功状态。不预设独立 Attempt 实体或重试次数字段。失败详情、重试次数是否持久化、哪些错误允许重试、并发控制及后端确认 `sent` / `completed` 的具体时机仍待技术确认。
- MVP 记忆管理以当前聊天分支为范围；从功能中心创建 `Memory` 或 `SharedExperience` 且没有当前 Branch 时，用户选择一个已有分支作为归属。
- **MVP：**每条 `Memory` 归属于一个 `Branch`，只管理和读取当前分支的记忆；不自动继承祖先分支记忆，也不在兄弟分支间自动共享分叉后产生的记忆，不实现跨分支合并、同步或继承。**未来方向：**允许共享来源于分叉前共享历史的祖先记忆，分叉后产生的记忆继续隔离；不复制 Memory。可见范围及来源判定方式仍待设计。
- `DiaryEntry.branch_id` 仅标记可选来源；日记列表跨分支共享，不以 Branch 限制可见性。

### 5.3 角色内容、记忆、体验和附件边界

- `Worldbook` 是用户管理的角色设定 / 规则；`CharacterDiary` / `DiaryEntry` 是角色写下的日记原文；`Memory` 是后续互动的长期信息；`SharedExperience` 是共同活动摘要；`Message` 是原始聊天记录。它们相互独立，不因主题相似而复制 / 合并正文。
- `DiaryEntry` 原文不可修改；用户或角色可编辑、删除自己的独立 `DiaryNote`，编辑时更新 `updated_at`。MVP 世界书删除条目进入可恢复回收站；恢复后默认停用，须用户手动启用。
- `DiaryEntry` 与 `SharedExperience` 未来通过明确的关联实体形成多对多关系；不使用单个 `shared_experience_id` 表达多对多。
- `MessageAttachment` 的图片、普通文件和外部链接关联类型均属 MVP；图片 / 普通文件通过 `file_id` 关联 Files 本体，`link_url` 留在附件关联中，外链不是 File。文件本体不塞进 Message。
- Files 第一版提供基础文件本体管理、复用引用、引用位置查询、回收站 / 恢复 / 永久删除及备份。文件进入回收站时保留原业务引用但暂不可用；恢复后原来仍存在的引用自动重新有效。永久删除前必须检查并处理全部引用；仍有有效引用时不得直接删除文件本体。

### 5.4 设备和服务边界

- 设备操作链路固定为角色 AI → FastAPI 权限校验 / 调度 → Android App → Android 系统 / 相关应用；设备实操只能由 App 执行。模型不得绕过后端，后端也不能直接假设可操作手机。
- App 全局能力开关、角色授权、Android 系统权限和按风险要求的逐次确认是不同授权层；任一必要层不满足即拒绝。Android 权限每次操作需以系统当前状态检查，撤销后同步并阻止相关能力。屏幕共享初期只允许查看，不允许远程控制手机。
- `Character.deleted_at` 是唯一的角色级统一删除标记。删除角色时只设置该标记，不要求每个业务子表增加角色删除标记；读取子实体时必须确认所属角色未删除。恢复时只清除角色级标记，不清除子实体此前独立产生的删除状态。`UserProfile` 不随角色删除；设备权限立即撤销，恢复时不自动恢复；文件仍被其他角色或业务数据引用时不得随单个角色删除文件本体。
- 第一版每个角色只有一份当前 `ModelConfig`。新角色使用创建时有效的 App 默认模型初始化一条独立配置；默认模型更改只影响之后新建的角色。切换只影响该角色所有分支之后新生成的内容，历史消息不变，且不保存模型配置历史；秘密凭据不进入配置实体。
- 外部记忆引擎和模型服务均通过后端管理；Ombre Brain 尚未选定。外部服务失败只暂停依赖功能，不能让普通聊天失败，也不能将检索故障误报为“无记忆”。

## 6. 全局 ER 关系概览

此图为逻辑关系摘要。`o|` 表示可选 / 至多一条，不隐含“必须存在”；跨表完整性、能力代码逻辑关联和候选外键仍须看正文与数据库验证。图未将每个候选字段重复画出。

```mermaid
erDiagram
    USER_PROFILE {
        TEXT id PK
        INTEGER singleton_key UK
        TEXT nickname
        TEXT signature
    }
    CHARACTER {
        TEXT id PK
        TEXT deleted_at
    }
    CHARACTER ||--|| CONTACT : "业务上一对一；初始化事务保证存在"
    CHARACTER ||--|| CHARACTER_PROFILE : "当前主页"
    CHARACTER_PROFILE ||--o{ CHARACTER_PROFILE_HISTORY : "完整快照"
    CHARACTER ||--|| CONVERSATION : "业务上恰有一个"
    CHARACTER ||--|| MODEL_CONFIG : "第一版当前配置"
    CONVERSATION ||--|{ BRANCH : "恰有一条根支及树状子支"
    BRANCH o|--o{ BRANCH : "parent_branch_id"
    BRANCH ||--o{ MESSAGE : "消息创建归属"
    MESSAGE ||--o{ MESSAGE_ATTACHMENT : "附件关联"
    FILE o|--o{ MESSAGE_ATTACHMENT : "image / file file_id"
    CHARACTER ||--o| WORLDBOOK : "业务上恰有一本"
    WORLDBOOK ||--o{ WORLDBOOK_ENTRY : "条目"
    CHARACTER ||--o| CHARACTER_DIARY : "业务上恰有一本"
    CHARACTER_DIARY ||--o{ DIARY_ENTRY : "日记"
    DIARY_ENTRY ||--o{ DIARY_NOTE : "独立备注"
    DIARY_ENTRY ||--o{ DIARY_ENTRY_SHARED_EXPERIENCE : "未来多对多"
    SHARED_EXPERIENCE ||--o{ DIARY_ENTRY_SHARED_EXPERIENCE : "未来多对多"
    BRANCH o|--o{ DIARY_ENTRY : "可选来源"
    CHARACTER ||--o{ MEMORY : "角色记忆"
    BRANCH ||--o{ MEMORY : "MVP 分支归属"
    CHARACTER ||--o{ SHARED_EXPERIENCE : "共同体验"
    BRANCH ||--o{ SHARED_EXPERIENCE : "MVP 分支归属"
    MEMORY ||--o{ MEMORY_MESSAGE : "消息来源"
    MESSAGE ||--o{ MEMORY_MESSAGE : "被记忆引用"
    MEMORY ||--o{ MEMORY_SHARED_EXPERIENCE : "体验来源"
    SHARED_EXPERIENCE ||--o{ MEMORY_SHARED_EXPERIENCE : "被记忆引用"
    SHARED_EXPERIENCE ||--o{ SHARED_EXPERIENCE_MESSAGE : "相关消息"
    MESSAGE ||--o{ SHARED_EXPERIENCE_MESSAGE : "被体验引用"
    EXTERNAL_SERVICE_CONNECTION o|--o{ MODEL_CONFIG : "可选非秘密连接"
    EXTERNAL_SERVICE_CONNECTION o|--o{ BACKUP_POLICY : "可选用户服务器"
    BACKUP_JOB ||--o| BACKUP_RECORD : "生成备份"
    BACKUP_RECORD o|--o{ BACKUP_JOB : "恢复来源"
    FILE ||--o{ BACKUP_RECORD : "备份包文件"
    CHARACTER ||--o{ CHARACTER_CAPABILITY_GRANT : "角色授权"
    CHARACTER o|--o{ DEVICE_ACTION_LOG : "设备操作主体"
    APP_CAPABILITY_SETTING ||--o{ CHARACTER_CAPABILITY_GRANT : "能力代码逻辑关联"
    APP_CAPABILITY_SETTING ||--o{ ANDROID_PERMISSION_STATE : "能力代码逻辑关联"
    MEMORY ||--o{ MEMORY_REVISION : "候选历史"
    MEMORY ||--o{ MEMORY_SYNC_TASK : "候选同步"
```

说明：

- `UserProfile.singleton_key` 必须固定为 `1` 并具有唯一约束及固定值检查约束，保证数据库中至多一条记录；App 初始化保证至少一条。
- `Character` 与 `Contact` 的强制一对一是已确认业务约束。数据库通过 `contacts.character_id` 的非空外键与 UNIQUE 约束保证 Contact 属于有效 Character 且每个 Character 至多关联一个 Contact；数据库约束本身不保证每个 Character 必有 Contact，该存在性由角色初始化事务保证。
- 第一版只有一个全局 `UserProfile`，由所有角色共享；不需要 `User` 实体。
- `Character`、`Conversation`、`Worldbook`、`CharacterDiary`、`ModelConfig` 的“恰有一个”属于业务规则；一般唯一外键只能防止多个，不保证至少一个。
- 图片 / 普通文件类型的 `MessageAttachment.file_id` 关联第一版 `File` 本体；链接通过 `link_url`，不关联 File。主页图片文件关联仍属未来扩展。
- `DiaryEntry` 与 `SharedExperience` 通过未来扩展关联实体形成多对多；不是 MVP 关系。
- `MemoryRevision` 和 `MemorySyncTask` 不属于已确认 MVP；图中只是候选。
- `APP_CAPABILITY_SETTING` 与角色授权 / Android 状态通过 `capability_code` 逻辑匹配，未承诺为数据库 FK。

## 7. 删除、回收站、恢复和备份边界

### 7.1 已确认的删除 / 恢复规则

- `CharacterProfileHistory`：创建角色时立即生成完整主页快照 v1；每次资料变化保存完整快照，恢复旧版本新建版本，不覆盖或删除已有历史。不记录修改来源或恢复来源 ID。历史清理 / 导出期限待确认。
- `WorldbookEntry`：MVP 软删除进可恢复回收站；已删除或已停用条目均不得进入 AI 读取。恢复后默认停用，须用户手动重新启用；永久删除和回收站清理策略可另行确认。
- `File`：MVP 支持统一文件本体、引用位置查询、回收站 / 恢复 / 永久删除及备份。删除前展示引用位置；进入回收站时保留原业务记录中的 `file_id`，但引用暂不可用；恢复后原来仍存在的引用自动重新有效。永久删除前必须检查并处理所有引用，仍有有效引用时不得直接永久删除本体。清理期限仍待确认。
- `SharedExperience`：用户独立删除由其自身删除状态控制；角色删除由 `Character.deleted_at` 统一控制并使体验不可见。恢复角色只清除角色标记；体验自身此前独立删除的状态保持不变。AI-phone 数据库保存业务真源，外部引擎同步方式和永久清理期限待确认。
- `Memory` 与 `SharedExperience`：用户独立删除时进入可恢复回收站；删除角色时也进入可恢复状态，不得直接永久删除。MVP 记忆管理按当前分支；功能中心创建且无当前分支时，用户选择已有分支归属。
- `Character` 删除：采用角色级统一标记，只设置 `Character.deleted_at`，不要求所有业务子表增加角色删除标记。角色相关业务数据因所属角色进入回收站而不可见并保持可恢复；读取子实体必须同时检查角色级状态和子实体自身状态。恢复时只清除 `Character.deleted_at`，不得清除 `Memory`、`SharedExperience`、`WorldbookEntry` 等子实体此前独立产生的删除状态。全局 `UserProfile` 不随角色删除。设备权限立即撤销，恢复后不自动恢复，用户须重新授权。不能因删除角色而删除仍被其他角色 / 业务数据引用的文件本体。
- 没有直接 `character_id` 的子实体如何通过父级关系判断所属角色，查询路径和约束仍待技术设计验证；不在本文件预设实现方案。角色回收站、事务边界等实现细节仍需技术设计，不得将已确认的业务行为降为待确认。

### 7.2 已确认与待确认的备份范围

**第一版已确认纳入备份的范围：**

1. `UserProfile`、角色资料（`Character`、`CharacterProfile` 及必要身份 / 主页资料）。
2. `Contact`、聊天记录和聊天分支（含 `Conversation`、`Branch`、`Message`、`MessageAttachment` 相关数据）。
3. `Worldbook`、角色日记。
4. `Memory`、`SharedExperience`。

5. Files 统一管理的真实文件本体。
6. 非秘密的当前 `ModelConfig`。

第一版不建立完整 `AppSetting` 表，也不备份 AppSetting。设备权限 / 角色授权状态不备份、不恢复。其他系统设置及 `ExternalServiceConnection` 非秘密配置是否纳入备份仍待确认。

API Key、访问令牌、密码、Cookie、私钥和其他秘密凭据：**明确排除普通 SQLite 和备份**。

支持完整备份、部分模块恢复和用户选择数据冲突；恢复时须保持数据依赖和完整性。`BackupRecord` 记录实际包含范围。模块依赖闭包、事务、失败回滚及冲突交互细节仍待技术设计。备份目的地、自动备份等既有设定按第五组设计执行。

`BackupRecord.file_id` 表示备份包作为 File 管理的文件；真实文件本体纳入第一版完整备份已确认。备份数据不包含设备授权状态或秘密凭据。

## 8. 全局冲突与待确认问题

以下只保留真正尚未决定的业务细节或技术实现；本节不得重新把已确认规则标为待确认。

1. **Character 身份设定与 Worldbook 重叠**：第一组未来扩展的 `Character.background`、`personality`、`speaking_style` 与第三组 MVP Worldbook 内容的权威来源、分工及同步方式仍需确定。
2. **必须存在的关联实体约束**：`UserProfile` 第一版全局恰有一份；数据库以固定为 `1` 的唯一 `singleton_key` 和检查约束保证至多一条，App 初始化流程保证至少一条；两者共同实现恰有一份。每个 `Character` 必须有 Contact、Conversation、其唯一根 Branch、Worldbook、CharacterDiary、CharacterProfile 和 ModelConfig。`contacts.character_id` 的非空外键与 UNIQUE 约束保证 Contact 归属有效且每个 Character 至多一个 Contact；角色初始化事务保证新建 Character 同时具有 Contact。其他关联记录的完整性仍由创建流程和事务保证。
3. **Branch 与跨实体约束**：每个 Conversation 恰有一条根支、根支两个字段为空已确认；如何在 SQLite 中强制根支唯一并验证父子同 Conversation、fork 锚点可见路径、无环，以及 DiaryEntry / Memory / SharedExperience 来源属于同角色和有效分支，属于技术实现待验证。
4. **Memory 的分支上下文实现**：MVP 每条 Memory 只归属一个 `branch_id`，仅管理 / 读取当前分支，不自动继承祖先记忆，不在兄弟分支间自动共享分叉后记忆，也不实现跨分支合并、同步或继承。未来方向是共享来源于分叉前共享历史的祖先记忆、继续隔离分叉后记忆且不复制记录；可见范围、来源判定及实现细节仍待设计。
5. **记忆引擎生命周期同步**：Memory / SharedExperience 的业务真源是 AI-phone 数据库。外部引擎的回收站 / 历史 / 同步责任、引擎数据如何进入和退出可恢复状态、记忆修订及最终清理期限仍待确定。
6. **日记与体验的未来关联**：一篇 DiaryEntry 可关联多条 SharedExperience，一条 SharedExperience 可关联多篇 DiaryEntry 已确认是未来多对多；关联实体的具体迁移、删除策略和跨组约束待实现前确定。
7. **File 引用实现**：回收站期间保留原业务 `file_id` 关系但暂不可用，恢复后原来仍存在的引用自动重新有效；永久删除前必须检查并处理所有引用，有效引用未解除 / 处理时不得删除文件本体。永久删除后的历史附件如何展示、tombstone 和引用记录如何处理仍待确认。
8. **SharedExperience 时间**：`created_at` / `updated_at` 属于 MVP；准确的 `started_at` / `ended_at` 是否需持久化为第一版字段仍待确认。允许手动补录过去体验，不要求准确开始时间，不增加复杂状态字段。
9. **模型 / 外部连接配置**：每角色一份当前 ModelConfig、使用新建时有效的 App 默认模型初始化、默认修改只影响之后新角色、角色切换仅影响后续生成并适用于该角色所有分支、历史消息不变，均已确认。App 默认模型来源的存储方式、有效性 / 可用性判定、用户选择流程及其是否纳入备份，以及模型供应商接入、非秘密连接配置与 FastAPI 的配置同步 / 权威来源仍待技术方案确定；API Key 等秘密不得进入普通 SQLite、手机前端或 GitHub。
10. **备份恢复实现**：完整备份、部分模块恢复、冲突展示并由用户决定、保持数据依赖和完整性、备份 Files 与非秘密当前 ModelConfig 已确认；依赖闭包（包括 ModelConfig 对尚未确认纳入备份的外部连接配置的引用）、App 默认模型来源是否纳入备份、冲突具体交互、事务 staging / 回滚、幂等、备份包是否进入下一次备份及备份格式仍待验证。
11. **设备能力**：能力风险等级、Android 系统限制和逐次确认策略需经平台验证；屏幕共享初期只允许查看、不允许远程控制，任何未来控制能力须另行确认；后台浏览不得无限运行。
12. **DiaryEntry.entry_date**：所属本地日期与 UTC `created_at` 的区分已确认；跨时区旅行、日期手动补录和本地日期归属细节仍可在内容规则中明确。
13. **日志与文件技术细节**：日志脱敏、访问、保留和清理策略；文件路径、MIME、大小、哈希 / 去重及存储实现仍待验证。

## 9. 数据库实施前必须验证的技术问题

- 在目标 Expo SQLite / SQLite 版本验证外键启用、延迟复合外键、唯一 / 部分索引、事务提交和 Migration 兼容；验证 `contacts.character_id` 非空外键与 UNIQUE 约束，并确认角色初始化事务在同一事务中创建 Character 和 Contact。不要将“每个 Character 必有 Contact”归因于数据库约束本身。
- 验证 UUID v4 生成与 `TEXT` 保存、UTC ISO 8601 时间戳格式，以及 UI 转换为设备本地时间；验证日记本地 `entry_date` 不与 UTC `created_at` 混淆。
- 验证 `UserProfile.singleton_key` 固定为 `1` 的唯一约束 / 检查约束，以及 App 初始化保证至少一条记录；两者结合保证全局恰有一份。验证 Character 创建流程中 `Character`、`Contact`、`CharacterProfile`、初始 v1 历史快照、Conversation、唯一根 Branch、Worldbook、CharacterDiary 和从有效默认模型派生的 ModelConfig 一致创建 / 整体回滚的事务边界。
- 验证 Conversation / Branch 根支唯一、根支 `parent_branch_id` 与 `fork_message_id` 均为空、Branch 同会话父子关系、fork 锚点可见路径和无环校验；不能因校验复杂而复制共享历史消息。
- 验证 Message 已确认的 `sender_type` / `status` 值在数据库 / 数据访问层的约束表达、同一逻辑消息重试、失败状态处理、附件 payload 规则，以及 MessageAttachment 图片 / 文件类型对 `File.id` 的条件外键、链接 `link_url` 和删除行为。
- 验证角色与 Branch 的跨表范围约束、Memory / SharedExperience 来源路径和多层分支读取；外部记忆引擎结果要经 Adapter 校验角色及分支。
- 验证 CharacterProfile 当前资料与完整版本快照的一致事务、递增版本分配、并发恢复和图片文件未来引用快照策略。
- 验证 WorldbookEntry 软删除、DiaryEntry 不可变约束、用户 / 角色备注作者身份校验，以及各容器创建完整性。
- 验证 File 的本地存储标识、引用位置查询、回收站期间保留 `file_id` 但禁用使用、恢复后原有关系重新有效、共享引用保护、永久删除前引用处理及备份；验证角色回收站与文件回收站状态独立。永久删除后的历史附件展示语义仍待确认。不得将文件二进制塞入业务表。
- 验证所有角色子实体查询考虑 `Character.deleted_at`，包括通过父级关系判断角色归属的实体；不要求所有子表增加角色删除标记，也不因恢复角色而清除子实体独立删除状态。
- 验证完整备份与部分模块恢复的依赖闭包、备份数据格式、Files 本体及当前非秘密 ModelConfig 的纳入、冲突展示和用户决策、失败回滚 / 幂等，以及设备授权和秘密凭据排除。
- 验证权限检查顺序、FastAPI 与 Android 请求身份、Android 实际能力 / 系统权限实时检查、撤权及时性和失败状态回传；运行期系统权限缓存不得作为最终授权依据。
- 验证系统日志和设备日志的最小化、脱敏、访问控制、保留与清理策略。
- 验证后端模型 / 外部服务密钥的安全保存与访问边界；本次不选定具体部署或密钥管理技术。手机 SecureStore 不替代后端密钥管理。
- 验证数据库中 JSON 候选字段的格式版本、查询需求和数据校验；未确认的 JSON 字段不得因为方便而提前纳入 MVP。

## 10. 五组详细设计（字段与规则原文整合）

本节完整纳入五组设计文档的正文，确保各实体字段表、类型、空值规则、约束、默认值、字段阶段、流程、Mock 映射及来源 / 调研说明均可在本全局文档中查阅。组内章节编号保留原样；若组内内容对跨组问题提出待确认事项，应与第 8 节一并理解，不代表已解决。



---

### 原始分组设计：DATA_MODEL_GROUP_01_IDENTITY.md

# 数据结构第 01 组：基础身份数据（Basic Identity Data）

## 1. 设计目标与范围

本组定义五个基础身份实体：

- `UserProfile`：用户主页资料。
- `Contact`：联系人记录及用户设置的昵称备注。
- `Character`：AI 角色的基础身份。
- `CharacterProfile`：角色对外展示的主页资料。
- `CharacterProfileHistory`：角色主页资料的完整历史快照。

本设计依据项目 v1.1、v1.2 文档和当前 mobile 页面与 Mock Data，并纳入本组已确认的业务规则。文档中的表结构是设计方案，不是已实现的数据库。

不在本组设计或实现聊天、消息、文件存储、记忆、日记、世界书、同步、API、SQLite 建表脚本或迁移。用户主页和角色主页的头像、壁纸、照片是正式主页资料概念：MVP 保留展示位置，使用项目内置图片或现有 Mock 图片；不实现相册选择、上传、替换、删除等文件管理，不建立 Files 表或文件管理模块。

## 2. 命名规范（适用于整个项目）

1. 数据库表名和字段名统一使用 `snake_case`；本文件为便于阅读，实体名使用确认的 PascalCase，建议表名使用复数 snake_case，例如 `user_profiles`、`character_profiles`。
2. 每张表主键列统一名为 `id`，必须唯一。实体间通过各自稳定的 ID 建立关联。
3. 外键使用所引用实体名称加 `_id`，例如 `character_id`、`contact_id`、`character_profile_id`。后续模块涉及角色时统一使用 `character_id`；涉及联系人时统一使用 `contact_id`。
4. 创建时间使用 `created_at`，更新时间使用 `updated_at`。只在有业务用途的实体上添加，不机械地要求每张表都有两者。
5. 所有主键使用 UUID v4，在 SQLite 中以 `TEXT` 保存；数据库时间戳统一为 UTC ISO 8601 `TEXT`。UI 展示时转换为设备本地时间。
6. 同一种关系在后续模块中沿用一致的外键名称和关联对象，不以字段名称相同为目标而混淆实体。

## 3. 字段阶段标记

- **MVP 必需**：第一版 App 正常运行需要的字段。对明确标注为“仅展示、不持久化”的主页图片概念，该标记表示 MVP 保留展示能力，不表示创建数据库列；第一版 SQLite 仅加入有明确 SQLite 类型且标为 MVP 必需的持久化字段。
- **未来扩展**：为已规划的后续能力保留方向，不表示第一版建立该字段或关联表。
- **待确认**：现有文档和已确认规则不足以决定是否需要、具体类型或行为。不得按已定规则实施。

字段表区分持久化字段和展示概念。项目内置 / Mock 图片只用于 MVP 展示，不需要真实文件 ID；未来的文件 ID、关联结构和文件管理能力不进入 MVP 数据库。不得仅因 UI 有展示位置就把图片占位值当成正式数据库字段。

## 4. 已确认的业务规则

1. 统一使用 `Character`，不使用 `Persona`。`Character` 与 `CharacterProfile` 是不同实体。
2. `UserProfile` 保存用户主页昵称、头像、签名、壁纸和照片；不需要历史版本；当前不实现用户资料编辑。
3. `Contact` 与 `Character` 强制一对一：每个联系人恰有一个角色，每个角色恰有一个联系人。创建角色时自动创建联系人并加入联系人列表。
4. `Contact` 仅保存用户单独设置的显示名称备注 `display_name_override`，不保存头像、签名、壁纸、照片等角色资料覆盖值。
5. 联系人列表显示规则：`display_name_override` 有有效值时显示该值；没有备注时显示关联 `CharacterProfile.nickname`。联系人头像、签名、壁纸、照片等展示资料全部跟随 `CharacterProfile`。
6. 角色修改主页资料后，联系人列表与聊天页面读取更新后的资料；角色主页更新不得覆盖用户设置的 `display_name_override`。
7. `Character` 保存角色基础身份（基础名字、背景、性格、说话风格）；`CharacterProfile` 保存对外展示资料。`Character.name` 和 `CharacterProfile.nickname` 分开保存。
8. 角色未来可以自主修改主页资料，不需每次向用户申请授权。
9. 角色主页资料与 `Character` 一对一。主页资料每次发生变化都产生完整快照；恢复旧版本必须新建版本，不覆盖、删除已有版本。用户主页不保存历史版本。
10. 角色删除使用 `Character.deleted_at` 统一标记。删除时不要求所有业务子表增加角色删除标记；恢复角色只清除该标记，不清除子实体此前独立产生的删除状态。角色数据查询必须考虑所属角色是否已删除。

### 文档与确认规则的差异

- v1.2 字段建议曾使用 `Personas` / `persona_id`，且写有一个联系人可以关联一个或多个 Persona。本设计按已确认规则统一改用 `Character` / `character_id`，并采用强制一对一。
- v1.1 对联系人模块的描述包含角色名称、头像和基础资料；本设计按已确认规则将角色身份放在 `Character`，展示资料放在 `CharacterProfile`，联系人仅保存昵称备注和关系键。
- v1.2 将 SQLite、Repository / Service 和文件存储列为项目架构方向；这不表示它们已在当前页面代码中实现。

## 5. 字段设计

类型为建议的 SQLite 表示。除特别说明，主键及必要字段均为 `NOT NULL`。在 SQLite 中实际启用外键检查需由数据库连接配置确保；本组不创建数据库或 SQL 文件。

### 5.1 UserProfile（用户主页资料）

| 字段 | SQLite 类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 使用 UUID v4 的用户主页主键。当前没有 `User` 实体，故不设置 `user_id`。 |
| `singleton_key` | `INTEGER` | 否 | MVP 必需 | 固定值为 `1`；必须具有 `UNIQUE` 约束及固定值检查约束（候选表达为 `CHECK(singleton_key = 1)`），确保数据库中至多存在一条 UserProfile。 |
| `nickname` | `TEXT` | 否 | MVP 必需 | 用户主页昵称；不等同于账号名。本阶段资料不提供编辑功能。 |
| `signature` | `TEXT` | 是 | MVP 必需 | 用户主页个性签名；允许尚未填写。 |
| `created_at` | `TEXT` | 否 | 未来扩展 | 主页记录创建时间；对当前只读展示不是必需，后续审计或同步时再评估。 |
| `updated_at` | `TEXT` | 否 | 未来扩展 | 主页资料更新时间；当前不允许用户编辑，暂不要求。 |
| `avatar`（主页头像展示） | 内置图片 / Mock；无 SQLite 类型 | 不适用（仅展示） | MVP 必需 | 用户主页保留头像展示位置，MVP 使用项目内置图片或现有 Mock 图片；不持久化真实文件 ID。 |
| `wallpaper`（主页壁纸展示） | 内置图片 / Mock；无 SQLite 类型 | 不适用（仅展示） | MVP 必需 | 用户主页保留壁纸展示位置，MVP 使用项目内置图片或现有 Mock 图片；不持久化真实文件 ID。Mock 的标题、副标题、颜色不因此成为正式数据库字段。 |
| `photos`（照片墙展示） | 内置图片 / Mock 集合；无 SQLite 类型 | 不适用（仅展示） | MVP 必需 | 用户主页保留照片展示位置，MVP 使用项目内置图片或现有 Mock 图片；不持久化照片文件 ID 或照片关联记录。 |
| `avatar_file_id` | `TEXT` | 是 | 未来扩展 | 第二阶段统一文件管理后，关联真实头像文件；第一阶段不建立此字段。 |
| `wallpaper_file_id` | `TEXT` | 是 | 未来扩展 | 第二阶段统一文件管理后，关联真实壁纸文件；第一阶段不建立此字段。 |
| 照片文件关联 | 待设计 | — | 未来扩展 | 第二阶段照片墙逐步接入真实文件；关联结构和排序等届时设计，不在 MVP 建表。 |

第一版全局只有一条 `UserProfile`，由所有角色共享；不建立 `User` 实体或 `user_id`，也不创建每角色单独的用户主页。数据库 `UNIQUE` 与固定值检查约束保证至多一条；App 初始化流程保证至少创建一条。两者共同保证全局恰有一份用户主页，不新增业务 User 实体。

### 5.2 Contact（联系人）

| 字段 | SQLite 类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 联系人主键，供联系人记录自身及后续聊天模块通过 `contact_id` 引用。 |
| `character_id` | `TEXT` | 否 | MVP 必需 | 对应 `Character.id`；强制一对一关系的一侧外键，须唯一。 |
| `display_name_override` | `TEXT` | 是 | MVP 必需 | 用户设置的联系人显示名称备注。有效值优先显示；没有备注时显示 `CharacterProfile.nickname`。不保存角色头像或其他主页资料。 |
| `created_at` | `TEXT` | 否 | 未来扩展 | 联系人记录创建时间；不影响当前联系人列表与聊天页面的资料读取。 |
| `updated_at` | `TEXT` | 否 | 未来扩展 | 联系人昵称备注更新时间；后续审计或同步需要时再加入。 |

联系人名称不是独立副本：运行时按 `display_name_override` 优先、否则按主页昵称计算。备注仅允许用户设置；角色资料更新不修改此字段。

### 5.3 Character（角色基础身份）

| 字段 | SQLite 类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 角色主键；后续聊天、角色内容、互动等模块关联角色时统一引用 `character_id`。 |
| `contact_id` | `TEXT` | 否 | MVP 必需 | 对应唯一的 `Contact.id`。与 `Contact.character_id` 配合保证双向强制一对一；具体约束见第 6 节。 |
| `name` | `TEXT` | 否 | MVP 必需 | 角色基础身份名字。不是主页昵称，也不因主页改名而自动变化。 |
| `deleted_at` | `TEXT` | 是 | MVP 必需 | 角色级统一回收站标记；`NULL` 表示角色未删除，非空表示角色已删除。删除时设置，恢复时仅清除此角色标记，不更改子实体自身独立的删除状态。 |
| `background` | `TEXT` | 是 | 未来扩展 | 角色背景设定；由角色身份 / 角色设定业务使用，不是主页展示字段。 |
| `personality` | `TEXT` | 是 | 未来扩展 | 角色性格设定。 |
| `speaking_style` | `TEXT` | 是 | 未来扩展 | 角色说话风格设定。 |
| `created_at` | `TEXT` | 否 | 未来扩展 | 角色身份记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 未来扩展 | 角色身份设定更新时间；与主页资料更新时间分开。 |

`Character.id` 唯一。`contact_id` 必须唯一，保证多个角色不能指向同一联系人。

### 5.4 CharacterProfile（角色主页当前资料）

| 字段 | SQLite 类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 角色主页主键。历史记录引用此 ID。 |
| `character_id` | `TEXT` | 否 | MVP 必需 | 对应 `Character.id`，唯一且为外键，保证一个角色只有一份当前主页资料。 |
| `nickname` | `TEXT` | 否 | MVP 必需 | 角色对外展示的主页昵称；与 `Character.name` 分开保存。联系人没有备注时也从这里取昵称。 |
| `signature` | `TEXT` | 是 | MVP 必需 | 角色主页签名；允许未设置。 |
| `created_at` | `TEXT` | 否 | 未来扩展 | 主页记录创建时间；历史时间以历史表的 `created_at` 为准。 |
| `updated_at` | `TEXT` | 否 | 未来扩展 | 当前资料最近更新时间；角色资料更新时用于标记最新值。 |
| `avatar`（主页头像展示） | 内置图片 / Mock；无 SQLite 类型 | 不适用（仅展示） | MVP 必需 | 角色主页保留头像展示位置，MVP 使用项目内置图片或现有 Mock 图片；不持久化真实文件 ID。联系人页和聊天页面展示的角色头像也跟随此主页资料概念。 |
| `wallpaper`（主页壁纸展示） | 内置图片 / Mock；无 SQLite 类型 | 不适用（仅展示） | MVP 必需 | 角色主页保留壁纸展示位置，MVP 使用项目内置图片或现有 Mock 图片；不持久化真实文件 ID。 |
| `photos`（照片墙展示） | 内置图片 / Mock 集合；无 SQLite 类型 | 不适用（仅展示） | MVP 必需 | 角色主页保留照片展示位置，MVP 使用项目内置图片或现有 Mock 图片；不持久化照片文件 ID 或照片关联记录。 |
| `avatar_file_id` | `TEXT` | 是 | 未来扩展 | 第二阶段统一文件管理后，关联真实头像文件；第一阶段不建立此字段。 |
| `wallpaper_file_id` | `TEXT` | 是 | 未来扩展 | 第二阶段统一文件管理后，关联真实壁纸文件；第一阶段不建立此字段。 |
| 照片文件关联 | 待设计 | — | 未来扩展 | 第二阶段照片墙逐步接入真实文件；关联结构和排序等届时设计，不在 MVP 建表。 |

`CharacterProfile.character_id` 应有唯一约束并引用 `Character.id`。昵称是角色主页展示资料，不从 `Character.name` 自动覆盖。MVP 图片展示不要求文件 ID；第二阶段头像、壁纸和照片逐步通过统一文件管理关联。

### 5.5 CharacterProfileHistory（角色主页历史版本）

| 字段 | SQLite 类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 历史版本主键。 |
| `character_profile_id` | `TEXT` | 否 | MVP 必需 | 对应 `CharacterProfile.id` 的外键。 |
| `version_number` | `INTEGER` | 否 | MVP 必需 | 同一角色主页内递增的版本序号；与 `character_profile_id` 组合唯一。 |
| `snapshot_data` | `TEXT` | 否 | MVP 必需 | 完整资料快照，以 JSON 文本保存，包含第一版实际纳入 `CharacterProfile` 的全部正式持久化资料字段（MVP 为 `nickname`、`signature`）。不包含或依赖尚未持久化的 Mock 图片、Files 字段或文件 ID。JSON 内部键也使用 `snake_case`。 |
| `created_at` | `TEXT` | 否 | MVP 必需 | 此版本生成时间；历史记录不可变，不设 `updated_at`。 |
| `change_source` | `TEXT` | 是 | 未来扩展 | 非 MVP；当前不需要记录修改来源。如未来出现明确审计需求再另行确认。 |
| `restored_from_history_id` | `TEXT` | 是 | 未来扩展 | 非 MVP；当前不需要保存恢复来源 ID。恢复操作仍须创建新版本。 |

历史表唯一性约束建议为 `UNIQUE(character_profile_id, version_number)`。`snapshot_data` 为完整快照，不是只记录被修改的字段。第三阶段正式加入头像、壁纸和照片文件关联后，再扩展快照，使其完整保存版本发生时的图片引用。MVP 快照恢复只使用第一版实际持久化的资料，不依赖不存在的文件 ID。

## 6. 关系、一对一约束与创建流程

### 6.1 关系图

```mermaid
erDiagram
    CHARACTER ||--|| CONTACT : "强制一对一"
    CHARACTER ||--|| CHARACTER_PROFILE : "主页资料"
    CHARACTER_PROFILE ||--o{ CHARACTER_PROFILE_HISTORY : "完整版本"
    USER_PROFILE {
        TEXT id PK
        INTEGER singleton_key UK
        TEXT nickname
        TEXT signature
    }
    CHARACTER {
        TEXT id PK
        TEXT contact_id FK
        TEXT name
        TEXT deleted_at
    }
    CONTACT {
        TEXT id PK
        TEXT character_id FK
        TEXT display_name_override
    }
    CHARACTER_PROFILE {
        TEXT id PK
        TEXT character_id FK
        TEXT nickname
        TEXT signature
    }
    CHARACTER_PROFILE_HISTORY {
        TEXT id PK
        TEXT character_profile_id FK
        INTEGER version_number
        TEXT snapshot_data
    }
```

图中 `Contact` 与 `Character` 的关系是强制双向一对一，不是可选关系。`UserProfile` 独立于角色和联系人；没有已确认的 `User` 实体可供关联。`UserProfile.singleton_key` 固定为 `1`，必须具备唯一约束和固定值检查约束以保证至多一条；App 初始化流程保证至少一条。

### 6.2 如何在 SQLite 保证 Contact 与 Character 强制一对一

只在 `Contact` 存 `character_id UNIQUE NOT NULL`，只能保证每个联系人有且仅有一个角色、每个角色至多关联一个联系人；它**不能**阻止角色没有联系人。单靠服务层检查也不能提供数据库层的完整保证。

建议将 SQLite 双向、延迟检查的复合外键作为数据库层强制一对一的**候选实现方案**：

- `Contact.character_id` 和 `Contact.id` 组成复合外键，引用 `Character(id, contact_id)`。
- `Character.contact_id` 和 `Character.id` 组成复合外键，引用 `Contact(id, character_id)`。
- 被引用的复合列分别有唯一约束；两个关联列均 `NOT NULL`，且 `character_id` / `contact_id` 各自唯一。
- 这些互相引用的外键使用事务提交时检查的延迟约束（`DEFERRABLE INITIALLY DEFERRED` 概念）。这样两行可以在同一事务内先后插入，但提交时必须互相匹配。
- 该候选方案尚未在项目目标 Expo SQLite 环境中验证。正式实现前必须验证 SQLite 外键支持、延迟约束、事务提交行为以及迁移兼容性。
- 如果目标环境或迁移工具不兼容，应研究其他等效的数据库层约束方案。不能仅依赖前端页面约定或普通服务层检查，并声称数据库已保证强制一对一。
- 实际数据库连接必须启用 SQLite 外键检查；具体启用方式和兼容性验证属于正式实现前的工作。

这是一项候选约束设计说明，不是已验证或已实现的约束，也不是建表 SQL。本次不生成 SQL 文件、不创建数据库、不实现外键。

### 6.3 角色及关联数据初始化的一致性

创建角色前，须先取得有效可用的 App 默认模型；若没有有效默认模型，应提示用户完成配置或选择可用模型，在此之前不得创建角色或虚假的有效 `ModelConfig`。随后由角色创建流程在**同一个完整事务**中初始化：

1. 为 `Character`、`Contact`、`CharacterProfile`、`CharacterProfileHistory`、`Conversation`、根 `Branch`、`Worldbook`、`CharacterDiary` 和 `ModelConfig` 生成 UUID v4 主键。
2. 插入 `Character`，初始 `deleted_at` 为 `NULL`，其中 `contact_id` 指向将创建的联系人。
3. 插入 `Contact`，其中 `character_id` 指回该角色；初始 `display_name_override` 为 `NULL`。
4. 插入 `CharacterProfile`，`character_id` 指向新角色，并写入主页初始资料。
5. 创建首个 `CharacterProfileHistory` 快照，版本号为 v1，内容为完整主页快照。
6. 创建该角色唯一的 `Conversation`，并为其创建唯一根 `Branch`；根支的 `parent_branch_id = NULL`、`fork_message_id = NULL`。
7. 创建该角色的 `Worldbook` 和 `CharacterDiary`。
8. 使用已取得的有效 App 默认模型，为新角色创建独立 `ModelConfig`。
9. 仅当上述关联数据全部成功后提交；任一步失败都必须整体回滚，不留下不完整的角色创建结果。

此流程包含第一组身份资料及其初始历史、第二组 Conversation 和唯一根 Branch、第三组 Worldbook 与 CharacterDiary，以及第五组 ModelConfig。数据库层能否强制各关联完整性、唯一根支和相应跨表约束，仍需在目标 SQLite 环境验证；本流程不预设 SQL 或约束实现。

### 6.4 联系人昵称及角色资料实时读取

联系人查询逻辑应通过 `Contact.character_id` 关联 `CharacterProfile.character_id`，展示昵称按以下规则计算：

```text
若 display_name_override 有有效值：显示 display_name_override
否则：显示 CharacterProfile.nickname
```

备注有效值的空白处理和输入校验规则待确认。MVP 的联系人列表、聊天页面和角色主页显示头像、签名、壁纸、照片等主页资料时，跟随同一份 `CharacterProfile` 的展示资料并使用内置图片或 Mock 图片；`Contact` 不保存这些覆盖值。第二阶段接入文件管理后，联系人列表和聊天页面继续从 `CharacterProfile` 获取角色头像，并由文件关联提供实际图片。

联系人列表和聊天页面均应从同一份当前 `CharacterProfile` 读取资料，不在 `Contact` 冗余存放昵称、头像或其他主页字段。角色主页修改更新该唯一当前记录后，后续读取自然得到最新资料；`display_name_override` 不参与角色主页更新，因此不会被覆盖。

若界面长期缓存已经读取的资料，更新后的即时刷新 / 缓存失效方式属于 Repository / Service 与状态管理实现事项，文档没有规定具体技术。实现时应保证两个页面的资料读取遵循同一数据来源，并在角色资料成功更新后刷新相关视图；本组不修改页面代码。

## 7. 角色主页历史版本与恢复

1. 每当角色主页资料变化时，保存变更后的**完整快照**，包括未改动字段。快照版本通过 `character_profile_id` 归属当前主页。
2. 当前资料保存在 `CharacterProfile`；历史表为不可变版本记录。建议一次更新在同一事务中写入当前资料和新增快照，避免只有一侧成功。
3. `version_number` 在同一个 `character_profile_id` 范围内递增，并由唯一约束防止重复。并发更新的序号分配和冲突处理在实现时依据 SQLite 事务机制确定。
4. 恢复版本时读取被选中的完整快照，将其中资料写回当前 `CharacterProfile`，并新增一个高于所有既有版本号的历史记录。**不覆盖、删除或重编号任何已有历史记录。**
5. 例如已有 v1 到 v4，恢复 v2 后，当前主页内容回到 v2 的值，新记录为 v5，v3、v4 继续保留。
6. 恢复时写入的 v5 快照记录恢复后的完整资料；不记录 `restored_from_history_id` 或其他恢复来源。
7. 一般修改和恢复操作都遵循“变更一次、新增完整版本”的已确认规则。

角色创建时立即生成初始 v1。每次主页资料变化保存完整快照；恢复旧版本创建新版本，不覆盖或删除已有历史。MVP 不记录 `change_source` 或 `restored_from_history_id`；历史图片引用、历史记录清理 / 导出及保留期限仍待确认。

## 8. 持久化边界与其他模块

- 聊天和联系人列表里的最新消息、消息摘要、互动时间由聊天会话 / 消息数据计算或提供；不是 `Contact` 身份字段。本组不定义聊天数据结构。
- 后续聊天及角色内容、互动数据等涉及角色关联时统一使用 `character_id`；涉及联系人记录时使用 `contact_id`。聊天若需关联两者，应按其业务对象明确保存相应外键，不把两个 ID 混用。
- 角色背景、性格、说话风格属于 `Character` 身份设定，不属于主页资料。
- 世界书、角色日记、记忆和共同体验由各自模块保存；不放进 `CharacterProfile` 或其历史快照，除非未来明确需要记录主页对其引用。
- MVP 头像、壁纸和照片使用项目内置图片或 Mock 图片，只保留展示位置，不持久化真实文件 ID。第二阶段未来扩展统一文件管理、相册选择、图片保存 / 替换 / 删除及关联；第三阶段再确定历史版本、备份恢复对图片文件的支持，以及历史文件保留和清理规则。本组不定义 Files 表、存储 URI 或文件管理模块。
- 当前 UI 的头像文字、纯色背景、照片卡片颜色和壁纸颜色是静态占位展示，不能作为实际图片业务数据。
- v1.2 所提 SQLite、Repository / Service 是后续数据访问方向；页面不应直接依赖具体数据库实现。此处仅定义数据边界，不实现访问层。

## 9. 当前 Mock Data 映射

相关现状主要位于 `mobile/src/constants/mock-data.ts`、`mobile/src/constants/profile-mock-data.ts`、`mobile/src/components/profile-showcase.tsx`、`mobile/src/app/profile.tsx`、`mobile/src/app/characters/[characterId].tsx` 及聊天页面。当前是静态前端类型和数据，不是正式业务实体或持久化实现。

| 当前 Mock / 页面字段 | 建议的正式映射 | 处理说明 |
|---|---|---|
| `mockContacts[].id` | `Contact.id`；角色记录另有独立 `Character.id` | 当前 slug 同时作为联系人和角色主页查询键。正式结构拆分 ID；保留现有 slug 作为新 ID 的规则尚未确认。 |
| `mockContacts[].name` | 暂映射展示结果，不直接认定为 `display_name_override` | 当前代码直接把它当联系人名称；与对应角色主页昵称相同的值，待核实后可映射为 `CharacterProfile.nickname` 且 `display_name_override = NULL`。没有证据表明它是用户主动设置的备注。 |
| `characterProfileMockData` 的 Record key | 对应 `Character.id` 的查找键 | 当前 key 实际复用联系人 slug；正式代码改由明确的 `character_id` 查询，不能依赖两种 ID 相同。 |
| `ProfileMock.displayName` | 角色资料映射为 `CharacterProfile.nickname`；用户资料映射为 `UserProfile.nickname` | 角色 Mock 没有独立的 `Character.name`，不能从展示昵称推断基础身份名字。 |
| `signature` | 对应用户或角色主页的 `signature` | 是当前展示的主页内容；角色资料由 `CharacterProfile` 保存，用户资料由 `UserProfile` 保存。 |
| `avatarLabel`、`avatarColor` | MVP 头像展示用的 Mock / UI 占位 | 头像展示概念属于主页资料；当前文字 / 颜色是 `ContactAvatar` 占位，不作为真实头像字段持久化。第二阶段未来接入文件 ID。 |
| `wallpaper.title`、`subtitle`、`color` | MVP 壁纸展示用的 Mock / UI 占位 | 壁纸展示概念属于主页资料；颜色是视觉占位，标题 / 副标题是否为正式壁纸说明待确认。MVP 不持久化文件 ID，第二阶段未来接入文件关联。 |
| `photos[].id`、`label`、`color` | MVP 照片墙展示用的 Mock / UI 占位 | 照片展示概念属于主页资料；当前 ID 不是文件 ID，颜色不持久化。MVP 不建立照片文件关联，第二阶段未来接入真实文件；标签是否作为照片说明保存待确认。 |
| `mockContacts[].lastMessage`、`time` | 由聊天消息及会话摘要提供 | 不写入 `Contact`；当前只是列表 Mock 快照，不会随聊天发送自动更新。 |
| `mockConversations` 与 `ChatMessage` | 聊天模块数据 | 不属于本组，不展开定义。 |
| `ProfileShowcase.kind` | UI 展示分支 | 是界面属性，不是 Profile 数据字段。 |

## 10. 安全边界

- 模型服务商真实 API Key 不写入普通 SQLite、手机前端源码或 GitHub 仓库。
- 模型服务商 API Key 不进入普通 SQLite、手机前端源码或 GitHub；后端如何安全保存密钥及具体部署方式留待后续技术方案确定。
- SQLite 仅保存非秘密模型配置，例如配置名称、接口地址、模型 ID、当前选中的模型。模型配置不属于本组。
- `expo-secure-store` 可用于设备本地确需保存的敏感信息，但不能替代后端保存模型服务商 API Key。
- 本次不实现或设计密钥管理功能。

## 11. 待确认事项

以下内容未由现有文档或已确认规则决定；不得据此提前加入 MVP schema：

1. 当前 Mock slug 是否作为独立业务标识迁移保留；所有主键已确认使用 UUID v4，不将现有 slug 视为正式主键。
3. 联系人备注的空白输入如何规范化、最大长度及备注删除交互。
4. `background`、`personality`、`speaking_style` 的具体格式、长度和版本管理；表中建议为可空文本，当前列为未来扩展。
5. 第二阶段照片文件关联结构、照片顺序及照片说明的具体方案；MVP 仅以内置 / Mock 图片展示，不建立照片关联表。
6. `wallpaper.title` / `subtitle` 是否为正式资料内容，还是固定展示文案。
7. 旧头像、壁纸和照片文件被替换或删除后，历史版本恢复和备份如何保留所需文件；历史记录是否允许清理、导出及是否设置保留期限。
9. SQLite 双向延迟复合外键候选方案是否与目标 Expo SQLite 环境、外键支持、延迟约束、事务提交和迁移兼容。正式实现前必须验证；不兼容时需研究等效数据库层约束方案。
10. Repository / Service 更新成功后，页面缓存刷新和跨页面状态同步的具体机制。

## 12. 文档与实现状态

本文件是第一组基础身份数据的设计文档。当前页面中的 Mock Data、导航和静态 UI 不代表上述 schema 已实现。第一版数据库只建立标记为 **MVP 必需** 且经确认的字段；**未来扩展**字段不因列入本文而自动进入第一版；**待确认**事项在设计者确认前保持开放。



---

### 原始分组设计：DATA_MODEL_GROUP_02_CHAT.md

# 数据结构第 02 组：聊天数据（Chat Data）

## 1. 文档用途与设计范围

本文件设计聊天会话、树状聊天分支、消息和消息附件关联的数据结构，供后续整合完整数据模型时审阅。它是数据设计，不代表已实现聊天后端、AI 服务、数据库或前端能力。

本组候选实体：

- `Conversation`：一个角色的一份聊天会话。
- `Branch`：会话中的一条分支路线，支持递归的父子分支。
- `Message`：由用户、角色或系统产生的聊天消息。
- `MessageAttachment`：消息与图片、普通文件或链接之间的关联。

本组不设计 SQL、建表语句、Migration、Repository、Service、聊天 UI 或文件存储实现。`Contact`、`Character`、`CharacterProfile` 的身份定义遵循第一组；角色日记属于第三组；Memory、Shared Experience 属于第四组；Files 与设备能力属于第五组。

## 2. 业务背景与已确认规则

1. AI-phone 是运行在 Android 手机上的个人 AI 角色互动应用，聊天采用社交软件式交互。
2. 一个 `Contact` 对应一个 `Character`，一个 `Character` 也必须对应一个 `Contact`。这是第一组已定规则；本组不重新定义此关系。
3. 每个 `Character` 只有一个 `Conversation`。会话可包含多条树状 `Branch`，不通过多个独立 Conversation 表示不同故事线。
4. `Conversation` 关联 `Character`；不保存标题、摘要或可从其他关系推导的“当前选中分支”等字段，除非后续确认存在明确需求。
5. 初始聊天路线是根主支；每个 Conversation 必须且只有一条根 Branch。根支的 `parent_branch_id` 和 `fork_message_id` 均为空；子分支可继续创建子分支，深度不设固定上限。
6. 用户可从任意历史用户消息或角色消息创建分支。新分支以选中的历史消息为起点，起点内容可修改；新支只继承起点之前的历史，不继承起点之后的原支消息。原消息、原支及后续均保留。
7. 多支共享继承的历史消息，不复制完整聊天记录。创建子分支时，修改后的起点消息作为该子分支自己的新消息记录。
8. 暂不设计分支删除功能。分支之间可切换，切换后应还原该分支的完整可见消息序列。
9. 当前不需要正式分支命名功能；默认可显示简单编号，例如 `<1/2>`。未来允许用户命名；命名字段可空，默认编号不是 Branch 主键。
10. 消息发送者至少包括 `user`、`character`、`system`。系统消息只是一种聊天记录类型，不代表本组实现音乐、浏览、日记或其他活动。
11. 已确认记录后端消息状态：用户消息使用 `sending`、`sent`、`failed`；角色消息使用 `generating`、`completed`、`failed`；系统消息使用 `completed`。这些是后端数据状态，不是 UI 状态；当前不实现流式生成。重试更新同一条逻辑 Message，不另建重复逻辑消息。
12. 每条消息都必须有创建时间。时间字段沿用第一组全局规范 `created_at`、`updated_at`。
13. 正文与附件分开保存。普通文字和 emoji 属于文字正文；图片表情包按图片附件处理；链接是独立的链接关联，不是普通文件。
14. 不设计独立消息删除功能。编辑历史消息按“从该消息创建分支、保留原消息、在新支写入修改后的起点消息”处理，不直接覆盖原记录。
15. 不需要在本组加入模型 ID、Token 使用量或生成耗时字段。未来是否需要相关非展示元数据，可另行讨论。
16. 不同分支的聊天上下文和记忆需要隔离；本组只提供分支识别、完整历史还原及继承边界，不创建 Memory 实体、不设计 Memory 的归属和检索。

## 3. 全局命名规范与字段阶段

沿用第一组 `DATA_MODEL_GROUP_01_IDENTITY.md` 已确定的全局规则：

- 数据库表名和字段名使用 `snake_case`；文档实体名使用 PascalCase。
- 每张表主键统一为 `id`。
- 外键用被关联实体名加 `_id`，例如 `character_id`、`conversation_id`、`branch_id`、`message_id`。
- 涉及角色统一使用 `character_id`；涉及联系人统一使用 `contact_id`。本组会话只需关联角色，不重复存储 Contact 关系。
- 创建时间使用 `created_at`，更新时间使用 `updated_at`，只在有用途时加入。
- 所有主键使用 UUID v4 并以 SQLite `TEXT` 保存；数据库时间戳统一使用 UTC ISO 8601 `TEXT`，UI 展示时转换为设备本地时间。

阶段标记：

- **MVP 必需**：第一版聊天数据结构运行所需的字段。并不代表当前 UI 已实现真实持久化或消息发送。
- **未来扩展**：未来能力的候选字段，不表示第一版 SQLite 必须建立。
- **待确认**：需求或实现细节尚无足够依据，不能当作已确认规则。

字段表中的约束均为候选设计；数据库类型、SQLite 外键行为、索引和事务方案需在后续整合与实现阶段验证。本文件不生成 SQL。

## 4. 实体职责与关系概览

### 4.1 Conversation

保存每个角色唯一的一份聊天会话，并成为该角色所有聊天分支的容器。每个 Conversation 必须且只有一条根 Branch。Conversation 只直接关联 `Character`，不额外关联 Contact，也不存放标题、摘要或当前选中分支。

### 4.2 Branch

保存一个会话中的分支节点及其父支、分叉锚点。每个会话必须且只有一条根主支，根支的 `parent_branch_id` 和 `fork_message_id` 均为空；所有其他分支均有父支及历史消息锚点。分支树通过 `parent_branch_id` 递归表达。

### 4.3 Message

保存分支中实际创建的消息记录，并通过 `branch_id` 标明其**所属 / 创建分支**。消息不因其他分支继承它而复制，也不表示它只在所属分支可见。其余分支是否能看见它由分支祖先链和分叉锚点决定。

### 4.4 MessageAttachment

保存一条消息与一项图片、普通文件或外部链接之间的关联及展示顺序。三种关联类型均属于本组 MVP 聊天附件能力；图片 / 普通文件通过 `file_id` 引用第五组 `File.id`，真实文件存储与管理归第五组 Files。链接地址通过 `link_url` 独立保存，不引用 File。MVP 不把文件本体放入 Message。

## 5. 字段设计

SQLite 类型为候选表示。字段的 MVP 阶段标记只说明数据模型范围，不代表本轮实现数据库或 UI。

### 5.1 Conversation（聊天会话）

| 字段 | SQLite 候选类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 会话主键。 |
| `character_id` | `TEXT` | 否 | MVP 必需 | 对应第一组 `Character.id` 的外键；唯一约束保证每个 Character 至多一个 Conversation。业务规则要求恰有一个，角色初始化流程创建该会话及唯一根 Branch。 |
| `created_at` | `TEXT` | 否 | MVP 必需 | 会话创建时间。 |

候选约束：`id` 为主键；`character_id` 外键引用 `Character.id`，并加 `UNIQUE NOT NULL`，表达每个角色至多一份会话。业务规则要求每个角色恰有一个会话，角色初始化流程同时创建该会话及唯一根 Branch；如何由目标 SQLite 约束保证完整性仍待验证。角色删除只设置第一组 `Character.deleted_at`，不要求 Conversation、Branch、Message 各自增加角色删除标记；聊天数据查询须排除所属 Character 已删除的记录。没有 `updated_at`：会话最近活动时间可由消息推导；没有标题、摘要或当前分支字段。

### 5.2 Branch（聊天分支）

| 字段 | SQLite 候选类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 分支主键；不可使用显示编号代替。 |
| `conversation_id` | `TEXT` | 否 | MVP 必需 | 所属 Conversation 的外键。 |
| `parent_branch_id` | `TEXT` | 是 | MVP 必需 | 父分支外键；根主支为 `NULL`，子分支指向创建它的父支。 |
| `fork_message_id` | `TEXT` | 是 | MVP 必需 | 分叉锚点：父支可见历史中用户选中的原始消息。根主支为 `NULL`；子分支必须有值。 |
| `name` | `TEXT` | 是 | 未来扩展 | 用户未来自行设置的分支名称。MVP 不实现命名 UI；为空时显示系统编号。 |
| `created_at` | `TEXT` | 否 | MVP 必需 | 分支创建时间；可用于排序和展示默认编号候选。 |

候选约束与规则：

- 根支由 `parent_branch_id IS NULL` 且 `fork_message_id IS NULL` 表示；每个 Conversation 必须且只有一条根支，这是已确认的业务规则。数据库如何保证每会话唯一根支需在 SQLite 实现阶段选择并验证，本文不指定 SQL 或约束实现。
- 子支的 `parent_branch_id` 和 `fork_message_id` 都必须非空；锚点须属于同一 Conversation 的父支**当前可见历史**，而非仅仅属于父支本地创建的消息。
- `parent_branch_id` 不得指向不同 Conversation 的分支；可考虑复合外键或等效数据库约束，但本文件不指定 SQL。
- `name` 是扩展字段；没有 `branch_number` 主键。默认编号的作用范围、排序和 `<1/2>` 中分子 / 分母的含义待确认，可由视图计算，不必预先持久化为主键。
- 分支创建后父子关系和分叉锚点建议保持不可变，避免后续改写造成循环或历史语义变化；是否以数据库约束或应用层更新策略落实待实现阶段验证。

### 5.3 Message（聊天消息）

| 字段 | SQLite 候选类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 消息主键。共享消息在多支历史中仍是同一个 ID 和同一行。 |
| `branch_id` | `TEXT` | 否 | MVP 必需 | 创建 / 所属分支的外键。消息对其他分支的可见性通过分支继承规则推导，而不是重复写多份消息。 |
| `sequence_number` | `INTEGER` | 否 | MVP 必需 | 消息在其所属分支的本地消息序列中的顺序；候选唯一约束为 `UNIQUE(branch_id, sequence_number)`。新分支的第一条本地消息是分支起点替代消息。 |
| `sender_type` | `TEXT` | 否 | MVP 必需 | 发送者类型；已确认的 MVP 值为 `user`、`character`、`system`。未来 `tool`、`tool_result` 等需另行确认。 |
| `body_text` | `TEXT` | 是 | MVP 必需 | 普通文字正文，包含普通 emoji；纯附件消息可为空。链接 URL 不要求塞在正文中。 |
| `status` | `TEXT` | 否 | MVP 必需 | 后端消息处理状态；已确认的发送者状态及重试规则见第 8 节。 |
| `created_at` | `TEXT` | 否 | MVP 必需 | 消息记录创建时间；用户、角色、系统消息都必须记录。以 UTC ISO 8601 保存，而不是 UI 的本地时分字符串。 |
| `updated_at` | `TEXT` | 否 | MVP 必需 | 消息状态或可变字段最近更新时间；重试更新同一逻辑消息记录时更新。 |
| `completed_at` | `TEXT` | 是 | 未来扩展 | 生成或处理完成时间；若后续需分析端到端时序再加入，不属于当前必需字段。 |
| `metadata` | `TEXT` | 是 | 未来扩展 | 经明确需求后保存非核心扩展数据；不用于塞入正文、附件本体或模型用量字段。当前不要求建立。 |

候选唯一约束：`UNIQUE(branch_id, sequence_number)`。消息正文可以为空，例如图片 / 文件附件消息；保存时应校验消息至少有正文或至少一条附件关联，但跨表校验方式待实现阶段选择。`sender_type`、已确认的状态组合和合法状态流转需由数据库约束或数据访问层验证；不能把失败记录当作已完成记录。

### 5.4 MessageAttachment（消息附件关联）

| 字段 | SQLite 候选类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 附件关联记录主键；不是文件本体 ID。 |
| `message_id` | `TEXT` | 否 | MVP 必需 | 所属 Message 的外键；一条消息可有零到多条附件关联。 |
| `attachment_type` | `TEXT` | 否 | MVP 必需 | 消息附件关联类型，MVP 候选类型包含 `image`、`file`、`link`。表情包若以图片形式发送归入 `image`，普通 emoji 在正文。 |
| `link_url` | `TEXT` | 是 | MVP 必需 | 类型为 `link` 时保存网页、歌曲或其他外部链接地址；非 link 类型为空。 |
| `file_id` | `TEXT` | 是 | MVP 必需 | 类型为 `image` / `file` 时必须引用第五组 `File.id`；`link` 类型为空。真实文件本体由第一版基础 Files 管理。 |
| `display_order` | `INTEGER` | 否 | MVP 必需 | 同一消息多条关联内容的展示顺序。 |
| `created_at` | `TEXT` | 否 | 未来扩展 | 关联创建时间；若未来需要附件审计或同步，再评估。 |

第二组负责在 MVP 数据模型中表示 Message 与 `image`、`file`、`link` 三种内容的关联；`link` 通过 `link_url` 保存地址，`image` / `file` 通过 `file_id` 引用第五组 Files 中唯一保存的真实文件本体。类型与载荷约束须确保 link 有 URL 且无 File 引用，image / file 有 File 引用且无 link URL。链接标题、预览图、域名摘要等不进 MVP，作为未来扩展。第五组负责真实文件的存储、管理、上传、选择、替换、删除和备份。

### 5.5 辅助实体取舍

本方案不另设完整 `Attachment` 文件实体：文件本体属于第五组 Files；`MessageAttachment` 已能表达消息与文件 ID 或链接 URL 的关联，不重复设计文件存储。

本方案也不增加 `BranchMessage` 多对多关联表。消息通过所属 `branch_id` 表示在哪里创建；继承关系由 Branch 的父支和 `fork_message_id` 推导。这样共享消息只保存一份，避免每个子支复制一份“消息成员”记录。若未来发现需要在任意分支中引用非祖先消息、重排历史或允许多父来源，再评估专用关联表；当前规则不需要这些能力。

## 6. 实体关系与 ER 图

```mermaid
erDiagram
    CHARACTER ||--|| CONVERSATION : "业务上恰有一个"
    CONVERSATION ||--|{ BRANCH : "恰有一条根支及其树状子支"
    BRANCH o|--o{ BRANCH : "parent_branch_id"
    BRANCH ||--o{ MESSAGE : "创建 / 所属"
    MESSAGE ||--o{ MESSAGE_ATTACHMENT : "附件关联"
    FILE o|--o{ MESSAGE_ATTACHMENT : "image / file file_id"
    MESSAGE o|--o{ BRANCH : "fork_message_id 锚点"
```

- `Conversation.character_id` 唯一，保证一个角色至多一个 Conversation；创建 / 初始化流程必须保证每个 Character 都有一个 Conversation。业务 cardinality 已确认是恰有一个；数据库层能否同时约束“至少一个”是实现方案待验证，不是业务规则待确认。
- Conversation 必须且只有一条根主支；一条 Branch 可有多条本地消息及任意数量子支。
- `Message.branch_id` 是消息的创建归属，不是“只有此支可见”的声明。
- 子分支通过 `Branch.fork_message_id` 指向选中的起点原消息，并通过 `parent_branch_id` 指向父支。根支两个字段均为空。
- `MessageAttachment.message_id` 关联消息；图片 / 普通文件的 `file_id` 引用第一版 Files；链接用 `link_url`，不需要 File 记录。
- Character 与 Conversation、Conversation 与根 Branch 的业务关系均为“恰有一个”且角色初始化流程负责创建；普通唯一外键通常只保证至多一个，数据库层如何保证完整性仍待技术验证。

## 7. 分支继承、消息共享与切换

### 7.1 推荐关系方案

推荐使用**树形邻接关系 + 消息所属分支 + 分叉锚点**：

- `Branch.parent_branch_id` 描述分支树。
- `Branch.fork_message_id` 是从父支可见历史中选定的原始起点消息。
- `Message.branch_id` 记录消息在哪个分支创建。
- 子分支的新起点消息是该子分支 `sequence_number` 最小的本地消息；它保留被编辑消息的发送者类型，保存用户编辑后的内容，并通过该分支的 `fork_message_id` 表明它替代哪个父支消息。
- 继承的旧消息不复制、不改变所属 `branch_id`。新支只复用可见历史关系，显示同一 Message 记录。

这个方案以一个父分支和一个 fork 锚点表达每次创建分支，适合无限层级树和“继承到锚点之前”的规则；不需要为每个新支复制前缀消息。代价是还原完整历史需要沿父分支递归计算，不是读取一个分支 ID 下所有消息即可。

### 7.2 还原某一分支的完整消息序列

建议按以下确定性规则还原。以下为关系解释，不是实际实现代码：

1. 根主支：读取其 `branch_id` 下按 `sequence_number` 排序的所有消息。
2. 子分支：先递归还原父支的完整可见序列；找到 `fork_message_id` 所指消息。
3. 取父支序列中**严格位于锚点之前**的部分，丢弃锚点本身及其后的父支消息。
4. 在该前缀后追加子分支的本地消息序列。子分支的第一条本地消息是经编辑的新起点；之后是该分支继续产生的消息。
5. 依此递归处理任意深度的子支。每层只截断自己的父支历史，不会删除或覆盖父支记录。

示例：

```text
主支：M1 → M2 → M3 → M4

分支 A：parent_branch_id = 主支
        fork_message_id = M2
        A 本地消息：M2' → A1 → A2

A 的可见历史：M1 → M2' → A1 → A2
主支仍为：    M1 → M2  → M3 → M4
```

`M1` 在两条可见历史中是同一个 `Message.id`，并未复制。`M2` 仍留在主支；`M2'` 是分支 A 的新记录，`sender_type` 与起点消息相同。主支的 M3、M4 不进入 A 的可见历史。

若从 A 的 A1 创建 B，则 B 的父支是 A，锚点为 A1。还原时先还原 A，再取 A1 之前前缀，追加 B 自己的修改起点和后续消息。A 继承自主支的 M1、M2' 继续共享；B 不会错误地继承 A1 之后的消息。

### 7.3 创建分支与消息编辑

创建分支时，候选流程为：

1. 在当前分支完整可见消息中选择一条 user 或 character 消息。
2. 建立新的 Branch，设置当前分支为 `parent_branch_id`，所选原消息为 `fork_message_id`。
3. 在新 Branch 创建一条新的起点 Message，作为其第一条本地消息；发送者类型继承所选消息，正文使用用户修改后的内容。
4. 依照需要为新起点关联附件；原消息及其附件关联保留在原消息上。
5. 后续消息写入新支；切回原支仍显示其原记录和后续。

用户确认要求消息“内容”可修改，但是否同时复制 / 编辑原消息附件、系统消息是否允许作为分支锚点、选择锚点后放弃编辑时如何处理，均待确认。当前已确认可从 user 和 character 消息创建，不将系统消息列为可选起点。

### 7.4 共享与循环引用边界

- 共享是通过可见路径引用同一 `Message`，不是把同一消息复制到多个分支成员表。
- 新建子支应只引用已存在父支的可见历史消息作为锚点；不能引用其他 Conversation 的消息，也不能引用不在父支可见路径中的消息。
- `parent_branch_id` 指向已有 Branch，且 Conversation 归属应一致。分支父子关系和 fork 锚点建议创建后不可修改；按此“只追加子节点”的操作模型，新建支不可能成为祖先，避免循环。
- 普通外键只能检查目标记录存在，不能自动证明锚点属于父支的**递归可见路径**，也不能单独保证所有更新都无环。应在正式实现阶段验证是否用触发器、复合约束或不可变关系策略保证数据库一致性；不能仅把前端行为当作完整保证。不得因难以校验而复制整段历史。
- 分支切换只需切换读取的 Branch ID，然后按上述规则重建历史；Conversation 中不保存冗余的 `current_branch_id`。当前 UI 是否需要记住上次选择属于后续产品规则。

### 7.5 候选方案比较

| 方案 | 优点 | 缺点 | 结论 |
|---|---|---|---|
| 每个 Branch 复制所有可见历史消息 | 读取直接 | 存储重复；编辑和历史一致性复杂；违反已确认的共享机制 | 不采用 |
| 每个 Branch 存所有可见消息的多对多成员关联 | 可显式查询分支成员 | 创建分支需写入大量关联；多层分支成员容易重复，需额外维护继承边界 | 当前需求下不采用 |
| 父支 + fork 锚点 + 消息创建归属 | 消息只保存一次；能表达修改起点、继承前缀和任意深度分支 | 读取需递归；锚点可见性及无环需要额外验证 | **推荐候选方案** |

## 8. 消息状态、失败与重试

状态是后端数据，不是前端 UI 显示状态。以下状态名称及其对应发送者类型是已确认的 MVP 规则；当前没有真实 AI 后端或流式生成。

| 发送者 | 已确认的 MVP 状态 | 说明 |
|---|---|---|
| `user` | `sending` | 用户消息已创建并等待发送确认。 |
| `user` | `sent` | 后端确认消息已接收 / 保存。 |
| `user` | `failed` | 发送失败，不能当作已成功送达。 |
| `character` | `generating` | 角色回复记录已创建，等待生成完成；不意味着本组实现流式输出。 |
| `character` | `completed` | 角色回复已完成。 |
| `character` | `failed` | 角色回复生成失败，不能当作成功完成。 |
| `system` | `completed` | 系统消息使用已确认的完成状态。 |

**已确认的重试规则：**重试更新同一条逻辑 `Message`，不额外创建重复的逻辑消息。用户消息可从 `failed` 回到 `sending`，成功后转 `sent`，再次失败则回 `failed`；角色回复可从 `failed` 回到 `generating`，成功为 `completed`，失败仍为 `failed`。重试保留 `id` 和首次 `created_at`，更新 `updated_at`；失败状态不得伪装成已成功。

同一条逻辑消息记录反映当前状态，不因此新增尝试记录实体。失败错误详情如何保存、重试次数是否持久化、哪些错误允许重试、是否需要独立 Attempt 审计实体、并发重试如何防止状态倒退，以及后端确认 `sent` 和 `completed` 的具体时机，仍属技术待确认事项。角色生成失败是否保留空回复占位也仍待确认。

后端确认 `sent` / `completed` 的具体时机仍待技术确认；实现时还须避免并发重试导致状态倒退。状态不得因前端显示与否而变成 UI 状态。

## 9. 消息正文与附件

- `body_text` 保存普通文字与 emoji。正文可与多条附件并存，也可在纯附件消息中为空。
- 普通 emoji 是正文字符，不需要单独 emoji 实体。图片表情包作为图片附件；是否未来定义独立 Sticker 类型属于待确认的扩展，不进入 MVP。
- 图片、普通文件和链接都是 MVP 需要支持的消息关联类型，但载荷不同：链接用独立 `attachment_type = link` 与 `link_url` 保存；图片 / 文件关联由本组 `MessageAttachment` 表达，并通过 `file_id` 引用第五组 `File.id`。
- 文件进入回收站时不清除 `MessageAttachment.file_id`；该关联暂不可用，文件恢复后原来仍存在的附件关系自动重新有效，不创建重复附件记录。文件永久删除前须先按统一 Files 规则处理全部引用；永久删除后的历史附件如何展示仍待确认。
- MVP 不实现链接预览；标题、摘要、缩略图等作为未来扩展候选。
- 本组负责 Message 与图片、普通文件、链接的关联。图片和普通文件的真实文件存储、管理、上传、选择、替换、删除及备份由第五组 Files 负责；本组不设计 Files 的完整结构，也不把文件二进制、文件 URI 或文件存储策略塞进 Message。
- `link` 必须有 `link_url`；`image` / `file` 必须有关联的 `file_id`。链接 URL 格式与安全校验、是否允许空正文且无附件等验证规则，待实现阶段确认。

## 10. 跨模块边界与安全

### 10.1 跨模块关联

- **第一组：基础身份数据。**`Conversation.character_id` 引用第一组 `Character.id`。Contact 与 Character 的一对一关系沿用第一组，不复制 Contact 身份字段；会话不必另存 `contact_id`。
- **第三组：角色内容数据。**角色日记 / 日记条目归第三组。`system` 消息可以呈现“角色写下了一篇日记”等提示，但日记正文、生成逻辑和日记实体不属于本组；是否通过后续明确的引用 ID 连接待第三组设计。
- **第四组：互动数据。**Memory 与 Shared Experience 归第四组。不同聊天分支间的上下文和记忆隔离是已提出的要求；本组只定义分支识别、可见历史还原和继承边界。Memory 的归属、检索、创建、分支隔离机制留待第四组，不创建 Memory 实体。
- **第五组：系统管理与设备能力数据。**第二组负责 `MessageAttachment` 及图片、普通文件、链接的消息关联；第五组 Files 负责图片和普通文件的真实存储、管理、上传、选择、替换、删除和备份。图片 / 普通文件通过 `file_id` 引用 `File`，链接以 `link_url` 独立保存。File 进入回收站期间保留 `file_id` 但暂不可用，恢复后原有关系重新有效。音乐播放、网页浏览、设备权限及活动执行不由本组实现。
- 后续需要聊天会话关联其他业务数据时，遵循统一 snake_case 和对应实体外键命名；避免将不同业务内容混为普通消息正文或附件。

### 10.2 安全边界

- 本组不存模型服务商 API Key。真实 API Key 不进入手机源码、普通 SQLite 或 GitHub；后端安全保存方案和部署方式留待后续技术设计。
- 不在 MVP Message 中保存模型 ID、Token 用量或生成耗时；如未来确有必要，应作为非普通展示元数据另行设计。
- `link_url` 是外部输入。未来处理链接时应按安全要求校验和安全展示；本组不实现浏览器访问或自动打开。
- 附件关联只引用内容，不代表用户已授予读取、播放、上传或控制设备的权限。设备能力授权由第五组单独设计。

## 11. 当前 Mock Data 与正式数据的区别

当前 mobile 仅有静态 Mock 和本地界面状态，不等于以下数据结构已经持久化。

| 当前 Mock / UI | 未来正式数据映射 | 差异 |
|---|---|---|
| `mockContacts` 中的联系人 ID | `Contact.id`，再由第一组关系找到 `Character.id` 和 Conversation | 当前使用同一个 slug 进入聊天和角色主页；正式数据中 Contact ID 与 Character ID 分开，Conversation 用 `character_id` 关联角色。 |
| `mockConversations` 的 Record key | Conversation / Character 的查找键（待正式数据访问层确定） | 目前 key 是联系人 slug，不是正式 Conversation ID，也没有明确的 `conversation_id`。 |
| `ChatMessage.id` | `Message.id` | Mock ID 格式不等于正式 ID 生成规则。 |
| `ChatMessage.sender: 'character' \| 'user'` | `Message.sender_type` | 当前没有 `system` 类型；正式 MVP 设计已确认支持 `system` 发送者，其状态为 `completed`。 |
| `ChatMessage.text` | `Message.body_text` | 普通文字与 emoji 映射正文；图片、文件、链接需独立 `MessageAttachment`，Mock 没有附件关联。 |
| `ChatMessage.time` | `Message.created_at` 的显示结果 | 当前只有时分或相对时间文本，不含完整日期、时区或 ISO 时间；不能直接作为正式时间字段。 |
| 聊天页面 `useState` 新增消息 | 正式 Message 记录及其状态 | 目前仅页面运行期状态，不代表消息已保存、已发送或有后端状态。 |
| 当前单条线性 Mock 消息数组 | Branch 与分支可见消息路径 | 当前没有主支 / 子支、父支、fork 锚点或共享历史机制。 |
| 消息气泡 | Message 正文和可选附件的 UI 呈现 | UI 展示不是附件模型；消息状态目前也没有后端持久化。 |

## 12. 待确认事项

以下问题没有被本设计擅自定为正式规则：

1. **Conversation 与根支的约束实现：**每个 Character 恰有一个 Conversation、每个 Conversation 恰有一条根 Branch 及角色初始化流程创建二者均已确认。目标 SQLite 是否能在数据库层保证完整性仍待验证；唯一外键本身只能表达“至多一个”。
2. **Branch 其他约束实现：**父支与锚点属于同一 Conversation、锚点位于父支可见历史，以及无环，目标 SQLite / Migration 如何在数据库层验证和保证。
3. **分支默认编号：**`<1/2>` 的分子 / 分母含义、编号按全会话还是同父支计算、排序规则，以及编号是否每次读取计算。分支 ID 不作为显示编号。
4. **起点编辑范围：**修改分支起点时是否仅编辑正文，是否同时复制或更改附件；系统消息目前不在已确认的分支起点类型内。
5. **消息状态技术细节：**状态名称和发送者类型已确认；失败错误详情如何保存、重试次数是否持久化、哪些错误允许重试、并发重试如何防止状态倒退，以及后端确认 `sent` 和 `completed` 的具体时机仍待技术确认。
6. **重试审计：**重试更新同一条逻辑 Message 已确认；是否还需独立 Attempt 审计实体仍待确认。
7. **Message 必填内容校验：**是否允许无正文且无附件、纯附件消息的具体校验方式；sender / status 与附件 payload 的数据库约束形式。
8. **附件跨组细节：**三种 MessageAttachment 关联类型（`image`、`file`、`link`）均为 MVP 必需；图片 / 普通文件通过 `file_id` 引用第五组 `File.id`，链接通过 `link_url` 保存且不关联 File。link URL 校验、链接预览数据及未来 Sticker 类型仍待确认。
9. **消息完成时间：**角色生成完成时间是否未来加入 `completed_at`；所有已纳入数据库的时间戳统一使用 UTC ISO 8601。
10. **删除与保留：**本组不设计删除分支或独立消息删除；角色删除状态由 `Character.deleted_at` 统一控制，聊天数据查询须考虑所属角色状态，不要求子表重复设置角色删除标记。如何通过父级关系判断没有直接 `character_id` 的子表归属，以及文件永久删除后历史附件记录如何展示仍待确认。
11. **扩展消息类型：**`tool`、`tool_result` 或其他结构化消息类型是否需要，属于未来扩展讨论；不进入当前 MVP。

## 13. 文档与实现状态

本节保留第二组原始聊天数据设计以供追溯；与本文第 1—9 节不一致时以第 1—9 节为准。除第 1—9 节已明确确认的业务规则（包括消息状态及重试规则）外，候选约束、字段类型和实现机制仍需在目标 SQLite 环境审核后确认。MVP 阶段标记不代表代码、数据库、后端或 UI 已完成。真正的 Files、Diary、Memory、Shared Experience 和设备能力由各自数据组设计。



---

### 原始分组设计：DATA_MODEL_GROUP_03_CHARACTER_CONTENT.md

# 数据结构第 03 组：角色内容数据（Character Content）

## 1. 文档用途与设计范围

本文件设计每个角色的世界书和独立日记本，以及世界书条目、日记条目和日记备注：

- `Worldbook`：用户管理的角色世界书。
- `WorldbookEntry`：世界书中的一条设定、世界观、说话风格或规则。
- `CharacterDiary`：一个角色独立的日记本。
- `DiaryEntry`：角色创作的一篇日记。
- `DiaryNote`：用户或角色针对某篇日记添加的独立备注。

本设计遵循第一组基础身份数据和第二组聊天数据的命名与阶段规范。本文中的 SQLite 类型、关联约束和事务均是设计建议，不是已建立的数据库或已实现的功能。

本组不定义或实现 SQL、Schema 文件、Migration、Repository、Service、API、UI 或 AI 上下文组装。Memory 和 Shared Experience 属于第四组；File 属于第五组。只说明必要的跨组引用，不重新定义这些实体。

## 2. 全局命名规范与字段阶段

沿用前两组的全局规范：

- 数据库表名和字段名统一使用 `snake_case`；文档实体名使用 PascalCase。
- 本组建议表名使用复数 snake_case：`worldbooks`、`worldbook_entries`、`character_diaries`、`diary_entries`、`diary_notes`。
- 每张表主键使用 `id`。
- 外键采用被关联实体名加 `_id`，例如 `character_id`、`worldbook_id`、`character_diary_id`、`diary_entry_id`、`branch_id`。
- 涉及角色统一使用 `character_id`；引用第二组聊天分支时使用 `branch_id`。
- 创建时间使用 `created_at`，更新时间使用 `updated_at`，仅在确实有意义时添加。
- 所有主键使用 UUID v4 并以 SQLite `TEXT` 保存；数据库时间戳统一使用 UTC ISO 8601 `TEXT`，UI 展示时转换为设备本地时间。`entry_date` 是日记所属本地日期，不是时间戳。

字段阶段标记：

- **MVP 必需**：第一版数据结构正常支撑已确认能力所需的字段。仅已确认且标为 MVP 的持久化字段进入第一版数据库。
- **未来扩展**：为后续能力保留的候选字段或关系，不表示 MVP 建表。
- **待确认**：需求、类型或实现方式尚未确定；在确认前不应视作正式规则或 MVP 字段。

字段表中的约束是候选设计；数据库层约束、SQLite 兼容性及跨组事务将在完整数据模型和数据库阶段验证。本文件不生成 SQL。

## 3. 已确认业务规则与模块边界

### 3.1 Worldbook

1. 每个 `Character` 必须有且只有一本 `Worldbook`；一本 Worldbook 只属于一个 Character。
2. 世界书由用户管理，角色不能直接修改世界书内容。
3. 条目分类为 `character_setting`、`world_setting`、`speaking_style`、`rule`。分类值应便于未来扩展，但不建立复杂分类管理系统。
4. `character_setting` 保存人物设定；`world_setting` 保存世界背景；`speaking_style` 只针对线上聊天表达，不设计线下行为风格；`rule` 保存约束角色说话和行为的规则句。
5. 规则句分普通规则和强约束规则。强约束优先于普通规则；规则句总体优先于普通设定内容。规则始终适用于所属角色，不按分支、故事、场景或情境设范围；没有有效期字段。规则可以有例外说明。
6. 同一强度规则冲突时的处理策略尚未确定。
7. 条目可独立启用 / 停用。停用不等于删除；停用条目保留但不参与 AI 读取。
8. MVP 删除条目时进入回收站，可恢复；已删除条目不得参与 AI 读取。永久删除、批量恢复和完整回收站管理是未来扩展。
9. MVP 导入方式采用“导入后拆分为普通条目”。未来可保留导入包作为独立来源，并支持整体启用 / 停用及单独管理其中条目。
10. 未来 AI 上下文尽可能读取该角色所有启用条目；遇到上下文限制时，规则句必须读取，其他类别可智能检索。此为未来读取 / 上下文策略，不是新增数据实体或 MVP 智能检索要求。

### 3.2 CharacterDiary、DiaryEntry 与 DiaryNote

1. 每个 Character 必须有且只有一本独立的 `CharacterDiary`；不同角色的日记互不混合。
2. `DiaryEntry` 由角色创作。用户不能修改日记原文；角色也不通过编辑旧原文补充后来的想法。
3. MVP 日记条目只需要日期和正文，不要求标题，不限制同一天篇数。
4. 日记可来自当前聊天分支的上下文，也可为角色独立记录。`branch_id` 用于标记来源上下文，可以为空；它不限制日记可见性。
5. 日记列表跨分支共享：切换聊天分支后仍能看到该角色全部日记。未来可按来源分支筛选，但不是 MVP 能力。
6. 日记未来可以关联 Shared Experience 或聊天 Message，但不是 MVP 的必要关系。
7. 用户和角色都可以在已有日记旁添加独立备注。备注保存作者类型、正文和创建时间；备注不会修改或代替日记原文。
8. `DiaryNote` 的作者类型至少区分 `user` 和 `character`；作者必须分别是用户或该日记所属角色。具体身份验证由实现阶段处理。
9. 多轮评论 / 回复是未来扩展；MVP 的 DiaryNote 不是多层评论系统。

### 3.3 与其他数据类别的边界

- **Worldbook**：用户管理、供 AI 理解角色设定并遵循表达和规则约束的内容。
- **CharacterDiary**：角色自己创作的时间记录，保留当时的想法和经历。
- **Memory**：属于第四组，偏向供 AI 后续互动使用的记忆信息。
- 三者独立保存；日记不自动成为 Memory，Worldbook 规则不自动成为 Memory，Memory 也不能替代原始聊天记录或角色日记。

## 4. 实体职责与关系概览

| 实体 | 职责 | 核心关系 |
|---|---|---|
| `Worldbook` | 保存一个角色的用户管理型世界书容器。 | 每本属于一个 Character；每个 Character 恰有一本。 |
| `WorldbookEntry` | 保存一条可独立分类、启停、编辑、回收和恢复的内容。 | 属于一本 Worldbook；一个 Worldbook 可有多条。 |
| `CharacterDiary` | 保存一个角色独立日记本的容器。 | 每本属于一个 Character；每个 Character 恰有一本。 |
| `DiaryEntry` | 保存角色创作的不可改写原文、日期和可选来源聊天分支。 | 属于一本 CharacterDiary；可选关联一个第二组 Branch。 |
| `DiaryNote` | 为单篇日记增加由用户或角色创建的独立补充备注。 | 属于一篇 DiaryEntry；一篇日记可有多条备注。 |

`Character`、`Branch`、`Message`、`SharedExperience`、`Memory` 和 `File` 是其他组实体；本文只引用，不重新设计其字段。

## 5. 字段设计

SQLite 类型为候选表示。每个字段均标有阶段；表中的 `NULL` 含义和默认值在说明中标明。标为“待确认”的候选字段在确认前不应进入 MVP 数据库。

### 5.1 Worldbook（世界书）

| 字段 | SQLite 候选类型 | 可空 | 建议默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | — | MVP 必需 | 世界书主键。 |
| `character_id` | `TEXT` | 否 | — | MVP 必需 | 对应第一组 `Character.id` 的外键；唯一，表示一个角色至多有一本世界书。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 世界书容器创建时间。 |

候选约束：`id` 为主键；`character_id` 为 `UNIQUE NOT NULL` 外键，引用第一组 Character。Worldbook 本身没有可编辑标题、状态或正文，因此不建议机械增加 `updated_at`；条目有独立的创建和更新时间。

### 5.2 WorldbookEntry（世界书条目）

| 字段 | SQLite 候选类型 | 可空 | 建议默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | — | MVP 必需 | 世界书条目主键。 |
| `worldbook_id` | `TEXT` | 否 | — | MVP 必需 | 所属 Worldbook 的外键。 |
| `title` | `TEXT` | 否 | — | MVP 必需 | 条目标题。 |
| `content` | `TEXT` | 否 | — | MVP 必需 | 条目正文；设定、背景、说话风格、规则句均以条目内容保存。 |
| `category` | `TEXT` | 否 | — | MVP 必需 | 分类；MVP 候选值为 `character_setting`、`world_setting`、`speaking_style`、`rule`。 |
| `is_enabled` | `INTEGER` | 否 | `1` | MVP 必需 | 独立启用状态；`1` 启用、`0` 停用。停用条目保留但不进入读取范围；从回收站恢复时设为 `0`，须用户手动启用。 |
| `rule_strength` | `TEXT` | 是 | 非 rule 为 `NULL` | MVP 必需 | 仅 `category = 'rule'` 时使用，候选值 `normal`、`strong`；其他类别为 `NULL`。强约束优先于普通规则。 |
| `exception_notes` | `TEXT` | 是 | `NULL` | MVP 必需 | 规则可选的例外说明；没有例外时为空。 |
| `deleted_at` | `TEXT` | 是 | `NULL` | MVP 必需 | 回收站软删除时间；`NULL` 表示未删除，非空表示已进入回收站。恢复时清空此字段并默认将 `is_enabled` 设为 `0`。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 条目首次创建时间。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 条目最后一次内容或状态更新时间；编辑、停用、回收 / 恢复时更新。 |

候选约束及语义：

- `id` 为主键；`worldbook_id` 外键引用 `Worldbook.id`。
- `category` 候选允许值为四个已确认分类。字段值采用字符串，避免为未来分类引入复杂分类表；新增分类需要后续确认。
- `rule_strength` 只对规则句有意义。建议在应用校验或经数据库阶段确认的约束中要求：`category = 'rule'` 时为 `normal` 或 `strong`，其他类别必须为 `NULL`。这项跨字段约束为候选，不在本次实现。
- 规则读取优先级建议为 `rule` 高于普通设定类别；规则内部 `strong` 高于 `normal`。相同强度规则冲突的具体处理待确认。
- AI 读取集合须同时满足所属角色未删除、`is_enabled = 1` 且该条目自身 `deleted_at IS NULL`。停用和条目独立删除分别表示“保留但不读取”与“已移入条目回收站”；已删除条目即使 `is_enabled = 1` 也不得读取。
- 恢复条目时清除 `deleted_at`，并将 `is_enabled` 设为 `0`；恢复后的条目默认停用，用户必须手动重新启用后才参与 AI 读取。
- `deleted_at` 允许恢复软删除；永久删除及回收站清理策略不是 MVP 要求。

### 5.3 CharacterDiary（角色日记本）

| 字段 | SQLite 候选类型 | 可空 | 建议默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | — | MVP 必需 | 日记本主键。 |
| `character_id` | `TEXT` | 否 | — | MVP 必需 | 对应第一组 `Character.id` 的外键；唯一，表示一个角色至多有一本日记本。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 日记本创建时间。 |

候选约束：`id` 为主键；`character_id` 为 `UNIQUE NOT NULL` 外键。日记本没有需要独立编辑的标题或正文；最近更新可从条目推导，因此当前不建议加入 `updated_at`。

### 5.4 DiaryEntry（日记条目）

| 字段 | SQLite 候选类型 | 可空 | 建议默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | — | MVP 必需 | 日记条目主键。 |
| `character_diary_id` | `TEXT` | 否 | — | MVP 必需 | 所属 CharacterDiary 的外键。 |
| `entry_date` | `TEXT` | 否 | 创建时提供 | MVP 必需 | 日记所属的本地日期，候选格式 `YYYY-MM-DD`；可与记录实际创建的 `created_at` 不同。 |
| `content` | `TEXT` | 否 | — | MVP 必需 | 角色创作的日记原文；保存后不可由用户或角色编辑覆盖。 |
| `branch_id` | `TEXT` | 是 | 无来源时为 `NULL` | MVP 必需 | 可选引用第二组 `Branch.id`，标记生成该日记时的来源聊天分支；不限制该日记在其他分支或日记列表中的可见性。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 日记记录实际创建时间，以 UTC ISO 8601 保存；与本地日记所属日期 `entry_date` 分开。 |
| `message_id` | `TEXT` | 是 | — | 未来扩展 | 如未来要精确关联触发日记的聊天消息，可引用第二组 `Message.id`；MVP 不建立此关联。 |
| `generation_source` | 待设计 | — | — | 待确认 | 是否需要记录除 `branch_id` 外的额外生成来源信息，尚未确定。 |

日记与共同体验的未来关联通过独立 `DiaryEntrySharedExperience` 关联表表达，不在 `DiaryEntry` 上放单个 `shared_experience_id`。一篇日记可关联多条体验，一条体验也可关联多篇日记；属于未来扩展，不进入第一版数据库。

`updated_at` 不列为字段：DiaryEntry 原文不可编辑，不需要通过更新时间表示原文修改。若未来条目有其他可变元数据，再按实际用途讨论更新时间。MVP 不加入标题。

候选约束：`character_diary_id` 外键引用 `CharacterDiary.id`；`branch_id` 若非空，引用第二组 Branch。分支是来源标记而非可见性 ACL。日记条目不按 Branch 分区；查询某角色日记时应返回该日记本的全部条目，不因当前聊天分支而筛除。

### 5.5 DiaryNote（日记备注）

| 字段 | SQLite 候选类型 | 可空 | 建议默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | — | MVP 必需 | 备注主键。 |
| `diary_entry_id` | `TEXT` | 否 | — | MVP 必需 | 所属 DiaryEntry 的外键。 |
| `author_type` | `TEXT` | 否 | 创建时提供 | MVP 必需 | 备注作者类型；候选值为 `user`、`character`。 |
| `content` | `TEXT` | 否 | — | MVP 必需 | 独立备注正文；不修改日记原文。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 备注创建时间。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 备注最后更新时间；创建时与 `created_at` 一致，作者编辑自己的备注时更新。 |
| `author_user_id` | `TEXT` | 是 | — | 未来扩展 | 若未来建立 User 实体 / 多用户场景，可引用用户 ID；当前项目身份模型未定义 User 表，不进入 MVP。 |

候选约束：`diary_entry_id` 外键引用 `DiaryEntry.id`。`author_type` 只区分作者种类：`user` 表示当前应用用户；`character` 表示该日记所属的角色。当前没有单独的 User 实体，且日记本已关联角色，所以角色作者 ID 可由 `DiaryEntry -> CharacterDiary -> Character` 推导，不重复保存角色 ID。

作者合法性要求已确认，但仅凭简单字段无法自动证明作者就是应用用户或日记所有者。具体数据库约束、写入授权及若未来多用户时的用户 ID 关联方式，需在实现及身份 / 权限整合阶段确认。

DiaryNote 是 MVP 独立补充，作者可编辑和删除自己的备注；编辑时更新 `updated_at`。不实现回复链、父备注、评论线程或多轮互动。日记原文 `DiaryEntry.content` 仍不可编辑。

### 5.6 DiaryEntrySharedExperience（日记与共同体验关联，未来扩展）

该关联表表达 DiaryEntry 与 SharedExperience 的多对多关系，不复制日记或体验内容。每篇日记可关联任意多条体验，每条体验可关联任意多篇日记；MVP 不建立此表。

| 字段 | SQLite 候选类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | 未来扩展 | UUID v4 关联记录主键。 |
| `diary_entry_id` | `TEXT` | 否 | 未来扩展 | 引用 `DiaryEntry.id`。 |
| `shared_experience_id` | `TEXT` | 否 | 未来扩展 | 引用 `SharedExperience.id`。 |

候选唯一约束为 `UNIQUE(diary_entry_id, shared_experience_id)`，避免重复关联。跨角色一致性、删除与恢复关联行的策略需在实现前确定。

## 6. 实体关系与 ER 图

图中 `Character` 属于第一组；`Branch`、`Message` 属于第二组；`SharedExperience` 属于第四组。图只表示本组外键引用，不重新定义这些实体。

```mermaid
erDiagram
    CHARACTER ||--|| WORLDBOOK : "每角色一本"
    WORLDBOOK ||--o{ WORLDBOOK_ENTRY : "条目"
    CHARACTER ||--|| CHARACTER_DIARY : "每角色一本"
    CHARACTER_DIARY ||--o{ DIARY_ENTRY : "日记"
    DIARY_ENTRY ||--o{ DIARY_NOTE : "独立备注"
    BRANCH o|--o{ DIARY_ENTRY : "可选来源 branch_id"
    MESSAGE o|--o{ DIARY_ENTRY : "未来可选关联"
    DIARY_ENTRY ||--o{ DIARY_ENTRY_SHARED_EXPERIENCE : "未来多对多"
    SHARED_EXPERIENCE ||--o{ DIARY_ENTRY_SHARED_EXPERIENCE : "未来多对多"
```

- `Character -> Worldbook` 和 `Character -> CharacterDiary` 在业务上均是强制一对一：每个 Character 恰有一本；一本只归属一个 Character。
- `Worldbook -> WorldbookEntry`、`CharacterDiary -> DiaryEntry`、`DiaryEntry -> DiaryNote` 均是一对多；父实体可以暂时没有子记录。
- `DiaryEntry.branch_id` 可空，因此一篇日记可以没有来源分支，或最多关联一个来源 Branch；一个 Branch 可成为多篇日记的来源。
- `Message` 可选关联仍为未来扩展；DiaryEntry 与 SharedExperience 的未来关联通过 `DiaryEntrySharedExperience` 表实现多对多，MVP 不建该表。
- ER 图显示的是关系候选；强制“每个 Character 至少有一个 Worldbook / CharacterDiary”的实现需由创建流程保证，唯一外键本身只能保证至多一个。

## 7. 关键业务约束与处理流程

### 7.1 每个角色创建世界书和日记本

`UNIQUE(character_id)` 可以防止一个角色出现多本 Worldbook 或多本 CharacterDiary，但不能单独阻止角色没有对应记录。

建议角色创建 / 初始化流程在一个完整事务中创建第一组要求的角色身份记录、第二组的唯一 `Conversation` 及其唯一根 `Branch`（根支 `parent_branch_id` 和 `fork_message_id` 均为 `NULL`）、第五组根据有效 App 默认模型创建的 `ModelConfig`，并同时创建：

1. 一条 `Worldbook`，其 `character_id` 指向该 Character。
2. 一条 `CharacterDiary`，其 `character_id` 指向该 Character。

若任一步失败，整体回滚，不留下不完整的角色、聊天会话 / 根支、主页历史、模型配置或内容容器。第一至第五组的具体跨模块创建服务与 SQLite 事务接口尚未实现；事务能否覆盖所有关联表、目标 Expo SQLite 约束兼容性需在数据库阶段验证。

### 7.2 Worldbook 条目读取和状态

用户管理世界书条目；角色不能直接新增、编辑、启用、停用、删除或恢复条目。MVP 的 AI 可读集合只包含角色未删除、条目同时启用且条目自身未删除的记录。角色级 `Character.deleted_at` 与 `WorldbookEntry.deleted_at` 是独立状态；恢复角色不清除条目自身此前独立产生的删除状态。建议规则优先顺序：

1. `category = 'rule'` 的规则句优先于普通设定内容。
2. 在规则句中，`rule_strength = 'strong'` 高于 `normal`。
3. 停用条目不参与读取；回收站条目也不参与读取，即便条目仍标记为启用。

具体 AI 上下文组装不是本组数据字段，也不要求 MVP 实现检索。未来若上下文容量有限，必须读取规则句，再对其他类别进行智能检索。

删除条目时设置其自身 `deleted_at`，保留记录以支持恢复；停用只更改 `is_enabled`。条目删除、条目停用和角色级删除是不同状态，不能互相代替。单独恢复条目时清除该条目的 `deleted_at` 并默认设为停用 (`is_enabled = 0`)；用户必须手动重新启用后才参与 AI 读取。恢复角色只清除 `Character.deleted_at`，不改动条目的 `deleted_at` 或 `is_enabled`。

### 7.3 导入边界

- **MVP：**导入后解析为普通 `WorldbookEntry` 记录；每条条目仍由世界书独立启用 / 停用、编辑或移入回收站。不建立导入包实体或来源管理字段。
- **未来扩展：**可设计独立导入来源 / 导入包，让来源可整体启用 / 停用，同时仍可管理所含条目。是否需要来源实体、如何处理来源条目被单独编辑或删除，留待未来设计。

### 7.4 日记原文和备注

- `DiaryEntry.content` 是角色原文；不能通过编辑覆盖，也不能将新感悟写回旧内容。
- 用户和角色的新想法分别创建独立 `DiaryNote`，作者通过 `author_type` 标记；作者可编辑、删除自己的备注，编辑须更新时间。
- 日记条目及备注按创建时间 / 日记日期显示的具体排序规则尚待确认；`entry_date` 保存日记所属本地日期，`created_at` 保存 UTC 实际创建时间；不限制一天的条目数。
- 不同 Branch 的来源仅保存在 `DiaryEntry.branch_id`，日记列表始终跨分支共享可见。未来按 Branch 筛选是可选功能，不改变条目归属。
- 用户评论日记、角色回复用户及多轮讨论属于未来评论互动能力，不将 MVP 备注扩展成多层树形结构。

## 8. Worldbook、Diary 与 Memory 的数据边界

| 数据类别 | 主要归属与用途 | 不应被误当作 |
|---|---|---|
| Worldbook | 用户管理的角色设定、世界观、线上说话风格及规则，供 AI 理解和遵循。 | 角色日记、聊天消息或长期互动 Memory。 |
| CharacterDiary / DiaryEntry | 角色创作的日记原文，记录某一时间的想法与经历。 | 自动生成的 Memory 或 Worldbook 设定。 |
| Memory | 第四组定义，提供后续互动所需的记忆信息。 | 原始聊天记录、Worldbook 条目或 DiaryEntry 的替代品。 |

未来可以建立有明确外键的引用关系，但不能因内容主题相似就合并存储。第三组不新增 Memory 或 Shared Experience 表。

## 9. 与其他数据组的关系

### 9.1 第一组：基础身份数据

- `Worldbook.character_id`、`CharacterDiary.character_id` 引用第一组 `Character.id`。
- 本组不重复定义 Character，也不改变一角色一本 Worldbook / 一角色一本 CharacterDiary 的规则。
- 第一组将 Character 的 `background`、`personality`、`speaking_style` 列为未来扩展；本组 Worldbook 的 `character_setting` 和 `speaking_style` 也保存 AI 使用的设定。全局整合时需明确：
  - `CharacterProfile`：角色主页展示资料。
  - `Worldbook`：供 AI 使用的角色设定、背景、性格、说话风格和规则。
  - `Character`：基础身份数据；其与 Worldbook 中设定字段的唯一权威来源、重复和同步策略尚未由本组解决。
- 不修改第一组数据结构或文档。

### 9.2 第二组：聊天数据

- `DiaryEntry.branch_id` 可选引用第二组 `Branch.id`，标记来源聊天上下文。
- `branch_id` 为空表示日记不是从某条聊天分支生成；该字段不是日记可见性限制。所有日记在角色日记本中跨分支共享。
- 未来可选关联第二组 `Message.id`，精确指向触发日记的消息；MVP 不建立 `message_id`。
- 不修改第二组 Branch 或 Message 定义。

### 9.3 第四组：互动数据

- Shared Experience 可作为未来的可选日记关联；本组不定义其实体、字段或业务语义。
- Memory 属于第四组。日记条目不会自动成为 Memory；如何从日记 / 聊天中形成或关联 Memory 留待第四组。

### 9.4 第五组：系统管理与设备能力

- 日记图片、附件、导入文件等未来可引用第五组 File；MVP 不建立文件关联或未确认的文件管理表。
- 导入内容的安全校验、文件存储和备份由第五组负责；世界书只负责保存解析后的普通条目内容。

## 10. 当前 Mock Data 与正式数据的区别

当前 mobile 主要是静态 UI 和 Mock Data；相关占位入口见 `mobile/src/app/features/worldbook/[characterId].tsx`、`mobile/src/app/features/diary/[characterId].tsx`、`mobile/src/app/characters/[characterId].tsx` 及 `mobile/src/app/features/index.tsx`。这些页面显示角色名称、模块入口或占位文案，不是实际世界书、日记或备注记录。

当前 `mobile/src/constants/mock-data.ts` 定义联系人与线性聊天消息；`mobile/src/constants/profile-mock-data.ts` 定义主页资料 Mock。代码中没有 Worldbook、WorldbookEntry、CharacterDiary、DiaryEntry、DiaryNote 或相应条目 Mock 类型。

| 当前代码 / UI | 未来正式数据映射建议 | 差异说明 |
|---|---|---|
| 每个联系人 / 角色的 `characterId` 路由参数 | 关联第一组 `Character.id`，进而定位该角色的 Worldbook 和 CharacterDiary | 当前路由 ID 实际沿用 Mock slug，第一组已说明正式 `Contact.id` 与 `Character.id` 分离。正式数据应使用角色 ID 定位内容容器。 |
| 世界书占位页标题及功能中心入口 | `Worldbook` 的角色归属与管理入口 | 当前没有世界书容器记录或条目数据。未来每个 Character 对应一本 Worldbook。 |
| 世界书静态文本（尚无） | 多条 `WorldbookEntry` | 未来 Mock 应覆盖四类 `category`、规则强度、启停和回收站状态；不能将分类或条目状态伪装成当前已有功能。 |
| 角色日记占位页显示“独立日记本” | `CharacterDiary` | 当前仅按角色主页 Mock 显示角色昵称，没有实际日记本数据；未来每个 Character 有独立日记本。 |
| 日记条目（尚无） | 多条 `DiaryEntry` | 未来 Mock 可包含 `entry_date`、`content` 和可选 `branch_id`；目前没有分支来源或日记正文。 |
| 日记备注（尚无） | 多条 `DiaryNote` | 未来 Mock 可区分 `author_type = user` / `character`；当前代码没有备注或评论数据。 |
| `mockConversations` / `ChatMessage` | 未来 `DiaryEntry.branch_id` 或可选 `message_id` 的来源 | 当前线性聊天 Mock 没有第二组 Branch 实体，不可把联系人 slug 或聊天数组键误当作 branch ID。 |

Mock 映射只用于未来设计与测试数据规划；不要求本次修改任何 Mock 源码。

## 11. 安全与权限边界

- Worldbook 是用户管理的数据。角色不能直接修改世界书条目；AI 读取条目不等于获得写入权限。
- DiaryEntry 原文由角色创作且不可由用户编辑；后续新想法通过独立备注，不覆盖原文。
- DiaryNote 允许用户和角色两类作者。写入时应验证用户身份及角色是否为该 DiaryEntry 所属 Character；验证实现及身份模型待确认。
- 回收站条目不得参与 AI 读取，避免已删除内容继续影响角色上下文。
- 导入世界书内容和未来文件视为外部输入；应在后续实现中进行适当解析和安全处理。本组不实现导入器、文件处理或外部服务访问。
- 本组不保存模型服务商 API Key。真实密钥遵循前两组和项目交接文档的安全边界，不进入手机源码、普通 SQLite 或 GitHub。

## 12. 待确认事项与跨组整合注意

以下问题尚未由已确认规则决定；确认前不应被当作 MVP 规则：

1. **规则冲突：**同一 `rule_strength` 的规则句彼此冲突时如何处理；分类与强度的跨字段约束如何在目标数据库中落实。
2. **回收站技术实现：**恢复条目后默认停用已确认；未来永久删除、批量恢复、清理期限和回收站管理方式待确认。
3. **导入来源：**未来导入包 / 来源实体是否必要；来源整体开关与条目独立编辑、停用、删除之间的优先关系。
4. **日记日期：**`entry_date` 已确定保存日记所属本地日期，与 UTC `created_at` 分开；用户跨时区时本地日期如何呈现仍待明确。
5. **日记标题：**MVP 不需要标题；如果未来产品要求标题，再确认是否增加可选字段。
6. **来源信息：**除 `branch_id` 外，是否需要记录额外的日记生成来源、生成流程或触发信息。
7. **Branch 外键：**目标数据库如何保证非空 `branch_id` 确实存在、与 `DiaryEntry` 所属角色的 Conversation 相符，以及 Branch 删除时的引用处理。
8. **跨模块日记关联：**`DiaryEntry` 与 `SharedExperience` 的多对多实体已定为未来扩展；具体跨角色数据库约束、删除和恢复关联行的策略待确认。与第二组 `Message` 的精确关联仍属未来议题。
10. **备注作者约束：**如何确保 `author_type = 'user'` 对应当前用户，`author_type = 'character'` 对应该日记所属角色；未来若加入多用户 / User 实体，是否增加用户外键。
11. **角色数据权威来源：**第一组 Character 未来扩展字段与 Worldbook 的设定内容如何分工，避免背景、性格和说话风格重复或产生冲突；需在全局整合阶段讨论，不修改第一组文档。
12. **容器创建完整性：**目标数据库如何在创建或初始化 Character 时确保恰好各有一个 Worldbook 和 CharacterDiary；唯一外键只能限制“至多一个”。
13. **日记显示排序：**日记列表的排序首选 `entry_date` 还是创建时间；当前只确认日期字段且同一天可多篇，没有确认排序次序。

## 13. 数据完整性与事务注意事项

- `Worldbook.character_id` 和 `CharacterDiary.character_id` 分别唯一，可限制每个 Character 至多有一个对应容器；数据库唯一约束不能单独保证每个 Character 至少有一个。
- 建议在 Character 创建 / 初始化流程中同步创建 Worldbook 和 CharacterDiary，并在同一事务中确保成功或整体回滚。跨第一组身份表及其他模块的事务边界、目标 Expo SQLite 支持和迁移策略需数据库阶段验证。
- `WorldbookEntry.worldbook_id`、`DiaryEntry.character_diary_id` 和 `DiaryNote.diary_entry_id` 应为非空外键。父记录删除策略和历史 / 回收站保留方式需完整数据模型统一决定。
- `DiaryEntry.branch_id` 为空是合法情况；非空时应引用第二组 Branch。普通外键不能单独保证 Branch 属于该 DiaryEntry 所属角色的 Conversation，需在整合与实现阶段评估跨表校验。
- 条目独立软删除通过自身 `deleted_at` 表示；不能用 `is_enabled = 0` 或角色级 `Character.deleted_at` 代替。恢复和清理操作需保持条目不意外进入 AI 读取；无直接 `character_id` 的内容如何查询其角色状态，留待技术设计验证。
- DiaryEntry 原文按不可变内容处理；DiaryNote 作者可编辑自己的备注，更新 `updated_at`，且可删除自己的备注。

## 14. 文档与实现状态

本文件是第三组角色内容数据设计，不代表真实世界书、日记、备注、AI 读取或回收站功能已经实现。当前 UI 页面是占位页；当前 Mock Data 不包含本组实体。MVP、未来扩展和待确认字段按各表标记区分。任何候选约束、跨组外键及事务均需在完整数据模型整合后审阅，再进入数据库设计阶段。



---

### 原始分组设计：DATA_MODEL_GROUP_04_INTERACTION.md

# 数据结构第 04 组：互动数据（Interaction Data）

## 1. 文档目的与范围

本文件设计 AI-phone 的互动数据：

- `Memory`：某个角色认为值得在后续互动中保留的记忆。
- `SharedExperience`：用户与角色共同经历的一次活动的结构化记录。
- 三种来源关联：记忆与消息、记忆与共同体验、共同体验与消息之间的关联。
- `MemoryRevision`、`MemorySyncTask`：仅作为需要外部记忆引擎验证后的候选扩展，不属于已确认的 MVP 表。

本文件沿用第一至第三组的数据命名和阶段规范，不重新定义 `Character`、`Conversation`、`Branch`、`Message`、`CharacterDiary` 或 `DiaryEntry`。聊天原文仍由第二组保存；日记原文仍由第三组保存。本组只保存互动记忆、共同体验及跨组引用。

本文件只进行分析和设计，不代表已创建数据库、SQL、Migration、Repository、Service、Memory Adapter、外部记忆服务或相关 UI。

## 2. 项目背景与设计目标

AI-phone 是面向 Android 的 AI 角色互动应用。一个角色对应一个联系人和一个聊天会话；一个会话有树状分支，分支共享继承的聊天消息，但不同分支的后续上下文和记忆需要隔离。

第四组的核心目标：

1. 将“共同发生的活动”与“AI 认为值得记住的信息”分开保存。
2. 让 `Memory`、`SharedExperience` 可以关联原始 `Message`，但不复制聊天正文。
3. 未来通过明确的多对多关联表，让共同体验可以关联多篇角色日记，一篇日记也可关联多次体验。
4. 由 AI-phone 自己的数据库保存 Memory 和 SharedExperience 原始业务数据及关系，不把业务真源交给可替换的外部引擎。
5. 通过 Memory Adapter 接入候选记忆引擎，并在引擎不可用时不影响普通聊天。
6. 第一版只管理和读取当前聊天分支的 Memory / SharedExperience；Memory 不自动继承祖先分支记忆、不在兄弟分支间自动共享分叉后新记忆，也不实现跨分支合并、同步或继承。未来方向是共享源自分叉前共享历史的祖先 Memory，同时保持分叉后新 Memory 隔离；不复制 Memory，具体判定和实现另行设计。

## 3. 已确认业务规则与模块边界

### 3.1 SharedExperience

1. 用户与角色共同使用手机进行的活动都可以成为共同体验，例如一起看电影、听音乐、浏览网页或社交软件。
2. AI 可以判断活动是否值得保存以及体验何时结束；若没有值得保存的内容，可以不创建记录。
3. 用户也可以主动创建共同体验。
4. 用户和 AI 都可以修改共同体验；只保留最新内容，不要求保存每次修改的历史版本。
5. 用户可以独立删除共同体验；删除后进入可恢复回收站。AI-phone 数据库保存业务数据和回收站真状态；外部引擎不得替代本地真源。
6. 不增加复杂状态系统。
7. 共同体验中的聊天原文继续保存在第二组 `Message`；本组只通过关联表引用相关消息。
8. MVP 共同体验按当前聊天分支管理；功能中心创建且无当前 Branch 时，用户选择一个已有分支作为归属。复杂跨分支继承不属于 MVP。

### 3.2 Memory

1. `Memory` 和 `SharedExperience` 是不同实体：体验记录共同发生了什么；记忆记录 AI 认为以后值得保留的内容。
2. AI 可以从聊天、共同体验及其他值得保留的信息中创建记忆；用户可以查看、添加、修改和删除记忆。
3. AI 和用户都可以看到记忆。用户可以通过修改记忆来纠正 AI 的错误认知或补充信息。
4. 记忆需要记录重要程度，并需要考虑随时间淡化或遗忘；淡化算法不在本组自行确定。
5. 新记忆与旧记忆不一致时，不得仅因冲突而覆盖旧记忆；应能保留不同时间形成的认知。
6. 用户独立删除 Memory 时进入可恢复回收站；Memory / SharedExperience 的原始业务数据和回收站真状态由 AI-phone 自己的数据库负责，外部引擎不能替代本地业务真源。
7. 删除角色时，该角色相关的 Memory 和 SharedExperience 必须进入可恢复状态；采用第一组 `Character.deleted_at` 角色级统一标记，不要求批量改写每条子记录的独立删除状态。恢复角色只清除角色级标记，不清除 Memory / SharedExperience 自身此前独立产生的删除状态。外部引擎状态同步和最终清理期限仍待确定。
8. MVP 中每条 Memory 通过 `branch_id` 归属于一个 Branch，只管理和读取当前分支的 Memory；不自动继承祖先分支 Memory，不在兄弟分支间自动共享分叉后新 Memory，也不实现跨分支合并、同步或继承。未来方向是允许共享来源于分叉前共享历史的祖先 Memory，分叉后产生的新 Memory 继续隔离，且不复制同一条 Memory。
9. 未来若实现祖先 Memory 共享，需依据 Branch 分支关系及 Memory 来源判断可见范围；仅凭时间戳不能可靠决定所属分支。具体判定规则和数据结构仍待设计，MVP 不做递归继承。

### 3.3 与前三组的关系

- 第一组 `Character` 是角色统一身份；本组角色外键统一使用 `character_id`，不改动 `Contact` 与 `Character` 的一对一规则。
- 第二组一个角色只有一个 `Conversation`；分支由 `Branch` 表达，消息原文由 `Message` 保存。分支继承消息不复制数据。
- 第三组每个角色有一本 `CharacterDiary`；`DiaryEntry` 原文不可修改，`DiaryNote` 是独立备注。
- 第三组与本组统一采用未来扩展的 `DiaryEntrySharedExperience` 关联表表达多对多，不在 DiaryEntry 放单个 `shared_experience_id`。
- 世界书、角色主页、消息附件、Files、设备权限、音乐 / 网页活动执行均不由本组重新设计。

## 4. 命名规范、ID 与阶段标记

沿用第一组全项目规范：

- 表名和字段名统一使用 `snake_case`；文档实体名使用 PascalCase。
- 每张表主键统一为 `id`。
- 外键使用被关联实体名加 `_id`，例如 `character_id`、`branch_id`、`message_id`、`memory_id`、`shared_experience_id`。
- 涉及角色统一使用 `character_id`；不得用 `contact_id` 替代角色外键。
- 创建、更新时间使用 `created_at`、`updated_at`，仅在确实有用途时加入。
- 所有主键使用 UUID v4 并以 SQLite `TEXT` 保存；数据库时间戳统一使用 UTC ISO 8601 `TEXT`，UI 展示时转换为设备本地时间。
- 本文件的外键、唯一性和检查规则均为候选设计；不生成 SQL，也不声称目标 Expo SQLite 已验证。

阶段标记：

- **MVP 必需**：第一版数据结构支撑已确认能力必须具备的字段。
- **未来扩展**：有明确后续用途，但暂不要求第一版建表或实现。
- **待确认**：业务或技术规则尚未决定。
- **待外部项目验证**：是否由 Ombre Brain 等引擎提供、其 API 是否满足需求、或是否需要 AI-phone 自己保存该能力，尚须核实。该标记不等于已确认支持，也不等于不支持。

字段标记只描述数据设计阶段，不代表功能已经实现。尤其是标记为“待外部项目验证”的回收站、记忆历史和引擎同步字段，在归属确认前不进入 MVP 数据库。

## 5. 实体职责与字段设计

SQLite 类型为候选表示。每个字段均列明 NULL、候选约束 / 默认值、阶段与用途；关联表也遵循主键 `id` 规范。所有跨组引用均需在完整数据模型整合及目标数据库验证阶段确认。

### 5.1 Memory（角色记忆）

`Memory` 保存角色可用于未来互动的信息。AI-phone 数据库中的记录是本应用的业务真源；外部引擎只能作为检索、整理或淡化能力提供方，不能成为唯一副本。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | AI-phone 内部稳定记忆 ID；不使用 Ombre Brain 的 bucket ID 作为本地业务主键。 |
| `character_id` | `TEXT` | 否 | 外键，引用第一组 `Character.id` | MVP 必需 | 记忆所属角色。不同角色的数据必须隔离。 |
| `branch_id` | `TEXT` | 否 | 外键，引用第二组 `Branch.id` | MVP 必需 | 该记忆唯一归属的聊天分支。MVP 只管理和读取当前分支记忆，不自动继承祖先分支记忆；未来可按分叉前共享历史来源共享祖先记忆，分叉后新记忆保持隔离。 |
| `content` | `TEXT` | 否 | 无默认值 | MVP 必需 | 记忆正文。和原始聊天消息、日记正文、共同体验记录分开保存。 |
| `importance` | `INTEGER` | 否 | 默认值及取值范围待确认 | MVP 必需 | 记忆重要程度。需要持久化；评分尺度、是否允许用户手动调整及其与外部引擎评分的映射待确认。 |
| `created_by_type` | `TEXT` | 否 | 候选值 `user`、`character` | MVP 必需 | 记录由用户主动添加，或由角色 / AI 创建。AI 的写入身份在数据中表示为对应角色。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 本条记忆被记录的时间，用于区分不同时期形成的认知；不是自动衰减分数。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 记忆最后一次被用户或 AI 修改的时间。只保留当前内容还是同时保存修订历史，待外部项目验证。 |
| `deleted_at` | `TEXT` | 是 | 默认 `NULL` | MVP 必需 | Memory 自身被用户独立删除并进入本地可恢复回收站的时间。角色删除由 `Character.deleted_at` 控制，不要求更新此字段；本地数据库为业务真源，外部引擎只能同步独立删除状态。 |
| `archived_at` | `TEXT` | 是 | 默认 `NULL` | 待外部项目验证 | 如果外部引擎的自然淡化归档需要同步到本地，再评估是否保存。不得与用户主动删除 / 回收站混为同一状态。 |

候选约束与说明：

- `character_id`、`branch_id` 必须对应有效角色和分支；并须保证 `branch_id` 属于该 `character_id` 的 `Conversation`。普通外键不能单独验证这一跨表归属。
- `importance` 是已确认的业务信息；具体范围、评分来源、默认值和外部引擎映射尚待确认，不将 Ombre 的数值范围直接定为 AI-phone 规则。
- 与旧记忆冲突的新认知应创建独立 `Memory`，保留各自的 `created_at`。普通的明确纠错可以修改当前记忆，但是否需要为该修改保留历史由修订历史规则决定。
- 一条 Memory 可以没有来源关联（例如用户手动补充），也可以关联多条消息和多条共同体验。
- 不在 Memory 表存储完整聊天原文或重复的共同体验正文。
- Memory 用户独立删除时以自身 `deleted_at` 进入本地可恢复回收站；随角色删除时由 `Character.deleted_at` 统一控制可见性，不要求更新 Memory 行。外部引擎不得替代本地记录。`archived_at` 仍待外部项目验证；自然衰减归档不等价于删除、回收站或物理删除。
- `Memory.deleted_at` 表示 Memory 自身独立删除状态；角色删除由 `Character.deleted_at` 控制可见性，不要求更新所有 Memory 行。恢复角色只清除角色级标记，不清除 Memory 自身的 `deleted_at`。

### 5.2 SharedExperience（共同体验）

`SharedExperience` 保存用户与角色共同经历的结构化概要。它不是聊天记录，也不是日记或记忆。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 共同体验主键。 |
| `character_id` | `TEXT` | 否 | 外键，引用第一组 `Character.id` | MVP 必需 | 与角色共同经历此活动的角色。 |
| `branch_id` | `TEXT` | 否 | 外键，引用第二组 `Branch.id` | MVP 必需 | 体验所属分支。无当前聊天分支时由用户选择一个已有分支；不自动跨兄弟分支共享。 |
| `activity_type` | `TEXT` | 否 | 候选值如 `movie`、`music`、`browsing`、`social`、`other`；枚举待确认 | MVP 必需 | 活动类型，便于呈现和筛选共同体验。示例不是已定枚举全集。 |
| `summary` | `TEXT` | 否 | 无默认值 | MVP 必需 | 对共同体验的简短描述或整理后的记录；不得复制聊天原文。 |
| `started_at` | `TEXT` | 是 | 无默认值 | 待确认 | 活动开始时间。用户可以补录过去体验，不要求一定知道或保存准确开始时间；若纳入，作为 UTC ISO 8601 时间戳保存。 |
| `ended_at` | `TEXT` | 是 | 无默认值 | 待确认 | 可记录 AI 或用户判断体验结束的时间；AI 判断体验何时结束已确认，但是否须持久化该时间及为空时的含义待确认。若纳入，使用 UTC ISO 8601；不增加复杂状态字段。 |
| `created_by_type` | `TEXT` | 否 | 候选值 `user`、`character` | MVP 必需 | 记录共同体验由用户主动创建，或由角色 / AI 创建。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 本地记录创建时间，与活动发生时间分开。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 最近一次内容修改时间。修改仅保存最新内容，不建立修改历史。 |
| `deleted_at` | `TEXT` | 是 | 默认 `NULL` | MVP 必需 | SharedExperience 自身被用户独立删除并进入本地可恢复回收站的时间。角色删除由 `Character.deleted_at` 控制，不要求更新此字段。 |

候选约束与说明：

- 一条体验属于一个 `Character` 和一个 MVP `Branch`；一个角色 / 分支可以有零到多条体验。
- `activity_type` 的实际枚举、是否持久化 `started_at` / `ended_at`、时间时区 / 精度及未填写语义待确认。允许手动补录过去体验而不要求准确活动时间；AI 判断体验结束的规则不要求增加复杂状态字段。
- `summary` 是结构化业务内容，不等同于 `Message.body_text`。若体验内容来自聊天，只通过 `SharedExperienceMessage` 关联原消息。
- 用户和角色可修改时更新 `updated_at`；不保存每次修改的历史版本。
- 用户独立删除 SharedExperience 时，其自身 `deleted_at` 保存本地回收站状态；角色删除则由 `Character.deleted_at` 统一控制相关体验的可见性，不改写该字段。两种删除状态独立；外部引擎如何同步、关联数据恢复及永久清理期限仍待确定。
- `SharedExperience.deleted_at` 表示体验自身独立删除状态；角色删除只使用 `Character.deleted_at` 统一控制角色业务数据可见性。恢复角色不清除体验自身原有删除状态。

### 5.3 SharedExperienceMessage（共同体验与消息关联）

该关联表保留“哪些聊天消息与这次体验有关”，不复制消息正文。一条体验可关联多条消息；一条消息也可能与多条体验相关。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 关联记录主键。 |
| `shared_experience_id` | `TEXT` | 否 | 外键，引用 `SharedExperience.id` | MVP 必需 | 被关联的共同体验。 |
| `message_id` | `TEXT` | 否 | 外键，引用第二组 `Message.id` | MVP 必需 | 原始聊天消息。聊天原文仍只保存在 Message。 |

候选唯一性约束：`UNIQUE(shared_experience_id, message_id)`，避免重复关联。关联时必须确保消息属于同一角色，并且在该体验所属分支的可见历史中；继承消息的 `Message.branch_id` 可以是祖先分支，不能简单要求它与 `SharedExperience.branch_id` 相等。

### 5.4 MemoryMessage（记忆与消息关联）

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 关联记录主键。 |
| `memory_id` | `TEXT` | 否 | 外键，引用 `Memory.id` | MVP 必需 | 被来源消息支持的记忆。 |
| `message_id` | `TEXT` | 否 | 外键，引用第二组 `Message.id` | MVP 必需 | 作为记忆来源的原始消息。 |

候选唯一性约束：`UNIQUE(memory_id, message_id)`。一条记忆可以由多条消息支持，一条消息也可以为多条记忆提供依据。关联不改变 Message 所属分支；须校验消息属于该记忆角色，且符合该记忆分支的可见历史边界。

### 5.5 MemorySharedExperience（记忆与共同体验关联）

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 关联记录主键。 |
| `memory_id` | `TEXT` | 否 | 外键，引用 `Memory.id` | MVP 必需 | 来自或涉及该共同体验的记忆。 |
| `shared_experience_id` | `TEXT` | 否 | 外键，引用 `SharedExperience.id` | MVP 必需 | 为该记忆提供来源或背景的共同体验。 |

候选唯一性约束：`UNIQUE(memory_id, shared_experience_id)`。一条 Memory 可关联多条体验，一条体验也可成为多条 Memory 的来源。两端必须属于同一角色；MVP 下还必须满足同一分支范围。

### 5.6 MemoryRevision（记忆修订历史候选）

业务需求包含记忆历史，但由 AI-phone 还是外部引擎保存、是否记录完整快照、如何恢复尚待验证。因此以下仅是**候选字段**，不代表已经决定新增实体或 MVP 建表。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | 待外部项目验证 | 修订快照主键。 |
| `memory_id` | `TEXT` | 否 | 外键，引用 `Memory.id` | 待外部项目验证 | 被修订的当前记忆。 |
| `version_number` | `INTEGER` | 否 | 同一 `memory_id` 内唯一递增 | 待外部项目验证 | 快照版本序号。 |
| `snapshot_data` | `TEXT` | 否 | JSON 文本候选 | 待外部项目验证 | 保存当时的记忆完整业务快照，而非只存变化字段。 |
| `created_at` | `TEXT` | 否 | 创建快照时写入 | 待外部项目验证 | 修订快照时间。 |

若最终由 AI-phone 管理历史，建议历史快照能恢复此前内容，且不覆盖既有版本；如果外部引擎只提供事件足迹而不保存完整正文版本，则不能把足迹等同于可恢复的修订历史。最终字段和恢复语义须在 Ombre Brain / 其他候选验证后确认。

### 5.7 MemorySyncTask（Memory Adapter 待处理任务候选）

外部记忆服务可能短时不可用；Adapter 需要能在必要时持久化待处理同步操作并在服务恢复后重试。是否需要在第四组 SQLite 保存队列、是否由第五组系统管理机制负责，待实现架构和引擎协议验证。候选表不是 MVP 业务实体。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | 待确认 | 队列任务主键。 |
| `memory_id` | `TEXT` | 是 | 外键，引用 `Memory.id` | 待确认 | 相关记忆；为空是否允许取决于任务能否涵盖批量重建。 |
| `operation` | `TEXT` | 否 | 具体枚举待确认 | 待确认 | 例如向引擎写入、更新或移除的抽象操作，不暴露供应商特有操作名。 |
| `status` | `TEXT` | 否 | 状态枚举待确认 | 待确认 | 待处理、处理中、完成或失败等候选队列状态。 |
| `attempt_count` | `INTEGER` | 否 | 候选默认 `0` | 待确认 | 已尝试次数；具体退避、重试上限待确认。 |
| `next_retry_at` | `TEXT` | 是 | 默认 `NULL` | 待确认 | 可重试任务下一次执行时间。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | 待确认 | 任务进入队列时间。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | 待确认 | 最近一次任务状态更新时间。 |

队列不得复制完整记忆正文或保存密钥；任务应通过本地 Memory ID 重新读取所需数据。失败信息的脱敏、幂等键、去重和清理规则需在 Adapter 设计阶段确认。

## 6. 实体关系与 ER 图

图中第一至第三组实体是外部引用；它们在本文件中不重新定义。`MemoryRevision` 和 `MemorySyncTask` 是待验证候选，不属于 MVP。

```mermaid
erDiagram
    CHARACTER ||--o{ MEMORY : "角色记忆"
    BRANCH ||--o{ MEMORY : "MVP 当前分支"
    MEMORY ||--o{ MEMORY_MESSAGE : "消息来源"
    MESSAGE ||--o{ MEMORY_MESSAGE : "被记忆引用"
    MEMORY ||--o{ MEMORY_SHARED_EXPERIENCE : "体验来源"
    SHARED_EXPERIENCE ||--o{ MEMORY_SHARED_EXPERIENCE : "被记忆引用"
    CHARACTER ||--o{ SHARED_EXPERIENCE : "共同活动"
    BRANCH ||--o{ SHARED_EXPERIENCE : "MVP 当前分支"
    SHARED_EXPERIENCE ||--o{ SHARED_EXPERIENCE_MESSAGE : "相关消息"
    MESSAGE ||--o{ SHARED_EXPERIENCE_MESSAGE : "被体验引用"
    DIARY_ENTRY ||--o{ DIARY_ENTRY_SHARED_EXPERIENCE : "未来多对多"
    SHARED_EXPERIENCE ||--o{ DIARY_ENTRY_SHARED_EXPERIENCE : "未来多对多"
    MEMORY ||--o{ MEMORY_REVISION : "候选历史"
    MEMORY ||--o{ MEMORY_SYNC_TASK : "候选同步"
```

关系说明：

- 一个角色可以有多条 Memory 和多条 SharedExperience；每条记录只属于一个 Character。
- MVP 下每条 Memory、SharedExperience 通过 `branch_id` 归属当前 / 用户选择的 Branch；Memory 仅在当前 Branch 管理和读取，不自动继承祖先 Memory。未来方向允许共享来源于分叉前共享历史的祖先 Memory，分叉后新 Memory 不在兄弟 Branch 间自动共享。
- `Memory` 与 `Message` 通过 `MemoryMessage` 多对多；`Memory` 与 `SharedExperience` 通过 `MemorySharedExperience` 多对多。
- `SharedExperience` 与 `Message` 通过 `SharedExperienceMessage` 多对多。
- DiaryEntry 与 SharedExperience 由 `DiaryEntrySharedExperience` 关联表表达多对多，属于未来扩展，不进入 MVP。
- 每张关联表使用自己的 `id` 主键，并对关联对象 ID 组合设置候选 `UNIQUE`，遵循统一主键规则。

## 7. 消息、体验、日记与记忆的内容边界

| 数据 | 保存内容 | 不负责保存 |
|---|---|---|
| `Message`（第二组） | 用户、角色或系统的原始聊天消息、正文和附件关联。 | 记忆算法、共同体验正文、角色日记。 |
| `SharedExperience`（本组） | 活动类型、简短体验描述和时间；对相关聊天消息建立引用。 | 聊天原文副本、媒体文件本体、设备活动执行记录。 |
| `DiaryEntry`（第三组） | 角色创作的不可变日记原文。 | 共同体验记录或 Memory 的替代副本。 |
| `Memory`（本组） | AI / 用户认为值得长期保留、可供后续互动参考的记忆。 | 完整聊天原文、日记原文或体验全文的重复副本。 |

相关来源表只保存 ID 关联，不把消息正文复制到 Memory 或 SharedExperience。日记关联沿用第三组字段，不把日记正文并入体验或记忆。

## 8. 分支隔离与继承

### 8.1 MVP：仅当前分支

1. 创建或查看 Memory、SharedExperience 时，限定当前角色的当前 `branch_id`；从功能中心进入且没有当前分支时，由用户选择一个已有分支。
2. `MemoryMessage`、`SharedExperienceMessage` 关联的 Message 必须是同一角色当前分支可见历史中的消息；消息可能属于祖先 Branch，因为第二组的共享历史不会复制。
3. 每条 Memory 只属于其 `branch_id` 指定的分支；MVP 不自动继承祖先分支 Memory，也不在兄弟分支间自动共享分叉后新 Memory。
4. 不复制或同步不同分支的 Memory / SharedExperience；不要求用户手动复制记忆。
5. 无当前聊天 Branch 时，用户必须选择一个已有分支作为 Memory / SharedExperience 的归属，不得默认为所有分支共享。

### 8.2 未来方向：共享符合条件的祖先记忆

长期方向已确认：允许共享来源于分叉前共享聊天历史的祖先 Memory；分叉之后新产生的 Memory 仍归各自分支，不自动在兄弟分支间共享。共享通过读取同一 Memory 记录实现，不复制 Memory。该方向不属于 MVP。

未来实现须依据 Branch 分支关系和 Memory 来源判断可见范围；本文件不规定 SQL 查询、递归规则、锚点边界算法，也不新增继承字段、关联表或同步任务。具体来源符合条件的判定、跨多层分支行为、无来源记录和多来源记录的处理方式仍待设计。MVP 保持每条 Memory 的 `branch_id` 唯一归属，仅读取当前分支记录。

## 9. Memory Adapter 与外部记忆引擎

### 9.1 建议职责

**AI-phone 自己负责：**

- `Character`、`Conversation`、`Branch`、`Message`、`SharedExperience`、`DiaryEntry` 的业务真源。
- Memory 的本地业务 ID、正文、重要程度、创建时间、所属角色 / 分支，以及与消息、体验的关联。
- 分支归属和角色间隔离规则；外部引擎故障时的普通聊天降级。
- 用户权限、导出规则和删除的业务规则，以及引擎连接状态；Memory / SharedExperience 的原始业务数据和回收站真状态保存在 AI-phone 数据库，外部引擎同步方式仍待确认。

**外部记忆引擎（以实际验证能力为准）可以负责：**

- 记忆提取、整理、检索、重要程度建议、冲突辅助判断、淡化或归档。
- 这些能力的输出必须回写或映射到 AI-phone 的本地业务记录；不能用引擎内部 bucket ID 替代 AI-phone 的 `Memory.id`。

**Memory Adapter 负责：**

- 统一 FastAPI 与外部引擎间的读写接口，后续替换引擎时不改变业务表。
- 将记忆请求限定到正确的 `character_id` 和当前 `branch_id`，并校验返回记录的角色、分支和来源。
- 转换不同引擎的数据格式，不把 Ombre Brain 专属 frontmatter、桶分类、工具名或评分算法写入 AI-phone 核心表。
- 处理连接超时、鉴权失败、限流、重试和待处理任务；是否持久化 outbox 由后续技术验证确定。
- 引擎调用失败或超时时，允许聊天继续使用当前本地聊天上下文；清楚标记本次未获取外部记忆，不生成虚假的“无记忆”成功结果。

### 9.2 AI-phone 与 Ombre Brain 的候选接入路径

- FastAPI 计划作为应用后端；它可评估以 MCP 客户端连接 Ombre Brain 的 Streamable HTTP `/mcp` 服务。是否使用 MCP Python SDK、Ombre 的 REST 路由或其他协议，属于实现阶段的集成选择。
- 用户端 Android App 不应直接持有 Ombre 或模型服务的 API Key，也不应直接成为多角色记忆路由和隔离的信任边界。
- Ombre Brain 的 `/api/*` 路由主要服务其 Dashboard，并使用 Cookie 会话鉴权；虽然有 REST 路由，不等于已有稳定、面向 AI-phone 的 Memory Adapter 契约。
- 当前资料能验证其 MCP 写入 / 检索 / 修改 / 归档工具及 Streamable HTTP，但不能证明它提供 AI-phone 所需的多角色命名空间、分支继承语义或完整记忆版本接口。
- 因而建议先做受控的技术验证 / 原型评估，不把 Ombre Brain 写成已选定依赖。MVP 数据模型必须独立于该选择。

## 10. Ombre Brain 官方项目调研

### 10.1 研究范围与判定口径

研究日期：**2026-12-04**。用户给出的 URL `https://qithub.com/POluz/Ombre-Brain` 中 `qithub.com` 是域名拼写错误，且 GitHub 用户名大小写 / 字符为 `P0luz`（数字零）；本次核对的是官方公开仓库：

- 仓库：[`P0luz/Ombre-Brain`](https://github.com/P0luz/Ombre-Brain)
- 本次核对的 `main` commit：[`115d831d979bf67efc7150f976e2cb34c333c935`](https://github.com/P0luz/Ombre-Brain/tree/115d831d979bf67efc7150f976e2cb34c333c935)
- 结论分为“已验证支持”“可能支持但未验证”“不支持或尚未发现支持”。“未发现”不等于证明项目永远不支持。

### 10.2 已验证支持

| 项目 | 结论与依据 |
|---|---|
| 当前版本 | `VERSION` 文件在本次核对的 main commit 中为 `3.6.14`。版本可能继续变化，接入评估时需固定具体版本 / commit。来源：[VERSION](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/VERSION)。 |
| 技术与存储 | 项目主体是 Python。普通记忆以带 YAML frontmatter 的 Markdown 文件存为 Obsidian-compatible bucket；`embeddings.db` 等 SQLite 数据属于向量索引或可重建派生数据，另有特定模块 SQLite 状态库，并非 AI-phone 所需的统一关系型业务库。来源：[README](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/README.md)、[INTERNALS](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)、[storage sources](https://github.com/P0luz/Ombre-Brain/tree/115d831d979bf67efc7150f976e2cb34c333c935/src/ombrebrain/storage)。 |
| 外部接口 | 提供 MCP：本机 `stdio` 或网络 `Streamable HTTP`，网络主连接器为 `/mcp`。源码使用 FastMCP，登记 `breath`、`hold`、`grow`、`trace` 等工具。也提供 Dashboard REST 路由，例如 `/api/search`、`/api/bucket/{id}`、`/api/bucket/{id}/edit`、`/api/export`；这些 `/api/*` 路由要求登录 Cookie。来源：[INTERNALS API 清单](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)、[server.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/server.py)、[server_app.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/server_app.py)。 |
| 新增、检索、修改 | MCP `hold` / `grow` 可写入，`breath` / `breath_search` / `breath_advanced` 可检索；`trace` 可更新字段 / 正文、归档或恢复。源码显示 `hold` 在分析或向量服务故障时仍可保存正文；具体行为视操作而异。来源：[hold/core.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/tools/hold/core.py)、[breath](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/tools/breath/__init__.py)、[INTERNALS 工具规格](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)。 |
| 重要度 | 普通记忆 bucket 有 `importance` 元数据，参与检索 / 衰减排序；项目内部有其取值和评分规则。AI-phone 不应在未适配前照搬其范围、默认值或公式。来源：[decay_engine.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/decay_engine.py)、[INTERNALS](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)。 |
| 淡化与归档 | 有后台衰减引擎；达到阈值的记忆进入 `archive/`。可通过明确的恢复操作从归档恢复。项目设计强调“淡去不是物理删除”。来源：[decay_engine.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/decay_engine.py)、[INTERNALS - 恢复与 trace](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)。 |
| 删除与恢复 | 普通删除是移入归档并设置删除标记，不物理清除真实记忆；恢复也有明确工具路径。物理删除受到严格限制。Ombre 的 archive / restore 语义未必等同 AI-phone 要求的用户回收站。来源：[README](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/README.md)、[INTERNALS](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)。 |
| 修改足迹 | 有 append-only Footprint / 事件镜像，能呈现创建、补充、淡化、归档、恢复等变化；文档明确 Footprint 不复制记忆正文。它可验证存在变迁足迹，但不能据此认定具备完整正文快照和按版本恢复。来源：[INTERNALS - Footprint](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)。 |
| 备份与恢复 | 提供经过清单与哈希校验的记忆导出 / 导入，及 GitHub 同步方案；向量索引可重建。备份包含敏感配置 / 密钥的行为并非如此，官方文档说明这些不进入记忆导出包。来源：[README](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/README.md)、[OPERATIONS](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/OPERATIONS.md)。 |
| 认证 | REST 管理路由要求 Dashboard Cookie；MCP 支持部署配置下的 OAuth 2.1 / PKCE、静态 Token 或混合方式。网络暴露和鉴权模式必须按部署配置正确开启。来源：[INTERNALS](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)、[OPERATIONS](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/OPERATIONS.md)。 |
| 多用户隔离 | 官方多 owner 方案是“每个 owner 一个独立实例”，使用各自数据目录、端口和卷；不是同一实例内的多个 Character namespace。来源：[MULTI_OWNER](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/MULTI_OWNER.md)、[docker-compose.multi.yml](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/deploy/docker-compose.multi.yml)。 |
| 许可证 | 仓库提供 MIT License。按许可证文本可使用、修改和分发，但须保留版权与许可声明；正式采用前仍应按 AI-phone 发布方式进行许可证审查。来源：[LICENSE](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/LICENSE)。 |
| 模型服务依赖 | 依赖可配置的 OpenAI-compatible 压缩 / 分析和向量服务；README 与部署配置也描述本地 Ollama embedding 方案。是否产生费用取决于所选远程服务商；不能据仓库本身断言必须购买某项 API。无远程配置时某些路径会降级，但并非所有自动处理路径都可正常工作。来源：[requirements.txt](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/requirements.txt)、[README](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/README.md)、[hold/core.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/tools/hold/core.py)、[grow/core.py](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/tools/grow/core.py)。 |

### 10.3 可能支持但未验证 / 不支持或尚未发现支持

“可能支持但未验证”表示从现有技术接口或部署方式看有实现可能，但未完成 AI-phone 场景验证；“不支持或尚未发现支持”仅表示本次官方资料中没有找到可证明该能力的接口或规则，不等于断言项目未来绝不支持。

| 状态 | 问题 | 调研结论 |
|---|---|---|
| 可能支持但未验证 | FastAPI 后端接入 | AI-phone 的 FastAPI 后端在技术上可评估作为 MCP Streamable HTTP 客户端；接口 / 鉴权真实互通和部署拓扑尚未由 AI-phone 验证，不应据此直接认定已经可接入。 |
| 可能支持但未验证 | 每个角色一个 Ombre 实例 | 官方支持多个 owner 使用独立实例、目录和端口，因此理论上可以为每个 Character 分配实例；但这不是已验证的 AI-phone 集成模式，资源占用、自动部署、运维、备份及动态角色数量都未验证。 |
| 不支持或尚未发现支持 | 一个实例内按多个 AI-phone Character 隔离记忆 | 当前官方多 owner 文档采用每个 owner 一个独立实例；未发现一个实例内可用 `character_id` 隔离的接口或命名空间。不能把 `owner` 直接当作 AI-phone Character。 |
| 不支持或尚未发现支持 | 分支级隔离 / 分支继承 | 当前检查的 README、INTERNALS、MCP 工具和 API 文档未发现 `Branch`、`fork_message_id` 或分支继承协议。不能仅靠 Ombre 的时间戳或普通搜索保证 AI-phone 的分支隔离。 |
| 不支持或尚未发现支持 | 冲突认知处理 | 项目有相似 bucket 自动合并 / 追加机制，但未找到可证明“识别矛盾、保留多时期视角并由角色 / 用户仲裁”的通用冲突协议。合并相似内容不能等同于语义冲突处理。 |
| 不支持或尚未发现支持 | 完整记忆版本快照和回滚 | 已验证 Footprint 记录变迁、归档可恢复；未发现每次编辑都保存完整旧正文快照并可按版本恢复的保证。需实际检查行为与数据格式。 |
| 不支持或尚未发现支持 | 与 AI-phone 来源记录的双向映射 | 已看到 Ombre 的 source evidence 与 bucket 元数据设计，但未验证其可持久保存 AI-phone 的 `message_id`、`shared_experience_id`、`character_id` 和 `branch_id`，并在检索结果中准确返回这些业务关联。 |
| 不支持或尚未发现支持 | 通用数据 / 引擎迁移 | Ombre 有自身记忆包导入 / 导出和 embedding 后端迁移；未发现适用于任意记忆引擎的稳定通用 interchange 协议。未来从 Ombre 换引擎的迁移需要 Adapter 映射与 AI-phone 自己的本地数据。 |
| 不支持或尚未发现支持 | 对外 REST API 的稳定集成契约 | 已验证存在 Dashboard REST 路由，但官方文档将其作为 Dashboard 管理 API，且依赖 Cookie 会话。未发现明确承诺给第三方应用使用的版本化 Memory CRUD API / SDK。MCP 是更明确的外部接入方向，但仍需互通测试。 |

### 10.4 对 AI-phone 的适配结论

Ombre Brain 值得作为**记忆检索、写入整理和自然淡化能力的候选引擎**进一步验证；目前证据不足以把它作为 AI-phone 的唯一记忆真源，或直接承担多角色 / 多分支隔离、源消息关联、完整修订历史和回收站职责。

若继续评估，优先使用 AI-phone 后端通过受认证的 MCP / 适配接口访问；先验证多角色隔离映射、来源 ID 往返、分支检索过滤、历史与恢复、备份迁移及故障降级。未通过验证前，AI-phone 的业务数据模型保持引擎无关。

## 11. 隐私、安全、故障降级与迁移

### 11.1 隐私和安全

- AI-phone 不将外部引擎作为唯一真源；本地保留角色、原始消息、Memory、SharedExperience 及其关联。
- 接入前必须明确哪些 Memory 正文、聊天片段、体验概要和来源 ID 会发送给外部记忆服务，以及服务是否再调用外部模型 / embedding API。
- 默认只发送生成或检索确实需要的最少内容，不发送完整 Conversation、联系人资料、照片或无关角色数据。
- 将不同角色、不同 Branch 的数据作为访问边界，而不是仅作为提示词约定。
- 任何模型服务商 API Key 不得写入移动端源码、普通 SQLite 或 GitHub；后端如何安全保存及部署方式留待后续技术设计。
- REST / MCP 密钥、登录 Cookie 和外部服务凭据不得保存为普通用户可读的 Memory 字段或写入文档、Mock Data。
- Memory 和 SharedExperience 原始数据及独立删除状态保存在 AI-phone 数据库；角色删除通过 `Character.deleted_at` 统一使相关数据不可见，恢复角色只清除角色标记，不清除子实体此前独立产生的删除状态。仍待确认外部引擎数据如何同步及最终永久删除 / 清理期限。

### 11.2 故障降级

- 外部记忆引擎不可用时，聊天仍可基于当前会话消息继续；不得将检索超时伪装成“角色确定没有任何记忆”。
- Adapter 应区分“检索成功但无匹配”与“引擎不可用 / 未授权 / 超时”；对用户或后端日志报告真实状态，并避免泄露密钥。
- 写入失败不能造成本地 Memory 或体验记录静默丢失。若选择异步同步，需有可观察、可重试的任务状态；队列的表结构和重试策略待确认。
- 恢复引擎后，重试应幂等，不能由于重复请求重复创建记忆或重复关联。
- 不将外部 embedding / 向量数据库故障传播为普通聊天硬失败。

### 11.3 备份、恢复与引擎替换

- AI-phone 的备份应覆盖本组正式业务记录和关联表；外部引擎导出的副本不能代替应用自身备份。
- AI-phone 业务数据、Files 本体和当前非秘密 ModelConfig 的第一版备份范围已确认；外部引擎副本是否纳入备份仍待确认。API Key、访问令牌、密码、Cookie、私钥等秘密明确排除备份。
- 替换引擎时由 Adapter 导出 / 映射本地 Memory 和关联来源；不得依赖 Ombre 内部目录名、bucket frontmatter 或 embeddings.db 作为 AI-phone 永久字段。
- Ombre 的备份格式和专用数据迁移是候选引擎自身能力，不等同 AI-phone 与任意引擎之间的迁移协议。

## 12. 当前 Mock Data 与 UI 映射

当前 feature center 有“记忆”入口文案，但点击后只显示“模块暂未开放”；当前界面和 Mock Data 未实现真实 Memory 或 SharedExperience。此处映射用于未来设计，不代表功能现状。

| 当前代码 / UI | 未来正式结构 | 差异 |
|---|---|---|
| 功能中心的“记忆”入口 | 按角色打开 `Memory` 列表，数据以 `character_id` 和当前 `branch_id` 范围查询 | 入口是静态 UI，没有 Memory 记录、重要程度、分支过滤或外部引擎。 |
| 第二组线性 `mockConversations` / `ChatMessage` | `MemoryMessage.message_id`、`SharedExperienceMessage.message_id` 指向正式 `Message.id` | 当前 Mock 不具有正式 Message ID、树状 Branch 或互动关联。不能把显示文本或联系人 slug 当作稳定外键。 |
| 角色日记占位入口 | 未来 `DiaryEntrySharedExperience` 多对多关联体验 | 当前没有 DiaryEntry 正式数据或体验关联；关联表属于未来扩展。 |
| 活动提示或聊天系统消息（若未来加入） | 可通过 `SharedExperienceMessage` 指向第二组 Message；实际活动记录仍写入 SharedExperience | 系统消息不能替代共同体验正文，也不在本组实现音乐、浏览、权限等活动。 |
| 共同活动示例 | `SharedExperience.activity_type`、`summary`、活动时间及消息关联 | 当前没有电影、音乐、网页或共同体验 Mock；不能将 UI 示例当作已确认枚举或业务记录。 |

项目内已有 `mobile/src/app/features/index.tsx` 是入口占位；当前无 Memory / SharedExperience 的正式 Mock 类型。新增正式数据和页面实现须在本数据设计审核后另行安排。

## 13. 待确认与待外部项目验证事项

以下问题尚未由本文擅自决定：

1. **Memory 重要程度：**评分范围、默认值、用户是否可改、AI 和引擎如何共同调整，以及衰减分与业务重要度是否分开保存。
2. **Memory 更新与冲突：**用户纠正旧记忆是否原地更新；AI 产生矛盾的新认知如何判定为新条目而不是修改；编辑历史由谁保存。
3. **Memory 历史与引擎状态同步：**Memory 用户独立删除或随角色删除均进入可恢复回收站，且 AI-phone 数据库是业务真源；外部引擎同步、记忆修订快照和自然归档的映射仍待确认。需验证 Ombre 的 Footprint 是否仅记录事件，不能视作内容历史。
4. **自然淡化与遗忘：**淡化算法、重要度衰减关系、归档是否可恢复、已归档内容如何参与显式搜索；是否由外部引擎负责。
5. **角色间隔离：**一个 Ombre 实例能否安全支持多个 `character_id` 空间；如每角色一个实例，实例编排、资源和备份是否可接受。
6. **Branch 隔离实现：**MVP 每条 Memory 只归属和读取当前 Branch，不自动继承祖先 Memory，也不在兄弟分支间自动共享分叉后新 Memory。未来方向允许共享来源于分叉前共享历史的祖先 Memory，分叉后新 Memory 保持隔离且不复制；资格判定、可见范围和跨层行为仍待设计。
7. **未关联来源的记忆：**用户直接创建或由体验 / 其他来源产生但没有 `message_id` 的记忆，未来怎样确定其分叉位置；不得仅靠时间戳。
8. **共同体验分支：**从功能中心而非聊天页创建时，如无当前 Branch，用户选择一个已有分支；校验其与 Character 的归属仍需技术设计。
9. **共同体验字段：**`activity_type` 枚举是否固定；`summary` 长度与内容规范；是否需要保存活动准确开始 / 结束时间（允许手动补录过去体验且无需准确时间）；时间时区 / 精度；`ended_at = NULL` 的语义。AI 判断体验何时结束已确认，不因此要求新增复杂状态字段。
10. **共同体验删除：**用户独立删除由 `SharedExperience.deleted_at` 控制；角色删除由 `Character.deleted_at` 统一控制，恢复角色不改变体验自身独立删除状态。外部引擎同步、关联 Message / Memory / DiaryEntry 的恢复或清理细节仍待确认。
11. **来源关系完整性：**普通外键无法保证 `Memory`、`SharedExperience`、`Message` 属于同一角色或处在目标 Branch 的可见路径；目标 SQLite 下采用何种数据库约束和事务校验。
12. **DiaryEntry 关联实现：**一篇日记与多条共同体验之间采用未来扩展关联实体，支持多对多；跨角色一致性及关联行的删除 / 恢复处理待确认。
13. **外部 API 互通：**FastAPI 通过 MCP Streamable HTTP 的 Python 客户端、REST Dashboard 路由或其他协议接入；版本兼容、认证轮换、调用限制和部署位置需验证。
14. **数据同步：**是否需要 `MemorySyncTask` 持久化队列、幂等策略、失败重试退避及用户可见状态；属于 Adapter / 系统管理整合问题。
15. **备份 / 引擎迁移：**本地数据与外部引擎备份如何保持引用一致；引擎替换时外部 ID 映射和数据转换如何执行。
16. **角色删除与恢复：**角色删除由 `Character.deleted_at` 统一控制，相关 Memory / SharedExperience 随角色不可见且可恢复；恢复只清除角色级标记，不清除子实体自身独立删除状态。AI-phone 数据库为业务真源；外部引擎数据同步及最终永久删除 / 清理期限仍待确认。
17. **权限与用户身份：**当前没有独立 User 表；如何验证 `created_by_type = user`，以及未来多用户场景是否需要用户外键。

## 14. 后续扩展方向

- 在技术验证后确定外部记忆引擎，并为 Memory Adapter 设计稳定的供应商无关接口。
- 按已确认的角色删除和用户独立删除可恢复要求实现 Memory / SharedExperience 回收站流程；继续确认修订快照和外部引擎归档映射。
- 未来按已确认方向设计符合条件的祖先 Memory 共享，同时保持分叉后 Memory 隔离；不复制 Memory。具体继承资格、跨层分支行为和实现策略另行设计；MVP 不做跨分支继承。SharedExperience 继续按自身 Branch 归属，跨分支扩展需另行确认。
- 视需要支持同一 DiaryEntry 关联多次体验、体验标签 / 来源活动 ID、搜索索引与引擎映射；这些均不提前进入 MVP。
- 完成与第五组 Files、设备活动日志、系统配置和备份管理的关联整合。

## 15. 文档与实现状态

本文件是第四组互动数据设计。MVP 字段建议包括 `Memory`、`SharedExperience` 的本地业务数据、自身独立删除所用的 `deleted_at` 及三种来源关联；角色级删除由第一组 `Character.deleted_at` 统一控制，不要求改写每条子记录。SharedExperience 的 `created_at` / `updated_at` 属于 MVP，准确活动开始 / 结束时间待确认。外部引擎同步、记忆修订历史、同步队列和第三组日记多对多关联暂不属于 MVP。角色删除与用户独立删除后的可恢复行为均已确认，但两者的删除状态分别由角色级与实体自身状态表达。Ombre Brain 是候选引擎，不代表已经选型、部署或接入。

本组设计没有修改前三组规则，没有实现数据库、SQL、Migration、Adapter、后端或 UI。所有候选外键、跨分支算法、外部 API、恢复策略及数据库完整性方案须在全组数据模型整合和技术验证后再定稿。

## 16. Ombre Brain 研究来源

以下均为本次核对的官方仓库资料，链接固定到本次核对的 commit，后续版本可能变化：

- [官方 README](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/README.md)
- [版本文件 VERSION](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/VERSION)
- [内部架构、MCP 工具与 REST API 文档](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/INTERNALS.md)
- [多 Owner 隔离说明](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/MULTI_OWNER.md)
- [可靠性、备份与恢复手册](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/docs/OPERATIONS.md)
- [MCP 服务入口源码](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/server.py)
- [HTTP / Streamable HTTP 组装源码](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/server_app.py)
- [Memory 检索源码](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/tools/breath/__init__.py)
- [Memory 写入源码](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/tools/hold/core.py)
- [Memory 衰减源码](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/src/decay_engine.py)
- [Python 依赖清单](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/requirements.txt)
- [MIT License](https://github.com/P0luz/Ombre-Brain/blob/115d831d979bf67efc7150f976e2cb34c333c935/LICENSE)



---

### 原始分组设计：DATA_MODEL_GROUP_05_SYSTEM.md

# 数据结构第 05 组：系统管理与设备能力数据（System Management & Device Capabilities）

## 1. 文档目标与范围

本文件为 AI-phone 第五组系统管理与设备能力数据整理候选业务模型，覆盖：

- `File`：AI-phone 管理的文件元数据与生命周期。
- `ModelConfig`：每个角色当前使用的模型配置。
- `AppSetting`：不含秘密信息的全局应用设置。
- `BackupPolicy`、`BackupJob`、`BackupRecord`：备份策略、备份 / 恢复任务和已生成的备份。
- `AppCapabilitySetting`、`CharacterCapabilityGrant`、`AndroidPermissionState`：应用总开关、角色授权和 Android 系统权限状态。
- `DeviceActionLog`：角色、用户或系统发起的设备操作记录。
- `SystemOperationLog`：重要系统配置操作记录。
- `ExternalServiceConnection`：外部服务的非秘密连接配置和连接状态。

上述实体是为满足已确认的业务关系所提出的候选结构，不意味着每个模块都必须独立成表；字段阶段标记用于后续完整 Schema 审核。本文不创建 SQL、SQLite 数据库、Migration、Repository、Service、API 或任何功能实现。

设备请求遵循“角色 AI → FastAPI 后端 → Android App → Android 系统或相关应用”。后端负责统一权限检查和调度，Android App 才是实际设备调用方。模型不得绕过后端权限控制；后端也不能凭空直接操作手机。

## 2. 全局命名规范与字段阶段

沿用前四组规范：

- 数据库表名和字段名统一使用 `snake_case`；文档实体名使用 PascalCase。
- 每张表主键名统一为 `id`。
- 外键使用被关联实体名加 `_id`，例如 `character_id`、`file_id`、`backup_record_id`、`external_service_connection_id`。
- 创建、更新时间分别使用 `created_at`、`updated_at`，只在确有业务用途时添加。
- 所有主键使用 UUID v4 并以 SQLite `TEXT` 保存；数据库时间戳统一使用 UTC ISO 8601 `TEXT`，UI 展示时转换为设备本地时间。
- 字段约束和实体关系均为设计候选，不是已实现数据库约束。本文的 Mermaid 图表示逻辑关系，不是建表脚本。

阶段标记统一为：

- **MVP 必需**：第一版实现对应业务能力时必需的数据字段；不表示本轮会建表或代码已经实现。
- **未来扩展**：已规划但暂不要求第一版落库的能力。
- **待确认**：需求、数据归属或实现细节尚无足够依据，不应作为已确定规则实施。

若某字段只在对应功能真正进入 MVP 时有意义，表中会注明该前提。普通 SQLite 不得保存秘密凭据；敏感值不能因为字段标为 MVP 而进入普通数据库。

## 3. 已确认业务规则与模块边界

### 3.1 系统功能与文件

1. 文件以手机本地存储为主；重要文件可备份到用户自己的服务器。当前不需要云端对象存储。具体本地存储技术与服务器同步策略待实现阶段研究。
2. 第一版采用基础 Files 能力：统一管理文件本体，同一文件只保存一份，允许多个业务模块引用；不是完整文件管理器。
3. 删除文件前必须向用户展示其引用位置；用户确认后，文件进入可恢复回收站，但保留业务记录中的原始 `file_id` 关系。回收站期间该文件及其关联暂不可正常展示、打开或使用。
4. 恢复文件后，原来仍存在的引用自动重新有效，不创建重复关联。永久删除前必须检查并处理所有引用；仍有有效引用时不得直接永久删除文件本体，须先解除引用或处理相关业务记录。永久删除后的历史附件展示方式待确认；回收站旧文件自动清理属于未来扩展。
5. 第一组头像、壁纸和照片在 MVP 仍使用内置或 Mock 图片，不需要真实文件记录或文件 ID。第二组 `MessageAttachment` 的 `image`、`file`、`link` 三种关联能力属于 MVP；图片 / 普通文件以 `file_id` 关联 Files，link 使用 `link_url`。
6. URL 是链接内容，不是 `File`；本组不把 `link_url` 复制进文件元数据。

### 3.2 模型配置与应用设置

1. 模型服务商尚未选定；应支持多个服务商、不同模型，并为未来本地模型接入留空间。
2. 第一版每个角色恰有一份当前模型配置；不同角色可使用不同配置。用户可切换某角色配置，角色不能修改。
3. 切换配置只影响之后新生成的内容，适用于该角色所有聊天分支；历史消息不改变。只保留当前配置，不保存配置历史或自动备用模型切换。
4. App 维护一个默认模型配置来源。创建角色时读取当前有效默认模型，并据此创建属于该角色的独立 `ModelConfig`；修改 App 默认模型只影响之后创建的角色，不自动覆盖已有角色。若尚无有效默认模型或默认模型不可用，提示用户先完成模型配置或选择可用模型；完成选择前不得创建虚假的有效 `ModelConfig` 或完成角色创建。
5. 回复速度、回复条数、回复字数等是候选简化设置；具体字段、可调范围和哪些属于模型参数或 AI-phone 回复策略均待确认。回复速度不能被描述为模型可保证的实际延迟。
6. 角色个性、背景和说话风格属于第一、三组的角色身份 / 内容设定，不是 ModelConfig。
7. 全局 App 设置未来覆盖外观、语言、通知、隐私与安全、数据存储、自动备份、网络与连接等；普通设置不包括角色权限或角色内容设定。

### 3.3 API Key 与外部服务

1. 模型服务商 API Key 不进入普通 SQLite、手机前端源码或 GitHub；后端如何安全保存密钥及具体部署方式留待后续技术方案决定。
2. Expo SecureStore 可在评估后用于设备本地敏感信息，但不能代替后端保存模型服务商 API Key。
3. `ExternalServiceConnection` 统一记录非秘密连接信息。各业务模块仍负责自己的业务逻辑。
4. 外部服务故障只暂停依赖该服务的功能；可尝试重连，但普通聊天等不依赖服务的功能应继续运行。
5. Ombre Brain 仅为第四组调研过的候选记忆引擎，不代表已经选型。Memory Adapter 仍属于第四组并位于 FastAPI 后端；App 不直接连接外部记忆引擎。

### 3.4 备份

1. 第一版已确认完整备份范围包括前四组业务数据、Files 真实文件本体和非秘密的当前 `ModelConfig`。具体模块清单见第 9.4 节。
2. `AppSetting` 第一版不需建立完整配置表，也不纳入第一版备份；设备权限 / 角色授权状态不备份、不恢复。
3. `ExternalServiceConnection` 的非秘密配置及其他系统配置是否纳入备份仍待确认。
4. API Key、访问令牌、密码、Cookie、私钥及其他秘密凭据明确排除备份，不得作为普通配置或备份内容保存或导出。
5. `BackupJob` / `BackupRecord` 管理任务、记录、范围和恢复流程；文件本体及其存储管理属于 Files，不重复定义备份文件存储模块。
6. 支持完整备份、部分模块恢复、多份备份、自动备份、用户可设频率和保留数量；位置支持手机本地或用户自己的服务器，不要求云端存储服务。
7. 恢复时遇到数据冲突由用户选择处理；冲突策略、跨模块依赖与事务边界待确认，不能假设可任意恢复单张表。
8. 备份加密不是已确认的 MVP 必需；未来可研究加密备份。

### 3.5 设备能力、权限与日志

1. 设备操作流程为角色 AI 提出请求、FastAPI 检查权限和范围、后端调度 Android App、Android App 调用系统或应用、结果返回后端并记录。
2. 每项能力同时受 App 全局开关、角色授权、Android 系统权限和必要的逐次确认约束；这些是不同检查层，不得合并成一个权限字段。
3. 授权可以预先设置，默认长期有效直到用户撤销；当前只保存授权状态，不保存完整授权历史。
4. Android 系统权限被撤销后，应用必须同步状态并禁止依赖该权限的操作。调用时仍须重新检查 Android 当前权限，不能只信任数据库缓存。
5. 角色删除时立即撤销其设备权限，相关角色业务数据均进入可恢复状态；恢复角色时不恢复旧设备授权，用户必须重新授权。Memory 和 SharedExperience 不得直接永久删除。
6. 用户希望支持音乐播放、打开指定应用、浏览网页、发送通知和读取用户明确授权的信息；屏幕共享初期只允许查看。摄像头、麦克风等未确认能力不得加入 MVP 能力清单。
7. 屏幕共享初期只允许查看，不允许远程点击、输入或控制手机；任何未来屏幕控制能力另行确认授权模型。
8. 模拟电话是 AI-phone 自己的互动功能，不是真实拨号能力，不加入 Android 真实电话权限。
9. 角色后台自主浏览必须有用户授权的网站 / 内容范围、运行时间和时长限制，并受 Android 后台运行限制；不得设计为无限制持续运行。停止、撤销和限时能力须保留。
10. 设备操作日志记录重要操作及必要的权限、结果、错误和详情；系统操作日志仅记录重要系统变更，不记录普通 UI 点击。用户不能随意删除日志，由系统按保留规则清理。
11. 敏感操作遵循最小化：不默认保存完整屏幕画面、屏幕录像、完整浏览内容或无关个人信息。

## 4. 模块职责及边界

| 模块 | 本组负责 | 不负责 |
|---|---|---|
| Files | 文件元数据、文件本体定位、引用位置查询、回收站 / 恢复 / 永久删除生命周期 | 不重复保存业务实体正文；不把外部链接当文件；本组不定具体本地文件 API 或同步实现 |
| Model Config | 每个角色当前模型选择及未来简化配置的持久化边界 | 不保存 API Key；不保存 Chat Message 的模型 ID、Token 使用量或生成耗时 |
| App Settings | 全局、非秘密、非角色化的应用设置 | 不包含角色内容、角色授权或安全秘密 |
| Backups | 备份策略、执行任务、备份记录、选择恢复范围和流程状态 | 不再造一套文件存储；不备份明文 API Key |
| Permissions | App 全局能力开关、角色授权及权限检查所需当前状态 | 不代替 Android 系统自身权限；不允许模型直接调用手机 |
| Device Action Log | 设备操作请求 / 执行结果的必要审计信息 | 不存屏幕录像、完整浏览历史或无关内容 |
| System Operation Log | 模型、关键设置、权限、备份、外部连接等重要系统变更 | 不记录每个普通页面点击 |
| External Service Connections | 外部服务标识、非秘密地址、启用和连接状态 | 不实现 AI provider、Memory Adapter、服务器文件同步或业务 API |

## 5. 实体清单和关系概览

| 实体 | 建议表名 | 职责与主要关系 |
|---|---|---|
| `File` | `files` | 一个文件本体及其元数据、存储位置和生命周期；可被多个业务实体引用。 |
| `ModelConfig` | `model_configs` | 第一版每个角色恰有一份当前模型配置；新角色由有效 App 默认模型初始化；`character_id` 唯一，可选关联模型服务的 `ExternalServiceConnection`。 |
| `AppSetting` | `app_settings` | 未来全局设置键值；第一版不需完整配置表或纳入备份。 |
| `BackupPolicy` | `backup_policies` | 应用级备份频率、保留数量和目的地策略；可关联用户服务器连接。 |
| `BackupJob` | `backup_jobs` | 一次备份或恢复流程的范围、状态、触发方式和错误摘要。 |
| `BackupRecord` | `backup_records` | 已产生的备份快照记录，关联其 `File` 文件本体。 |
| `AppCapabilitySetting` | `app_capability_settings` | 每项设备能力的 App 全局启用状态。 |
| `CharacterCapabilityGrant` | `character_capability_grants` | 某角色对某项能力的当前授权及可选范围；关联 `Character`。 |
| `AndroidPermissionState` | `android_permission_states` | Android 系统权限最新观察状态的候选缓存；操作时必须以系统实时检查为准。 |
| `DeviceActionLog` | `device_action_logs` | 设备操作请求、权限决定和执行结果；角色发起时关联 `character_id`。 |
| `SystemOperationLog` | `system_operation_logs` | 用户或系统执行的重要管理操作记录。 |
| `ExternalServiceConnection` | `external_service_connections` | 外部模型服务、记忆引擎、自有服务器等的非秘密连接资料。 |

`DeviceCapability` 能力清单和风险等级建议作为应用受控代码 / 受版本管理的目录，不因每项能力都建一张数据库表。能力代码（例如 `music_playback`、`open_app`、`web_browsing`、`screen_share`、`notification`）在权限、授权和日志中统一引用。代码全集与风险等级仍待确认。

### 5.1 Mermaid 关系图

```mermaid
erDiagram
    CHARACTER ||--|| MODEL_CONFIG : "character_id"
    EXTERNAL_SERVICE_CONNECTION ||--o{ MODEL_CONFIG : "external_service_connection_id"
    EXTERNAL_SERVICE_CONNECTION ||--o{ BACKUP_POLICY : "external_service_connection_id"
    BACKUP_JOB ||--o| BACKUP_RECORD : "creates"
    BACKUP_RECORD o|--o{ BACKUP_JOB : "optional restore source"
    FILE ||--o{ BACKUP_RECORD : "file_id"
    CHARACTER ||--o{ CHARACTER_CAPABILITY_GRANT : "character_id"
    CHARACTER ||--o{ DEVICE_ACTION_LOG : "optional character_id"
    APP_CAPABILITY_SETTING ||--o{ CHARACTER_CAPABILITY_GRANT : "capability_code (logical)"
    APP_CAPABILITY_SETTING ||--o{ ANDROID_PERMISSION_STATE : "capability_code (logical)"
    APP_SETTING {
        TEXT id PK
        TEXT setting_key
        TEXT value_json
    }
    BACKUP_POLICY {
        TEXT id PK
        TEXT external_service_connection_id FK
        TEXT destination_type
    }
    BACKUP_JOB {
        TEXT id PK
        TEXT backup_record_id FK
        TEXT operation_type
        TEXT status
    }
    APP_CAPABILITY_SETTING {
        TEXT id PK
        TEXT capability_code
        INTEGER is_enabled
    }
    CHARACTER_CAPABILITY_GRANT {
        TEXT id PK
        TEXT character_id FK
        TEXT capability_code
        INTEGER is_enabled
    }
    ANDROID_PERMISSION_STATE {
        TEXT id PK
        TEXT permission_key
        TEXT permission_state
    }
    DEVICE_ACTION_LOG {
        TEXT id PK
        TEXT character_id FK
        TEXT capability_code
        TEXT result_status
    }
    SYSTEM_OPERATION_LOG {
        TEXT id PK
        TEXT operation_type
        TEXT result_status
    }
    EXTERNAL_SERVICE_CONNECTION {
        TEXT id PK
        TEXT service_type
        TEXT display_name
        TEXT base_url
    }
    MODEL_CONFIG {
        TEXT id PK
        TEXT character_id FK
        TEXT external_service_connection_id FK
        TEXT provider_code
        TEXT model_id
    }
    FILE {
        TEXT id PK
        TEXT storage_type
        TEXT storage_key
        TEXT lifecycle_status
    }
    BACKUP_RECORD {
        TEXT id PK
        TEXT backup_job_id FK
        TEXT file_id FK
        TEXT backup_type
    }
```

图中 `capability_code` 是受控能力目录的逻辑关联，不表示能力目录必定存为数据库表。`File` 与其他业务对象的引用按对象类型采用明确的 `file_id` 外键 / 文件关联；不建议仅为建立通用关联而使用无法由普通外键校验的 `(owner_type, owner_id)` 多态关联。若整合阶段仍需要通用 `FileReference`，须与各模块现有 `file_id` 字段统一，不能重复保存同一关系。

## 6. Files：文件数据设计

### 6.1 File（文件元数据）

`File` 保存文件本体的统一元数据与存储定位，不复制文件内容到 UserProfile、Message 等业务记录。SQLite 仅保存非秘密的内部存储标识；绝对路径格式、服务器存储协议及同步方式留待实现阶段研究。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 文件记录主键，供业务模块通过 `file_id` 引用。 |
| `display_name` | `TEXT` | 否 | 无默认值 | MVP 必需 | 文件在管理界面显示的名称；原始文件名是否另行保存待确认。 |
| `file_category` | `TEXT` | 否 | 候选 `image`、`file`、`document`、`backup`、`other` | MVP 必需 | 文件用途分类；候选集合须与第二、三组及备份统一。`link` 不属于文件类别。第一版 Files 只实现基础文件管理，不要求完整分类器。 |
| `mime_type` | `TEXT` | 是 | 无默认值 | MVP 必需 | 可用时记录 MIME 类型；未知或无法可靠识别时允许为空。 |
| `size_bytes` | `INTEGER` | 是 | 非负候选约束 | MVP 必需 | 文件大小；来源暂不可测时允许为空。 |
| `storage_type` | `TEXT` | 否 | 候选 `device_local`、`user_server` | MVP 必需 | 文件本体位置类别；不代表已选具体存储技术。 |
| `storage_key` | `TEXT` | 是 | 活跃文件应有可解析定位；清除 / 永久删除时可为空 | MVP 必需 | 应用内部的存储标识或服务器对象标识；不应把秘密凭据或不必要的敏感绝对路径暴露给 UI。 |
| `lifecycle_status` | `TEXT` | 否 | 候选 `active`、`trash`、`purged` | MVP 必需 | 区分正常、回收站和文件本体已永久删除状态。候选枚举和保留策略待整合确认。 |
| `deleted_at` | `TEXT` | 是 | 默认 `NULL` | MVP 必需 | 进入回收站的时间；仅适用于 `trash` 状态。 |
| `purged_at` | `TEXT` | 是 | 默认 `NULL` | MVP 必需 | 文件本体永久删除时间；永久删除后是否保留 tombstone 元数据仍待确认。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 文件记录首次创建时间。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 元数据或生命周期最近更新时间。 |
| `checksum` | `TEXT` | 是 | 算法 / 格式待定 | 未来扩展 | 用于完整性检查、去重或同步验证；不应因字段存在就假设当前已实现内容寻址。 |
| `created_source_type` | `TEXT` | 是 | 候选 `user`、`character`、`system` | 待确认 | 文件来源或创建者类别。确切含义及是否还需要具体创建者 ID 待确认。 |
| `original_name` | `TEXT` | 是 | 无默认值 | 待确认 | 用户原始文件名；是否与 `display_name` 分开保存、是否保留原始名称待确认。 |

候选唯一性：`id` 唯一。第一版支持统一管理文件本体、多个业务位置复用引用、查询引用位置、删除前展示引用位置、回收站期间保留引用关系但暂不可用、恢复后原来仍存在的引用重新有效，以及在处理完所有引用后永久删除；真实文件本体纳入备份。不能仅靠文件名判断两个文件相同；校验和 / 去重仍属未来技术议题。不同业务记录按各自语义保存 `file_id`，必要时使用子表表达多条引用。

### 6.2 文件引用的关系策略

1. 优先让各业务对象使用明确、类型化的 `file_id` 外键或自身的文件关联子表：第一版包含 `MessageAttachment.file_id`（图片 / 普通文件）和 `BackupRecord.file_id`；主页头像 / 壁纸文件关联仍属未来扩展。
2. 同一文件可以由多个业务对象引用；不以复制文件本体的方式解决共享。
3. 由 Files 服务汇总各业务表的引用位置，供删除确认使用。该汇总可由查询 / 服务层构造，不必因此重复保存通用多态引用表。
4. 若最终采用通用 `FileReference`，须解决多态 `owner_id` 缺乏数据库外键保证的问题，并删除各处重复的直接关联字段。此为待整合候选，不是本组已定 Schema。
5. 文件进入回收站后，保留各业务记录中的原始 `file_id`，但暂时使引用不可用；不得继续呈现为可正常打开或使用的文件。永久删除前须逐一检查并处理所有保留的引用；尚有有效引用时禁止删除文件本体。永久删除后如何展示仍保留历史的附件记录、是否保留最小 `File` tombstone 或如何清理关联元数据，仍待确认。

### 6.3 删除、回收站、恢复流程

1. 查询该 `File` 的所有引用位置；存在引用时向用户列出位置并请求确认。
2. 用户确认后，将文件标记为回收站状态并记录 `deleted_at`；保留所有业务记录中的原 `file_id`，不删除或改写 `MessageAttachment` 等关联行。回收站期间引用暂不可用，文件不能正常展示、打开或使用。
3. 用户恢复文件时恢复文件本体可访问状态；原来仍存在的引用自动重新有效，不新建重复附件关联。文件恢复不会改变业务记录或角色自身独立的删除状态。
4. 永久删除前检查并展示引用；仍有有效引用时不得直接永久删除文件本体，须先解除引用或处理相关业务记录。所有引用处理后才可清除文件本体并使 `storage_key` 不可访问。永久删除后历史附件记录如何展示、是否保留最小 `File` tombstone（`purged`）及元数据清理方式仍待确认。
5. 自动清理回收站旧文件属于未来扩展；清理期限、备份文件是否排除以及误删保护均需后续决定。

## 7. Model Config：模型配置

### 7.1 ModelConfig（角色当前模型配置）

第一版每个 `Character` 恰有一条当前 `ModelConfig`，由 `character_id UNIQUE NOT NULL` 建立一对一关系。它不重复关联 `Conversation` / `Branch`。用户切换某角色模型配置后，新配置适用于该角色所有聊天分支，并只影响之后新生成的内容；历史消息不改变，不保存配置历史。

创建角色时，从当前有效的 App 默认模型配置来源读取非秘密配置值，并写入该角色独立的 `ModelConfig` 记录。每个角色各自维护其当前配置，不与 App 默认配置共用同一条角色记录。改变默认模型只作用于之后新建的角色，不自动覆盖已有角色。默认模型配置来源的具体存储方式待技术设计确定；MVP 不因此建立完整 `AppSetting` 表。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 当前配置记录主键。 |
| `character_id` | `TEXT` | 否 | 外键引用第一组 `Character.id`；`UNIQUE NOT NULL` | MVP 必需 | 此配置所属角色；第一版每个角色恰有一条当前配置。 |
| `provider_code` | `TEXT` | 否 | 受控 provider 标识；不预设服务商 | MVP 必需 | 服务商 / 模型运行环境标识，可扩展至本地模型；枚举或注册机制待确认。 |
| `model_id` | `TEXT` | 否 | provider 范围内解释 | MVP 必需 | 当前选定模型标识；不是第二组 `Message` 的字段。 |
| `external_service_connection_id` | `TEXT` | 是 | 外键引用 `ExternalServiceConnection.id` | 待确认 | 需要统一连接资料的远程服务可关联此字段；本地模型及不同后端部署方式可能不适用。 |
| `model_parameters_json` | `TEXT` | 是 | JSON 格式待统一 | 待确认 | 模型本身支持的运行参数；仅保存用户确认的简单参数，不暴露所有供应商私有参数。 |
| `response_policy_json` | `TEXT` | 是 | JSON 格式待统一 | 待确认 | AI-phone 自身的回复生成策略，例如候选回复条数 / 字数；不等同模型参数，也不含角色个性设定。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 当前配置记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 修改时更新 | MVP 必需 | 当前模型选择或配置最近更新时间。 |

约束 / 操作规则：

- 配置由用户修改；角色或模型不得自我授权修改 `ModelConfig`。新角色初始化须使用有效、可用的默认模型；若没有有效默认模型或默认模型不可用，提示用户完成配置或选择可用模型，选择完成前不创建虚假的有效配置。
- App 默认模型变更仅影响之后创建的角色；已有角色保留其独立当前 `ModelConfig`，须由用户单独修改。
- 更新当前记录，不保存配置历史；切换后只影响该角色所有分支的未来新生成内容，不修改历史消息；暂不自动备用模型切换。
- 不设置“保证回复速度”字段；实际耗时受网络、服务商和模型负载影响。
- 不在 `ModelConfig` 或 SQLite 中增加 API Key、Token 使用量、生成耗时。
- `external_service_connection_id` 为空时如何解析服务地址与凭据，取决于 FastAPI 的后端配置方案，待确认。

## 8. App Settings：应用设置

### 8.1 AppSetting（全局设置键值）

完整 `AppSetting` 数据表和普通全局设置目前属于未来规划，MVP 不建立完整配置表。App 默认模型配置来源是创建新角色时的必需业务能力，但其具体存储机制待技术方案确定；不得因此新增 `AppSetting` 表或预设其字段。若未来采用其他 App 级配置存储，也须遵守秘密凭据不进入普通 SQLite / 前端源码的安全边界。若某项具有独立业务流程（例如备份频率 / 保留数量），应归其业务实体，避免与通用设置重复。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | 未来扩展 | 设置记录主键。 |
| `setting_key` | `TEXT` | 否 | `UNIQUE` | 未来扩展 | 稳定的全局设置键，例如主题或语言；具体键名待 UI 设计确定。 |
| `value_json` | `TEXT` | 否 | JSON 类型 / 版本待统一 | 未来扩展 | 单项设置的非秘密值；复杂 JSON 结构需受控校验。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | 未来扩展 | 设置记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 修改时更新 | 未来扩展 | 设置值最后更新时间。 |

候选唯一性：`UNIQUE(setting_key)`。默认值可以由 App 代码定义，不要求为每个默认值预写数据库记录。主题、语言、通知、隐私、安全、普通网络偏好等都可以逐步纳入；角色权限必须使用 Permissions 数据，不得混入此表。`value_json` 不能保存 API Key 或其他秘密。

## 9. Backups：备份与恢复

### 9.1 BackupPolicy（全局备份策略）

备份频率、保留数量、自动备份开关和目的地是已确认设置。下表的 MVP 标记针对备份功能实现时的最小数据结构，不代表当前静态 UI 已实现自动备份。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 全局备份策略主键；候选全局单例。 |
| `automatic_backup_enabled` | `INTEGER` | 否 | 布尔候选，默认关闭 | MVP 必需 | 是否自动创建备份。 |
| `frequency_code` | `TEXT` | 是 | 仅自动备份启用时使用；取值待定 | MVP 必需 | 用户选择的备份频率；不在本文件规定按天 / 周等枚举。 |
| `retention_count` | `INTEGER` | 否 | 正整数候选 | MVP 必需 | 用户希望保留的备份份数。 |
| `destination_type` | `TEXT` | 否 | 候选 `device_local`、`user_server` | MVP 必需 | 备份输出位置类别；不包含第三方云存储。 |
| `external_service_connection_id` | `TEXT` | 是 | 外键引用自有服务器连接 | MVP 必需 | 目的地为用户服务器时关联连接；本地目的地为空。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 策略建立时间。 |
| `updated_at` | `TEXT` | 否 | 修改时更新 | MVP 必需 | 策略最近更新时间。 |
| `schedule_data` | `TEXT` | 是 | 格式待定 | 待确认 | 若单一频率字段不足以表达运行时间 / 窗口，可作为未来计划配置；不得假设复杂调度是 MVP 需求。 |

### 9.2 BackupJob（备份 / 恢复任务）

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 一次备份或恢复流程的任务 ID。 |
| `operation_type` | `TEXT` | 否 | 候选 `backup`、`restore` | MVP 必需 | 任务种类。 |
| `trigger_type` | `TEXT` | 否 | 候选 `user`、`schedule`、`system` | MVP 必需 | 任务发起来源；值集待确认。 |
| `status` | `TEXT` | 否 | 候选 `queued`、`running`、`succeeded`、`failed`、`cancelled` | MVP 必需 | 任务执行状态；具体流转待确认。 |
| `backup_record_id` | `TEXT` | 是 | 外键引用 `BackupRecord.id`；恢复任务必需 | MVP 必需 | 恢复时使用的已完成备份；创建备份任务时为空。 |
| `selected_modules_json` | `TEXT` | 否 | JSON 候选；完整备份也记录明确范围 | MVP 必需 | 本次备份或恢复选择的数据模块，供部分恢复和审阅使用；依赖闭包与命名待整合确定。 |
| `conflict_resolution_json` | `TEXT` | 是 | JSON 候选 | 待确认 | 用户针对恢复冲突所作选择；具体冲突模型及如何保存选择尚未设计完成。 |
| `error_summary` | `TEXT` | 是 | 清理秘密和敏感内容 | MVP 必需 | 失败时供用户理解 / 诊断的安全摘要；不能直接存完整服务响应、密钥或任意文件内容。 |
| `created_at` | `TEXT` | 否 | 任务创建时间 | MVP 必需 | 任务被请求或调度的时间。 |
| `completed_at` | `TEXT` | 是 | 未完成时为空 | MVP 必需 | 成功、失败或取消的结束时间。 |

### 9.3 BackupRecord（已完成备份记录）

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 一份已完成备份快照的记录 ID。 |
| `backup_job_id` | `TEXT` | 否 | 外键引用 `BackupJob.id`；候选唯一 | MVP 必需 | 生成此快照的任务。 |
| `file_id` | `TEXT` | 否 | 外键引用 `File.id` | MVP 必需 | 备份包本体由 Files 管理；BackupRecord 不重复保存二进制。 |
| `backup_type` | `TEXT` | 否 | 候选 `full`、`partial` | MVP 必需 | 完整备份或所选模块的部分备份。 |
| `included_modules_json` | `TEXT` | 否 | JSON 候选 | MVP 必需 | 此备份实际包含的模块清单；不是任意表清单，需遵守模块依赖规则。 |
| `created_at` | `TEXT` | 否 | 备份完成时间 | MVP 必需 | 该快照可用于恢复的时间。 |
| `format_version` | `TEXT` | 是 | 版本规则待设计 | 未来扩展 | 用于未来备份格式演进和兼容迁移；是否由数据包头管理待确认。 |

约束 / 操作规则：

- 一条成功的 backup `BackupJob` 可产生一条 `BackupRecord`；失败任务不生成可恢复的成功记录。
- 多份备份由多条 `BackupRecord` 表达；记录可指向本地或用户服务器上的 `File`。
- `BackupPolicy` 保存备份专属配置，不在 `AppSetting` 重复保存频率、保留数量和位置。
- 用户可以选恢复模块，但系统须检查跨表依赖并保持数据完整。角色数据恢复应包含其角色业务数据依赖。
- 冲突展示和由用户决定已确认；具体可选处理方式、原子事务、回滚、备份校验、损坏恢复和服务端 / 本地同步策略仍待确认。
- 自动清理超过 `retention_count` 的旧备份如何处理正在使用的备份、删除确认和失败补偿，待实现阶段设计。

### 9.4 备份范围边界

第一版已确认纳入完整备份的范围：

- 第一组：`UserProfile`、`Character`、`Contact`、`CharacterProfile` 及其需要备份的历史资料。
- 第二组：`Conversation`、`Branch`、`Message`、`MessageAttachment` 及其关联数据。
- 第三组：`Worldbook`、`Diary` 相关业务数据。
- 第四组：`Memory`、`SharedExperience` 及其关联数据。
- 第五组：Files 管理的真实文件本体，以及非秘密的当前 `ModelConfig`。

第一版不需建立完整 `AppSetting` 表，也不纳入备份。设备权限和角色设备授权状态不备份、不恢复。`ExternalServiceConnection` 的非秘密配置及其他系统配置是否纳入备份待确认。

`BackupRecord` 记录实际包含的模块范围。用户已确认支持完整备份和部分模块恢复；恢复冲突须展示并交由用户决定，恢复须保持数据依赖和完整性。实际依赖闭包、事务与回滚仍待技术设计。备份任务通过 `file_id` 关联 Files 管理的备份包；文件本体纳入备份已确认。API Key、访问令牌、密码、Cookie、私钥及其他秘密不得打包或导出。

## 10. Permissions：权限和能力数据

### 10.1 权限分层

一次设备操作允许执行，至少需要符合：

1. 能力存在于 App 受控能力目录且 App 全局开关已启用。
2. 如果由 Character 发起，该角色当前授权有效，且请求符合授予范围。
3. Android 系统 / 特殊访问权限当前有效；若撤销，立即同步并拒绝操作。
4. 若风险策略要求逐次确认，取得本次用户确认后才能调度。
5. 请求只能由 Android App 在系统允许的范围内执行；后端返回的“允许”不能取代 OS 权限检查。

风险等级只建议采用简单候选值 `low`、`medium`、`high`，用于将来决定预先授权、额外提示或每次确认。不可据此在本文件擅自给所有能力定级；能力与风险映射待确认。风险等级目录与业务权限开关分开。

### 10.2 AppCapabilitySetting（App 全局能力开关）

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | App 能力开关记录主键。 |
| `capability_code` | `TEXT` | 否 | 受控能力目录；候选 `UNIQUE` | MVP 必需 | 被全局控制的能力标识；不建立每能力一张表。 |
| `is_enabled` | `INTEGER` | 否 | 默认关闭候选 | MVP 必需 | 用户是否在 App 层启用该能力。缺省或未知能力必须拒绝执行。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 开关记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 修改时更新 | MVP 必需 | 当前开关状态最近更新时间。 |

### 10.3 CharacterCapabilityGrant（角色能力授权）

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 角色授权记录主键。 |
| `character_id` | `TEXT` | 否 | 外键引用第一组 `Character.id` | MVP 必需 | 获得 / 被撤销授权的角色。 |
| `capability_code` | `TEXT` | 否 | 与能力目录对应；候选 `UNIQUE(character_id, capability_code)` | MVP 必需 | 授权涉及的能力。 |
| `is_enabled` | `INTEGER` | 否 | 新建授权由用户明确启用 | MVP 必需 | 当前角色授权状态；撤销时设为关闭，不保存完整授权历史。 |
| `scope_data` | `TEXT` | 是 | JSON 候选；具体结构待设计 | 未来扩展 | 有限范围，例如允许打开的应用、网站域名、禁止购买等；只对需要限制范围的能力启用。 |
| `schedule_data` | `TEXT` | 是 | JSON 候选 | 未来扩展 | 后台自主浏览等能力的用户授权运行时间 / 时段；必须遵守 Android 后台限制。 |
| `max_run_duration_seconds` | `INTEGER` | 是 | 正整数候选 | 未来扩展 | 限制一次后台自主运行的最大时长；默认值及上限待确认。 |
| `created_at` | `TEXT` | 否 | 首次授权状态创建时间 | MVP 必需 | 当前授权记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 授权 / 撤销时更新 | MVP 必需 | 当前状态最近更新时间。 |

授权默认长期有效直至用户撤销，不代表权限不可过期或 OS 权限永远有效。App 全局开关关闭、角色授权关闭、超出范围、系统权限失效或要求确认但未确认，任一条件均须拒绝对应操作。

### 10.4 AndroidPermissionState（Android 系统权限最新状态）

Android OS 是其权限授予状态的权威来源。以下实体只建议缓存最新观察结果以便 UI / 后端同步，不可作为执行时的最终授权依据；每次执行相关设备操作仍须由 Android App 查询系统当前权限。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | 未来扩展 | 最新系统权限快照记录主键；是否需要持久化待实现阶段验证。 |
| `permission_key` | `TEXT` | 否 | 系统权限键；候选 `UNIQUE` | 未来扩展 | Android runtime permission 或特殊访问权标识；不由角色授权字段替代。 |
| `capability_code` | `TEXT` | 是 | 与受控能力目录对应 | 未来扩展 | 受该系统权限影响的能力；一项能力可能需要多个系统权限。 |
| `permission_state` | `TEXT` | 否 | 候选 `granted`、`denied`、`not_required`、`unknown` | 未来扩展 | 最近一次观察到的系统状态，不保证当前仍有效。 |
| `last_checked_at` | `TEXT` | 否 | 系统状态查询时间 | 未来扩展 | 最近一次从 Android 系统同步状态的时间。 |
| `updated_at` | `TEXT` | 否 | 更新时写入 | 未来扩展 | 快照最近更新时间。 |

MVP 执行安全取决于实时查询和阻断，而不是一定要持久化此表。若最终无需展示历史检查时间，该实体可由运行期状态替代，不纳入 SQLite。

### 10.5 能力范围和逐次确认

- 候选能力代码包括音乐播放、打开指定应用、浏览网页、屏幕共享（初期仅查看）、应用通知和读取用户明确授权的信息；屏幕共享初期不允许远程控制。其他能力目录及 MVP 范围待确认。
- `scope_data` 是未来扩展，不表示 MVP 一律建立通用权限策略引擎。简单的“不需要额外范围”可不存 scope。
- 后台自主浏览需区分角色主动请求与用户预先授权的后台任务。自主任务必须限定网站 / 内容范围、运行时段和单次时长，并提供停止 / 撤销；系统后台限制优先。
- 屏幕共享初期仅允许查看，不允许屏幕点击、输入、打开其他应用或控制设备。任何未来屏幕操作扩展须单独确认授权模型。
- Android 通知权限、应用内提醒、真实系统通知之间的权限差异须在 Android 实现阶段核实。
- 模拟电话属于 AI-phone 内部互动，不关联真实电话能力或电话权限。
- 手机在线 / 可接收后端请求、能力当前是否可用属于易变化的运行状态；优先运行时获取，不持续采集或大量持久化。若 UI / 调度确需最近状态快照，再另行确认是否加入实体及过期语义。

## 11. Device Action Log：设备操作审计

### 11.1 DeviceActionLog（设备操作记录）

只保存足够回答“谁在何时请求什么能力、权限检查如何、结果如何”的必要信息。完整屏幕画面、录像、浏览正文及无关个人信息不作为默认日志内容。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 单次设备操作审计记录主键。 |
| `initiator_type` | `TEXT` | 否 | 候选 `character`、`user`、`system` | MVP 必需 | 操作发起者类别。 |
| `character_id` | `TEXT` | 是 | 发起者为角色时引用第一组 Character | MVP 必需 | 角色操作关联；用户 / 系统操作可为空。 |
| `capability_code` | `TEXT` | 否 | 受控能力目录 | MVP 必需 | 触发的设备能力。 |
| `action_type` | `TEXT` | 否 | 能力内受控操作名 | MVP 必需 | 例如打开某应用、开始屏幕共享；具体字典待确认。 |
| `result_status` | `TEXT` | 否 | 候选 `denied`、`pending`、`succeeded`、`failed`、`cancelled` | MVP 必需 | 权限拒绝或执行结果；状态流转需验证。 |
| `permission_decision` | `TEXT` | 否 | 候选允许 / 拒绝 / 待确认 | MVP 必需 | 记录权限检查结论，不保存秘密凭据。 |
| `confirmation_result` | `TEXT` | 是 | 候选 `not_required`、`approved`、`rejected` | 未来扩展 | 高风险操作逐次确认的结果；具体风险策略待确认。 |
| `request_details_json` | `TEXT` | 是 | 只允许最小化、脱敏后的必要详情 | MVP 必需 | 为解释 / 排障记录的最小操作摘要；具体白名单待确认。不得默认记录完整 URL 查询、浏览正文、个人信息或屏幕内容。 |
| `failure_reason` | `TEXT` | 是 | 安全摘要 | MVP 必需 | 失败 / 拒绝原因；必须清理密钥、令牌、个人内容和原始堆栈。 |
| `created_at` | `TEXT` | 否 | 请求产生时间 | MVP 必需 | 操作请求的统一记录时间。 |
| `completed_at` | `TEXT` | 是 | 结束时写入 | MVP 必需 | 操作完成、失败或取消时间；长时间共享能力可用于记录结束时间。 |
| `permission_snapshot_json` | `TEXT` | 是 | 只存必要状态快照 | 待确认 | 是否保存 App / 角色 / Android / 用户确认的当次判定依据，及最小字段集待确认。 |

设备操作按用户可查看、按时间和操作类型筛选；角色可为空以支持用户 / 系统操作。用户不能任意删除此类记录，按系统保留规则清理。保留期限和敏感操作日志可见范围待确认。

### 11.2 SystemOperationLog（重要系统操作记录）

本实体与 `DeviceActionLog` 分开：设备日志描述“设备动作如何执行”，系统日志描述“重要的系统配置或管理操作如何变更”。若实现阶段证明字段与访问 / 清理策略完全相同，可在整合 Schema 时评估统一；不能因此漏记两种事件。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 系统操作日志主键。 |
| `operation_type` | `TEXT` | 否 | 受控事件代码待定 | MVP 必需 | 例如模型配置修改、重要设置修改、备份创建 / 恢复、设备权限变更、外部服务连接 / 断开。 |
| `actor_type` | `TEXT` | 否 | 候选 `user`、`system` | MVP 必需 | 操作主体；具体权限操作仍由角色授权实体表达，不暗示角色可更改系统配置。 |
| `character_id` | `TEXT` | 是 | 相关角色存在时关联 | 待确认 | 记录由角色上下文触发、但最终由用户确认的系统操作时可选关联；是否需要待确认。 |
| `target_type` | `TEXT` | 是 | 受控类型 | MVP 必需 | 被修改对象所属类型，如 model config、backup policy、connection。 |
| `target_id` | `TEXT` | 是 | 对应目标实体 ID | 待确认 | 具体目标记录；多态目标不具备普通 FK 保证，是否保存及其规范待确认。 |
| `result_status` | `TEXT` | 否 | 候选 `succeeded`、`failed` | MVP 必需 | 管理操作结果。 |
| `detail_summary` | `TEXT` | 是 | 脱敏的最小摘要 | 待确认 | 必要时说明变更类别 / 结果；不保存秘密值或完整配置快照。 |
| `created_at` | `TEXT` | 否 | 操作时间 | MVP 必需 | 重要系统操作发生时间。 |

日志范围仅限重要配置和系统操作，不包括常规页面访问、点击或输入。日志保留时长、导出权限和清理任务待确认。

## 12. External Service Connections：外部服务连接

### 12.1 ExternalServiceConnection（外部服务连接）

本实体只管理连接资料，不接管模型调用、第四组 Memory Adapter、备份传输或各业务自身故障处理。可连接的服务类别候选为 `model_provider`、`memory_engine`、`user_server`、`other`；具体类型待统一。Ombre Brain 不因出现在候选服务类别中而成为已选依赖。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 外部服务连接记录主键。 |
| `service_type` | `TEXT` | 否 | 受控类别，集合待定 | MVP 必需 | 服务用途类别，供关联模块校验。 |
| `display_name` | `TEXT` | 否 | 用户可读名称 | MVP 必需 | 连接在管理 UI 中的名称。 |
| `base_url` | `TEXT` | 是 | 依服务类型而定 | MVP 必需 | 非秘密服务地址；本地模型或无需 URL 的连接可为空。录入和使用时需防止不安全地址 / 请求。 |
| `is_enabled` | `INTEGER` | 否 | 默认关闭候选 | MVP 必需 | 用户是否启用该连接。禁用只影响依赖此连接的功能。 |
| `connection_status` | `TEXT` | 否 | 候选 `unknown`、`connected`、`unavailable`、`error`、`disabled` | 未来扩展 | 最近一次连接状态快照，不保证实时；调用前应做适当健康 / 错误处理。 |
| `last_connected_at` | `TEXT` | 是 | 成功连接时更新 | 未来扩展 | 最近一次成功连接时间。 |
| `config_version` | `TEXT` | 是 | 配置修订标识 | 未来扩展 | 用户要求考虑配置版本；不表示保存配置历史。具体含义待定。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 连接记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 修改时更新 | MVP 必需 | 当前非秘密连接配置更新时间。 |

**禁止字段：**`api_key`、访问令牌、密码、Cookie、私钥或其他秘密凭据。秘密凭据不进入普通 SQLite、手机前端源码或 GitHub。后端安全保存方式和部署实现留待后续技术方案决定；本次不指定具体密钥管理技术。

连接重试、退避、认证轮换、后端 / 手机各自可见的连接状态、凭据绑定方式和具体部署位置均待确认。外部服务不可用时只禁用依赖它的功能；例如记忆服务失效不得被当作“没有记忆”，也不得令普通聊天整体失败。

## 13. 关键业务流程

### 13.1 模型配置与外部连接流程

1. App 维护默认模型配置来源；创建角色前读取当前有效默认模型。若未设置有效默认模型或默认模型不可用，提示用户完成模型配置或选择可用模型；完成选择前不创建虚假的有效 `ModelConfig`，也不完成角色创建。
2. 角色创建时根据当前有效默认模型，为新角色创建一条独立 `ModelConfig`。默认模型改变只影响之后创建的角色，不自动更新已有角色。默认模型配置来源的具体存储方式待技术设计确定，不要求建立完整 `AppSetting` 表。
3. 用户选择或配置非秘密服务连接信息；秘密凭据只由后端安全管理，不进入普通 SQLite 或手机前端。
4. 用户可为某角色单独修改当前 `provider_code` 和 `model_id`，必要时关联服务连接；更新该角色唯一当前配置，不生成配置历史。
5. 用户在聊天中切换模型后，新配置适用于该角色所有分支，仅影响之后生成的内容，不改写历史消息；不增加 Message 模型 ID、Token 或耗时字段。
6. 后端根据当前角色配置调用统一模型适配层；失败只影响相关模型请求，需按第二组消息失败规则处理。
7. 每角色当前配置和所有分支的生效范围已确认；模型供应商接入、默认模型来源的持久化方式及非秘密连接配置在 SQLite / FastAPI 间的同步和权威来源仍需技术方案确定。第二组 Conversation / Branch 定义不因此修改。

### 13.2 设备操作、权限检查和执行流程

1. 角色 AI 通过 FastAPI 提出结构化能力请求；请求带有角色身份、能力代码和最小必要参数。
2. FastAPI 校验能力是否存在、App 全局开关、角色当前授权及授权范围；按风险策略决定是否要求用户本次确认。
3. 后端将获准请求调度到 Android App。App 再检查 Android 系统权限和设备当前可用状态；若系统权限撤销、能力不可用或请求超范围，拒绝执行并把结果回传。
4. Android App 通过系统支持的 API / 用户可见授权流程调用 Android 系统或目标应用；不绕过系统限制。
5. 结果返回后端，记录适当的 `DeviceActionLog` 并向角色反馈。拒绝、失败、取消与成功须区分，不能把失败包装成成功。
6. 后台自主浏览只可在用户预先授权的范围、时段和时长内尝试运行，并受 Android 后台限制；必须可停止和撤销。
7. 系统权限变化后更新可用状态；无论缓存状态如何，每次操作都以 Android 当前状态为准。

逐次确认的风险映射、请求签名 / 身份验证、前后端通信安全和 Android 具体能力 API 属于待研究设计。本流程不意味着 MVP 立刻支持所列全部能力。

### 13.3 角色删除时撤销设备权限

角色删除流程应与全局角色生命周期一致：只设置 `Character.deleted_at`，角色业务数据因此不可见并保持可恢复；恢复时只清除角色级标记，不更改子实体此前独立产生的删除状态。删除时立即关闭或撤销对应 `CharacterCapabilityGrant`，使后续请求不能通过权限检查。恢复角色时不自动恢复旧设备授权，用户必须重新授权。Memory 和 SharedExperience 不得直接永久删除；共享文件若仍被其他角色或业务数据引用，不得随单个角色删除文件本体。

### 13.4 文件删除和恢复

文件引用查询 → 向用户展示使用位置 → 用户确认删除 → 文件进回收站、保留原始关联但暂不可用 → 用户可恢复或申请永久删除。恢复后原来仍存在的引用自动重新有效，不创建重复关联。永久删除前必须处理全部引用；仍有有效引用时不得删除文件本体。永久删除后的历史附件展示方式待确认。

### 13.5 备份和恢复

1. 用户或调度器根据 `BackupPolicy` 创建 `BackupJob`，选择完整备份或允许的模块范围。
2. 检查模块依赖和授权的存储目的地；失败信息写入脱敏摘要。
3. 完整备份包含前四组业务数据、Files 真实文件本体和非秘密当前 ModelConfig；设备授权和秘密凭据不纳入。成功后写入 `BackupRecord`，保留实际包含模块清单。
4. 恢复时用户选择备份与模块范围。系统展示依赖对象和数据冲突，由用户决定冲突处理；必须保持依赖和完整性，不把任意跨表操作拆成无依赖的单表恢复。
5. 恢复流程需在事务 / staging、失败回滚、重试幂等和媒体缺失方面建立规则；这些技术细节待确认。
6. API Key、访问令牌、密码、Cookie、私钥及其他秘密不进入备份。备份加密不是已确认的 MVP 必需，未来可以评估。
7. 根据保留数量管理多份备份；自动清理规则需避免删除正在恢复、唯一保留或有依赖的备份。

## 14. 与前四组的跨模块关系

### 14.1 第一组：基础身份数据

- `UserProfile`、`CharacterProfile` 的 `avatar_file_id`、`wallpaper_file_id` 和照片关联属于未来文件管理，不进入第一阶段 MVP；内置 / Mock 图仍可展示。
- `Character` 删除时立即撤销该 `character_id` 的设备授权。
- Contact / Character 强制一对一关系完全沿用第一组；本组不建立新的 Contact / Character 关系。
- 角色配置通过 `character_id` 关联 Character；不使用联系人 ID 作为模型或权限关联键。

### 14.2 第二组：聊天数据

- 第二组已确认 MessageAttachment 的 `image`、`file`、`link` 三类关联均属聊天附件 MVP 能力；link 使用 `link_url`，不应建成 File。
- 第二组 `MessageAttachment.file_id` 在 `image` / `file` 类型下为第一版必需关联，引用本组 `File.id`；`link` 使用 `link_url`，不关联 File。File 回收站期间保留 `file_id` 但暂不可用，恢复后原关系重新有效；永久删除前需处理所有引用。
- 设备操作记录不放进 Message 正文；需要展示的通知可由第二组 `system` 消息表达，但设备执行与权限由本组管理。
- 每个角色仅一个 Conversation、多个 Branch 的规则不变。第一版每个角色也恰有一份 ModelConfig，以 Character 为归属、不新增 Conversation 或 Branch 专属配置字段；切换后适用于所有分支的未来新内容，历史消息不改变。
- 本组不把模型 ID、Token 使用量、生成耗时加入 Message 的 MVP 字段。

### 14.3 第三组：角色内容数据

- 用户导入的世界书文件未来可引用 `File.id`；世界书只保存解析后条目，原始文件管理归 Files。
- `DiaryEntry` 正文和 `DiaryNote` 不由第五组复制保存；日记关联文件的方案由第三组字段与 Files 统一。
- 具体导入格式、导入原件是否保留及文件引用生命周期待确认。

### 14.4 第四组：互动数据

- `Memory` 与 `SharedExperience` 仍由第四组管理；共同体验将来可引用 Files。
- Memory Adapter 和外部记忆引擎的业务逻辑归第四组；本组只管理外部服务连接信息，不创建 Memory Adapter / SyncTask 实体。
- 记忆外部服务故障时，普通聊天继续运行，检索故障不能误判为没有记忆。
- 备份需覆盖 Memory 和 SharedExperience。角色删除时通过 `Character.deleted_at` 统一控制其可见性并保持可恢复；角色恢复不清除两者自身此前独立删除状态，是第四组已确认规则；本组不覆写其业务真源或独立回收站机制。

### 14.5 文件引用与跨组删除

通用文件被不同业务实体引用时，删除确认需能列出各位置；进入回收站时保留原业务引用关系，但暂时不可用。恢复后仍存在的原引用自动重新有效。永久删除前须检查并处理所有引用，有效引用仍存在时不得删除文件本体。共享文件仍被其他角色或业务数据引用时，不得因删除单个角色而删除文件本体；永久删除后历史附件记录如何展示仍待确认。

## 15. 安全与隐私边界

- 模型提供商 API Key 不进入普通 SQLite、手机前端源码、GitHub 或普通备份；后端如何安全保存密钥及具体部署实现留待后续技术方案决定。
- `ExternalServiceConnection` 只保存非秘密连接元数据。服务器 URL、模型服务地址和导入的内容仍需校验和安全处理。
- 后端是设备权限统一检查与调度边界，Android App 是设备能力实际执行方；角色提示词或模型输出不是授权。
- App 全局开关、Character 授权、Android OS 权限和逐次确认分别检查、分别记录，不相互替代。
- 对操作详情和系统日志进行数据最小化、脱敏和访问控制；不默认记录完整网页、用户屏幕、屏幕录像或私人通知内容。
- 连接失败、权限拒绝、取消和设备不可用要显式区分；外部服务错误不能形成虚假成功或静默数据缺失。
- 备份 / 恢复需限制文件访问并避免秘密被导出；是否对备份做加密仍是未来评估项，不可描述为已经实现。
- 文件存储位置、文件 URI、远端同步认证和备份目的地权限须在实际平台方案评估后定稿，不在数据模型中保存明文认证资料。

## 16. 当前 UI、代码和 Mock Data 状态

当前 mobile 是 React Native + TypeScript + Expo / Expo Router 静态 UI 阶段；`mobile/README.md` 仍是 Expo starter 说明。`docs/PROJECT_HANDOVER.md` 和 v1.2 架构文档将 FastAPI、SQLite、Repository / Service、SecureStore 和文件管理写作规划方向，不代表已接入。当前仓库未见 FastAPI 后端实现目录。

`mobile/src/app/features/index.tsx` 展示“备份”“设置”入口，但点击后只显示“模块暂未开放”；当前未发现对应的设置、备份、文件管理、权限管理、外部连接或设备操作页面 / 持久化功能。

| 当前代码 / Mock | 未来结构映射 | 重要差异 |
|---|---|---|
| 功能中心“备份”入口 | `BackupPolicy`、`BackupJob`、`BackupRecord` | 当前仅静态入口和占位提示，无备份文件、历史记录、任务或恢复流程。 |
| 功能中心“设置”入口 | `AppSetting`、`ModelConfig`、权限配置、连接配置 | 当前无设置保存、模型选项、角色授权或系统连接。 |
| `mockContacts`、`mockConversations` | 第一、二组正式角色、会话和消息；模型配置关联正式 `character_id` | 联系人 slug 和 Mock key 不是正式 ID；Mock 不含模型连接、备份或权限字段。 |
| `userProfileMockData`、`characterProfileMockData` | 第一组 UserProfile / CharacterProfile，未来再由 `File` 提供媒体引用 | `avatarLabel`、颜色、壁纸标题 / 副标题和照片 `id` 是 UI 占位，不是文件元数据、存储键或 `file_id`。 |
| 世界书、日记、记忆占位页 | 第三、四组业务实体，来源文件未来引用 Files | 当前页面不代表导入原件或正式文件管理已实现。 |
| 当前无设备操作 Mock | `AppCapabilitySetting`、`CharacterCapabilityGrant`、`DeviceActionLog` | 当前没有角色对手机执行操作、权限状态或审计记录。 |
| 当前无外部服务连接 Mock | `ExternalServiceConnection` | 不得把模型服务商或 Ombre Brain 写作已配置 / 已选定服务。 |

当前未发现属于本组的真实 Mock Data，不应将颜色、头像文字、时间显示文字、联系人 slug 或静态功能入口直接迁移为正式系统字段。

## 17. MVP、未来扩展与待确认事项汇总

### 17.1 MVP 必需方向

以下只代表当相应已确认功能进入第一版时的数据最小需求，不代表本次新增任何数据库或代码：

- 第一版基础 Files：统一文件本体、复用引用、引用位置查询、回收站中保留 `file_id` 但暂不可用、恢复后原引用自动重新有效、永久删除前处理全部引用及备份；同一文件只存一份，不要求完整文件管理器。
- 角色当前模型配置：`ModelConfig` 的 `character_id`、`provider_code`、`model_id`、创建 / 更新时间；新角色由当前有效 App 默认模型初始化独立配置；无秘密字段。
- 全局开关和角色授权：`capability_code`、当前启用状态、`character_id` 及必要时间字段。每次设备操作都以 Android 当前系统权限检查结果为准。
- 屏幕共享初期只允许查看，不允许远程控制；此边界属于已确认的产品规则，未来控制扩展另行确认授权模型。
- 重要设备操作和系统操作日志：发起者 / 操作类型、权限决定、结果、必要失败摘要及时间；内容最小化。
- 外部连接：服务类型、显示名称、非秘密地址、是否启用及创建 / 更新时间；真实凭据不进入普通 SQLite。
- 备份：`BackupPolicy` 频率 / 保留 / 目的地、`BackupJob` 任务状态与范围、`BackupRecord` 备份范围及关联 Files 的备份文件 ID。
- 完整备份包含前四组业务数据、Files 真实文件本体及非秘密当前 `ModelConfig`；部分模块恢复和恢复冲突由用户决定，同时保持依赖与完整性。
- 第一版不需建立完整 `AppSetting` 表或纳入备份；权限 / 角色设备授权状态不备份、不恢复。其他系统和外部连接配置纳入备份仍待确认。

### 17.2 未来扩展方向

- 主页真实头像、壁纸、照片文件关联，以及完整照片管理器、复杂文件分类、云端同步、搜索与智能整理。
- App 的主题、字体、语言、通知、隐私、安全、数据存储和网络偏好持久化。
- ModelConfig 中已确认具体字段后的简单模型参数和回复生成策略。
- 外部连接状态、最近连接时间、连接配置版本、重连机制。
- 备份格式版本、加密备份研究、后台计划细节、旧备份自动清理。
- 能力授权的网站 / 应用 scope、后台自主浏览运行时段和最大时长。
- Android 权限状态快照缓存（若界面展示需求证明需要）。
- 设备能力列表扩展、逐次确认记录的细化及经用户确认的风险分级。
- 日志检索、受控导出、精细保留策略。

### 17.3 待确认事项

1. 各文件类型、MIME 识别、文件名字段、大小是否必填、唯一性 / 去重规则及校验和算法。
2. 本地存储技术、服务器文件协议、同步冲突、存储标识格式、连接失败时的离线行为。
3. 通用 FileReference 多态表与各业务模块显式 `file_id` 外键的最终取舍；避免与第二组 `MessageAttachment.file_id` 重复建模。
4. 回收站保留原引用、恢复后原来仍存在的引用自动重新有效已确认。永久删除后历史附件记录如何展示、`File` tombstone / 元数据如何处理、文件回收站保留期限及自动清理仍待确认；永久删除前必须先处理所有引用且不能遗留有效引用。
5. 主页照片墙和世界书 / 日记关联文件所需的类型化子表或外键字段，由第一、三组和 Files 一起定稿。
6. 模型 provider 注册方式，以及 `external_service_connection_id` 对不同供应商 / 本地模型是否适用；App 默认模型配置来源的具体存储方式及可用性校验机制仍待技术方案。
7. 回复条数 / 字数等参数具体属于模型调用参数还是 AI-phone 生成策略；可调范围和默认值。实际回复速度不作为可保证值。
8. `AppSetting` 未来具体设置项、值类型 / 版本及与 BackupPolicy 等专属设置的分工；第一版不需完整配置表且不纳入备份。
9. BackupPolicy 的频率枚举、执行窗口、失败重试和保留数量边界；本地 / 自有服务器的目的地绑定与断线处理。
10. 备份容器格式、模块依赖闭包（包括 ModelConfig 与未确认纳入备份的 ExternalServiceConnection 的引用）、部分恢复支持矩阵、跨版本兼容、文件同步方式和完整性验证；是否将既有备份包纳入下一次备份也待确认。
11. 恢复冲突由用户决定已确认；冲突展示交互、角色 / 关联数据的依赖顺序、原子性、失败回滚及重复恢复行为仍待设计。
12. Files 本体与当前非秘密 ModelConfig 纳入第一版完整备份已确认；其校验、引用一致性和缺失文件处理仍待技术方案。
13. `ExternalServiceConnection` 非秘密配置及其他系统配置是否纳入备份仍待确认；API Key 等秘密明确排除。设备权限和角色设备授权状态不备份、不恢复。
14. 能力代码全集、默认关闭策略、风险等级及每项能力是否预先授权或每次确认；不得默认摄像头 / 麦克风已纳入 MVP。
15. Android 通知、共享屏幕、读取授权信息等能力对应的 Android OS 权限、特殊访问权和版本差异；系统状态是否持久化快照。
16. 角色删除时授权撤销的事务实现；恢复角色不自动恢复旧设备授权，用户须重新授权。
17. 后台自主浏览的支持条件、用户可配置时间 / 时长、停止与撤销语义，以及 Android 后台任务和前台服务限制。
18. 屏幕共享初期只允许查看、不允许远程控制已确认；未来若考虑点击 / 输入 / 操作能力，其产品范围、单独授权和风险规则仍待确认。
19. DeviceActionLog、SystemOperationLog 的权限可见性、失败详情脱敏、保留期限、系统清理机制及是否允许受控导出。
20. ExternalServiceConnection 的状态权威位置（手机 / FastAPI）、配置版本含义、认证与密钥绑定方式、重试退避及服务地址安全校验。
21. ModelConfig 和 ExternalServiceConnection 的最终部署归属：FastAPI 后端配置与本地 SQLite 如何同步非秘密配置，避免两份冲突真源。
22. App 默认模型配置来源是否纳入备份；默认模型有效 / 可用性的技术判定方式、配置来源的存储方式及在角色创建流程中的具体实现仍待确定。无有效默认模型时提示用户完成配置或选择可用模型、选择完成后再创建角色的业务规则已确认。
23. 候选实体在正式 SQLite 中的外键、唯一约束、级联 / 软删除、事务及 Migration 兼容方式，需目标 Expo SQLite 环境验证。

## 18. 与前四组的冲突检查及整合事项

本设计未修改或覆盖前四组。跨组整合时需特别注意：

- 第一组头像、壁纸、照片在 MVP 仅展示内置 / Mock 图片；本组不能把未来 `file_id` 提前列为第一组 MVP 字段。
- 第二组 `MessageAttachment` 三类附件均为 MVP 消息关联；`link_url` 独立于 Files，图片 / 普通文件使用 `file_id` 关联第一版 File。
- 第三组日记和世界书正文继续由第三组管理，Files 只管理引用文件本体；本组不改变第三组日记、世界书实体。
- 第四组 Memory / SharedExperience 及其分支规则仍归第四组；本组只可关联文件和服务连接，不新增 Memory 实体。
- 第四组已经确认删除角色时 Memory 与 SharedExperience 进入可恢复回收站；本组补充角色设备授权立即撤销，不要求角色删除永久清理上述数据。
- UUID v4、UTC ISO 8601 时间戳、删除与恢复业务规则及第一版备份范围已全局统一；具体 SQLite 约束、事务和迁移兼容仍需验证。

## 19. 文档与实现状态

本文是第五组系统管理与设备能力数据的设计建议。所有字段、枚举、约束、SQLite 关联、权限策略和后台执行方式均需经过全组模型整合与 Android / FastAPI 技术验证。MVP 标记不代表数据表、设备权限、备份功能、Files、模型配置或外部连接已经实现。

本次设计不选定模型服务商或 Ombre Brain，不确定未确认的风险等级、永久删除后历史附件展示方式、备份冲突策略或设备操作范围；不创建数据库、SQL、Migration、Repository、Service，不修改 App 代码和既有数据设计文档。

