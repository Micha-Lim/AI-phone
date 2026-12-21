# AI-phone 数据库建设进度清单

## 1. 盘点依据与统计口径

- 业务规则以 [DATA_MODEL.md](./DATA_MODEL.md) 第 1—9 节为准；表字段和阶段参考 [SQLITE_SCHEMA.md](./SQLITE_SCHEMA.md)。
- DDL 语句清单以 [SQL_DDL_VALIDATION.sql](./SQL_DDL_VALIDATION.sql) 的实际 `CREATE TABLE` 为准，并与 [SQL_DDL_DESIGN.md](./SQL_DDL_DESIGN.md) 和实际 Migration [001_initial_schema.ts](../mobile/src/database/migrations/001_initial_schema.ts) 对照。
- “DDL 内存建库验证”指 `scripts/validate_sqlite_constraints.py` 使用 Python `sqlite3`、`:memory:` 数据库实际执行验证 DDL；不是 Android/Expo SQLite 测试。
- “Android 真机验证”按已有 Android Expo Go 实测报告记录。未逐表查询 Android 数据库目录的项目，不据此声称逐表真机验收。
- 初始化模块在新库 Migration 中创建表，并验证表总数和显式索引总数；这不是对每张表全部约束的逐项验证。

## 2. 总体统计

| 项目 | 当前状态 |
|---|---:|
| SQLite Schema / MVP 设计表数 | 29 |
| Migration 中的表数 | 29 |
| 验证 DDL 中的表数 | 29 |
| Schema、验证 DDL 与 Migration 表名一致 | 是，缺失 0、多余 0、名称不一致 0 |
| Migration 与验证 DDL 的 `CREATE TABLE` / `CREATE INDEX` 语句顺序及内容 | 52 条语句规范化后完全一致（29 表、23 索引） |
| Python SQLite DDL 建库检查 | 29 表、23 显式索引成功创建；`foreign_keys=1` |
| Python SQLite 约束验证结果 | PASS 38 / FAIL 0 / SKIP 3 |
| Android Expo Go 角色初始化验收 | 九表初始化、数据回读、约束 / 外键检查及测试记录清理均 PASS（用户报告）；不代表其余 20 张表已逐表验收 |
| 已实现完整 Repository 的表数 | 2（`user_profiles`、`model_configs`） |
| 尚无完整 CRUD Repository 的表数 | 27 |
| 已有最小接口、非完整 CRUD Repository 的表 | `contacts` |
| 另有角色初始化专用写入支持的表数 | 8（不计为完整 Repository） |

### 模块表数

| 业务模块 | 表数 |
|---|---:|
| 基础身份 | 5 |
| 聊天 | 4 |
| 角色内容 | 5 |
| 互动与记忆 | 5 |
| 系统、文件与备份 | 10 |
| **合计** | **29** |

`SQL_DDL_DESIGN.md` 的真实 DDL 代码块和第 3 节表清单均为 29 张表。文档说明文字中另有一次提到 `CREATE TABLE IF NOT EXISTS`；若不区分 SQL 代码与普通说明而直接全文正则提取，会产生一个伪“表名 IF”，不是额外建表语句或设计差异。

## 3. 按模块的表清单

状态说明：

- **Migration**：表示已包含在实际初始 Migration 中。
- **Python DDL**：表示本次运行验证脚本时，这张表随完整 DDL 成功创建。仅标为“约束测试”时，脚本另有针对该表约束的用例。
- **Android**：记录逐表真机状态；整体真机报告另见第 4 节。
- **Repository / 业务测试**：只按已有实现和测试证据填写。Schema 建表或通用 DDL 约束用例不代表 Repository 完成。

### 3.1 基础身份（5 张）

| 表名 | Migration | Python DDL | Android 逐表 | Repository | 业务 / Repository 测试 | 备注 |
|---|---|---|---|---|---|---|
| `user_profiles` | 是 | 建表及约束测试 PASS | 未逐表验收 | 已实现 | Node 内存 SQLite 回归 PASS；Android Expo Go CRUD / 单例保护由用户报告通过 | 首次启动昵称填写流程已接入 Gate；没有 Migration 自动插入资料。 |
| `contacts` | 是 | 建表及外键、延迟外键、UNIQUE 测试 PASS | 角色初始化 Expo Go 验收 PASS | 已实现审核范围内最小 Repository API；非完整 CRUD | ContactRepository Node 内存 SQLite 测试 PASS；角色初始化 Node 与 Android Expo Go 验收 PASS | 仅查询和更新备注；创建仍由角色初始化专用写入组件负责。 |
| `characters` | 是 | 建表 PASS；参与外键测试 | 角色初始化 Expo Go 验收 PASS | 已实现审核范围内最小 Repository API；非完整 CRUD | CharacterRepository Node 内存 SQLite 测试 PASS；角色初始化 Node 与 Android Expo Go 验收 PASS | 提供查询、软删除和恢复；角色创建仍由角色初始化专用组件负责。 |
| `character_profiles` | 是 | 建表及 `character_id` UNIQUE 测试 PASS | 角色初始化 Expo Go 验收 PASS | 初始化写入（非完整 CRUD） | Node SQLite Service 初始化与资料归属检查 PASS；Android Expo Go 九表及关系验收 PASS（用户报告） | — |
| `character_profile_histories` | 是 | 建表及组合 UNIQUE 测试 PASS | 角色初始化 Expo Go 验收 PASS | 初始化写入（非完整 CRUD） | Node SQLite Service 初始 v1 快照检查 PASS；Android Expo Go 快照验收 PASS（用户报告） | — |

### 3.2 聊天（4 张）

| 表名 | Migration | Python DDL | Android 逐表 | Repository | 业务 / Repository 测试 | 备注 |
|---|---|---|---|---|---|---|
| `conversations` | 是 | 建表及 `character_id` UNIQUE 测试 PASS | 角色初始化 Expo Go 验收 PASS | 初始化写入（非完整 CRUD） | Node SQLite Service 初始化与归属检查 PASS；Android Expo Go 关联验收 PASS（用户报告） | — |
| `branches` | 是 | 建表及父分支、复合外键、fork 引用、CHECK、部分唯一索引测试 PASS | 角色初始化 Expo Go 验收 PASS | 根分支初始化写入（非完整 CRUD） | Node SQLite 根分支与外键检查 PASS；Android Expo Go 唯一根分支及 NULL 锚点验收 PASS（用户报告） | 同一会话归属测试不覆盖可见祖先路径、无环等业务校验。 |
| `messages` | 是 | 建表及 sender/status CHECK、分支序号 UNIQUE 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `message_attachments` | 是 | 建表及 payload CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | 图片、文件、链接载荷组合由当前 DDL CHECK 测试。 |

### 3.3 角色内容（5 张）

| 表名 | Migration | Python DDL | Android 逐表 | Repository | 业务 / Repository 测试 | 备注 |
|---|---|---|---|---|---|---|
| `worldbooks` | 是 | 建表 PASS | 角色初始化 Expo Go 验收 PASS | 初始化写入（非完整 CRUD） | Node SQLite Service 初始化与归属检查 PASS；Android Expo Go 归属验收 PASS（用户报告） | — |
| `worldbook_entries` | 是 | 建表及启用状态 CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | 删除 / 恢复业务流程尚未实现。 |
| `character_diaries` | 是 | 建表 PASS | 角色初始化 Expo Go 验收 PASS | 初始化写入（非完整 CRUD） | Node SQLite Service 初始化与归属检查 PASS；Android Expo Go 归属验收 PASS（用户报告） | — |
| `diary_entries` | 是 | 建表 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `diary_notes` | 是 | 建表及 `author_type` CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | 用户 / 角色作者身份的跨记录校验尚未实现。 |

### 3.4 互动与记忆（5 张）

| 表名 | Migration | Python DDL | Android 逐表 | Repository | 业务 / Repository 测试 | 备注 |
|---|---|---|---|---|---|---|
| `memories` | 是 | 建表 PASS；跨实体角色 / 分支一致性列为 SKIP | 未逐表验收 | 未实现 | 未实现 | `importance` 仍 Pending，不在 DDL。 |
| `shared_experiences` | 是 | 建表 PASS；跨实体角色 / 分支一致性列为 SKIP | 未逐表验收 | 未实现 | 未实现 | `started_at`、`ended_at` 未加入。 |
| `shared_experience_messages` | 是 | 建表及关联 UNIQUE 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `memory_messages` | 是 | 建表及关联 UNIQUE 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `memory_shared_experiences` | 是 | 建表及关联 UNIQUE 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |

### 3.5 系统、文件与备份（10 张）

| 表名 | Migration | Python DDL | Android 逐表 | Repository | 业务 / Repository 测试 | 备注 |
|---|---|---|---|---|---|---|
| `files` | 是 | 建表及主键 UNIQUE 测试 PASS；附件、备份引用在关联用例中使用 | 未逐表验收 | 未实现 | 未实现 | File 生命周期状态字段仍 Pending；验证脚本不包含文件永久删除业务流程。 |
| `model_configs` | 是 | 建表及 `character_id` UNIQUE 测试 PASS | 角色初始化 Expo Go 验收 PASS | 已实现 | Node 内存 SQLite Repository 回归 PASS；Android Expo Go 角色归属及模型偏好不变验收 PASS（用户报告） | 只存非秘密角色当前模型配置；不验证模型可用性。 |
| `backup_policies` | 是 | 建表 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `backup_jobs` | 是 | 建表及 BackupJob / BackupRecord 延迟循环引用测试 PASS | 未逐表验收 | 未实现 | 未实现 | `selected_modules_json TEXT NOT NULL`。 |
| `backup_records` | 是 | 建表及循环引用、唯一约束、`backup_type` CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `app_capability_settings` | 是 | 建表及 UNIQUE、启用状态 CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `character_capability_grants` | 是 | 建表及组合 UNIQUE、启用状态 CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `device_action_logs` | 是 | 建表 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `system_operation_logs` | 是 | 建表 PASS | 未逐表验收 | 未实现 | 未实现 | — |
| `external_service_connections` | 是 | 建表及启用状态 CHECK 测试 PASS | 未逐表验收 | 未实现 | 未实现 | — |

## 4. 当前数据库建设成果与验证层级

### 4.1 设计和结构一致性

- `SQLITE_SCHEMA.md` 有 29 个 MVP 表定义；`SQL_DDL_DESIGN.md` 的 SQL 建表语句、`SQL_DDL_VALIDATION.sql` 和初始 Migration 均有 29 张表。
- 逐表名比较未发现缺失、多余或命名不一致。
- Migration 中的 29 条建表和 23 条显式索引语句，按顺序与验证 DDL 的对应 SQL 规范化后完全一致。
- Migration 保留了 DDL 的延迟外键定义、Branch 复合 / 前向外键、BackupJob / BackupRecord 相互引用和根分支部分唯一索引。
- 权威业务模型第 4 节列出的 34 个实体包含非 MVP / 待验证候选。`app_settings`、`android_permission_states`、`memory_revisions`、`memory_sync_tasks`、`diary_entry_shared_experiences` 不在当前 29 张 MVP 表中；Schema 明确将其排除，不属于遗漏。

### 4.2 DDL 与约束测试

本次实际运行 `python scripts/validate_sqlite_constraints.py`：

- PASS 38、FAIL 0、SKIP 3。
- 完整验证 DDL 在 Python `sqlite3` 内存库成功执行，得到 29 张表、23 个显式索引，且 `PRAGMA foreign_keys = 1`。
- 通过用例覆盖外键与延迟外键、Branch 同 / 跨会话父分支、fork 锚点、根分支唯一、BackupJob / BackupRecord 循环引用、实际 DDL 中的 UNIQUE / CHECK 和事务回滚。
- 三项 SKIP 是脚本明确说明无法由当前 DDL 单独验证的内容：`UNIQUE(id, conversation_id)` 被主键重复约束遮蔽；跨表角色 / 分支业务一致性由 Repository / Service 负责；UUID v4 与 UTC 时间格式没有 DDL CHECK。
- 该脚本执行的是验证 DDL，不是把 Expo Migration 本身交给 Python 执行。

### 4.3 Migration 与 Android / Expo SQLite

- Migration 已包含全部 29 张表和 23 个显式索引。当前初始化代码检查新建库的表数 / 索引数，再设置 `user_version`；正常打开版本 1 数据库不会重复 Migration。
- 曾对初始化逻辑和 Migration SQL 做 Node 内存 SQLite 验证，涵盖首次建库、版本 1 重开跳过、未来版本拒绝和故障回滚。此项不是 Android 设备测试。
- 用户已报告 Android 真机 SQLite 基础测试通过：SQLite 编译选项、事务回滚、UNIQUE / CHECK、部分唯一索引、延迟外键、复杂外键关系。
- 用户已报告 Expo Go 真机上 `UserProfileRepository` 查询、创建、更新和重复创建保护通过。
- 用户报告 CharacterInitializationService 第三阶段 Android Expo Go 验收全部 PASS：使用 SQLiteProvider 提供的连接完成九表初始化并逐表回读；验证 Character / Contact、Profile / History v1、Conversation、唯一根 Branch、Worldbook、Diary、ModelConfig 归属；验证相关唯一约束、外键检查无违规、默认模型偏好未改变，且仅清理本次测试数据。该结论仅覆盖本次角色初始化所涉及的九表及测试项，不扩展为全部 29 张表均已逐表验收。

### 4.4 Repository 与业务功能

- 完整 Repository 覆盖 `user_profiles` 和 `model_configs`；[UserProfileRepository](../mobile/src/repositories/user-profile.repository.ts) 具有查询、显式创建、更新和单例冲突处理；[ModelConfigRepository](../mobile/src/repositories/model-config.repository.ts) 支持按角色查询、创建和更新当前非秘密模型配置。
- [ContactRepository](../mobile/src/repositories/contact.repository.ts) 已实现经审核的最小接口：按 ID / Character 查询及更新或清除备注。它不是完整 CRUD Repository，不提供创建、删除或列表；Contact 创建仍由角色初始化专用组件负责。
- [CharacterRepository](../mobile/src/repositories/character.repository.ts) 已实现经审核的最小接口：按 ID 查询、查询活动 / 已删除角色、软删除和恢复。它不是完整 CRUD Repository，不提供创建或名称更新；角色创建仍由角色初始化专用组件负责。软删除 / 恢复只更新 `characters.deleted_at`，不改动子表或设备权限。
- 自动化回归脚本 [test-user-profile-repository.cjs](../mobile/scripts/test-user-profile-repository.cjs) 使用 Node 内存 SQLite；本次运行通过。它不是 Android 测试，也不代表其余 27 张表已有完整 CRUD Repository。
- 自动化回归脚本 [test-model-config-repository.cjs](../mobile/scripts/test-model-config-repository.cjs) 使用 Node 内存 SQLite；覆盖查询、创建、更新、唯一冲突、缺失配置、外键失败和数据库异常。该测试不是 Android 真机验证。
- 自动化测试 [test-contact-repository.cjs](../mobile/scripts/test-contact-repository.cjs) 使用独立 Node 内存 SQLite，覆盖按 ID / Character 查询、备注更新 / 清除、验证 / NotFound / 数据库错误，以及主键、`character_id` 唯一约束和延迟外键提交回滚；不是 Android 真机验收。
- 自动化测试 [test-character-repository.cjs](../mobile/scripts/test-character-repository.cjs) 使用独立 Node 内存 SQLite 和项目验证 DDL，覆盖 ID 查询、活动 / 已删除筛选、软删除 / 恢复读回、子表数据及独立删除标记保留、NotFound、输入校验和数据库查询 / 写入异常；不是 Android 真机验收。
- [CharacterInitializationRepository](../mobile/src/repositories/character-initialization.repository.ts) 仅提供角色初始化所需的八张表写入和提交前完整性核验，不是这些表的完整 CRUD Repository。
- [CharacterInitializationService](../mobile/src/services/character-initialization.service.ts) 已完成九张表的事务初始化；[CharacterInitializationRepository](../mobile/src/repositories/character-initialization.repository.ts) 是初始化专用写入及完整性核验组件，不代表九张表都实现了完整 CRUD Repository。
- [test-character-initialization-service.cjs](../mobile/scripts/test-character-initialization-service.cjs) 的 Node 内存 SQLite 自动化测试通过，覆盖九表逐表回读、关联和 v1 快照、唯一约束、九个写入阶段故障注入并逐表确认完整回滚、最终完整性检查失败回滚、八张关联表的延迟外键提交失败回滚，以及模型 / 偏好失败时零写入。Node 测试不是 Android 验收。
- 用户报告 [dev-character-initialization-test.tsx](../mobile/src/app/dev-character-initialization-test.tsx) 对应的 Expo Go 真机验收全部 PASS：SQLiteProvider 连接、九表数据及归属、约束、外键检查、全局默认模型偏好未变化和本轮测试数据清理。
- 自动化测试和真机验收中的 ModelValidator 均为测试替身；未调用或验证真实模型 API，也未证明真实模型可用。角色创建 UI 尚未接入。
- 其余未列出的表仍无对应的 Repository 写入支持；已有的角色初始化写入方法不代表完整 Repository 或业务模块完成。

### 4.5 App 默认模型偏好

- 已实现本地默认模型偏好模块 [default-model-preference.ts](../mobile/src/preferences/default-model-preference.ts)，使用 AsyncStorage 保存非敏感 `provider_code` 与 `model_id`；它是本地偏好，不是 SQLite 表，不新增 Migration，也不改变 29 张表。
- 独立回归脚本 [test-default-model-preference.cjs](../mobile/scripts/test-default-model-preference.cjs) 使用隔离的内存 Mock Storage，不读取或修改真实用户偏好。
- 此模块仅存取非敏感偏好，不判断模型是否有效，不保存 API Key、Token 等秘密。CharacterInitializationService 在未提供临时选择时读取该偏好；临时选择不写回全局偏好。
- `ModelConfigRepository` 已实现；CharacterInitializationService 的九表流程已有 Node SQLite 自动化验证及用户报告的 Android Expo Go 真机验收，但没有角色创建 UI 接入。验收中的 ModelValidator 是测试替身，不代表真实模型 API 已验证。

## 5. 已知差异、遗漏与待确认事项

1. **未发现当前 MVP 表清单的结构差异。**Schema、设计 SQL、验证 DDL 和 Migration 的表名一致。
2. **SQLite 约束测试不等于业务规则已全部实现。**角色九表初始化的归属与根分支完整性已由 Service 在事务内核验，并通过 Node SQLite 自动化及用户报告的 Android Expo Go 验收；三个 SKIP 项及分支可见祖先历史、无环等其它跨表业务规则仍需应用层验证。
3. **Android 验收范围有限。**九表角色初始化相关数据、关系及约束已报告通过真机验收；这不代表其余 20 张表或全部 SQLite 功能均逐项通过。
4. **Schema 仍有 Pending 设计。**例如 `Memory.importance`、File 生命周期状态字段和 `SharedExperience.started_at` / `ended_at` 不在当前 DDL；不得在实现进度中当作已实现字段。
5. **业务模块分类依据**为 `SQLITE_SCHEMA.md` 的五个分组小节；Files、模型、备份、权限和日志归入系统模块。未发现归属不明确的 MVP 表。

## 6. 模块完成情况

| 模块 | 表数 | Migration | Repository | Repository / 业务自动化测试 | 当前状态 |
|---|---:|---|---|---|---|
| 基础身份 | 5 | 5/5 | 1/5 完整 Repository；ContactRepository 为审核范围内最小 API；4 张有初始化写入 | UserProfile / Contact 回归及角色初始化 Node SQLite 测试通过；九表相关 Android Expo Go 验收 PASS | 部分开始 |
| 聊天 | 4 | 4/4 | 0/4 完整 Repository；`branches` 有根分支初始化写入 | 角色初始化 Node SQLite 测试及九表相关 Android Expo Go 验收 PASS | 初始化流程部分开始 |
| 角色内容 | 5 | 5/5 | 0/5 完整 Repository；`worldbooks`、`character_diaries` 有初始化写入 | 角色初始化 Node SQLite 测试及九表相关 Android Expo Go 验收 PASS | 初始化流程部分开始 |
| 互动与记忆 | 5 | 5/5 | 0/5 | 未实现 | Schema / Migration 已完成 |
| 系统、文件与备份 | 10 | 10/10 | 1/10 完整 Repository | ModelConfig Repository 回归通过；其余未实现 | 部分开始 |

“Schema / Migration 已完成”只描述结构，不代表模块 Repository、Service 或业务功能完成。

## 7. 后续维护规则

后续每次新增、修改或删除数据库表，以及每次完成 Repository 模块时，必须同步更新本清单：

1. 以提交中的实际 Schema、DDL、Migration、Repository 和测试代码为准；先做差异核对，再编辑对应条目。
2. 只更新本次确实完成的表、模块、Repository 和测试状态；未执行测试不得标 PASS。
3. 表已进入 Migration 只代表有结构，不代表 Repository 或业务完成。
4. 明确区分 Python / Node 内存 SQLite、Expo SQLite 自动化验证和 Android 真机验证；不要互相替代。
5. 保留 SKIP、Pending 和未解决问题，直到有对应代码、决策或测试证据。
6. 如果权威业务文档、Schema、DDL、Migration 或实际行为冲突，先报告并等待决策；不在本清单维护时自行修改权威设计。
