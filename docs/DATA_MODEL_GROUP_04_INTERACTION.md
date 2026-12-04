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
3. 让共同体验可以关联一篇或多篇角色日记，沿用第三组已经预留的 `DiaryEntry.shared_experience_id`。
4. 由 AI-phone 保留自己的角色、分支、消息、记忆和体验关联，不把业务真源交给可替换的外部引擎。
5. 通过 Memory Adapter 接入候选记忆引擎，并在引擎不可用时不影响普通聊天。
6. 第一版只处理当前聊天分支的记忆和共同体验；完整的跨分支继承作为未来目标保留。

## 3. 已确认业务规则与模块边界

### 3.1 SharedExperience

1. 用户与角色共同使用手机进行的活动都可以成为共同体验，例如一起看电影、听音乐、浏览网页或社交软件。
2. AI 可以判断活动是否值得保存以及体验何时结束；若没有值得保存的内容，可以不创建记录。
3. 用户也可以主动创建共同体验。
4. 用户和 AI 都可以修改共同体验；只保留最新内容，不要求保存每次修改的历史版本。
5. 用户可以删除共同体验；设计上可以预留回收站和恢复能力。是否在 MVP 实现完整回收站，以及由哪个模块负责，仍待确定。
6. 不增加复杂状态系统。
7. 共同体验中的聊天原文继续保存在第二组 `Message`；本组只通过关联表引用相关消息。
8. MVP 只管理当前聊天分支的共同体验；未来目标是分叉后继承分叉节点之前相关体验，并让分叉之后的体验独立发展。

### 3.2 Memory

1. `Memory` 和 `SharedExperience` 是不同实体：体验记录共同发生了什么；记忆记录 AI 认为以后值得保留的内容。
2. AI 可以从聊天、共同体验及其他值得保留的信息中创建记忆；用户可以查看、添加、修改和删除记忆。
3. AI 和用户都可以看到记忆。用户可以通过修改记忆来纠正 AI 的错误认知或补充信息。
4. 记忆需要记录重要程度，并需要考虑随时间淡化或遗忘；淡化算法不在本组自行确定。
5. 新记忆与旧记忆不一致时，不得仅因冲突而覆盖旧记忆；应能保留不同时间形成的认知。
6. 记忆需要考虑回收站和历史记录，但这些能力由 AI-phone 还是外部记忆引擎负责，须结合 Ombre Brain 等候选方案验证后决定。
7. 删除角色时，该角色相关的 Memory 和 SharedExperience 必须进入回收站，后续允许恢复；不得因删除角色而直接永久删除这些数据。回收站的技术责任归属、角色恢复时恢复互动数据的方式、最终永久删除 / 清理期限及外部引擎同步方式仍待确认。
8. MVP 只管理当前聊天分支的记忆，不实现复杂跨分支继承；不要求用户手动复制记忆到其他分支。
9. 仅凭时间戳不能可靠决定一条记忆属于哪个分支。Memory Adapter 必须基于第二组 `Branch`、`fork_message_id`、`Message.branch_id`、`sequence_number` 及来源关联提供分支上下文。

### 3.3 与前三组的关系

- 第一组 `Character` 是角色统一身份；本组角色外键统一使用 `character_id`，不改动 `Contact` 与 `Character` 的一对一规则。
- 第二组一个角色只有一个 `Conversation`；分支由 `Branch` 表达，消息原文由 `Message` 保存。分支继承消息不复制数据。
- 第三组每个角色有一本 `CharacterDiary`；`DiaryEntry` 原文不可修改，`DiaryNote` 是独立备注。
- 第三组已将可选 `DiaryEntry.shared_experience_id` 预留为未来扩展。本组沿用这一方向，不重复建立 `DiaryEntry` 表或更改其现有设计。
- 世界书、角色主页、消息附件、Files、设备权限、音乐 / 网页活动执行均不由本组重新设计。

## 4. 命名规范、ID 与阶段标记

沿用第一组全项目规范：

- 表名和字段名统一使用 `snake_case`；文档实体名使用 PascalCase。
- 每张表主键统一为 `id`。
- 外键使用被关联实体名加 `_id`，例如 `character_id`、`branch_id`、`message_id`、`memory_id`、`shared_experience_id`。
- 涉及角色统一使用 `character_id`；不得用 `contact_id` 替代角色外键。
- 创建、更新时间使用 `created_at`、`updated_at`，仅在确实有用途时加入。
- SQLite ID 暂建议 `TEXT`；日期时间暂建议 ISO 8601 格式 `TEXT`。ID 生成、时间精度及时区仍待全局确认。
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
| `branch_id` | `TEXT` | 否 | 外键，引用第二组 `Branch.id` | MVP 必需 | 记忆所属聊天分支。MVP 只读取 / 管理当前分支；记忆不应仅靠时间戳推断分支。 |
| `content` | `TEXT` | 否 | 无默认值 | MVP 必需 | 记忆正文。和原始聊天消息、日记正文、共同体验记录分开保存。 |
| `importance` | `INTEGER` | 否 | 默认值及取值范围待确认 | MVP 必需 | 记忆重要程度。需要持久化；评分尺度、是否允许用户手动调整及其与外部引擎评分的映射待确认。 |
| `created_by_type` | `TEXT` | 否 | 候选值 `user`、`character` | MVP 必需 | 记录由用户主动添加，或由角色 / AI 创建。AI 的写入身份在数据中表示为对应角色。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 本条记忆被记录的时间，用于区分不同时期形成的认知；不是自动衰减分数。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 记忆最后一次被用户或 AI 修改的时间。只保留当前内容还是同时保存修订历史，待外部项目验证。 |
| `deleted_at` | `TEXT` | 是 | 默认 `NULL` | 待外部项目验证 | 可作为回收站时间的候选字段。删除角色时相关 Memory 必须进入可恢复回收站是已确认行为；该状态由 AI-phone 保存还是映射外部引擎，以及此字段是否作为本地权威记录，仍待验证。 |
| `archived_at` | `TEXT` | 是 | 默认 `NULL` | 待外部项目验证 | 如果外部引擎的自然淡化归档需要同步到本地，再评估是否保存。不得与用户主动删除 / 回收站混为同一状态。 |

候选约束与说明：

- `character_id`、`branch_id` 必须对应有效角色和分支；并须保证 `branch_id` 属于该 `character_id` 的 `Conversation`。普通外键不能单独验证这一跨表归属。
- `importance` 是已确认的业务信息；具体范围、评分来源、默认值和外部引擎映射尚待确认，不将 Ombre 的数值范围直接定为 AI-phone 规则。
- 与旧记忆冲突的新认知应创建独立 `Memory`，保留各自的 `created_at`。普通的明确纠错可以修改当前记忆，但是否需要为该修改保留历史由修订历史规则决定。
- 一条 Memory 可以没有来源关联（例如用户手动补充），也可以关联多条消息和多条共同体验。
- 不在 Memory 表存储完整聊天原文或重复的共同体验正文。
- `deleted_at` 的实现归属须先验证，但角色删除时 Memory 必须进入可恢复回收站的业务行为已确认。`archived_at` 仍待外部项目验证；自然衰减归档不等价于删除、回收站或物理删除。

### 5.2 SharedExperience（共同体验）

`SharedExperience` 保存用户与角色共同经历的结构化概要。它不是聊天记录，也不是日记或记忆。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 共同体验主键。 |
| `character_id` | `TEXT` | 否 | 外键，引用第一组 `Character.id` | MVP 必需 | 与角色共同经历此活动的角色。 |
| `branch_id` | `TEXT` | 否 | 外键，引用第二组 `Branch.id` | MVP 必需 | MVP 中将体验限定到创建时的当前聊天分支，避免不同故事分支的数据自动混合。 |
| `activity_type` | `TEXT` | 否 | 候选值如 `movie`、`music`、`browsing`、`social`、`other`；枚举待确认 | MVP 必需 | 活动类型，便于呈现和筛选共同体验。示例不是已定枚举全集。 |
| `summary` | `TEXT` | 否 | 无默认值 | MVP 必需 | 对共同体验的简短描述或整理后的记录；不得复制聊天原文。 |
| `started_at` | `TEXT` | 是 | 无默认值 | 待确认 | 活动开始时间。用户可以补录过去体验，因此不要求一定知道或保存准确开始时间；时区和精度也待确认。 |
| `ended_at` | `TEXT` | 是 | 无默认值 | 待确认 | 可记录 AI 或用户判断体验结束的时间；业务上 AI 判断体验何时结束已确认，但是否必须持久化准确结束时间及为空时的含义待确认。无需因此增加复杂状态字段。 |
| `created_by_type` | `TEXT` | 否 | 候选值 `user`、`character` | MVP 必需 | 记录共同体验由用户主动创建，或由角色 / AI 创建。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 本地记录创建时间，与活动发生时间分开。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 最近一次内容修改时间。修改仅保存最新内容，不建立修改历史。 |
| `deleted_at` | `TEXT` | 是 | 默认 `NULL` | 待确认 | 若采用软删除 / 回收站，可保存进入回收站的时间。用户删除体验已确认；角色删除时体验必须进入可恢复回收站也已确认。此字段只是候选实现，完整回收站与恢复是否进入 MVP、由哪个模块负责及清理方式仍待确定。 |

候选约束与说明：

- 一条体验属于一个 `Character` 和一个 MVP `Branch`；一个角色 / 分支可以有零到多条体验。
- `activity_type` 的实际枚举、是否持久化 `started_at` / `ended_at`、时间时区 / 精度及未填写语义待确认。允许手动补录过去体验而不要求准确活动时间；AI 判断体验结束的规则不要求增加复杂状态字段。
- `summary` 是结构化业务内容，不等同于 `Message.body_text`。若体验内容来自聊天，只通过 `SharedExperienceMessage` 关联原消息。
- 用户和角色可修改时更新 `updated_at`；不保存每次修改的历史版本。
- 用户删除是已确认能力；可以预留回收站和恢复，但是否在 MVP 实现完整回收站、采用何种字段表示及关联清理规则尚未决定。`deleted_at` 因此不标记为 MVP 必需。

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
    SHARED_EXPERIENCE o|--o{ DIARY_ENTRY : "DiaryEntry.shared_experience_id"
    MEMORY ||--o{ MEMORY_REVISION : "候选历史"
    MEMORY ||--o{ MEMORY_SYNC_TASK : "候选同步"
```

关系说明：

- 一个角色可以有多条 Memory 和多条 SharedExperience；每条记录只属于一个 Character。
- MVP 下每条 Memory、SharedExperience 属于一条 Branch。未来是否将角色级无分支记忆纳入共享范围待确认。
- `Memory` 与 `Message` 通过 `MemoryMessage` 多对多；`Memory` 与 `SharedExperience` 通过 `MemorySharedExperience` 多对多。
- `SharedExperience` 与 `Message` 通过 `SharedExperienceMessage` 多对多。
- 第三组现有预留 `DiaryEntry.shared_experience_id` 表达一篇日记可选关联一条体验；一条体验可以被多篇日记引用。该关系仍按第三组标记为未来扩展，本组不擅自提升为 MVP。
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

1. 创建或查看 Memory、SharedExperience 时，限定当前角色的当前 `branch_id`。
2. `MemoryMessage`、`SharedExperienceMessage` 关联的 Message 必须是同一角色当前分支可见历史中的消息；消息可能属于祖先 Branch，因为第二组的共享历史不会复制。
3. 切换 Branch 后，不自动把另一条分支新增的记忆或体验放入当前上下文。
4. 不复制或同步不同分支的 Memory / SharedExperience；不要求用户手动复制记忆。
5. 若没有当前聊天 Branch 时，用户从功能入口手动创建记忆 / 体验应归属何处，待确认。不可默认将此类数据写成所有分支共享。

### 8.2 未来完整目标：分叉前继承，分叉后隔离

第二组中，子 Branch 使用 `parent_branch_id` 和 `fork_message_id` 表达分支树；`Message.branch_id` 表示消息最初创建分支，`sequence_number` 表示该分支的本地顺序。本组未来应利用这些关系，而不能按时间戳猜分支。

建议的未来上下文组装原则：

1. 沿当前 Branch 的祖先链读取其可见路径；遵循第二组“继承到 fork 锚点之前”的定义。
2. 只纳入可证明来源位于当前分支可见历史中的记忆和共同体验；来源 Message 可能属于父支，但必须在当前 Branch 的可见历史里。
3. 分叉后创建的子支 Memory / SharedExperience 只属于该子支及其后代符合继承边界的路径，不能自动混入兄弟分支。
4. Memory Adapter 每次请求都接收准确的 `character_id`、`branch_id` 和允许的来源范围；引擎返回的结果必须经过归属校验，未能确认属于当前分支的结果不得注入角色上下文。
5. 对于没有任何 Message / SharedExperience 来源关联的独立记忆，未来如何确定其在分叉点前后，需明确记录创建时的分支位置或规定不自动继承；不能只用 `created_at` 推断。

严格的未来继承还需要确定：引用发生在 `fork_message_id` 之前、锚点本身还是之后时，体验 / 记忆是否继承；一条记忆引用跨越分叉边界的多个消息时如何处理。以上是待确认规则，不影响 MVP 分支隔离。

## 9. Memory Adapter 与外部记忆引擎

### 9.1 建议职责

**AI-phone 自己负责：**

- `Character`、`Conversation`、`Branch`、`Message`、`SharedExperience`、`DiaryEntry` 的业务真源。
- Memory 的本地业务 ID、正文、重要程度、创建时间、所属角色 / 分支，以及与消息、体验的关联。
- 分支归属和角色间隔离规则；外部引擎故障时的普通聊天降级。
- 用户权限、导出规则和删除的业务规则，以及引擎连接状态；回收站状态由 AI-phone 还是外部引擎实际保存、如何同步，仍待确认。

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
- 任何模型服务商 API Key 不得写入移动端源码、普通 SQLite 或 GitHub。未来 FastAPI 下由后端环境变量或适当的安全密钥管理服务保存。
- REST / MCP 密钥、登录 Cookie 和外部服务凭据不得保存为普通用户可读的 Memory 字段或写入文档、Mock Data。
- 删除角色时，相关 Memory 和 SharedExperience 必须进入回收站并允许后续恢复，不得直接永久删除。仍待确认的是由 AI-phone 还是外部记忆引擎负责回收站状态、恢复角色时如何恢复互动数据、最终永久删除 / 清理期限，以及外部引擎数据如何同步进入可恢复状态。

### 11.2 故障降级

- 外部记忆引擎不可用时，聊天仍可基于当前会话消息继续；不得将检索超时伪装成“角色确定没有任何记忆”。
- Adapter 应区分“检索成功但无匹配”与“引擎不可用 / 未授权 / 超时”；对用户或后端日志报告真实状态，并避免泄露密钥。
- 写入失败不能造成本地 Memory 或体验记录静默丢失。若选择异步同步，需有可观察、可重试的任务状态；队列的表结构和重试策略待确认。
- 恢复引擎后，重试应幂等，不能由于重复请求重复创建记忆或重复关联。
- 不将外部 embedding / 向量数据库故障传播为普通聊天硬失败。

### 11.3 备份、恢复与引擎替换

- AI-phone 的备份应覆盖本组正式业务记录和关联表；外部引擎导出的副本不能代替应用自身备份。
- 备份中是否包括外部引擎副本、密钥绝不进入备份的具体规则，留待第五组与完整备份设计确认。
- 替换引擎时由 Adapter 导出 / 映射本地 Memory 和关联来源；不得依赖 Ombre 内部目录名、bucket frontmatter 或 embeddings.db 作为 AI-phone 永久字段。
- Ombre 的备份格式和专用数据迁移是候选引擎自身能力，不等同 AI-phone 与任意引擎之间的迁移协议。

## 12. 当前 Mock Data 与 UI 映射

当前 feature center 有“记忆”入口文案，但点击后只显示“模块暂未开放”；当前界面和 Mock Data 未实现真实 Memory 或 SharedExperience。此处映射用于未来设计，不代表功能现状。

| 当前代码 / UI | 未来正式结构 | 差异 |
|---|---|---|
| 功能中心的“记忆”入口 | 按角色打开 `Memory` 列表，数据以 `character_id` 和当前 `branch_id` 范围查询 | 入口是静态 UI，没有 Memory 记录、重要程度、分支过滤或外部引擎。 |
| 第二组线性 `mockConversations` / `ChatMessage` | `MemoryMessage.message_id`、`SharedExperienceMessage.message_id` 指向正式 `Message.id` | 当前 Mock 不具有正式 Message ID、树状 Branch 或互动关联。不能把显示文本或联系人 slug 当作稳定外键。 |
| 角色日记占位入口 | 第三组 `DiaryEntry.shared_experience_id`（未来扩展）可选关联体验 | 当前没有 DiaryEntry 正式数据，也没有体验关联。 |
| 活动提示或聊天系统消息（若未来加入） | 可通过 `SharedExperienceMessage` 指向第二组 Message；实际活动记录仍写入 SharedExperience | 系统消息不能替代共同体验正文，也不在本组实现音乐、浏览、权限等活动。 |
| 共同活动示例 | `SharedExperience.activity_type`、`summary`、活动时间及消息关联 | 当前没有电影、音乐、网页或共同体验 Mock；不能将 UI 示例当作已确认枚举或业务记录。 |

项目内已有 `mobile/src/app/features/index.tsx` 是入口占位；当前无 Memory / SharedExperience 的正式 Mock 类型。新增正式数据和页面实现须在本数据设计审核后另行安排。

## 13. 待确认与待外部项目验证事项

以下问题尚未由本文擅自决定：

1. **Memory 重要程度：**评分范围、默认值、用户是否可改、AI 和引擎如何共同调整，以及衰减分与业务重要度是否分开保存。
2. **Memory 更新与冲突：**用户纠正旧记忆是否原地更新；AI 产生矛盾的新认知如何判定为新条目而不是修改；编辑历史由谁保存。
3. **Memory 回收站与历史：**角色删除时相关 Memory 必须进入可恢复回收站是已确认行为；用户单独删除 Memory 时，是否在 MVP 提供恢复、由 AI-phone 还是外部引擎负责删除 / 回收站状态和修订快照，以及引擎归档如何映射，仍待确认。需验证 Ombre 的 Footprint 是否仅记录事件，不能视作内容历史。
4. **自然淡化与遗忘：**淡化算法、重要度衰减关系、归档是否可恢复、已归档内容如何参与显式搜索；是否由外部引擎负责。
5. **角色间隔离：**一个 Ombre 实例能否安全支持多个 `character_id` 空间；如每角色一个实例，实例编排、资源和备份是否可接受。
6. **Branch 隔离与继承：**如何将多层父子 Branch 的消息共享边界转换为引擎可执行的过滤条件；分叉锚点之前、锚点本身和之后的 Memory / Experience 继承语义。
7. **未关联来源的记忆：**用户直接创建或由体验 / 其他来源产生但没有 `message_id` 的记忆，未来怎样确定其分叉位置；不得仅靠时间戳。
8. **共同体验分支：**从功能中心而非聊天页创建时如何确定 `branch_id`；若没有当前 Branch，是否允许创建角色级体验。
9. **共同体验字段：**`activity_type` 枚举是否固定；`summary` 长度与内容规范；是否需要保存活动准确开始 / 结束时间（允许手动补录过去体验且无需准确时间）；时间时区 / 精度；`ended_at = NULL` 的语义。AI 判断体验何时结束已确认，不因此要求新增复杂状态字段。
10. **共同体验删除：**用户可以删除体验，设计上可预留回收站和恢复；是否在 MVP 实现完整回收站、由哪个模块负责，以及关联 Message / Memory / DiaryEntry 如何保留、恢复或清理，仍待确认。
11. **来源关系完整性：**普通外键无法保证 `Memory`、`SharedExperience`、`Message` 属于同一角色或处在目标 Branch 的可见路径；目标 SQLite 下采用何种数据库约束和事务校验。
12. **DiaryEntry 关联：**继续使用第三组已预留的单个可空 `shared_experience_id`，还是未来需允许一篇日记关联多次体验；不得在本组直接改动第三组。
13. **外部 API 互通：**FastAPI 通过 MCP Streamable HTTP 的 Python 客户端、REST Dashboard 路由或其他协议接入；版本兼容、认证轮换、调用限制和部署位置需验证。
14. **数据同步：**是否需要 `MemorySyncTask` 持久化队列、幂等策略、失败重试退避及用户可见状态；属于 Adapter / 系统管理整合问题。
15. **备份 / 引擎迁移：**本地数据与外部引擎备份如何保持引用一致；引擎替换时外部 ID 映射和数据转换如何执行。
16. **角色删除与恢复：**删除角色时，其 Memory 和 SharedExperience 进入可恢复回收站且不得直接永久删除是已确认行为。仍待确认：回收站由 AI-phone 还是外部记忆引擎负责；恢复角色时如何恢复这些互动数据；最终永久删除和清理期限如何处理；外部引擎中的数据如何同步进入并退出可恢复状态。
17. **权限与用户身份：**当前没有独立 User 表；如何验证 `created_by_type = user`，以及未来多用户场景是否需要用户外键。

## 14. 后续扩展方向

- 在技术验证后确定外部记忆引擎，并为 Memory Adapter 设计稳定的供应商无关接口。
- 按已确认的角色删除可恢复要求实现相关 Memory / SharedExperience 的回收站流程；另行确认用户单独删除 Memory 或 SharedExperience 的回收站范围、修订快照和引擎归档映射。
- 完成分支前缀记忆 / 体验继承和分支后独立发展的完整策略。
- 视需要支持同一 DiaryEntry 关联多次体验、体验标签 / 来源活动 ID、搜索索引与引擎映射；这些均不提前进入 MVP。
- 完成与第五组 Files、设备活动日志、系统配置和备份管理的关联整合。

## 15. 文档与实现状态

本文件是第四组互动数据设计。MVP 字段建议包括 `Memory`、`SharedExperience` 的本地业务数据及三种来源关联；SharedExperience 的 `created_at` / `updated_at` 属于 MVP，准确活动开始 / 结束时间待确认。Memory 回收站 / 历史的技术归属、SharedExperience 完整回收站是否进入 MVP、引擎同步队列和第三组日记关联暂未定为 MVP。删除角色时相关 Memory 与 SharedExperience 进入可恢复回收站是已确认的业务规则。Ombre Brain 是经官方仓库和源码初步验证的候选引擎，不代表已经选型、部署或接入。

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
