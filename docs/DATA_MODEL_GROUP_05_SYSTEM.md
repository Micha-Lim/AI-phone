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
- SQLite ID 暂建议 `TEXT`；日期时间暂建议 ISO 8601 格式 `TEXT`。ID 格式、时区、精度和 SQLite 约束能力须在整合与实现阶段验证。
- 字段约束和实体关系均为设计候选，不是已实现数据库约束。本文的 Mermaid 图表示逻辑关系，不是建表脚本。

阶段标记统一为：

- **MVP 必需**：第一版实现对应业务能力时必需的数据字段；不表示本轮会建表或代码已经实现。
- **未来扩展**：已规划但暂不要求第一版落库的能力。
- **待确认**：需求、数据归属或实现细节尚无足够依据，不应作为已确定规则实施。

若某字段只在对应功能真正进入 MVP 时有意义，表中会注明该前提。普通 SQLite 不得保存秘密凭据；敏感值不能因为字段标为 MVP 而进入普通数据库。

## 3. 已确认业务规则与模块边界

### 3.1 系统功能与文件

1. 文件以手机本地存储为主；重要文件可备份到用户自己的服务器。当前不需要云端对象存储。具体本地存储技术与服务器同步策略待实现阶段研究。
2. 同一文件只保存一份；各业务对象引用文件，不在主页、消息或内容记录中重复存储文件本体。
3. 删除仍被引用的文件前，提示用户其引用位置；用户确认后，文件进入回收站并使相关位置不能正常显示该文件。
4. 支持恢复和永久删除；恢复文件后是否自动恢复原引用尚未确认。回收站旧文件自动清理属于未来扩展。
5. 第一组头像、壁纸和照片在 MVP 仍使用内置或 Mock 图片，不需要真实文件记录或文件 ID。第二组 `MessageAttachment` 的 `image`、`file`、`link` 三种关联能力属于 MVP；`file_id` 和真实文件管理仍需跨组统一。
6. URL 是链接内容，不是 `File`；本组不把 `link_url` 复制进文件元数据。

### 3.2 模型配置与应用设置

1. 模型服务商尚未选定；应支持多个服务商、不同模型，并为未来本地模型接入留空间。
2. 每个角色可以单独选择模型；用户可在聊天中切换模型。角色不能修改模型配置，只有用户可以修改。
3. 当前只保留模型当前配置，不需要配置历史或自动备用模型切换。
4. 回复速度、回复条数、回复字数等是候选简化设置；具体字段、可调范围和哪些属于模型参数或 AI-phone 回复策略均待确认。回复速度不能被描述为模型可保证的实际延迟。
5. 角色个性、背景和说话风格属于第一、三组的角色身份 / 内容设定，不是 ModelConfig。
6. 全局 App 设置未来覆盖外观、语言、通知、隐私与安全、数据存储、自动备份、网络与连接等；普通设置不包括角色权限或角色内容设定。

### 3.3 API Key 与外部服务

1. 模型服务商 API Key 不进入普通 SQLite、手机前端源码或 GitHub；FastAPI 后端应使用环境变量或适当的安全密钥管理服务保存真实密钥。
2. Expo SecureStore 可在评估后用于设备本地敏感信息，但不能代替后端保存模型服务商 API Key。
3. `ExternalServiceConnection` 统一记录非秘密连接信息。各业务模块仍负责自己的业务逻辑。
4. 外部服务故障只暂停依赖该服务的功能；可尝试重连，但普通聊天等不依赖服务的功能应继续运行。
5. Ombre Brain 仅为第四组调研过的候选记忆引擎，不代表已经选型。Memory Adapter 仍属于第四组并位于 FastAPI 后端；App 不直接连接外部记忆引擎。

### 3.4 备份

1. 已确认的备份范围仅包括前四组中的 UserProfile / 角色资料、Contact / 聊天记录与聊天分支、Worldbook / 角色日记、Memory / SharedExperience。具体模块清单见第 9.4 节。
2. Files 文件本体可以保留为推荐纳入的备份范围，但是否纳入仍待用户确认。
3. `ModelConfig`、`AppSetting`、权限当前状态和 `ExternalServiceConnection` 的非秘密配置是否纳入备份，均待确认。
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
5. 角色删除时立即撤销其设备权限；第四组的 Memory 和 SharedExperience 进入可恢复回收站，不得直接永久删除。
6. 用户希望未来支持音乐播放、打开指定应用、浏览网页、共享屏幕、发送通知和读取用户明确授权的信息。摄像头、麦克风等未确认能力不得加入 MVP 能力清单。
7. 共享屏幕只表示共享 / 查看屏幕的能力，不默认包含点击、输入或控制手机；角色屏幕交互能力属于未来待确认。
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
| `ModelConfig` | `model_configs` | 某角色当前模型选择；候选 `character_id` 唯一，引用一个角色，可选关联模型服务的 `ExternalServiceConnection`。 |
| `AppSetting` | `app_settings` | 全局设置键值。设置值不可含秘密；备份专用参数由 `BackupPolicy` 保存，避免重复。 |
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
    CHARACTER ||--o| MODEL_CONFIG : "character_id"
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
| `file_category` | `TEXT` | 否 | 候选 `image`、`file`、`document`、`backup`、`other` | MVP 必需 | 文件用途分类；候选集合须与第二、三组及备份统一。`link` 不属于文件类别。 |
| `mime_type` | `TEXT` | 是 | 无默认值 | MVP 必需 | 可用时记录 MIME 类型；未知或无法可靠识别时允许为空。 |
| `size_bytes` | `INTEGER` | 是 | 非负候选约束 | MVP 必需 | 文件大小；来源暂不可测时允许为空。 |
| `storage_type` | `TEXT` | 否 | 候选 `device_local`、`user_server` | MVP 必需 | 文件本体位置类别；不代表已选具体存储技术。 |
| `storage_key` | `TEXT` | 是 | 活跃文件应有可解析定位；清除 / 永久删除时可为空 | MVP 必需 | 应用内部的存储标识或服务器对象标识；不应把秘密凭据或不必要的敏感绝对路径暴露给 UI。 |
| `lifecycle_status` | `TEXT` | 否 | 候选 `active`、`trash`、`purged` | MVP 必需 | 区分正常、回收站和文件本体已永久删除状态。候选枚举和保留策略待整合确认。 |
| `deleted_at` | `TEXT` | 是 | 默认 `NULL` | MVP 必需 | 进入回收站的时间；仅适用于 `trash` 状态。 |
| `purged_at` | `TEXT` | 是 | 默认 `NULL` | 待确认 | 文件本体永久删除时间；是否保留 tombstone 元数据尚未确定。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 文件记录首次创建时间。 |
| `updated_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 元数据或生命周期最近更新时间。 |
| `checksum` | `TEXT` | 是 | 算法 / 格式待定 | 未来扩展 | 用于完整性检查、去重或同步验证；不应因字段存在就假设当前已实现内容寻址。 |
| `created_source_type` | `TEXT` | 是 | 候选 `user`、`character`、`system` | 待确认 | 文件来源或创建者类别。确切含义及是否还需要具体创建者 ID 待确认。 |
| `original_name` | `TEXT` | 是 | 无默认值 | 待确认 | 用户原始文件名；是否与 `display_name` 分开保存、是否保留原始名称待确认。 |

候选唯一性：`id` 唯一。不能仅靠文件名判断两个文件相同；若未来需要去重，应结合校验和、作用域和隐私风险另外设计。一个文件可被多个业务位置引用；不同业务记录按各自语义保存 `file_id`，必要时使用子表（例如照片墙项目）表达多条引用。删除文件前需查询各关联位置并提示用户。

### 6.2 文件引用的关系策略

1. 优先让各业务对象使用明确、类型化的 `file_id` 外键或自身的文件关联子表：例如 `MessageAttachment.file_id`、主页头像 / 壁纸未来文件关联、`BackupRecord.file_id`。
2. 同一文件可以由多个业务对象引用；不以复制文件本体的方式解决共享。
3. 由 Files 服务汇总各业务表的引用位置，供删除确认使用。该汇总可由查询 / 服务层构造，不必因此重复保存通用多态引用表。
4. 若最终采用通用 `FileReference`，须解决多态 `owner_id` 缺乏数据库外键保证的问题，并删除各处重复的直接关联字段。此为待整合候选，不是本组已定 Schema。
5. 文件进入回收站后，使相关 UI 引用不可用；不得继续呈现为正常有效文件。永久删除的本体清理后如何保留最小引用信息或清除关联记录，需与前四组删除和恢复规则一起确认。

### 6.3 删除、回收站、恢复流程

1. 查询该 `File` 的所有引用位置；存在引用时向用户列出位置并请求确认。
2. 用户确认后，将文件标记为回收站状态、记录 `deleted_at`，并使相关展示引用失效。跨模块操作应保持一致，不能静默只删除其中一处。
3. 用户恢复文件时恢复文件本体可访问状态；是否自动恢复删除时失效的原引用尚待确认。候选方案是恢复文件本体但保持原引用失效，等待用户重新关联，避免无意恢复已移除的个人内容。
4. 永久删除时清除本体存储内容并使 `storage_key` 不可再访问。是否保留最小 `File` tombstone（`purged`）以维持审计 / 关联完整性，还是一并移除元数据与关联行，待确认。
5. 自动清理回收站旧文件属于未来扩展；清理期限、备份文件是否排除以及误删保护均需后续决定。

## 7. Model Config：模型配置

### 7.1 ModelConfig（角色当前模型配置）

候选方案是一个 `Character` 至多一条当前 `ModelConfig`。它关联 `character_id` 而非重复加入 `Conversation` / `Branch`。每角色一个 Conversation 已由第二组确认；模型当前选择按角色保存能覆盖各角色独立模型需求。切换模型后对当前会话、所有分支及未来消息的生效语义仍需确认，不能通过给第二组 Message 增加模型元数据来回避该问题。

| 字段 | SQLite 候选类型 | 可空 | 候选约束 / 默认值 | 阶段 | 含义 |
|---|---|---:|---|---|---|
| `id` | `TEXT` | 否 | 主键 | MVP 必需 | 当前配置记录主键。 |
| `character_id` | `TEXT` | 否 | 外键引用第一组 `Character.id`；候选 `UNIQUE` | MVP 必需 | 此配置所属角色；确保同一角色至多有一条当前配置。 |
| `provider_code` | `TEXT` | 否 | 受控 provider 标识；不预设服务商 | MVP 必需 | 服务商 / 模型运行环境标识，可扩展至本地模型；枚举或注册机制待确认。 |
| `model_id` | `TEXT` | 否 | provider 范围内解释 | MVP 必需 | 当前选定模型标识；不是第二组 `Message` 的字段。 |
| `external_service_connection_id` | `TEXT` | 是 | 外键引用 `ExternalServiceConnection.id` | 待确认 | 需要统一连接资料的远程服务可关联此字段；本地模型及不同后端部署方式可能不适用。 |
| `model_parameters_json` | `TEXT` | 是 | JSON 格式待统一 | 待确认 | 模型本身支持的运行参数；仅保存用户确认的简单参数，不暴露所有供应商私有参数。 |
| `response_policy_json` | `TEXT` | 是 | JSON 格式待统一 | 待确认 | AI-phone 自身的回复生成策略，例如候选回复条数 / 字数；不等同模型参数，也不含角色个性设定。 |
| `created_at` | `TEXT` | 否 | 创建时写入 | MVP 必需 | 当前配置记录创建时间。 |
| `updated_at` | `TEXT` | 否 | 修改时更新 | MVP 必需 | 当前模型选择或配置最近更新时间。 |

约束 / 操作规则：

- 配置由用户修改；角色或模型不得自我授权修改 `ModelConfig`。
- 更新当前记录，不保存配置历史；暂不自动备用模型切换。
- 不设置“保证回复速度”字段；实际耗时受网络、服务商和模型负载影响。
- 不在 `ModelConfig` 或 SQLite 中增加 API Key、Token 使用量、生成耗时。
- `external_service_connection_id` 为空时如何解析服务地址与凭据，取决于 FastAPI 的后端配置方案，待确认。

## 8. App Settings：应用设置

### 8.1 AppSetting（全局设置键值）

设置项目前属于未来规划，当前 UI 不提供真实设置持久化。建议以一个通用设置记录表达稳定的全局偏好，不为主题、语言、通知等各建一张表。若某项具有独立业务流程（例如备份频率 / 保留数量），应归其业务实体，避免与通用设置重复。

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
- 用户可以选恢复模块，但系统须检查跨表依赖。恢复角色时至少须评估第一组 `Character`、`Contact`、`CharacterProfile` 和第三组 `Worldbook`、`CharacterDiary` 等依赖；不得假设可只恢复孤立实体。
- 新旧冲突的用户选项、原子事务、回滚、备份校验、损坏恢复和服务端 / 本地同步策略均待确认。
- 自动清理超过 `retention_count` 的旧备份如何处理正在使用的备份、删除确认和失败补偿，待实现阶段设计。

### 9.4 备份范围边界

以下为当前用户明确确认的备份范围：

- 第一组：`UserProfile`、`Character`、`Contact`、`CharacterProfile` 及其需要备份的历史资料。
- 第二组：`Conversation`、`Branch`、`Message`、`MessageAttachment` 及其关联数据。
- 第三组：`Worldbook`、`Diary` 相关业务数据。
- 第四组：`Memory`、`SharedExperience` 及其关联数据。

以下第五组内容尚未确认是否纳入备份：

- Files 文件本体：保留为推荐纳入范围，待用户确认。
- `ModelConfig`：是否纳入备份待确认。
- `AppSetting`：是否纳入备份待确认。
- 权限当前状态：是否纳入备份待确认。
- `ExternalServiceConnection` 的非秘密配置：是否纳入备份待确认。
- 其他系统配置：是否纳入备份待确认，不应擅自扩展为已确认范围。

`BackupRecord` 记录实际包含的模块范围。对部分恢复，系统需根据实体依赖决定允许范围并提示用户；已确认范围不是“任意选一张表即可独立恢复”的承诺。若用户最终确认备份 Files 文件本体，File 的本体归 Files 管理，备份任务可通过 `file_id` 关联，不重复保存文件内容。API Key、访问令牌、密码、Cookie、私钥及其他秘密不得打包或导出。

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

- 建议的候选能力代码包括音乐播放、打开指定应用、浏览网页、共享屏幕、应用通知和读取用户明确授权的信息；具体目录及 MVP 范围待确认。
- `scope_data` 是未来扩展，不表示 MVP 一律建立通用权限策略引擎。简单的“不需要额外范围”可不存 scope。
- 后台自主浏览需区分角色主动请求与用户预先授权的后台任务。自主任务必须限定网站 / 内容范围、运行时段和单次时长，并提供停止 / 撤销；系统后台限制优先。
- 共享屏幕不自动授予屏幕点击、输入、打开其他应用或设备控制能力。任何屏幕操作扩展须单独确认授权模型。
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

**禁止字段：**`api_key`、访问令牌、密码、Cookie、私钥或其他秘密凭据。对模型服务，真实 API Key 由 FastAPI 后端的环境变量或安全密钥管理服务保存；SQLite 中如需指向凭据，只能在经安全评审后加入非秘密不透明引用，且不得用手机 SecureStore 取代后端密钥管理。

连接重试、退避、认证轮换、后端 / 手机各自可见的连接状态、凭据绑定方式和具体部署位置均待确认。外部服务不可用时只禁用依赖它的功能；例如记忆服务失效不得被当作“没有记忆”，也不得令普通聊天整体失败。

## 13. 关键业务流程

### 13.1 模型配置与外部连接流程

1. 用户选择或配置非秘密服务连接信息；秘密凭据只进入 FastAPI 侧的安全配置机制。
2. 用户为某角色设置当前 `provider_code` 和 `model_id`，必要时关联服务连接。
3. 用户在聊天中切换模型时更新该角色当前配置；不增加 Message 模型 ID、Token 或耗时字段，也不生成配置历史。
4. 后端根据当前角色配置调用统一模型适配层；失败只影响相关模型请求，需按第二组消息失败规则处理。
5. 模型配置生效范围（当前会话、当前分支还是角色所有分支）需在整合时确认；第二组 Conversation / Branch 定义不因此修改。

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

角色删除流程应与第一组角色删除 / 恢复机制整合：删除事务中立即关闭或撤销对应 `CharacterCapabilityGrant`，使后续角色请求不能通过权限检查；不得保留一个仍可用的授权。第四组 Memory 和 SharedExperience 按其已确认规则进入可恢复回收站，不得永久删除。被删除角色恢复后是否恢复旧授权未确认；安全上建议要求用户重新授权，但须由用户确认后才能定为规则。

### 13.4 文件删除和恢复

文件引用查询 → 向用户展示使用位置 → 用户确认删除 → 文件进回收站 / 相关引用失效 → 用户可恢复或永久删除。恢复时旧引用是否自动恢复未定；流程必须避免已经失效的 UI 引用悄然重新展示。

### 13.5 备份和恢复

1. 用户或调度器根据 `BackupPolicy` 创建 `BackupJob`，选择完整备份或允许的模块范围。
2. 检查模块依赖和授权的存储目的地；失败信息写入脱敏摘要。
3. 备份已确认范围中的数据及经用户确认纳入的可选范围；若用户确认纳入 Files 文件本体，备份数据按统一格式生成一个由 Files 管理的文件。成功后写入 `BackupRecord`，保留实际包含模块清单。
4. 恢复时用户选择备份与模块范围。系统提示依赖对象和可能冲突，用户选择冲突处理；不把任意跨表操作拆成无依赖的单表恢复。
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
- 第二组 `MessageAttachment.file_id` 目前是未来扩展候选；与本组 `File.id` 的外键和实际文件选择 / 失效语义需整合确认，不得在第二组尚未确认前宣称其真实文件管理已经上线。
- 设备操作记录不放进 Message 正文；需要展示的通知可由第二组 `system` 消息表达，但设备执行与权限由本组管理。
- 每个角色仅一个 Conversation、多个 Branch 的规则不变。ModelConfig 候选以 Character 为归属，不新增 Conversation 或 Branch 专属配置字段。切换模型对分支的生效语义待确认。
- 本组不把模型 ID、Token 使用量、生成耗时加入 Message 的 MVP 字段。

### 14.3 第三组：角色内容数据

- 用户导入的世界书文件未来可引用 `File.id`；世界书只保存解析后条目，原始文件管理归 Files。
- `DiaryEntry` 正文和 `DiaryNote` 不由第五组复制保存；日记关联文件的方案由第三组字段与 Files 统一。
- 具体导入格式、导入原件是否保留及文件引用生命周期待确认。

### 14.4 第四组：互动数据

- `Memory` 与 `SharedExperience` 仍由第四组管理；共同体验将来可引用 Files。
- Memory Adapter 和外部记忆引擎的业务逻辑归第四组；本组只管理外部服务连接信息，不创建 Memory Adapter / SyncTask 实体。
- 记忆外部服务故障时，普通聊天继续运行，检索故障不能误判为没有记忆。
- 备份需覆盖 Memory 和 SharedExperience。角色删除时两者进入可恢复回收站，是第四组已确认规则；本组不覆写其回收与恢复机制。

### 14.5 文件引用与跨组删除

通用文件被不同业务实体引用时，删除确认需能列出各位置。不同组对业务记录和文件的删除 / 回收规则可能不同；永久删除文件不能误删或覆盖被引用的业务正文。恢复文件后的引用恢复、角色 / 日记 / 消息删除时附件的保留关系，须在全组整合阶段逐项确认。

## 15. 安全与隐私边界

- 模型提供商 API Key 只由 FastAPI 后端环境变量或适当密钥管理服务保管，不进入普通 SQLite、手机前端源码、GitHub 或普通备份。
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

- Files 实际启用后：`File` 的身份、类型、大小（未知时可空）、存储位置、状态、回收站 / 永久删除时间和生命周期时间；文件引用由拥有者模块中的 `file_id` / 类型化关系表达。
- 角色当前模型配置：`ModelConfig` 的 `character_id`、`provider_code`、`model_id`、创建 / 更新时间；无秘密字段。
- 全局开关和角色授权：`capability_code`、当前启用状态、`character_id` 及必要时间字段。每次设备操作都以 Android 当前系统权限检查结果为准。
- 重要设备操作和系统操作日志：发起者 / 操作类型、权限决定、结果、必要失败摘要及时间；内容最小化。
- 外部连接：服务类型、显示名称、非秘密地址、是否启用及创建 / 更新时间；真实凭据不进入普通 SQLite。
- 备份：`BackupPolicy` 频率 / 保留 / 目的地、`BackupJob` 任务状态与范围、`BackupRecord` 备份范围及关联 Files 的备份文件 ID。
- 前四组已确认数据是备份范围的 MVP 业务基础；Files 文件本体、`ModelConfig`、`AppSetting`、权限当前状态及外部连接非秘密配置的纳入是否属于 MVP 仍待确认。
- `AppSetting` 的主题、语言、通知等具体持久化字段目前不属于已确认的 MVP；可先由 App 默认值提供。

### 17.2 未来扩展方向

- 主页真实头像、壁纸、照片及图片 / 文件附件的本地和用户服务器存储、上传、选择、替换、备份与引用。
- App 的主题、字体、语言、通知、隐私、安全、数据存储和网络偏好持久化。
- ModelConfig 中已确认具体字段后的简单模型参数和回复生成策略。
- 外部连接状态、最近连接时间、连接配置版本、重连机制。
- 备份格式版本、加密备份研究、后台计划细节、旧备份自动清理。
- 能力授权的网站 / 应用 scope、后台自主浏览运行时段和最大时长。
- Android 权限状态快照缓存（若界面展示需求证明需要）。
- 设备能力列表扩展、逐次确认记录的细化及经用户确认的风险分级。
- 日志检索、受控导出、精细保留策略。

### 17.3 待确认事项

1. Files 的 MVP 边界和启动时机：消息图片 / 普通文件关联能力已属第二组 MVP，但真实文件持久化、导入资料和相册管理是否同时进入第一版尚需确认。
2. 各文件类型、MIME 识别、文件名字段、大小是否必填、唯一性 / 去重规则及校验和算法。
3. 本地存储技术、服务器文件协议、同步冲突、存储标识格式、连接失败时的离线行为。
4. 通用 FileReference 多态表与各业务模块显式 `file_id` 外键的最终取舍；避免与第二组 `MessageAttachment.file_id` 重复建模。
5. 文件进回收站后如何失效所有引用；恢复时是否自动恢复引用；永久删除时保留或删除 tombstone / 引用行；文件回收站保留期限及自动清理。
6. 主页照片墙和世界书 / 日记关联文件所需的类型化子表或外键字段，由第一、三组和 Files 一起定稿。
7. 模型 provider 注册方式、ModelConfig 是否一个角色只保留一个当前配置，以及 `external_service_connection_id` 对不同供应商 / 本地模型是否适用。
8. 聊天中切换模型后适用于当前角色全部分支、仅当前分支、仅后续请求还是其他范围；不增加第二组消息模型元数据来假设其历史语义。
9. 回复条数 / 字数等参数具体属于模型调用参数还是 AI-phone 生成策略；可调范围和默认值。实际回复速度不作为可保证值。
10. `AppSetting` 的具体 MVP 项目、值类型 / 版本、是否需要数据库单例策略；与 BackupPolicy 等专属设置的最终分工。
11. BackupPolicy 的频率枚举、执行窗口、失败重试和保留数量边界；本地 / 自有服务器的目的地绑定与断线处理。
12. 备份容器格式、模块依赖闭包、部分恢复支持矩阵、跨版本兼容、文件同步方式和完整性验证。
13. 恢复冲突的对象范围及用户选项；角色、联系人、角色主页、世界书、日记、聊天和互动数据的原子性、依赖顺序、失败回滚及重复恢复行为。
14. Files 文件本体是否纳入备份仍待用户确认；若确认纳入，再确定其备份位置、引用恢复和文件完整性规则。
15. `ModelConfig`、`AppSetting`、权限当前状态以及 `ExternalServiceConnection` 的非秘密配置是否纳入备份仍待确认；秘密凭据必须排除。备份加密当前不是 MVP 承诺。
16. 能力代码全集、默认关闭策略、风险等级及每项能力是否预先授权或每次确认；不得默认摄像头 / 麦克风已纳入 MVP。
17. Android 通知、共享屏幕、读取授权信息等能力对应的 Android OS 权限、特殊访问权和版本差异；系统状态是否持久化快照。
18. 角色删除时授权撤销的事务实现；角色恢复后是否恢复原设备授权（候选安全建议：保持撤销，需用户重新授权）。
19. 后台自主浏览的支持条件、用户可配置时间 / 时长、停止与撤销语义，以及 Android 后台任务和前台服务限制。
20. 共享屏幕是否只查看；任何屏幕点击 / 输入 / 操作能力都需另行确认授权和风险规则。
21. DeviceActionLog、SystemOperationLog 的权限可见性、失败详情脱敏、保留期限、系统清理机制及是否允许受控导出。
22. ExternalServiceConnection 的状态权威位置（手机 / FastAPI）、配置版本含义、认证与密钥绑定方式、重试退避及服务地址安全校验。
23. ModelConfig 和 ExternalServiceConnection 的最终部署归属：FastAPI 后端配置与本地 SQLite 如何同步非秘密配置，避免两份冲突真源。
24. 候选实体在正式 SQLite 中的外键、唯一约束、级联 / 软删除、事务及 Migration 兼容方式，需目标 Expo SQLite 环境验证。

## 18. 与前四组的冲突检查及整合事项

本设计未修改或覆盖前四组。跨组整合时需特别注意：

- 第一组头像、壁纸、照片在 MVP 仅展示内置 / Mock 图片；本组不能把未来 `file_id` 提前列为第一组 MVP 字段。
- 第二组 `MessageAttachment` 三类附件均为 MVP 消息关联；`link_url` 独立于 Files，`file_id` 仍是未来扩展候选。真实文件管理是否属于第一版实现范围需要产品确认，不属于已定的矛盾。
- 第三组日记和世界书正文继续由第三组管理，Files 只管理引用文件本体；本组不改变第三组日记、世界书实体。
- 第四组 Memory / SharedExperience 及其分支规则仍归第四组；本组只可关联文件和服务连接，不新增 Memory 实体。
- 第四组已经确认删除角色时 Memory 与 SharedExperience 进入可恢复回收站；本组补充角色设备授权立即撤销，不要求角色删除永久清理上述数据。
- 五组中的 SQLite ID 类型、时间精度、各组删除策略、回收站状态及备份覆盖范围最终须整合为单一 Schema，不在本文件提前声称已验证。

## 19. 文档与实现状态

本文是第五组系统管理与设备能力数据的设计建议。所有字段、枚举、约束、SQLite 关联、权限策略和后台执行方式均需经过全组模型整合与 Android / FastAPI 技术验证。MVP 标记不代表数据表、设备权限、备份功能、Files、模型配置或外部连接已经实现。

本次设计不选定模型服务商或 Ombre Brain，不确定未确认的风险等级、文件恢复引用规则、备份冲突策略或设备操作范围；不创建数据库、SQL、Migration、Repository、Service，不修改 App 代码和既有数据设计文档。
