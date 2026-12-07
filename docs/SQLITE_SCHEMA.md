# AI-phone SQLite Schema 设计初稿

## 1. 文档用途与依据

本文是 SQLite Schema 的分析初稿，只整理字段、类型、空值、关系和约束方案；不是可执行 SQL，也不代表 Schema 已定稿。不得据此直接创建数据库、Migration 或 Repository。

业务规则唯一依据为 [DATA_MODEL.md](./DATA_MODEL.md) 第 1—9 节。其第 10 节及 `DATA_MODEL_GROUP_01_IDENTITY.md` 至 `DATA_MODEL_GROUP_05_SYSTEM.md` 仅作细节参考。辅助文档中存在与现行全局规则不同的旧表述时，不将旧表述作为 Schema 规则；以下字段阶段依全局文档判定，未来扩展和待确认字段不进入 MVP 表清单。

本初稿包含 **29 张 MVP 候选表**。表清单表示实体属于已规划的 MVP 数据范围，不代表表内每个候选字段均已定稿；明确标记为待确认 / 待技术验证的字段不属于已定稿的 MVP 字段集合。第五组所有功能也不因此都必须在首个发行版本启用。

## 2. 全局存储约定与约束状态

- 所有表主键名为 `id`，类型为 SQLite `TEXT`，值使用 UUID v4。UUID 生成位置和实现仍需技术确认。
- 全部数据库时间戳使用 UTC ISO 8601 `TEXT`；UI 转换为设备本地时间。`DiaryEntry.entry_date` 是本地日历日期，以 `TEXT` 保存，不代替 `created_at`。
- 本文不为未指定的字段擅加数据库默认值。`created_at`、`updated_at` 等由创建或更新流程提供，数据库默认时间表达式尚未决定。
- SQLite 没有独立的布尔存储类型；文档中的布尔候选字段使用 `INTEGER`，值域及约束仍须验证。
- JSON 字段候选使用 `TEXT`，JSON 键采用 `snake_case`。不得因使用 JSON 而把未确认字段或完整文件内容提前放进数据库。
- 本文区分四种状态：**已确认业务规则**是必须遵守的产品行为；**数据库约束方案**是 `FOREIGN KEY`、`UNIQUE`、`CHECK`、部分唯一索引等实现候选，不等于已在目标环境验证；**应用层校验**由 Repository / Service 在事务写入中保证；**待确认 / 待技术验证**的事项不得作为已定业务规则或已验证能力。
- 普通外键只能保证引用对象存在，不能单独保证递归可见性、跨表归属或“恰有一个”。凡标记为待确认 / 待验证的字段或约束，不得仅因出现在表格中就视为已进入最终 MVP Schema。
- 业务软删除不等于物理删除。不得未经确认配置级联删除来代替角色回收站、实体自己的回收站或 Files 引用处理。

## 3. MVP 表清单

| 组别 | 建议表名 | 业务实体 |
|---|---|---|
| 01 基础身份 | `user_profiles`、`contacts`、`characters`、`character_profiles`、`character_profile_histories` | UserProfile、Contact、Character、CharacterProfile、CharacterProfileHistory |
| 02 聊天 | `conversations`、`branches`、`messages`、`message_attachments` | Conversation、Branch、Message、MessageAttachment |
| 03 角色内容 | `worldbooks`、`worldbook_entries`、`character_diaries`、`diary_entries`、`diary_notes` | Worldbook、WorldbookEntry、CharacterDiary、DiaryEntry、DiaryNote |
| 04 互动 | `memories`、`shared_experiences`、`shared_experience_messages`、`memory_messages`、`memory_shared_experiences` | Memory、SharedExperience 及三种来源关联 |
| 05 系统 | `files`、`model_configs`、`backup_policies`、`backup_jobs`、`backup_records`、`app_capability_settings`、`character_capability_grants`、`device_action_logs`、`system_operation_logs`、`external_service_connections` | 文件、模型配置、备份、权限、日志及外部服务连接 |

不列入 MVP：`AppSetting`、`AndroidPermissionState`、`MemoryRevision`、`MemorySyncTask`、`DiaryEntrySharedExperience`，以及任何完整 Files 引用管理器实体。主页头像、壁纸和照片 Mock / 内置图片是 UI 展示，不是数据库列。`MessageAttachment` 的 `image`、`file`、`link` 关联属于 MVP；`file_id` 指向 `File`。

字段阶段与实体阶段分别判断：例如 `Memory` 属于 MVP，但 `importance` 的 SQLite 定义仍待确认；Files 的业务回收站和历史占位行为已确认，但用什么状态字段表达仍待评估。

## 4. 字段设计

表中“约束来源 / 验证”说明字段关系来自已确认业务规则还是候选设计，以及数据库实现是否验证。没有列出的未来字段、待确认字段、UI 占位字段均不属于本次 MVP Schema 初稿。

### 4.1 基础身份数据

#### `user_profiles` — UserProfile

第一版只有一份全局用户主页；数据库约束负责“至多一条”，App 初始化负责“至少一条”。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 主键；全局规则已确认，生成与 SQLite 使用仍待验证。 |
| `singleton_key` | `INTEGER` | 否 | UNIQUE；固定值检查为 `1` | 固定业务值 `1`；未指定 DB DEFAULT | 单例约束已确认；SQLite 唯一及固定值检查的兼容性待验证。 |
| `nickname` | `TEXT` | 否 | — | 无指定 | 用户主页昵称；MVP 持久化字段。 |
| `signature` | `TEXT` | 是 | — | 无指定 | 可选用户签名；MVP 持久化字段。 |

#### `contacts` — Contact

`Contact` 与 `Character` 强制一对一。按本次已确认的 Schema 方向，关系采用单向外键：Contact 持有 Character ID；角色创建事务同时创建两者。`display_name_override` 为空时，从关联 `CharacterProfile.nickname` 读取显示名。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 联系人 ID；全局规则已确认。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id`；UNIQUE | 无指定 | 对应角色；已确认采用单向 `NOT NULL UNIQUE` 外键方案，保证引用有效且每个角色至多有一个 Contact。SQLite 实际约束仍需目标环境验证。 |
| `display_name_override` | `TEXT` | 是 | — | 无指定 | 用户设置的联系人备注昵称；不存头像或其他角色主页覆盖资料。 |

#### `characters` — Character

角色软删除只使用本表 `deleted_at`；角色恢复不清除子实体自己的删除状态。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 角色 ID；后续角色外键统一引用此 ID。 |
| `name` | `TEXT` | 否 | — | 无指定 | 角色基础身份名字；与主页昵称分开。 |
| `deleted_at` | `TEXT` | 是 | 角色级删除标记 | 未删除状态为 `NULL`；DB DEFAULT 未指定 | 进入角色回收站时间。角色删除只设置此标记；子实体查询须沿归属关系排除已删除角色。 |

#### `character_profiles` — CharacterProfile

头像、壁纸、照片在 MVP 使用内置或 Mock 图片，不持久化为本表字段。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 主页资料 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id`；UNIQUE | 无指定 | 每个角色一份当前主页；业务关系已确认，DB 强制方式未验证。 |
| `nickname` | `TEXT` | 否 | — | 无指定 | 角色对外展示昵称；不等同 `characters.name`。 |
| `signature` | `TEXT` | 是 | — | 无指定 | 可选角色主页签名。 |

#### `character_profile_histories` — CharacterProfileHistory

创建角色时生成 v1；每次资料变化保存完整快照，恢复旧版本另建新版本，不覆盖旧记录。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 历史版本 ID。 |
| `character_profile_id` | `TEXT` | 否 | FK → `character_profiles.id` | 无指定 | 所属当前主页；外键候选，需验证。 |
| `version_number` | `INTEGER` | 否 | UNIQUE 与 `character_profile_id` 组合 | 无指定 | 同一主页内的版本序号；唯一性候选，递增及并发分配需验证。 |
| `snapshot_data` | `TEXT` | 否 | JSON 文本候选 | 无指定 | 完整快照；MVP 仅含已持久化资料（`nickname`、`signature`），不含 Mock 图片或未来文件 ID。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 此完整快照的 UTC 创建时间；历史不可变，不设 `updated_at`。 |

### 4.2 聊天数据

#### `conversations` — Conversation

每个 Character 恰有一个 Conversation；角色初始化流程创建会话和唯一根分支。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 会话 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id`；UNIQUE | 无指定 | 一角色一会话；业务关系已确认，唯一外键仅表达至多一个，完整性由初始化流程保证。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 会话创建时间；UTC ISO 8601。 |

#### `branches` — Branch

每个 Conversation 必须且只有一条根 Branch；根分支的 `parent_branch_id` 和 `fork_message_id` 都为 NULL。唯一根分支的数据库实现尚未选择。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 分支 ID；不可用显示编号替代。 |
| `conversation_id` | `TEXT` | 否 | FK → `conversations.id` | 无指定 | 所属会话；同会话归属约束待验证。 |
| `parent_branch_id` | `TEXT` | 是 | 自引用 FK → `branches.id`；同会话复合外键为候选 | 根分支为 `NULL` | 父分支；递归树关系。与 `fork_message_id` 同时为空或同时非空可用 CHECK 候选表达。父子同 Conversation 可评估复合外键；无环仍需应用层校验。 |
| `fork_message_id` | `TEXT` | 是 | FK → `messages.id` | 根分支为 `NULL` | 分叉锚点。子分支须有关联起点；锚点属于父支可见祖先历史，不能用要求消息直接属于 `parent_branch_id` 的简单复合外键表达。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 分支创建时间；UTC ISO 8601。 |

子分支的父分支与分叉锚点必须同时存在；根分支两者均为空。每个 Conversation 至多一条根 Branch 可评估按 `conversation_id` 建立部分唯一索引，条件为 `parent_branch_id IS NULL AND fork_message_id IS NULL`；至少一条由角色初始化事务保证。父支与子支同 Conversation 可评估复合外键；若采用，SQLite 可能要求父键额外声明 `(id, conversation_id)` 复合唯一键 / 索引，须在目标版本验证。fork 锚点属于父支可见历史及分支无环由 Repository / Service 在事务写入时校验。递归校验优先留在应用层，不为技术完整性默认增加触发器。分支名称为未来扩展，不进入 MVP。以上 SQLite 约束方案尚未实测。

#### `messages` — Message

`branch_id` 表示消息创建归属；共享历史通过树关系读取，不复制消息行。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 消息 ID；重试时保持原 ID。 |
| `branch_id` | `TEXT` | 否 | FK → `branches.id` | 无指定 | 创建 / 所属分支。 |
| `sequence_number` | `INTEGER` | 否 | 候选 UNIQUE(`branch_id`, `sequence_number`) | 无指定 | 分支内本地消息顺序；候选唯一性未验证。 |
| `sender_type` | `TEXT` | 否 | 候选值 `user`、`character`、`system` | 无指定 | 发送者类别；MVP 取值已确认。 |
| `body_text` | `TEXT` | 是 | — | 无指定 | 文字与 emoji；纯附件消息可空。至少有正文或附件的跨表校验方式待验证。 |
| `status` | `TEXT` | 否 | 依 `sender_type` 的候选值域见下 | 无指定 | 后端状态，不是 UI 状态。用户 `sending` / `sent` / `failed`；角色 `generating` / `completed` / `failed`；系统 `completed`，业务值已确认。 |
| `created_at` | `TEXT` | 否 | — | 首次创建时写入 | 消息首次创建时间；重试不改写。 |
| `updated_at` | `TEXT` | 否 | — | 创建及状态更新时写入 | 消息最近更新时间；重试更新此字段。 |

重试更新同一逻辑 Message，不创建重复逻辑消息：用户 `failed → sending → sent` 或 `failed`；角色 `failed → generating → completed` 或 `failed`。保留 `id` 和首次 `created_at`；失败不视为成功。不加入 Attempt 表或重试计数字段。失败详情、重试次数持久化、哪些错误可重试、并发状态保护和后端确认时机仍待技术确认；状态值约束和转移实现尚未验证。

#### `message_attachments` — MessageAttachment

本表只表达消息与内容的关联；链接不是 File。图片 / 普通文件通过 `file_id` 引用唯一 File 本体。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 附件关联 ID，不是文件 ID。 |
| `message_id` | `TEXT` | 否 | FK → `messages.id` | 无指定 | 所属消息；一条消息可有关联附件。 |
| `attachment_type` | `TEXT` | 否 | 候选值 `image`、`file`、`link` | 无指定 | 三类关联均为 MVP；类型值已确认，数据库值域约束待验证。 |
| `link_url` | `TEXT` | 是 | 类型为 link 时要求非空的候选条件约束 | 无指定 | 外部链接地址；非 link 类型为空。 |
| `file_id` | `TEXT` | 是 | FK → `files.id`；image/file 类型使用 | 无指定 | 图片或普通文件引用。回收站保留原引用；永久删除二进制后，历史附件继续保留占位关联并显示已永久删除，不可使用。载荷条件与 FK 组合待验证。 |
| `display_order` | `INTEGER` | 否 | — | 无指定 | 消息内附件展示顺序。 |

载荷约束候选：`link` 类型要求 `link_url` 非 NULL 且 `file_id` 为 NULL；`image` / `file` 类型要求 `file_id` 非 NULL 且 `link_url` 为 NULL。可评估使用 CHECK 表达，但尚未在目标 SQLite 环境验证。本表的 `created_at` 标记为未来扩展，不进入 MVP。

### 4.3 角色内容数据

#### `worldbooks` — Worldbook

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 世界书 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id`；UNIQUE 候选 | 无指定 | 每角色一本；业务关系已确认，DB 唯一约束待验证。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 世界书创建时间；UTC ISO 8601。 |

#### `worldbook_entries` — WorldbookEntry

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 条目 ID。 |
| `worldbook_id` | `TEXT` | 否 | FK → `worldbooks.id` | 无指定 | 所属世界书。 |
| `title` | `TEXT` | 否 | — | 无指定 | 条目标题。 |
| `content` | `TEXT` | 否 | — | 无指定 | 设定 / 规则正文。 |
| `category` | `TEXT` | 否 | 候选分类：`character_setting`、`world_setting`、`speaking_style`、`rule` | 无指定 | 条目分类；完整取值约束仍为候选。 |
| `is_enabled` | `INTEGER` | 否 | 候选值 0 / 1 | 候选 `1` | 是否启用；已停用条目不可供 AI 读取。恢复条目默认停用是已确认规则。 |
| `rule_strength` | `TEXT` | 是 | rule 类候选 `normal` / `strong`；其他类别 NULL | 非 rule 候选 NULL | 规则强度；与 category 的条件约束待验证。 |
| `exception_notes` | `TEXT` | 是 | — | NULL 候选 | 可选规则例外说明。 |
| `deleted_at` | `TEXT` | 是 | 条目自身软删除标记 | NULL | 条目独立回收站时间；角色删除另由 `characters.deleted_at` 控制。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 首次创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；变更时更新 | 内容 / 状态最近更新时间。 |

AI 可读集合必须排除已删除角色，并要求条目自身未删除且已启用。恢复角色不更改条目的独立 `deleted_at` 或启用状态；恢复条目则默认停用。字段语义已确认，跨字段约束策略未验证。

#### `character_diaries` — CharacterDiary

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 日记本 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id`；UNIQUE 候选 | 无指定 | 每角色一本日记本；业务关系已确认，DB 强制待验证。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 日记本创建时间。 |

#### `diary_entries` — DiaryEntry

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 日记条目 ID。 |
| `character_diary_id` | `TEXT` | 否 | FK → `character_diaries.id` | 无指定 | 所属角色日记本。 |
| `entry_date` | `TEXT` | 否 | 本地日期，候选 `YYYY-MM-DD` | 创建时提供 | 日记所属本地日期，与 UTC `created_at` 分开；格式与跨时区细节待验证。 |
| `content` | `TEXT` | 否 | 原文不可变 | 无指定 | 角色日记正文；保存后不得编辑覆盖。 |
| `branch_id` | `TEXT` | 是 | FK → `branches.id` | 无来源时 NULL | 可选来源分支；普通 FK 无法保证其属于日记角色的会话。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 实际创建 UTC 时间；不等同于 `entry_date`。 |

#### `diary_notes` — DiaryNote

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 备注 ID。 |
| `diary_entry_id` | `TEXT` | 否 | FK → `diary_entries.id` | 无指定 | 所属日记条目。 |
| `author_type` | `TEXT` | 否 | 候选值 `user` / `character` | 创建时提供 | 备注作者类型；作者必须是当前用户或该日记所属角色，身份验证方式待实现确认。 |
| `content` | `TEXT` | 否 | — | 无指定 | 独立备注正文，不改写日记原文；不是评论树。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 备注创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；作者编辑时更新 | 作者可编辑自己的备注；编辑时更新时间是已确认规则。 |

已确认 MVP 采用物理删除：作者删除自己的备注时删除对应 `diary_notes` 行，不进入回收站、不保留恢复机制，也不增加删除状态字段。此删除只针对备注记录，不应连带删除所属 `DiaryEntry`。

### 4.4 互动数据

#### `memories` — Memory

AI-phone 自己持有和管理 Memory 数据，SQLite 是其业务持久化来源。MVP 每条 Memory 归属一个 Branch，只管理 / 读取当前 Branch，不自动继承祖先记忆。未来通过独立 Memory Adapter 对接外部引擎，由引擎协助记忆提取、整理或检索；AI-phone 仍负责本地 Memory 的创建、读取、修改和删除。移动端不直接依赖特定引擎，不复制引擎内部数据结构，也不为候选引擎增加专用表、同步日志、复杂状态或审计实体。更换引擎不应要求重构核心 Memory 数据模型。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 本地记忆 ID，不使用外部引擎 ID 作业务主键。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id` | 无指定 | 记忆所属角色；角色范围已确认。 |
| `branch_id` | `TEXT` | 否 | FK → `branches.id` | 无指定 | 唯一归属分支；MVP 当前分支隔离已确认，跨表角色一致性待验证。 |
| `content` | `TEXT` | 否 | — | 无指定 | 记忆正文，不复制聊天或体验正文。 |
| `importance` | 待确认 | 待确认 | 类型、值域、是否必填及约束均待确认 | 待确认 | 重要程度。评分来源也待确认；此字段标记为 Pending，不纳入已定稿 MVP 字段，不采用任何候选引擎的评分尺度。 |
| `created_by_type` | `TEXT` | 否 | 候选值 `user` / `character` | 创建时提供 | 创建主体类别；角色 / AI 与用户均可管理。具体值域待验证。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 记录创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；修改时更新 | 当前记忆最近修改时间。 |
| `deleted_at` | `TEXT` | 是 | Memory 自身独立软删除标记 | NULL | 用户独立删除后的回收站状态；角色删除由 `characters.deleted_at` 控制，不改写此字段。 |

#### `shared_experiences` — SharedExperience

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 共同体验 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id` | 无指定 | 共同体验所属角色。 |
| `branch_id` | `TEXT` | 否 | FK → `branches.id` | 无指定 | 体验所属分支；无当前 Branch 时由用户选择已有 Branch。 |
| `activity_type` | `TEXT` | 否 | 候选分类；枚举待确认 | 创建时提供 | 活动类型；候选例子不视为定稿枚举。 |
| `summary` | `TEXT` | 否 | — | 无指定 | 体验概要，不复制聊天原文。 |
| `created_by_type` | `TEXT` | 否 | 候选值 `user` / `character` | 创建时提供 | 记录创建主体类别；取值约束待验证。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 记录创建时间，使用 UTC ISO 8601；不代表活动实际发生时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；修改时更新 | 体验最近修改时间。 |
| `deleted_at` | `TEXT` | 是 | SharedExperience 自身独立软删除标记 | NULL | 用户独立删除后的回收站状态；角色删除由 `characters.deleted_at` 控制。 |

`started_at`、`ended_at` 经本次确认暂不进入 MVP；未来是否增加仍待单独确认。活动开始时间不要求准确，允许补录过去体验；不增加复杂状态字段。

#### `shared_experience_messages` — SharedExperienceMessage

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 关联记录 ID。 |
| `shared_experience_id` | `TEXT` | 否 | FK → `shared_experiences.id` | 无指定 | 被关联体验。 |
| `message_id` | `TEXT` | 否 | FK → `messages.id` | 无指定 | 体验的原始聊天来源；不复制 Message。 |

候选唯一性：(`shared_experience_id`, `message_id`)。一对多 / 多对多来源关系已确认；不得重复关联的唯一约束为候选，角色一致及可见历史校验无法由单一 FK 保证。

#### `memory_messages` — MemoryMessage

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 关联记录 ID。 |
| `memory_id` | `TEXT` | 否 | FK → `memories.id` | 无指定 | 被来源消息支持的 Memory。 |
| `message_id` | `TEXT` | 否 | FK → `messages.id` | 无指定 | 作为记忆来源的原始消息。 |

候选唯一性：(`memory_id`, `message_id`)。来源多对多已确认；同角色及当前分支可见历史边界须额外验证。

#### `memory_shared_experiences` — MemorySharedExperience

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 关联记录 ID。 |
| `memory_id` | `TEXT` | 否 | FK → `memories.id` | 无指定 | 关联记忆。 |
| `shared_experience_id` | `TEXT` | 否 | FK → `shared_experiences.id` | 无指定 | 关联共同体验。 |

候选唯一性：(`memory_id`, `shared_experience_id`)。多对多关联已确认；同角色及 MVP 分支范围一致性待验证。

### 4.5 系统管理与设备能力数据

#### `files` — File

真实文件本体统一管理，多个业务实体通过明确的 `file_id` 引用。MVP 不建立通用多态 `FileReference`。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 文件 ID。 |
| `display_name` | `TEXT` | 否 | — | 无指定 | 文件管理界面显示名称。 |
| `file_category` | `TEXT` | 否 | 候选 `image`、`file`、`document`、`backup`、`other` | 无指定 | 文件用途类别；具体分类目录待统一，`link` 不属 File。 |
| `mime_type` | `TEXT` | 是 | — | 无指定 | 可用时保存 MIME 类型；未知可空。 |
| `size_bytes` | `INTEGER` | 是 | 非负值为候选检查 | 无指定 | 文件大小；未知可空，非负约束未验证。 |
| `storage_type` | `TEXT` | 否 | 候选 `device_local` / `user_server` | 无指定 | 存储位置类别；不决定具体存储技术。 |
| `storage_key` | `TEXT` | 是 | 活跃状态需可解析定位为候选跨字段约束 | 无指定 | 内部存储标识；不得暴露秘密或不必要的绝对路径。 |
| `lifecycle_status` | 待确认 | 待确认 | `active` / `trash` / `purged` 仅为状态实现候选 | 待确认 | 文件可用、回收站和本体已清理状态的具体表达待评估；这些名称不是已确认的业务状态枚举。 |
| `deleted_at` | 待确认 | 待确认 | 是否采用时间标记待评估 | 待确认 | 进入回收站时间的字段实现候选；回收站行为已确认，但此字段及空值 / 状态关系未定稿。 |
| `purged_at` | 待确认 | 待确认 | 是否保留时间标记待评估 | 待确认 | 文件二进制永久清理时间的字段实现候选；是否需要此列待评估。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | File 记录创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；更新时写入 | 文件元数据 / 生命周期最近更新时间。 |

已确认的业务行为：进入回收站时保留原始业务引用但暂不可用；恢复后原引用重新有效，不产生重复关联。永久删除时清理文件二进制；历史消息及其他历史记录仍保留必要的附件占位信息，并显示“文件已永久删除”，不得打开、预览或下载。永久删除前须检查引用并处理活动引用，不得留下活动的悬空引用。

一种简单的数据库表达候选是保留 `File` 行作为最小 tombstone，保留 `id` 供历史 `file_id` 关联和占位展示，移除 / 清空不可再访问的 `storage_key`，并用某种已验证的状态表达文件本体已清理。该方案不保留文件二进制、不建立文件版本系统；`lifecycle_status`、`purged_at` 等具体字段仍为 Pending，不是已确认 Schema。若采用其他方式，也必须保留历史占位语义并保证不留下活动悬空引用。

#### `model_configs` — ModelConfig

每个 Character 一份当前配置；新角色使用当时有效的 App 默认模型初始化。只保存非秘密配置。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 配置 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id`；UNIQUE | 无指定 | 每角色一份当前 ModelConfig；关系已确认，DB 约束待验证。 |
| `provider_code` | `TEXT` | 否 | 服务商 / 运行环境标识；目录待定 | 无指定 | 非秘密服务类别标识；供应商枚举或注册机制未定。 |
| `model_id` | `TEXT` | 否 | provider 范围内解释 | 无指定 | 当前选定模型 ID。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 配置创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；切换时更新 | 当前配置最近更新时间。 |

`external_service_connection_id`、模型参数、回复策略均为待确认或非 MVP，不加入本表初稿。API Key、令牌、密码等秘密禁止写入 SQLite、前端或普通备份。App 默认模型配置来源的存储方式未定，不据此建立 `AppSetting` 表。

#### `backup_policies` — BackupPolicy

频率、保留数量、自动备份和目的地属于备份专属配置。是否保证全局仅一条策略仍是候选约束。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 策略 ID；全局单例仅为候选。 |
| `automatic_backup_enabled` | `INTEGER` | 否 | 布尔候选 0 / 1 | 候选关闭；未确认 | 是否自动备份；自动备份能力已确认，默认值未确认。 |
| `frequency_code` | `TEXT` | 是 | 自动备份启用时使用；枚举待定 | 无指定 | 用户选择的备份频率。 |
| `retention_count` | `INTEGER` | 否 | 正整数候选检查 | 未指定 | 用户希望保留的份数；范围与校验待确认。 |
| `destination_type` | `TEXT` | 否 | 候选 `device_local` / `user_server` | 无指定 | 备份输出类别；不包括第三方云存储。 |
| `external_service_connection_id` | `TEXT` | 是 | FK → `external_service_connections.id` | 本地目的地为空 | 用户服务器目的地的连接；关联约束与目的地依赖待验证。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 策略创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；修改时更新 | 策略更新时间。 |

`schedule_data` 属于待确认，不进入 MVP。

#### `backup_jobs` — BackupJob

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 任务 ID。 |
| `operation_type` | `TEXT` | 否 | 候选 `backup` / `restore` | 无指定 | 任务种类；取值校验待验证。 |
| `trigger_type` | `TEXT` | 否 | 候选 `user` / `schedule` / `system`；值集待确认 | 无指定 | 任务发起来源。 |
| `status` | `TEXT` | 否 | 候选 `queued` / `running` / `succeeded` / `failed` / `cancelled` | 无指定 | 任务状态；状态机未确认。 |
| `source_backup_record_id` | `TEXT` | 是 | FK → `backup_records.id`；恢复任务执行前必需 | 备份任务为空 | 恢复任务使用的来源备份记录；不是该任务生成的备份结果。创建备份任务时为空。 |
| `selected_modules_json` | `TEXT` | 是 | 恢复选择的 JSON 文本候选 | 备份任务为空 | 仅记录恢复任务从完整备份包中选择的模块；备份任务不接受部分模块选择。恢复执行前必须有明确恢复范围；依赖闭包校验待实现验证。 |
| `error_summary` | `TEXT` | 是 | 不含秘密或完整服务响应 | 无指定 | 可安全展示的失败摘要。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 任务请求 / 调度时间。 |
| `completed_at` | `TEXT` | 是 | 未结束时为空 | 无指定 | 任务结束时间。 |

`conflict_resolution_json` 是待确认字段，不进入 MVP。BackupJob 表示一次备份或恢复操作；BackupRecord 表示已完成的完整备份包及其可恢复元数据。`BackupRecord.backup_job_id` 指向生成该备份包的 backup 任务；`BackupJob.source_backup_record_id` 只在 restore 任务中指向已有的来源 BackupRecord。两者是创建来源与恢复来源两种不同关系；表定义层面互相引用，但正常 backup 任务的 `source_backup_record_id` 为空，因此每次备份不会形成指向自身结果的实际行循环；一次 restore 也不因引用来源记录而自动生成新的 BackupRecord。创建顺序与外键行为仍需目标 SQLite 验证。

#### `backup_records` — BackupRecord

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 备份记录 ID。 |
| `backup_job_id` | `TEXT` | 否 | FK → `backup_jobs.id`；UNIQUE 候选 | 无指定 | 生成快照的任务；一成功任务一记录是候选规则，DB 未验证。 |
| `file_id` | `TEXT` | 否 | FK → `files.id` | 无指定 | 备份包本体的 File 引用；文件本体纳入备份已确认。 |
| `backup_type` | `TEXT` | 否 | MVP 仅允许 `full`；CHECK 为候选 | 无指定 | 备份包类型。MVP 只生成完整备份包；不得生成 `partial` 备份包。 |
| `included_modules_json` | `TEXT` | 否 | JSON 文本候选 | 无指定 | 完整备份包实际包含的模块清单；不得包含秘密，具体依赖清单及校验仍待验证。 |
| `created_at` | `TEXT` | 否 | — | 备份完成时写入 | 此快照可用于恢复的时间。 |

`format_version` 属于未来扩展。MVP 只生成完整备份包；从完整包中选择部分模块恢复属于已确认能力。秘密凭据和设备授权状态不备份；冲突交由用户决定并保持数据完整性。

完整备份的已确认范围包括前四组业务数据、Files 真实文件本体和非秘密当前 `ModelConfig`；部分模块恢复由用户选择并保持依赖完整性。API Key 等秘密、设备权限 / 角色授权状态不备份；完整 `AppSetting` 表不进入 MVP，`ExternalServiceConnection` 非秘密配置是否备份待确认。

#### `app_capability_settings` — AppCapabilitySetting

`capability_code` 指向受控能力目录的逻辑值，不新增能力目录实体。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 App 开关 ID。 |
| `capability_code` | `TEXT` | 否 | 候选 UNIQUE；非数据库 FK | 无指定 | 被全局控制的能力标识；目录及唯一性待确认。 |
| `is_enabled` | `INTEGER` | 否 | 候选 0 / 1 | 候选关闭；未验证 | App 层能力开关；未知能力必须拒绝执行。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 记录创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；修改时更新 | 开关最近更新时间。 |

#### `character_capability_grants` — CharacterCapabilityGrant

角色删除时立即撤销权限；恢复角色不恢复旧授权。Android 系统权限每次操作仍需实时查询，不靠数据库缓存授权。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 授权 ID。 |
| `character_id` | `TEXT` | 否 | FK → `characters.id` | 无指定 | 被授权角色。 |
| `capability_code` | `TEXT` | 否 | 候选 UNIQUE(`character_id`, `capability_code`)；逻辑关联能力目录 | 无指定 | 授权能力；能力目录不建新表。 |
| `is_enabled` | `INTEGER` | 否 | 候选 0 / 1 | 创建时需用户明确授权；无默认数值 | 当前授权状态；撤销需关闭。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 授权记录创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；授权变更时更新 | 当前授权状态最近更新时间。 |

#### `device_action_logs` — DeviceActionLog

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 操作日志 ID。 |
| `initiator_type` | `TEXT` | 否 | 候选 `character` / `user` / `system` | 无指定 | 发起者类别；值域仍待确认。 |
| `character_id` | `TEXT` | 是 | FK → `characters.id` | 用户 / 系统操作可空 | 角色操作关联；发起者与字段一致性待验证。 |
| `capability_code` | `TEXT` | 否 | 逻辑关联受控目录 | 无指定 | 设备能力标识，不假设能力目录有 FK 表。 |
| `action_type` | `TEXT` | 否 | 受控操作名；字典待确认 | 无指定 | 请求执行的具体能力内操作。 |
| `result_status` | `TEXT` | 否 | 候选 `denied` / `pending` / `succeeded` / `failed` / `cancelled` | 无指定 | 权限或操作结果；状态流转待验证。 |
| `permission_decision` | `TEXT` | 否 | 候选允许 / 拒绝 / 待确认 | 无指定 | 权限检查结果。 |
| `request_details_json` | `TEXT` | 是 | 只允许最小化、脱敏详情 | 无指定 | 必要操作摘要；禁止默认记录完整屏幕、浏览正文或敏感信息。 |
| `failure_reason` | `TEXT` | 是 | 安全摘要 | 无指定 | 失败 / 拒绝原因；不得含秘密、个人内容或原始堆栈。 |
| `created_at` | `TEXT` | 否 | — | 请求时写入 | 操作请求时间。 |
| `completed_at` | `TEXT` | 是 | — | 未结束时为空 | 操作结束时间。 |

`confirmation_result`、`permission_snapshot_json` 不属于已确认 MVP 字段，不纳入本表。

#### `system_operation_logs` — SystemOperationLog

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 系统日志 ID。 |
| `operation_type` | `TEXT` | 否 | 受控事件代码待定 | 无指定 | 重要配置 / 系统管理事件。 |
| `actor_type` | `TEXT` | 否 | 候选 `user` / `system` | 无指定 | 操作主体；具体值域待验证。 |
| `target_type` | `TEXT` | 是 | 受控类型候选 | 无指定 | 被操作对象类型；MVP 字段。 |
| `result_status` | `TEXT` | 否 | 候选 `succeeded` / `failed` | 无指定 | 管理操作结果；值域待验证。 |
| `created_at` | `TEXT` | 否 | — | 操作时写入 | 重要系统操作时间。 |

`character_id`、`target_id`、`detail_summary` 当前为待确认字段，不加入 MVP 初稿。

#### `external_service_connections` — ExternalServiceConnection

只保存非秘密连接配置；不得保存 API Key、令牌、密码、Cookie 或私钥。

| 字段 | SQLite 类型 | NULL | 主键 / 外键 / 候选约束 | 默认值 | 用途；约束来源 / 验证 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | PK | 无指定 | UUID v4 连接 ID。 |
| `service_type` | `TEXT` | 否 | 受控类别候选；集合待定 | 无指定 | 服务用途；候选类别不视为最终枚举。 |
| `display_name` | `TEXT` | 否 | — | 无指定 | 用户可读的连接名称。 |
| `base_url` | `TEXT` | 是 | 非秘密地址；服务类型决定是否需要 | 无指定 | 外部服务地址；校验与安全请求策略待确认。 |
| `is_enabled` | `INTEGER` | 否 | 候选 0 / 1 | 候选关闭；未验证 | 用户是否启用连接。 |
| `created_at` | `TEXT` | 否 | — | 创建时写入 | 连接创建时间。 |
| `updated_at` | `TEXT` | 否 | — | 创建时写入；修改时更新 | 当前非秘密连接信息更新时间。 |

连接状态、最近连接时间、配置版本和秘密凭据引用均不进入 MVP 初稿。是否纳入备份的状态按全局文档执行；不据辅助分组旧文档改变备份范围。

## 5. 跨表关系、事务和生命周期

### 5.1 关系与候选约束

- **强制一对一：**`Character`—`Contact`、`Character`—`CharacterProfile`、`Character`—`Conversation`、`Character`—`Worldbook`、`Character`—`CharacterDiary`、`Character`—`ModelConfig`。`Contact` 持有 `character_id NOT NULL UNIQUE REFERENCES characters(id)`；不在 `Character` 再保存 `contact_id`。FK + UNIQUE 保证每个角色至多有一个 Contact；每个角色至少有一个 Contact 由角色初始化事务保证。其他一对一关系用唯一外键约束“至多一个”，完整存在性由初始化流程保证。
- **主页历史：**`CharacterProfile` 一对多 `CharacterProfileHistory`；同一 profile 的 `version_number` 唯一。新建 v1、完整快照和恢复生成新版本已确认。
- **聊天：**`Conversation` 一对多 `Branch`，业务上每个会话恰有一条根 Branch；初始化事务保证至少创建一条，部分唯一索引候选限制至多一条。Branch 通过 `parent_branch_id` 自引用形成树；父子同会话可评估复合外键。Branch 一对多本地 Message；Message 一对多 MessageAttachment。分叉锚点必须在父支可见历史，且分支关系不得成环；这些递归 / 跨表规则由 Repository / Service 在事务写入中校验，不用不符合继承语义的简单复合外键。
- **文件：**同一 File 可被多处引用；MVP 的明确引用包含 `MessageAttachment.file_id` 与 `BackupRecord.file_id`。不增加多态 `FileReference`。文件在回收站时保留引用，永久删除前处理有效引用。
- **内容：**Character 对 Worldbook / CharacterDiary 各一份；各自容器下有多条 WorldbookEntry / DiaryEntry，DiaryEntry 下有多条 DiaryNote。DiaryEntry 可选引用 Branch。
- **互动多对多：**Memory—Message、Memory—SharedExperience、SharedExperience—Message 分别通过三张 MVP 关联表表达；候选复合唯一约束避免重复边。DiaryEntry—SharedExperience 关联明确为未来扩展，不纳入本版。
- **备份：**BackupRecord 指向备份包 File 本体和生成它的 backup 类型 BackupJob；restore 类型 BackupJob 的 `source_backup_record_id` 指向既有来源记录。该 FK 不指向 backup 任务本身的产物，不构成每次备份的实际循环引用。MVP BackupRecord 只表示完整备份包；部分模块选择仅用于恢复。
- **权限：**CharacterCapabilityGrant 关联 Character；`capability_code` 与 AppCapabilitySetting 是受控逻辑代码关系，不添加 Capability 实体或伪外键。设备操作日志可选关联 Character。

### 5.1.1 数据库约束与应用层校验边界

- **数据库约束候选：**主键 / 外键保证记录身份和引用存在；`UNIQUE` 保证 Contact / Character 等关系的“至多一个”；`CHECK` 可表达单行字段组合，例如 Branch 根支和子支字段同时空 / 同时非空，以及 MessageAttachment 类型与载荷字段的组合。根 Branch 部分唯一索引只能保证“至多一个”。
- **初始化事务：**角色创建流程完整创建 Character、Contact、CharacterProfile、初始历史、Conversation、唯一根 Branch、Worldbook、CharacterDiary 和 ModelConfig；事务保证任一步失败时不留下部分初始化结果。至少一条关联不能仅靠唯一外键保证。
- **Repository / Service 事务校验：**普通外键无法保证 Memory / SharedExperience 的 `character_id` 与 Branch 所属 Conversation 的 Character 一致；无法保证 DiaryEntry 的 Branch 属于日记角色；也无法保证 Memory / SharedExperience 与来源 Message、彼此关联的实体属于同角色并符合当前分支的可见历史。写入流程必须在同一事务中校验这些关系，不通过增加重复角色 / 会话字段来规避校验。
- **分支规则：**可评估复合外键保障父 Branch 与子 Branch 同 Conversation；fork 锚点可以来自祖先分支可见历史，因此递归可见性由 Repository / Service 校验。除非实现验证发现必要性，不预设使用触发器。
- 以上约束表达均为设计方案，不表示已在 Expo SQLite / 目标 Android 环境运行验证。

### 5.2 角色初始化事务

以下实体必须作为完整的角色初始化结果共同成功；任一步失败，不得留下不完整角色：

1. `Character`、`Contact`、`CharacterProfile`、初始 v1 `CharacterProfileHistory`。
2. 该角色唯一 `Conversation` 及其唯一根 `Branch`；根支 `parent_branch_id = NULL`、`fork_message_id = NULL`。
3. `Worldbook`、`CharacterDiary`。
4. 使用有效 App 默认模型创建该角色唯一的 `ModelConfig`。

Contact 以 `contacts.character_id` 单向引用 Character；初始化事务内先创建 Character，再创建其 Contact，不再要求 Character 预先引用尚未插入的 Contact。没有有效默认模型时，先提示用户完成配置或选择可用模型；完成前不创建角色或虚假的有效 ModelConfig。跨组事务、唯一根分支、约束与失败回滚的具体实现需目标 Expo SQLite 验证；本文件不提供 SQL 或事务 API。

全局 `UserProfile` 由 App 初始化保证至少一条，不随角色创建、删除或恢复而复制 / 删除。

### 5.3 删除、恢复与查询边界

- 删除 Character 仅设置 `characters.deleted_at`；读取其子数据时必须检查父级所属角色未删除。没有直接 `character_id` 的表须沿父级关系判断，查询实现路径尚待设计。
- Character 恢复只清除角色级删除标记；不清除 Memory、SharedExperience、WorldbookEntry 等子实体自身独立的 `deleted_at`。
- 删除角色立即撤销其设备授权；恢复角色不恢复旧授权。角色删除不能删除仍被其他角色或业务数据引用的 File。
- 文件回收站保留原始 `file_id` 关联，但暂不可正常展示 / 打开 / 使用；恢复文件使仍存在的原关联重新有效，不新建重复附件关联。
- 文件永久删除时清理二进制；历史消息和其他历史记录保留必要附件占位并显示“文件已永久删除”，不能打开、预览或下载。永久删除前处理活动引用，不留下活动的悬空引用。保留的历史占位关联应处于不可用状态，不属于活动文件引用。
- 一个简单候选是保留 `File` 行作为 tombstone，令历史 `file_id` 继续引用它，并通过待定状态区分“本体已清理”；这样保留的是有效外键指向的历史占位，不是悬空引用。具体状态列、`purged_at` 是否需要及存储键处理均未定稿。不得把候选实现写成已确认技术规则。
- 不在物理删除级联、恢复级联或回收站字段扩散上做未经确认的 Schema 决定。

## 6. 约束来源、未决事项与技术验证

### 6.1 当前决定与历史候选差异

辅助分组文档中可见早期规则与全局文档不同。本初稿遵循指定的全局优先级；本次用户明确补充的决定优先于仍属候选 / 待确认的旧技术方案。`DATA_MODEL.md` 第 1—9 节的已确认业务规则仍为权威依据；若其中某技术候选与本次明确决定不一致，只在本 Schema 中按本次决定调整，不修改全局文档：

| 涉及内容 | 旧文档 / 候选表述 | 本初稿依据 |
|---|---|---|
| 主页历史初始 v1、变更来源字段 | 初始 v1 或来源字段曾列为待确认 | 依据全局规则，创建时须有 v1；来源字段不进 MVP。 |
| Message 状态、重试与附件 File 引用 | 状态 / 重试曾为候选，`file_id` 曾为未来扩展 | 依据全局规则，状态与同一逻辑消息重试已确认；图片 / 文件关联及 File 引用属于 MVP。 |
| Worldbook 恢复与 DiaryNote 删除 | 曾描述为恢复启用状态、备注编辑或更新时间待确认 | 依据全局规则，恢复条目默认停用；备注作者可编辑且有 `updated_at`，本次另已确认备注删除采用物理删除。 |
| Memory / SharedExperience 回收站及角色归属 | 删除标记及存储责任曾列为待确认 | 依据全局规则，AI-phone 是业务真源；实体独立删除与角色级删除状态分开。 |
| Files、ModelConfig 备份范围 | 备份范围曾待确认 | 依据全局规则，Files 本体和非秘密当前 ModelConfig 已纳入第一版备份。 |
| Contact—Character 外键方向 | 全局实体目录曾列 `Character.contact_id`，第 5.1 节曾保留双向外键作为待验证候选 | 本次明确决定采用单向 `contacts.character_id` + UNIQUE；Character 初始化事务创建 Contact。业务一对一规则不变；旧外键方向候选不再用于本 Schema。 |

上述 Contact 外键持有方向是本次明确决定对旧技术候选 / 字段映射的覆盖，不改变已确认的一对一业务规则；`DATA_MODEL.md` 未在本次修改范围内，后续如需统一文档表述应另行处理。其余辅助分组文档中的旧表述继续仅作历史参考。

### 6.2 尚未确定、不可自行补齐的设计项

1. `BackupRecord.backup_type` 在 MVP 只允许 `full`；是否保留这个只有一个取值的字段，或由实体语义直接表示完整包，仍是可选的 Schema 简化问题。生成部分备份包不属于 MVP；部分模块选择仅用于恢复。
2. `BackupPolicy` 是否必须严格单例；当前没有已确认的单例字段或数据库实现。
3. 枚举值 / 域尚未定稿：`WorldbookEntry.category` / `rule_strength`、`File.file_category` / `storage_type` 及文件生命周期表示、`SharedExperience.activity_type`、创建主体、备份任务状态、能力代码和日志状态等。字段为 MVP 不等于其候选枚举已批准。
4. `Memory.importance` 的 SQLite 类型、空值规则、是否必填、值域、默认值和评分来源均待确认；该字段明确为 Pending，不纳入已定稿 MVP 字段。外部记忆引擎尚未最终选定，不采用其专属评分结构。
5. Files 的具体生命周期字段 / 状态实现、存储定位、MIME、大小、原始文件名、去重和回收站清理期限待确认。永久删除清理二进制、保留历史附件占位并显示“文件已永久删除”已确认；以 File tombstone 和状态列表达只是候选。
6. Memory Adapter 的外部引擎协议、调用及可能的派生数据同步方式仍待后续设计；AI-phone SQLite 始终是 Memory 业务数据来源，AI-phone 负责核心 CRUD。不得为尚未选定的引擎增加专用表或同步 / 审计结构。备份冲突交互和依赖闭包、App 默认模型来源及其备份、非秘密连接配置的权威来源也尚未确定。
7. 某些操作允许重试的错误、失败详情、重试次数、并发状态保护、消息状态后端确认时机等不由本 Schema 推断；不得加入 Attempt 表或重试计数字段。
8. `DiaryEntry.entry_date` 的跨时区、补录细节，以及 `DiaryNote.author_type` 的身份校验方式仍需实现前确认。DiaryNote 物理删除、不进入回收站且不可恢复已确认。
9. `system_operation_logs` 的目标关联字段、`device_action_logs` 的权限快照 / 逐次确认记录等属于待确认字段，不进入 MVP。

### 6.3 Expo SQLite / SQLite 验证清单

- 外键是否启用、延迟外键和事务提交行为，以及 Contact—Character 单向外键 + UNIQUE 关系在目标 Expo SQLite 版本中的兼容性；验证 BackupJob / BackupRecord 表定义层互相引用时的建表 / Migration 顺序。
- 在目标 Android 构建检查实际 SQLite 版本和编译选项：`SELECT sqlite_version();`、`PRAGMA compile_options;`；并确认 `PRAGMA foreign_keys` 的连接状态。
- 每角色至多一条 Conversation / Profile / Worldbook / CharacterDiary / ModelConfig，以及每会话恰有一条根 Branch 的候选唯一性机制；根支至少一条由初始化流程保障。
- Contact—Character 单向外键的 FK + UNIQUE、初始化事务完整性；Branch 根支部分唯一索引、父子同 Conversation 的复合外键、父支可见祖先锚点校验和无环校验。CHECK、部分索引和复合外键均须在实际版本测试；锚点递归规则由应用层校验，不得复制共享历史来绕过约束。
- 用 Repository / Service 事务校验 Memory / SharedExperience、DiaryEntry 及来源关联的 Character、Conversation、Branch 归属；不添加冗余业务字段。仅在应用层方案有实际缺口时再评估触发器。
- Message 与 MessageAttachment 的条件载荷、跨表“正文或附件至少一项”校验；按 sender_type 校验已确认的状态值；重试对同一逻辑消息的原子更新和并发状态保护。
- 通过父级关系过滤 `Character.deleted_at`，且恢复角色不清除子实体独立删除状态；不对软删除配置级联清除。
- File 回收站保留关联、恢复后关联重新有效、永久删除前有效引用检查，以及不破坏共享文件引用；永久删除时清理二进制而保留历史占位、显示删除状态且禁止使用。验证 File tombstone 候选不会留下活动悬空引用；状态字段本身待评估。
- 多对多候选唯一性、来源实体角色 / 分支一致性；普通外键不足的跨行校验方式。
- 所有 UUID v4 / UTC ISO 8601 TEXT 字段、`entry_date` 本地日期、`INTEGER` 布尔字段、CHECK / UNIQUE / 部分索引、JSON 校验及约束行为。
- Character 全部关联数据的同一事务初始化 / 整体回滚；BackupJob / BackupRecord 创建任务与恢复来源的区别、完整备份包生成、部分模块恢复选择及依赖闭包。检查恢复来源外键不误指向当前任务生成结果。
- JSON 函数仅在最终 Schema 需要 JSON 字段约束时验证；Expo SQLite 事务行为、连接 PRAGMA 设置及并发写入协调策略须结合实际版本测试，不因官方文档描述推断当前项目已验证。

本文件不包含任何 `CREATE TABLE`、SQL 脚本、Migration 或可执行数据库初始化内容。
