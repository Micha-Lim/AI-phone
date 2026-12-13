#!/usr/bin/env python3
"""Validate the constraints in docs/SQL_DDL_VALIDATION.sql using SQLite memory DBs."""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path
from typing import Callable


ROOT = Path(__file__).resolve().parents[1]
DDL_PATH = ROOT / "docs" / "SQL_DDL_VALIDATION.sql"

EXPECTED_TABLES = {
    "user_profiles",
    "characters",
    "external_service_connections",
    "files",
    "contacts",
    "character_profiles",
    "character_profile_histories",
    "conversations",
    "branches",
    "messages",
    "message_attachments",
    "worldbooks",
    "worldbook_entries",
    "character_diaries",
    "diary_entries",
    "diary_notes",
    "memories",
    "shared_experiences",
    "shared_experience_messages",
    "memory_messages",
    "memory_shared_experiences",
    "model_configs",
    "backup_policies",
    "backup_jobs",
    "backup_records",
    "app_capability_settings",
    "character_capability_grants",
    "device_action_logs",
    "system_operation_logs",
}

EXPECTED_INDEXES = {
    "ux_branches_one_root_per_conversation",
    "idx_branches_conversation_id",
    "idx_branches_parent_branch_id_conversation_id",
    "idx_branches_fork_message_id",
    "idx_message_attachments_message_id",
    "idx_message_attachments_file_id",
    "idx_worldbook_entries_worldbook_deleted_enabled",
    "idx_diary_entries_diary_id_created_at",
    "idx_diary_entries_branch_id",
    "idx_diary_notes_diary_entry_id",
    "idx_memories_character_branch_deleted",
    "idx_shared_experiences_character_branch_deleted",
    "idx_shared_experience_messages_message_id",
    "idx_memory_messages_message_id",
    "idx_memory_shared_experiences_shared_experience_id",
    "idx_backup_policies_external_service_connection_id",
    "idx_backup_jobs_source_backup_record_id",
    "idx_backup_jobs_status_created_at",
    "idx_backup_records_file_id",
    "idx_character_capability_grants_character_id",
    "idx_device_action_logs_character_created_at",
    "idx_system_operation_logs_created_at",
    "idx_external_service_connections_type_enabled",
}

TIMESTAMP = "2026-01-02T03:04:05Z"
TestFunction = Callable[[sqlite3.Connection], tuple[str, str]]


def connect_with_schema(ddl: str) -> sqlite3.Connection:
    connection = sqlite3.connect(":memory:", isolation_level=None)
    connection.execute("PRAGMA foreign_keys = ON")
    connection.executescript(ddl)
    return connection


def insert_character(
    connection: sqlite3.Connection, character_id: str, conversation_id: str | None = None
) -> None:
    connection.execute(
        "INSERT INTO characters (id, name) VALUES (?, ?)",
        (character_id, character_id),
    )
    if conversation_id is not None:
        connection.execute(
            "INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?)",
            (conversation_id, character_id, TIMESTAMP),
        )


def insert_root_branch(
    connection: sqlite3.Connection, branch_id: str, conversation_id: str
) -> None:
    connection.execute(
        """INSERT INTO branches
           (id, conversation_id, parent_branch_id, fork_message_id, created_at)
           VALUES (?, ?, NULL, NULL, ?)""",
        (branch_id, conversation_id, TIMESTAMP),
    )


def insert_message(
    connection: sqlite3.Connection,
    message_id: str,
    branch_id: str,
    sequence_number: int = 1,
) -> None:
    connection.execute(
        """INSERT INTO messages
           (id, branch_id, sequence_number, sender_type, body_text, status,
            created_at, updated_at)
           VALUES (?, ?, ?, 'user', 'text', 'sent', ?, ?)""",
        (message_id, branch_id, sequence_number, TIMESTAMP, TIMESTAMP),
    )


def insert_file(connection: sqlite3.Connection, file_id: str) -> None:
    connection.execute(
        """INSERT INTO files
           (id, display_name, file_category, storage_type, created_at, updated_at)
           VALUES (?, 'test-file', 'file', 'device_local', ?, ?)""",
        (file_id, TIMESTAMP, TIMESTAMP),
    )


def seed_chat(
    connection: sqlite3.Connection, suffix: str = "1"
) -> tuple[str, str, str]:
    character_id = f"character-{suffix}"
    conversation_id = f"conversation-{suffix}"
    branch_id = f"root-{suffix}"
    insert_character(connection, character_id, conversation_id)
    insert_root_branch(connection, branch_id, conversation_id)
    return character_id, conversation_id, branch_id


def expected_success(
    connection: sqlite3.Connection, action: Callable[[sqlite3.Connection], None]
) -> tuple[str, str]:
    connection.execute("BEGIN")
    try:
        action(connection)
        connection.commit()
        return "PASS", "操作成功并提交。"
    except Exception as error:
        if connection.in_transaction:
            connection.rollback()
        if isinstance(error, sqlite3.Error):
            return "FAIL", f"预期成功，但 SQLite 报错：{error}"
        return "FAIL", f"预期成功，但发生异常：{type(error).__name__}: {error}"


def expected_integrity_error(
    connection: sqlite3.Connection,
    action: Callable[[sqlite3.Connection], None],
    verify_after_rollback: Callable[[sqlite3.Connection], bool] | None = None,
) -> tuple[str, str]:
    connection.execute("BEGIN")
    try:
        action(connection)
        connection.commit()
    except sqlite3.IntegrityError as error:
        if connection.in_transaction:
            connection.rollback()
        if verify_after_rollback is not None and not verify_after_rollback(connection):
            return "FAIL", f"捕获到预期约束错误（{error}），但回滚后的数据状态不符合预期。"
        return "PASS", f"按预期拒绝并回滚：{error}"
    except Exception as error:
        if connection.in_transaction:
            connection.rollback()
        return "FAIL", f"预期 IntegrityError，但得到 {type(error).__name__}: {error}"
    return "FAIL", "预期 IntegrityError，但操作及提交均成功。"


def row_count(connection: sqlite3.Connection, table: str) -> int:
    return int(connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])


def schema_setup_test(ddl: str) -> tuple[str, str]:
    connection: sqlite3.Connection | None = None
    try:
        connection = connect_with_schema(ddl)
        tables = {
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_schema WHERE type = 'table' "
                "AND name NOT LIKE 'sqlite_%'"
            )
        }
        indexes = {
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_schema WHERE type = 'index' AND sql IS NOT NULL"
            )
        }
        foreign_keys = connection.execute("PRAGMA foreign_keys").fetchone()[0]
        if tables != EXPECTED_TABLES:
            return "FAIL", (
                f"表集合不匹配；缺少 {sorted(EXPECTED_TABLES - tables)}，"
                f"多出 {sorted(tables - EXPECTED_TABLES)}。"
            )
        if indexes != EXPECTED_INDEXES:
            return "FAIL", (
                f"索引集合不匹配；缺少 {sorted(EXPECTED_INDEXES - indexes)}，"
                f"多出 {sorted(indexes - EXPECTED_INDEXES)}。"
            )
        if foreign_keys != 1:
            return "FAIL", f"PRAGMA foreign_keys 实际值为 {foreign_keys}，预期为 1。"
        return "PASS", "DDL 成功执行；29 张表、23 个显式索引均存在，foreign_keys=1。"
    except sqlite3.Error as error:
        return "FAIL", f"DDL 执行或结构检查失败：{error}"
    finally:
        if connection is not None:
            connection.close()


def make_tests() -> list[tuple[str, str, str, TestFunction]]:
    tests: list[tuple[str, str, str, TestFunction]] = []

    def add(
        name: str,
        purpose: str,
        expected: str,
        function: TestFunction,
    ) -> None:
        tests.append((name, purpose, expected, function))

    def fk_valid(connection: sqlite3.Connection) -> tuple[str, str]:
        character_id = "character-fk"

        def action(db: sqlite3.Connection) -> None:
            insert_character(db, character_id)
            db.execute(
                "INSERT INTO contacts (id, character_id) VALUES ('contact-fk', ?)",
                (character_id,),
            )

        return expected_success(connection, action)

    add(
        "外键：合法引用",
        "Contact 引用已存在的 Character。",
        "事务提交成功。",
        fk_valid,
    )

    def fk_missing(connection: sqlite3.Connection) -> tuple[str, str]:
        return expected_integrity_error(
            connection,
            lambda db: db.execute(
                "INSERT INTO contacts (id, character_id) "
                "VALUES ('contact-missing', 'no-such-character')"
            ),
        )

    add(
        "外键：不存在的父记录",
        "尝试让 Contact 引用不存在的 Character。",
        "事务提交时触发外键 IntegrityError。",
        fk_missing,
    )

    def deferred_completed(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            db.execute(
                "INSERT INTO contacts (id, character_id) "
                "VALUES ('contact-deferred', 'character-deferred')"
            )
            insert_character(db, "character-deferred")

        return expected_success(connection, action)

    add(
        "延迟外键：事务内补齐引用",
        "先插入暂时无父记录的 Contact，再在同一事务插入 Character。",
        "先允许暂时不完整关系，补齐后提交成功。",
        deferred_completed,
    )

    def deferred_missing(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            db.execute(
                "INSERT INTO contacts (id, character_id) "
                "VALUES ('contact-unresolved', 'character-absent')"
            )

        return expected_integrity_error(
            connection,
            action,
            lambda db: row_count(db, "contacts") == 0,
        )

    add(
        "延迟外键：提交时仍未补齐",
        "事务中留下引用缺失的 Contact，并验证失败时插入行被回滚。",
        "提交触发 IntegrityError，contacts 中不留下该行。",
        deferred_missing,
    )

    def valid_branch_parent(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            _, conversation_id, root_id = seed_chat(db, "parent")
            insert_message(db, "fork-message-parent", root_id)
            db.execute(
                """INSERT INTO branches
                   (id, conversation_id, parent_branch_id, fork_message_id, created_at)
                   VALUES ('child-parent', ?, ?, 'fork-message-parent', ?)""",
                (conversation_id, root_id, TIMESTAMP),
            )

        return expected_success(connection, action)

    add(
        "Branch：同会话父分支",
        "验证子分支引用同一 Conversation 下的父分支及有效 fork 消息。",
        "事务提交成功。",
        valid_branch_parent,
    )

    def invalid_branch_parent(connection: sqlite3.Connection) -> tuple[str, str]:
        def setup(db: sqlite3.Connection) -> tuple[str, str]:
            _, conversation_one, root_one = seed_chat(db, "cross-one")
            insert_message(db, "fork-message-cross", root_one)
            _, conversation_two, _ = seed_chat(db, "cross-two")
            return conversation_one, conversation_two

        conversation_one, conversation_two = setup(connection)
        return expected_integrity_error(
            connection,
            lambda db: db.execute(
                """INSERT INTO branches
                   (id, conversation_id, parent_branch_id, fork_message_id, created_at)
                   VALUES ('child-cross', ?, 'root-cross-one',
                           'fork-message-cross', ?)""",
                (conversation_two, TIMESTAMP),
            ),
        )

    add(
        "Branch：跨会话父分支",
        "尝试让一个 Conversation 的子分支指向另一 Conversation 的父分支。",
        "复合外键在提交时拒绝该关系。",
        invalid_branch_parent,
    )

    def duplicate_root(connection: sqlite3.Connection) -> tuple[str, str]:
        _, conversation_id, _ = seed_chat(connection, "root-unique")
        return expected_integrity_error(
            connection,
            lambda db: insert_root_branch(db, "second-root", conversation_id),
        )

    add(
        "Branch：根分支部分唯一索引",
        "在同一 Conversation 中再插入一条 parent/fork 均为 NULL 的根分支。",
        "部分唯一索引拒绝第二条根分支。",
        duplicate_root,
    )

    def valid_fork_message(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            _, conversation_id, root_id = seed_chat(db, "fork-valid")
            insert_message(db, "fork-message-valid", root_id)
            db.execute(
                """INSERT INTO branches
                   (id, conversation_id, parent_branch_id, fork_message_id, created_at)
                   VALUES ('fork-child-valid', ?, ?, 'fork-message-valid', ?)""",
                (conversation_id, root_id, TIMESTAMP),
            )

        return expected_success(connection, action)

    add(
        "fork_message_id：合法引用",
        "子 Branch 的 fork_message_id 指向已存在的 Message。",
        "事务提交成功。",
        valid_fork_message,
    )

    def invalid_fork_message(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            _, conversation_id, root_id = seed_chat(db, "fork-invalid")
            db.execute(
                """INSERT INTO branches
                   (id, conversation_id, parent_branch_id, fork_message_id, created_at)
                   VALUES ('fork-child-invalid', ?, ?, 'missing-message', ?)""",
                (conversation_id, root_id, TIMESTAMP),
            )

        return expected_integrity_error(connection, action)

    add(
        "fork_message_id：不存在的 Message",
        "子 Branch 引用不存在的分叉锚点。",
        "延迟外键在提交时拒绝。",
        invalid_fork_message,
    )

    def valid_backup_cycle(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            db.execute(
                """INSERT INTO files
                   (id, display_name, file_category, storage_type, created_at, updated_at)
                   VALUES ('backup-file-cycle', 'backup', 'backup', 'device_local', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            )
            db.execute(
                """INSERT INTO backup_jobs
                   (id, operation_type, trigger_type, status, source_backup_record_id,
                    selected_modules_json, created_at)
                   VALUES ('restore-job-cycle', 'restore', 'user', 'queued',
                           'backup-record-cycle', '[]', ?)""",
                (TIMESTAMP,),
            )
            db.execute(
                """INSERT INTO backup_records
                   (id, backup_job_id, file_id, backup_type, included_modules_json, created_at)
                   VALUES ('backup-record-cycle', 'backup-job-cycle', 'backup-file-cycle',
                           'full', '[]', ?)""",
                (TIMESTAMP,),
            )
            db.execute(
                """INSERT INTO backup_jobs
                   (id, operation_type, trigger_type, status, source_backup_record_id,
                    selected_modules_json, created_at)
                   VALUES ('backup-job-cycle', 'backup', 'user', 'succeeded',
                           NULL, '[]', ?)""",
                (TIMESTAMP,),
            )

        return expected_success(connection, action)

    add(
        "BackupJob / BackupRecord：有效相互引用",
        "备份任务生成记录，另一恢复任务引用该既有记录。",
        "延迟外键允许事务内按依赖顺序写入并提交。",
        valid_backup_cycle,
    )

    def invalid_backup_cycle(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            db.execute(
                """INSERT INTO backup_jobs
                   (id, operation_type, trigger_type, status, source_backup_record_id,
                    selected_modules_json, created_at)
                   VALUES ('orphan-restore-job', 'restore', 'user', 'queued',
                           'absent-backup-record', '[]', ?)""",
                (TIMESTAMP,),
            )

        return expected_integrity_error(connection, action)

    add(
        "BackupJob / BackupRecord：未解析来源",
        "恢复任务引用不存在的 BackupRecord。",
        "事务提交时触发外键错误。",
        invalid_backup_cycle,
    )

    def unique_test(
        setup: Callable[[sqlite3.Connection], None],
        duplicate: Callable[[sqlite3.Connection], None],
    ) -> TestFunction:
        def test(connection: sqlite3.Connection) -> tuple[str, str]:
            setup(connection)
            return expected_integrity_error(connection, duplicate)

        return test

    add(
        "UNIQUE：PRIMARY KEY",
        "验证表主键拒绝重复 id。",
        "相同主键 id 的第二行被拒绝。",
        unique_test(
            lambda db: db.execute(
                """INSERT INTO files
                   (id, display_name, file_category, storage_type, created_at, updated_at)
                   VALUES ('primary-key-duplicate', 'a', 'file', 'device_local', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
            lambda db: db.execute(
                """INSERT INTO files
                   (id, display_name, file_category, storage_type, created_at, updated_at)
                   VALUES ('primary-key-duplicate', 'b', 'file', 'device_local', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
        ),
    )

    def setup_user_profile(db: sqlite3.Connection) -> None:
        db.execute(
            "INSERT INTO user_profiles (id, singleton_key, nickname) VALUES ('up1', 1, 'a')"
        )

    add(
        "UNIQUE：UserProfile 单例键",
        "验证 singleton_key 的 UNIQUE 约束。",
        "第二条 singleton_key=1 被拒绝。",
        unique_test(
            setup_user_profile,
            lambda db: db.execute(
                "INSERT INTO user_profiles (id, singleton_key, nickname) "
                "VALUES ('up2', 1, 'b')"
            ),
        ),
    )

    def setup_contacts(db: sqlite3.Connection) -> None:
        insert_character(db, "unique-contact-character")
        db.execute(
            "INSERT INTO contacts (id, character_id) VALUES ('contact-unique-1', ?)",
            ("unique-contact-character",),
        )

    add(
        "UNIQUE：contacts.character_id",
        "验证一个 Character 至多关联一个 Contact 的 DDL UNIQUE 行为。",
        "重复 character_id 被拒绝。",
        unique_test(
            setup_contacts,
            lambda db: db.execute(
                "INSERT INTO contacts (id, character_id) "
                "VALUES ('contact-unique-2', 'unique-contact-character')"
            ),
        ),
    )

    def setup_profiles(db: sqlite3.Connection) -> None:
        insert_character(db, "unique-profile-character")
        db.execute(
            "INSERT INTO character_profiles (id, character_id, nickname) "
            "VALUES ('profile-unique-1', 'unique-profile-character', 'a')"
        )

    add(
        "UNIQUE：character_profiles.character_id",
        "验证 DDL 对每个角色至多一条当前 Profile 的 UNIQUE 行为。",
        "重复 character_id 被拒绝。",
        unique_test(
            setup_profiles,
            lambda db: db.execute(
                "INSERT INTO character_profiles (id, character_id, nickname) "
                "VALUES ('profile-unique-2', 'unique-profile-character', 'b')"
            ),
        ),
    )

    def setup_history(db: sqlite3.Connection) -> None:
        insert_character(db, "unique-history-character")
        db.execute(
            "INSERT INTO character_profiles (id, character_id, nickname) "
            "VALUES ('profile-history', 'unique-history-character', 'a')"
        )
        db.execute(
            """INSERT INTO character_profile_histories
               (id, character_profile_id, version_number, snapshot_data, created_at)
               VALUES ('history-1', 'profile-history', 1, '{}', ?)""",
            (TIMESTAMP,),
        )

    add(
        "UNIQUE：主页历史版本组合",
        "验证 UNIQUE(character_profile_id, version_number)。",
        "相同 Profile 和版本号的第二条历史被拒绝。",
        unique_test(
            setup_history,
            lambda db: db.execute(
                """INSERT INTO character_profile_histories
                   (id, character_profile_id, version_number, snapshot_data, created_at)
                   VALUES ('history-2', 'profile-history', 1, '{}', ?)""",
                (TIMESTAMP,),
            ),
        ),
    )

    def setup_conversation(db: sqlite3.Connection) -> None:
        insert_character(db, "unique-conversation-character")
        db.execute(
            "INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?)",
            ("conversation-unique-1", "unique-conversation-character", TIMESTAMP),
        )

    add(
        "UNIQUE：conversations.character_id",
        "验证 DDL 对每个角色至多一份 Conversation 的 UNIQUE 行为。",
        "重复 character_id 被拒绝。",
        unique_test(
            setup_conversation,
            lambda db: db.execute(
                "INSERT INTO conversations (id, character_id, created_at) "
                "VALUES ('conversation-unique-2', 'unique-conversation-character', ?)",
                (TIMESTAMP,),
            ),
        ),
    )

    def setup_message(db: sqlite3.Connection) -> None:
        _, _, branch_id = seed_chat(db, "unique-message")
        insert_message(db, "message-unique-1", branch_id, 1)

    add(
        "UNIQUE：消息分支序号",
        "验证 UNIQUE(branch_id, sequence_number)。",
        "同一分支重复 sequence_number 被拒绝。",
        unique_test(
            setup_message,
            lambda db: insert_message(db, "message-unique-2", "root-unique-message", 1),
        ),
    )

    def setup_memory_message(db: sqlite3.Connection) -> None:
        character_id, _, branch_id = seed_chat(db, "unique-mm")
        db.execute(
            """INSERT INTO memories
               (id, character_id, branch_id, content, created_by_type, created_at, updated_at)
               VALUES ('memory-mm', ?, ?, 'm', 'user', ?, ?)""",
            (character_id, branch_id, TIMESTAMP, TIMESTAMP),
        )
        insert_message(db, "message-mm", branch_id)
        db.execute(
            "INSERT INTO memory_messages (id, memory_id, message_id) "
            "VALUES ('mm-1', 'memory-mm', 'message-mm')"
        )

    add(
        "UNIQUE：memory_messages 关联对",
        "验证 UNIQUE(memory_id, message_id)。",
        "重复关联对被拒绝。",
        unique_test(
            setup_memory_message,
            lambda db: db.execute(
                "INSERT INTO memory_messages (id, memory_id, message_id) "
                "VALUES ('mm-2', 'memory-mm', 'message-mm')"
            ),
        ),
    )

    def setup_shared_experience_message(db: sqlite3.Connection) -> None:
        character_id, _, branch_id = seed_chat(db, "unique-sem")
        db.execute(
            """INSERT INTO shared_experiences
               (id, character_id, branch_id, activity_type, summary, created_by_type,
                created_at, updated_at)
               VALUES ('experience-sem', ?, ?, 'other', 's', 'user', ?, ?)""",
            (character_id, branch_id, TIMESTAMP, TIMESTAMP),
        )
        insert_message(db, "message-sem", branch_id)
        db.execute(
            "INSERT INTO shared_experience_messages "
            "(id, shared_experience_id, message_id) VALUES ('sem-1', 'experience-sem', 'message-sem')"
        )

    add(
        "UNIQUE：shared_experience_messages 关联对",
        "验证 UNIQUE(shared_experience_id, message_id)。",
        "重复关联对被拒绝。",
        unique_test(
            setup_shared_experience_message,
            lambda db: db.execute(
                "INSERT INTO shared_experience_messages "
                "(id, shared_experience_id, message_id) "
                "VALUES ('sem-2', 'experience-sem', 'message-sem')"
            ),
        ),
    )

    def setup_memory_experience(db: sqlite3.Connection) -> None:
        character_id, _, branch_id = seed_chat(db, "unique-me")
        db.execute(
            """INSERT INTO memories
               (id, character_id, branch_id, content, created_by_type, created_at, updated_at)
               VALUES ('memory-me', ?, ?, 'm', 'user', ?, ?)""",
            (character_id, branch_id, TIMESTAMP, TIMESTAMP),
        )
        db.execute(
            """INSERT INTO shared_experiences
               (id, character_id, branch_id, activity_type, summary, created_by_type,
                created_at, updated_at)
               VALUES ('experience-me', ?, ?, 'other', 's', 'user', ?, ?)""",
            (character_id, branch_id, TIMESTAMP, TIMESTAMP),
        )
        db.execute(
            "INSERT INTO memory_shared_experiences "
            "(id, memory_id, shared_experience_id) "
            "VALUES ('me-1', 'memory-me', 'experience-me')"
        )

    add(
        "UNIQUE：memory_shared_experiences 关联对",
        "验证 UNIQUE(memory_id, shared_experience_id)。",
        "重复关联对被拒绝。",
        unique_test(
            setup_memory_experience,
            lambda db: db.execute(
                "INSERT INTO memory_shared_experiences "
                "(id, memory_id, shared_experience_id) "
                "VALUES ('me-2', 'memory-me', 'experience-me')"
            ),
        ),
    )

    def setup_model_config(db: sqlite3.Connection) -> None:
        insert_character(db, "unique-model-character")
        db.execute(
            """INSERT INTO model_configs
               (id, character_id, provider_code, model_id, created_at, updated_at)
               VALUES ('model-1', 'unique-model-character', 'provider', 'model', ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        )

    add(
        "UNIQUE：model_configs.character_id",
        "验证每个角色至多一条 ModelConfig 的 UNIQUE 行为。",
        "重复 character_id 被拒绝。",
        unique_test(
            setup_model_config,
            lambda db: db.execute(
                """INSERT INTO model_configs
                   (id, character_id, provider_code, model_id, created_at, updated_at)
                   VALUES ('model-2', 'unique-model-character', 'provider', 'model', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
        ),
    )

    def setup_backup_record(db: sqlite3.Connection) -> None:
        db.execute(
            """INSERT INTO files
               (id, display_name, file_category, storage_type, created_at, updated_at)
               VALUES ('backup-file-unique', 'b', 'backup', 'device_local', ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        )
        db.execute(
            """INSERT INTO backup_jobs
               (id, operation_type, trigger_type, status, selected_modules_json, created_at)
               VALUES ('backup-job-unique', 'backup', 'user', 'succeeded', '[]', ?)""",
            (TIMESTAMP,),
        )
        db.execute(
            """INSERT INTO backup_records
               (id, backup_job_id, file_id, backup_type, included_modules_json, created_at)
               VALUES ('backup-record-unique-1', 'backup-job-unique',
                       'backup-file-unique', 'full', '[]', ?)""",
            (TIMESTAMP,),
        )

    add(
        "UNIQUE：backup_records.backup_job_id",
        "验证 DDL 中备份记录对 backup_job_id 的 UNIQUE 提案行为。",
        "同一 BackupJob 的第二条 BackupRecord 被拒绝。",
        unique_test(
            setup_backup_record,
            lambda db: db.execute(
                """INSERT INTO backup_records
                   (id, backup_job_id, file_id, backup_type, included_modules_json, created_at)
                   VALUES ('backup-record-unique-2', 'backup-job-unique',
                           'backup-file-unique', 'full', '[]', ?)""",
                (TIMESTAMP,),
            ),
        ),
    )

    def setup_app_capability(db: sqlite3.Connection) -> None:
        db.execute(
            """INSERT INTO app_capability_settings
               (id, capability_code, is_enabled, created_at, updated_at)
               VALUES ('capability-1', 'test-capability', 1, ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        )

    add(
        "UNIQUE：app_capability_settings.capability_code",
        "验证 App 能力代码 UNIQUE 的 DDL 实现行为。",
        "重复 capability_code 被拒绝。",
        unique_test(
            setup_app_capability,
            lambda db: db.execute(
                """INSERT INTO app_capability_settings
                   (id, capability_code, is_enabled, created_at, updated_at)
                   VALUES ('capability-2', 'test-capability', 0, ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
        ),
    )

    def setup_character_grant(db: sqlite3.Connection) -> None:
        insert_character(db, "grant-character")
        db.execute(
            """INSERT INTO character_capability_grants
               (id, character_id, capability_code, is_enabled, created_at, updated_at)
               VALUES ('grant-1', 'grant-character', 'test-capability', 1, ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        )

    add(
        "UNIQUE：角色能力授权组合",
        "验证 UNIQUE(character_id, capability_code) 的 DDL 实现行为。",
        "重复角色与能力代码组合被拒绝。",
        unique_test(
            setup_character_grant,
            lambda db: db.execute(
                """INSERT INTO character_capability_grants
                   (id, character_id, capability_code, is_enabled, created_at, updated_at)
                   VALUES ('grant-2', 'grant-character', 'test-capability', 0, ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
        ),
    )

    def check_rejected(
        setup: Callable[[sqlite3.Connection], None],
        invalid_insert: Callable[[sqlite3.Connection], None],
    ) -> TestFunction:
        return unique_test(setup, invalid_insert)

    add(
        "CHECK：UserProfile singleton_key",
        "检查 singleton_key 固定为 1 的 CHECK。",
        "写入 2 被拒绝。",
        check_rejected(
            lambda db: None,
            lambda db: db.execute(
                "INSERT INTO user_profiles (id, singleton_key, nickname) "
                "VALUES ('check-up', 2, 'n')"
            ),
        ),
    )

    def setup_character_conversation(db: sqlite3.Connection) -> None:
        seed_chat(db, "check-branch")

    add(
        "CHECK：Branch 根 / 子字段组合",
        "使用已存在的根 Branch 作为父分支，检查 parent_branch_id 与 fork_message_id 的空值组合。",
        "parent_branch_id 指向有效根 Branch、fork_message_id 为 NULL 的子 Branch 被拒绝。",
        check_rejected(
            setup_character_conversation,
            lambda db: db.execute(
                """INSERT INTO branches
                   (id, conversation_id, parent_branch_id, fork_message_id, created_at)
                   VALUES ('check-branch-child', 'conversation-check-branch',
                           'root-check-branch', NULL, ?)""",
                (TIMESTAMP,),
            ),
        ),
    )

    def setup_branch_for_message(db: sqlite3.Connection) -> None:
        seed_chat(db, "check-message")

    add(
        "CHECK：Message sender/status",
        "检查当前 DDL 实际定义的 sender_type 与 status 组合。",
        "user + completed 被拒绝。",
        check_rejected(
            setup_branch_for_message,
            lambda db: db.execute(
                """INSERT INTO messages
                   (id, branch_id, sequence_number, sender_type, body_text, status,
                    created_at, updated_at)
                   VALUES ('check-message', 'root-check-message', 1, 'user', 'x',
                           'completed', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
        ),
    )

    def setup_attachment_parents(db: sqlite3.Connection) -> None:
        _, _, branch_id = seed_chat(db, "check-attachment")
        insert_message(db, "message-attachment-check", branch_id)
        insert_file(db, "file-attachment-check")

    add(
        "CHECK：MessageAttachment payload",
        "使用已存在的 Message 和 File，检查 link payload 不得同时带 file_id。",
        "有效 link_url 与真实 File 的 file_id 同时提供时，被 payload CHECK 拒绝。",
        check_rejected(
            setup_attachment_parents,
            lambda db: db.execute(
                """INSERT INTO message_attachments
                   (id, message_id, attachment_type, link_url, file_id, display_order)
                   VALUES ('attachment-check', 'message-attachment-check',
                           'link', 'https://example.invalid', 'file-attachment-check', 0)"""
            ),
        ),
    )

    def setup_none(_db: sqlite3.Connection) -> None:
        pass

    def setup_diary_for_note_check(db: sqlite3.Connection) -> None:
        insert_character(db, "diary-character")
        db.execute(
            "INSERT INTO character_diaries (id, character_id, created_at) "
            "VALUES ('diary-check', 'diary-character', ?)",
            (TIMESTAMP,),
        )
        db.execute(
            """INSERT INTO diary_entries
               (id, character_diary_id, entry_date, content, created_at)
               VALUES ('entry-check', 'diary-check', '2026-01-02', 'entry', ?)""",
            (TIMESTAMP,),
        )

    add(
        "CHECK：DiaryNote author_type",
        "使用已存在的 DiaryEntry，检查 author_type 的 DDL 允许值。",
        "引用有效 DiaryEntry 的备注，其未知 author_type 被拒绝。",
        check_rejected(
            setup_diary_for_note_check,
            lambda db: db.execute(
                """INSERT INTO diary_notes
                   (id, diary_entry_id, author_type, content, created_at, updated_at)
                   VALUES ('note-check', 'entry-check', 'unknown', 'x', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            ),
        ),
    )

    def add_boolean_check(
        name: str,
        purpose: str,
        setup: Callable[[sqlite3.Connection], None],
        invalid_insert: Callable[[sqlite3.Connection], None],
    ) -> None:
        add(
            name,
            purpose,
            "布尔候选字段写入 2 被 CHECK 拒绝。",
            check_rejected(setup, invalid_insert),
        )

    add_boolean_check(
        "CHECK：ExternalServiceConnection.is_enabled",
        "检查外部服务启用字段为 0/1 的 DDL 行为。",
        setup_none,
        lambda db: db.execute(
            """INSERT INTO external_service_connections
               (id, service_type, display_name, is_enabled, created_at, updated_at)
               VALUES ('ext-check', 'test', 'test', 2, ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        ),
    )
    add_boolean_check(
        "CHECK：WorldbookEntry.is_enabled",
        "检查世界书条目启用字段为 0/1 的 DDL 行为。",
        lambda db: (
            insert_character(db, "worldbook-character"),
            db.execute(
                "INSERT INTO worldbooks (id, character_id, created_at) "
                "VALUES ('worldbook-check', 'worldbook-character', ?)",
                (TIMESTAMP,),
            ),
        ),
        lambda db: db.execute(
            """INSERT INTO worldbook_entries
               (id, worldbook_id, title, content, category, is_enabled, created_at, updated_at)
               VALUES ('entry-check', 'worldbook-check', 't', 'c', 'rule', 2, ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        ),
    )
    add_boolean_check(
        "CHECK：BackupPolicy.automatic_backup_enabled",
        "检查备份策略布尔字段为 0/1 的 DDL 行为。",
        setup_none,
        lambda db: db.execute(
            """INSERT INTO backup_policies
               (id, automatic_backup_enabled, retention_count, destination_type,
                created_at, updated_at)
               VALUES ('policy-check', 2, 1, 'device_local', ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        ),
    )
    add_boolean_check(
        "CHECK：AppCapabilitySetting.is_enabled",
        "检查 App 能力开关布尔字段为 0/1 的 DDL 行为。",
        setup_none,
        lambda db: db.execute(
            """INSERT INTO app_capability_settings
               (id, capability_code, is_enabled, created_at, updated_at)
               VALUES ('app-cap-check', 'check', 2, ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        ),
    )
    add_boolean_check(
        "CHECK：CharacterCapabilityGrant.is_enabled",
        "检查角色授权布尔字段为 0/1 的 DDL 行为。",
        lambda db: insert_character(db, "grant-check-character"),
        lambda db: db.execute(
            """INSERT INTO character_capability_grants
               (id, character_id, capability_code, is_enabled, created_at, updated_at)
               VALUES ('grant-check', 'grant-check-character', 'cap', 2, ?, ?)""",
            (TIMESTAMP, TIMESTAMP),
        ),
    )

    def invalid_backup_type(connection: sqlite3.Connection) -> tuple[str, str]:
        def setup(db: sqlite3.Connection) -> None:
            db.execute(
                """INSERT INTO files
                   (id, display_name, file_category, storage_type, created_at, updated_at)
                   VALUES ('file-backup-check', 'b', 'backup', 'device_local', ?, ?)""",
                (TIMESTAMP, TIMESTAMP),
            )
            db.execute(
                """INSERT INTO backup_jobs
                   (id, operation_type, trigger_type, status, selected_modules_json, created_at)
                   VALUES ('job-backup-check', 'backup', 'user', 'succeeded', '[]', ?)""",
                (TIMESTAMP,),
            )

        setup(connection)
        return expected_integrity_error(
            connection,
            lambda db: db.execute(
                """INSERT INTO backup_records
                   (id, backup_job_id, file_id, backup_type, included_modules_json, created_at)
                   VALUES ('record-backup-check', 'job-backup-check', 'file-backup-check',
                           'partial', '[]', ?)""",
                (TIMESTAMP,),
            ),
        )

    add(
        "CHECK：BackupRecord.backup_type",
        "检查 DDL 仅允许 backup_type='full' 的实际行为。",
        "partial 被拒绝。",
        invalid_backup_type,
    )

    def rollback_test(connection: sqlite3.Connection) -> tuple[str, str]:
        def action(db: sqlite3.Connection) -> None:
            db.execute(
                "INSERT INTO user_profiles (id, singleton_key, nickname) "
                "VALUES ('rollback-good', 1, 'ok')"
            )
            db.execute(
                "INSERT INTO user_profiles (id, singleton_key, nickname) "
                "VALUES ('rollback-bad', 2, 'bad')"
            )

        return expected_integrity_error(
            connection,
            action,
            lambda db: row_count(db, "user_profiles") == 0,
        )

    add(
        "事务回滚：失败事务不留部分数据",
        "先插入合法行，再触发 CHECK 失败并检查整个事务回滚。",
        "IntegrityError 后 user_profiles 行数为 0。",
        rollback_test,
    )

    add(
        "SKIP：Branch UNIQUE(id, conversation_id)",
        "该复合 UNIQUE 与 id PRIMARY KEY 重复；无法单独触发它而不先违反主键。",
        "SKIP，原因必须在报告中说明。",
        lambda _db: (
            "SKIP",
            "复合键首列 id 已是 PRIMARY KEY；相同 id 必先触发主键约束，无法隔离测试该 UNIQUE。",
        ),
    )
    add(
        "SKIP：角色 / 分支跨表归属",
        "当前 DDL 没有联合外键约束 Memory、DiaryEntry、SharedExperience 的业务归属一致性。",
        "SKIP；该规则由 Repository / Service 事务校验，不作为数据库约束测试。",
        lambda _db: (
            "SKIP",
            "DDL 只验证各自外键存在，不能表达相互关联实体的角色或可见历史一致性。",
        ),
    )
    add(
        "SKIP：UUID 与 UTC 时间格式",
        "DDL 没有 UUID v4 或 UTC ISO 8601 格式 CHECK。",
        "SKIP；不把应用层数据格式要求冒充 SQLite 约束。",
        lambda _db: (
            "SKIP",
            "当前 SQL 列类型为 TEXT，但没有对应 CHECK；格式校验不属于本脚本的 DDL 约束测试。",
        ),
    )

    return tests


def print_result(
    status: str, name: str, purpose: str, expected: str, actual: str
) -> None:
    print(f"[{status}] {name}")
    print(f"  测试目的：{purpose}")
    print(f"  预期结果：{expected}")
    print(f"  实际结果：{actual}")


def main() -> int:
    try:
        ddl = DDL_PATH.read_text(encoding="utf-8")
    except OSError as error:
        print(f"[FAIL] 无法读取 DDL：{DDL_PATH}\n  实际结果：{error}")
        print("\n汇总：PASS 0 / FAIL 1 / SKIP 0")
        return 1

    setup_status, setup_actual = schema_setup_test(ddl)
    print_result(
        setup_status,
        "DDL 初始化与结构清点",
        "在 :memory: 执行项目验证 DDL 并检查表、索引及外键开关。",
        "29 张表、23 个显式索引创建成功，PRAGMA foreign_keys=1。",
        setup_actual,
    )
    results = [setup_status]

    if setup_status != "PASS":
        for name, purpose, expected, _ in make_tests():
            print_result(
                "SKIP",
                name,
                purpose,
                expected,
                "DDL 初始化失败，无法建立独立测试数据库。",
            )
            results.append("SKIP")
    else:
        for name, purpose, expected, test in make_tests():
            connection: sqlite3.Connection | None = None
            try:
                connection = connect_with_schema(ddl)
                status, actual = test(connection)
            except sqlite3.Error as error:
                status, actual = "FAIL", f"测试执行发生未处理的 SQLite 错误：{error}"
            except Exception as error:  # Keep later independent tests running.
                status, actual = "FAIL", f"测试执行异常：{type(error).__name__}: {error}"
            finally:
                if connection is not None:
                    connection.close()
            print_result(status, name, purpose, expected, actual)
            results.append(status)

    counts = {status: results.count(status) for status in ("PASS", "FAIL", "SKIP")}
    print(
        "\n汇总："
        f"PASS {counts['PASS']} / FAIL {counts['FAIL']} / SKIP {counts['SKIP']}"
    )
    return 1 if counts["FAIL"] else 0


if __name__ == "__main__":
    sys.exit(main())
