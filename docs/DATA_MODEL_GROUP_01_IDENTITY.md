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
5. 本组建议 SQLite 中 ID 使用 `TEXT`、日期时间使用 ISO 8601 格式的 `TEXT`。ID 生成方式、时区和精度尚未确认，见“待确认事项”。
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

### 文档与确认规则的差异

- v1.2 字段建议曾使用 `Personas` / `persona_id`，且写有一个联系人可以关联一个或多个 Persona。本设计按已确认规则统一改用 `Character` / `character_id`，并采用强制一对一。
- v1.1 对联系人模块的描述包含角色名称、头像和基础资料；本设计按已确认规则将角色身份放在 `Character`，展示资料放在 `CharacterProfile`，联系人仅保存昵称备注和关系键。
- v1.2 将 SQLite、Repository / Service 和文件存储列为项目架构方向；这不表示它们已在当前页面代码中实现。

## 5. 字段设计

类型为建议的 SQLite 表示。除特别说明，主键及必要字段均为 `NOT NULL`。在 SQLite 中实际启用外键检查需由数据库连接配置确保；本组不创建数据库或 SQL 文件。

### 5.1 UserProfile（用户主页资料）

| 字段 | SQLite 类型 | 可空 | 阶段 | 含义 |
|---|---|---:|---|---|
| `id` | `TEXT` | 否 | MVP 必需 | 用户主页主键。当前没有 `User` 实体，故不设置 `user_id`；ID 生成方式待确认。 |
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

`UserProfile` 主键 `id` 唯一。是否在本地强制仅有一条用户主页记录、未来是否引入 `User` / `user_id`，待确认。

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
| `change_source` | `TEXT` | 是 | 待确认 | 如需区分角色自主修改、恢复等来源，再确定受控值；当前没有已确认来源枚举。 |
| `restored_from_history_id` | `TEXT` | 是 | 待确认 | 可选地记录该版本恢复自哪条历史记录；恢复产生新版本是已确认要求，但是否另存来源 ID 尚待确认。 |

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
        TEXT nickname
        TEXT signature
    }
    CHARACTER {
        TEXT id PK
        TEXT contact_id FK
        TEXT name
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

图中 `Contact` 与 `Character` 的关系是强制双向一对一，不是可选关系。`UserProfile` 独立于角色和联系人；没有已确认的 `User` 实体可供关联。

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

### 6.3 创建 Character、CharacterProfile、Contact 的一致性

建议由负责创建角色的数据访问服务在**同一个 SQLite 事务**中完成：

1. 生成 `character_id`、`contact_id`、`character_profile_id`。
2. 插入 `Character`，其中 `contact_id` 指向将创建的联系人。
3. 插入 `Contact`，其中 `character_id` 指回该角色；初始 `display_name_override` 为 `NULL`。
4. 插入 `CharacterProfile`，`character_id` 指向新角色，并写入主页初始资料。
5. 如初始主页状态也要求成为可恢复的历史版本，则同时插入首个 `CharacterProfileHistory` 快照；是否需要此初始版本需确认。
6. 一切成功后提交；任一步失败则回滚，避免留下不完整的角色记录，包括角色无联系人、联系人无角色或主页资料缺失的状态。Character、Contact、CharacterProfile 应在同一创建流程中保持一致。

建议在同一个数据库事务中创建 Character、Contact 和 CharacterProfile。事务确保角色创建流程完整或整体回滚；数据库层是否能强制该一对一关系仍取决于第 6.2 节候选约束在目标环境的验证结果。`CharacterProfile.character_id UNIQUE NOT NULL` 外键可保证每份主页只属于一个角色且一个角色至多有一份主页；创建流程负责同步创建主页资料。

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
6. 恢复时写入的 v5 快照记录恢复后的完整资料。将 `restored_from_history_id` 指向 v2 可用于审计，但是否保存该来源字段仍待确认。
7. 一般修改和恢复操作都遵循“变更一次、新增完整版本”的已确认规则。

**待确认：**创建角色时是否立即生成 `CharacterProfileHistory` 初始 v1；历史版本是否记录修改来源；恢复旧版本时是否记录 `restored_from_history_id`；未来旧头像、壁纸和照片文件被替换或删除后如何保证历史版本可恢复；历史记录是否允许清理、导出以及是否设置保留期限。每次主页资料变化都必须生成完整新版本、恢复旧版本必须生成新版本且不得覆盖或删除已有历史记录，均为已确认规则，不属于待确认事项。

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
- 未来 FastAPI 架构下，模型服务商 API Key 应保存在后端环境变量或适当的安全密钥管理服务中。
- SQLite 仅保存非秘密模型配置，例如配置名称、接口地址、模型 ID、当前选中的模型。模型配置不属于本组。
- `expo-secure-store` 可用于设备本地确需保存的敏感信息，但不能替代后端保存模型服务商 API Key。
- 本次不实现或设计密钥管理功能。

## 11. 待确认事项

以下内容未由现有文档或已确认规则决定；不得据此提前加入 MVP schema：

1. ID 的生成方式、正式 ID 格式、Mock slug 是否迁移沿用，以及日期时间的时区和精度。
2. 当前个人使用场景是否保证本地只有一条 `UserProfile`；未来是否引入 `User` / `user_id`。
3. 联系人备注的空白输入如何规范化、最大长度及备注删除交互。
4. `background`、`personality`、`speaking_style` 的具体格式、长度和版本管理；表中建议为可空文本，当前列为未来扩展。
5. 第二阶段照片文件关联结构、照片顺序及照片说明的具体方案；MVP 仅以内置 / Mock 图片展示，不建立照片关联表。
6. `wallpaper.title` / `subtitle` 是否为正式资料内容，还是固定展示文案。
7. 是否在角色创建时生成 `CharacterProfileHistory` 初始 v1；历史版本是否记录修改来源；恢复时是否保存 `restored_from_history_id`。
8. 旧头像、壁纸和照片文件被替换或删除后，历史版本恢复和备份如何保留所需文件；历史记录是否允许清理、导出及是否设置保留期限。
9. SQLite 双向延迟复合外键候选方案是否与目标 Expo SQLite 环境、外键支持、延迟约束、事务提交和迁移兼容。正式实现前必须验证；不兼容时需研究等效数据库层约束方案。
10. Repository / Service 更新成功后，页面缓存刷新和跨页面状态同步的具体机制。

## 12. 文档与实现状态

本文件是第一组基础身份数据的设计文档。当前页面中的 Mock Data、导航和静态 UI 不代表上述 schema 已实现。第一版数据库只建立标记为 **MVP 必需** 且经确认的字段；**未来扩展**字段不因列入本文而自动进入第一版；**待确认**事项在设计者确认前保持开放。
