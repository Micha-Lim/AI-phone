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
- SQLite ID 暂建议 `TEXT`；日期时间暂建议 ISO 8601 格式 `TEXT`。ID 格式、时间精度及时区仍未全局定稿。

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
| `is_enabled` | `INTEGER` | 否 | `1` | MVP 必需 | 独立启用状态；`1` 启用、`0` 停用。停用条目保留但不进入读取范围。 |
| `rule_strength` | `TEXT` | 是 | 非 rule 为 `NULL` | MVP 必需 | 仅 `category = 'rule'` 时使用，候选值 `normal`、`strong`；其他类别为 `NULL`。强约束优先于普通规则。 |
| `exception_notes` | `TEXT` | 是 | `NULL` | MVP 必需 | 规则可选的例外说明；没有例外时为空。 |
| `deleted_at` | `TEXT` | 是 | `NULL` | MVP 必需 | 回收站软删除时间；`NULL` 表示未删除，非空表示已进入回收站。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 条目首次创建时间。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 条目最后一次内容或状态更新时间；编辑、停用、回收 / 恢复时更新。 |

候选约束及语义：

- `id` 为主键；`worldbook_id` 外键引用 `Worldbook.id`。
- `category` 候选允许值为四个已确认分类。字段值采用字符串，避免为未来分类引入复杂分类表；新增分类需要后续确认。
- `rule_strength` 只对规则句有意义。建议在应用校验或经数据库阶段确认的约束中要求：`category = 'rule'` 时为 `normal` 或 `strong`，其他类别必须为 `NULL`。这项跨字段约束为候选，不在本次实现。
- 规则读取优先级建议为 `rule` 高于普通设定类别；规则内部 `strong` 高于 `normal`。相同强度规则冲突的具体处理待确认。
- AI 读取集合建议同时满足 `is_enabled = 1` 且 `deleted_at IS NULL`。停用和删除分别表示“保留但不读取”与“已移入回收站”；已删除条目即使 `is_enabled = 1` 也不得读取。
- 恢复条目建议清除 `deleted_at`，并保留原 `is_enabled` 值，避免恢复操作意外重新启用条目；此为行为建议，需和回收站 UI 一并验证。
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
| `entry_date` | `TEXT` | 否 | 创建时提供 | MVP 必需 | 日记对应日期；候选格式为 `YYYY-MM-DD`。具体时区 / 日期归属语义待确认。 |
| `content` | `TEXT` | 否 | — | MVP 必需 | 角色创作的日记原文；保存后不可由用户或角色编辑覆盖。 |
| `branch_id` | `TEXT` | 是 | 无来源时为 `NULL` | MVP 必需 | 可选引用第二组 `Branch.id`，标记生成该日记时的来源聊天分支；不限制该日记在其他分支或日记列表中的可见性。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 日记记录创建时间，区别于内容所记日期 `entry_date`。 |
| `message_id` | `TEXT` | 是 | — | 未来扩展 | 如未来要精确关联触发日记的聊天消息，可引用第二组 `Message.id`；MVP 不建立此关联。 |
| `shared_experience_id` | `TEXT` | 是 | — | 未来扩展 | 如未来要关联第四组 Shared Experience，可引用其 ID；不是每篇日记都需要体验关联。 |
| `generation_source` | 待设计 | — | — | 待确认 | 是否需要记录除 `branch_id` 外的额外生成来源信息，尚未确定。 |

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
| `updated_at` | `TEXT` | 是 | — | 待确认 | 仅当确认允许编辑既有备注时才需要；是否允许编辑尚未决定。 |
| `author_user_id` | `TEXT` | 是 | — | 未来扩展 | 若未来建立 User 实体 / 多用户场景，可引用用户 ID；当前项目身份模型未定义 User 表，不进入 MVP。 |

候选约束：`diary_entry_id` 外键引用 `DiaryEntry.id`。`author_type` 只区分作者种类：`user` 表示当前应用用户；`character` 表示该日记所属的角色。当前没有单独的 User 实体，且日记本已关联角色，所以角色作者 ID 可由 `DiaryEntry -> CharacterDiary -> Character` 推导，不重复保存角色 ID。

作者合法性要求已确认，但仅凭简单字段无法自动证明作者就是应用用户或日记所有者。具体数据库约束、写入授权及若未来多用户时的用户 ID 关联方式，需在实现及身份 / 权限整合阶段确认。

DiaryNote 是 MVP 独立补充，不实现回复链、父备注、评论线程或多轮互动。`updated_at` 是否需要取决于备注编辑规则；不默认允许编辑，也不默认建立备注历史。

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
    SHARED_EXPERIENCE o|--o{ DIARY_ENTRY : "未来可选关联"
```

- `Character -> Worldbook` 和 `Character -> CharacterDiary` 在业务上均是强制一对一：每个 Character 恰有一本；一本只归属一个 Character。
- `Worldbook -> WorldbookEntry`、`CharacterDiary -> DiaryEntry`、`DiaryEntry -> DiaryNote` 均是一对多；父实体可以暂时没有子记录。
- `DiaryEntry.branch_id` 可空，因此一篇日记可以没有来源分支，或最多关联一个来源 Branch；一个 Branch 可成为多篇日记的来源。
- `Message` 和 `SharedExperience` 关系为未来可选引用，MVP 不建立这些字段 / 外键。
- ER 图显示的是关系候选；强制“每个 Character 至少有一个 Worldbook / CharacterDiary”的实现需由创建流程保证，唯一外键本身只能保证至多一个。

## 7. 关键业务约束与处理流程

### 7.1 每个角色创建世界书和日记本

`UNIQUE(character_id)` 可以防止一个角色出现多本 Worldbook 或多本 CharacterDiary，但不能单独阻止角色没有对应记录。

建议角色创建 / 初始化流程在一个完整事务中创建第一组要求的角色身份记录，并同时创建：

1. 一条 `Worldbook`，其 `character_id` 指向该 Character。
2. 一条 `CharacterDiary`，其 `character_id` 指向该 Character。

若任一步失败，整体回滚，不留下只有 Character、只有其中一本容器或重复容器的部分状态。第一、二、三组的具体跨模块创建服务与 SQLite 事务接口尚未实现；事务能否覆盖所有关联表、目标 Expo SQLite 约束兼容性需在数据库阶段验证。

### 7.2 Worldbook 条目读取和状态

用户管理世界书条目；角色不能直接新增、编辑、启用、停用、删除或恢复条目。MVP 的 AI 可读集合只包含同时启用且未删除的条目。建议规则优先顺序：

1. `category = 'rule'` 的规则句优先于普通设定内容。
2. 在规则句中，`rule_strength = 'strong'` 高于 `normal`。
3. 停用条目不参与读取；回收站条目也不参与读取，即便条目仍标记为启用。

具体 AI 上下文组装不是本组数据字段，也不要求 MVP 实现检索。未来若上下文容量有限，必须读取规则句，再对其他类别进行智能检索。

删除条目时建议设置 `deleted_at`，保留记录以支持恢复；停用只更改 `is_enabled`。两者状态独立，不能互相代替。回收站恢复应清除 `deleted_at`；是否保持删除前的启用状态等交互细节需实现前确认。

### 7.3 导入边界

- **MVP：**导入后解析为普通 `WorldbookEntry` 记录；每条条目仍由世界书独立启用 / 停用、编辑或移入回收站。不建立导入包实体或来源管理字段。
- **未来扩展：**可设计独立导入来源 / 导入包，让来源可整体启用 / 停用，同时仍可管理所含条目。是否需要来源实体、如何处理来源条目被单独编辑或删除，留待未来设计。

### 7.4 日记原文和备注

- `DiaryEntry.content` 是角色原文；不能通过编辑覆盖，也不能将新感悟写回旧内容。
- 用户和角色的新想法分别创建独立 `DiaryNote`，作者通过 `author_type` 标记。
- 日记条目及备注按创建时间 / 日记日期显示的具体排序规则尚待确认；字段保留创建时间，不限制一天的条目数。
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
2. **回收站：**恢复条目后是否保留其原 `is_enabled`；未来永久删除、批量恢复、清理期限和回收站管理方式。
3. **导入来源：**未来导入包 / 来源实体是否必要；来源整体开关与条目独立编辑、停用、删除之间的优先关系。
4. **日记日期：**`entry_date` 使用的时区、角色跨时区情形以及它与 `created_at` 不同日时的定义。
5. **日记标题：**MVP 不需要标题；如果未来产品要求标题，再确认是否增加可选字段。
6. **来源信息：**除 `branch_id` 外，是否需要记录额外的日记生成来源、生成流程或触发信息。
7. **Branch 外键：**目标数据库如何保证非空 `branch_id` 确实存在、与 `DiaryEntry` 所属角色的 Conversation 相符，以及 Branch 删除时的引用处理。
8. **跨模块日记关联：**未来 `DiaryEntry` 与第二组 `Message`、第四组 `SharedExperience` 的关联形式、基数和删除策略；本组不定义这些实体。
9. **DiaryNote 编辑与保留：**备注是否允许编辑、是否需要 `updated_at` 或版本历史、是否允许删除。用户已确认备注为独立内容及创建者类型，但未确认这些管理规则。
10. **备注作者约束：**如何确保 `author_type = 'user'` 对应当前用户，`author_type = 'character'` 对应该日记所属角色；未来若加入多用户 / User 实体，是否增加用户外键。
11. **角色数据权威来源：**第一组 Character 未来扩展字段与 Worldbook 的设定内容如何分工，避免背景、性格和说话风格重复或产生冲突；需在全局整合阶段讨论，不修改第一组文档。
12. **容器创建完整性：**目标数据库如何在创建或初始化 Character 时确保恰好各有一个 Worldbook 和 CharacterDiary；唯一外键只能限制“至多一个”。
13. **日记显示排序：**日记列表的排序首选 `entry_date` 还是创建时间；当前只确认日期字段且同一天可多篇，没有确认排序次序。

## 13. 数据完整性与事务注意事项

- `Worldbook.character_id` 和 `CharacterDiary.character_id` 分别唯一，可限制每个 Character 至多有一个对应容器；数据库唯一约束不能单独保证每个 Character 至少有一个。
- 建议在 Character 创建 / 初始化流程中同步创建 Worldbook 和 CharacterDiary，并在同一事务中确保成功或整体回滚。跨第一组身份表及其他模块的事务边界、目标 Expo SQLite 支持和迁移策略需数据库阶段验证。
- `WorldbookEntry.worldbook_id`、`DiaryEntry.character_diary_id` 和 `DiaryNote.diary_entry_id` 应为非空外键。父记录删除策略和历史 / 回收站保留方式需完整数据模型统一决定。
- `DiaryEntry.branch_id` 为空是合法情况；非空时应引用第二组 Branch。普通外键不能单独保证 Branch 属于该 DiaryEntry 所属角色的 Conversation，需在整合与实现阶段评估跨表校验。
- 条目软删除通过 `deleted_at` 表示；不能用 `is_enabled = 0` 代替回收站状态。恢复和清理操作需保持条目不意外进入 AI 读取。
- DiaryEntry 原文按不可变内容处理。备注编辑策略未确认前，不以 `updated_at` 暗示已经允许编辑。

## 14. 文档与实现状态

本文件是第三组角色内容数据设计，不代表真实世界书、日记、备注、AI 读取或回收站功能已经实现。当前 UI 页面是占位页；当前 Mock Data 不包含本组实体。MVP、未来扩展和待确认字段按各表标记区分。任何候选约束、跨组外键及事务均需在完整数据模型整合后审阅，再进入数据库设计阶段。
