
import { useState } from 'react';
import { View, Text, Button, ScrollView, StyleSheet } from 'react-native';
import * as SQLite from 'expo-sqlite';

export default function SQLiteTestScreen() {
  const [results, setResults] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  async function runTests() {
    setLoading(true);
    setResults([]);

    const log = (message: string) => {
      setResults((previous) => [...previous, message]);
    };

    let db: SQLite.SQLiteDatabase | null = null;

    try {
      // 1. 打开独立的测试数据库
      db = await SQLite.openDatabaseAsync('ai_phone_sqlite_sandbox.db');
      log('✅ 1. SQLite 数据库打开成功');

      // 2. 查询 SQLite 版本
      const version = await db.getFirstAsync<{ version: string }>(
        'SELECT sqlite_version() AS version'
      );
      log(`✅ 2. SQLite 版本：${version?.version ?? '未知'}`);

      // 3. 开启外键约束
      await db.execAsync('PRAGMA foreign_keys = ON');

      const foreignKey = await db.getFirstAsync<{ foreign_keys: number }>(
        'PRAGMA foreign_keys'
      );

      if (foreignKey?.foreign_keys !== 1) {
        throw new Error('外键约束未成功开启');
      }
      log('✅ 3. 外键约束已开启');

      // 4. 创建两张临时测试表
      await db.execAsync(`
        DROP TABLE IF EXISTS test_child;
        DROP TABLE IF EXISTS test_parent;

        CREATE TABLE test_parent (
          id TEXT PRIMARY KEY
        );

        CREATE TABLE test_child (
          id TEXT PRIMARY KEY,
          parent_id TEXT NOT NULL,
          FOREIGN KEY (parent_id) REFERENCES test_parent(id)
        );
      `);
      log('✅ 4. 测试表创建成功');

      // 5. 插入测试数据
      await db.runAsync(
        'INSERT INTO test_parent (id) VALUES (?)',
        'parent-1'
      );

      await db.runAsync(
        'INSERT INTO test_child (id, parent_id) VALUES (?, ?)',
        'child-1',
        'parent-1'
      );
      log('✅ 5. 测试数据插入成功');

      // 6. 读取测试数据
      const child = await db.getFirstAsync<{
        id: string;
        parent_id: string;
      }>(
        'SELECT id, parent_id FROM test_child WHERE id = ?',
        'child-1'
      );

      if (!child) {
        throw new Error('没有读取到测试数据');
      }

      log(`✅ 6. 数据读取成功：${child.id} → ${child.parent_id}`);

      // 7. 测试无效外键是否被拒绝
      let foreignKeyRejected = false;

      try {
        await db.runAsync(
          'INSERT INTO test_child (id, parent_id) VALUES (?, ?)',
          'child-invalid',
          'missing-parent'
        );
      } catch {
        foreignKeyRejected = true;
      }

      if (!foreignKeyRejected) {
        throw new Error('外键测试失败：数据库接受了不存在的父记录');
      }

      log('✅ 7. 外键约束有效：不存在的父记录被拒绝');

      log('🎉 全部测试通过！');
    } catch (error) {
      log(`❌ 测试失败：${String(error)}`);
    } finally {
      if (db) {
        await db.closeAsync();
      }
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>SQLite 独立测试</Text>
      <Text style={styles.description}>
        这里仅用于验证 SQLite，不会修改正式业务数据。
      </Text>

      <Button
        title={loading ? '测试中...' : '开始 SQLite 测试'}
        onPress={runTests}
        disabled={loading}
      />

      <View style={styles.results}>
        {results.map((result, index) => (
          <Text key={index} style={styles.result}>
            {result}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    marginBottom: 24,
  },
  results: {
    marginTop: 24,
    gap: 12,
  },
  result: {
    fontSize: 14,
  },
});
