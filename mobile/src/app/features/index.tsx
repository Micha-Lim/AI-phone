import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';

const features = [
  { id: 'worldbook', icon: 'W', title: '世界书', description: '管理角色所处的世界与背景设定' },
  { id: 'memory', icon: 'M', title: '记忆', description: '查看角色长期互动中的重要记忆' },
  { id: 'diary', icon: '日', title: '角色日记', description: '进入每个角色各自的独立日记本' },
  { id: 'backup', icon: '备', title: '备份', description: '管理应用数据的导出与恢复' },
  { id: 'settings', icon: '设', title: '设置', description: '管理应用偏好与个人设置' },
] as const;

export default function FeatureCenterScreen() {
  const [notice, setNotice] = useState('');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="返回联系人列表"
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>YOUR SPACE</Text>
            <Text style={styles.title}>功能中心</Text>
          </View>
        </View>

        <Text style={styles.description}>角色与应用相关的内容，都可以在这里找到。</Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/profile')}
          style={({ pressed }) => [styles.profileShortcut, pressed && styles.pressed]}>
          <View style={styles.profileIcon}>
            <Text style={styles.profileIconText}>我</Text>
          </View>
          <View style={styles.entryText}>
            <Text style={styles.entryTitle}>我的主页</Text>
            <Text style={styles.entryDescription}>查看个人资料与照片展示</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <View style={styles.entries}>
          {features.map((feature, index) => (
            <Pressable
              key={feature.id}
              accessibilityRole="button"
              onPress={() => setNotice(`${feature.title}模块暂未开放`)}
              style={({ pressed }) => [styles.entry, pressed && styles.pressed]}>
              <View style={[styles.icon, index === 2 && styles.diaryIcon]}>
                <Text style={styles.iconText}>{feature.icon}</Text>
              </View>
              <View style={styles.entryText}>
                <Text style={styles.entryTitle}>{feature.title}</Text>
                <Text style={styles.entryDescription}>{feature.description}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>

        {notice ? (
          <View accessibilityLiveRegion="polite" style={styles.notice}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 28,
  },
  header: {
    minHeight: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 44,
    justifyContent: 'center',
  },
  backArrow: {
    color: '#E8EDF5',
    fontSize: 36,
    lineHeight: 40,
  },
  headerText: {
    gap: 3,
  },
  eyebrow: {
    color: '#91A0B7',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  title: {
    color: '#F2F5FA',
    fontSize: 25,
    fontWeight: '700',
  },
  description: {
    color: '#97A3B4',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 16,
    marginBottom: 24,
  },
  entries: {
    gap: 10,
  },
  profileShortcut: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#34445C',
    backgroundColor: '#172132',
  },
  profileIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#314A6D',
  },
  profileIconText: {
    color: '#D5E4FA',
    fontSize: 16,
    fontWeight: '700',
  },
  entry: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#202936',
    backgroundColor: '#111720',
  },
  icon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#1C2A3D',
  },
  diaryIcon: {
    backgroundColor: '#30283B',
  },
  iconText: {
    color: '#B8D0F5',
    fontSize: 16,
    fontWeight: '700',
  },
  entryText: {
    flex: 1,
    marginLeft: 13,
    gap: 4,
  },
  entryTitle: {
    color: '#EEF2F8',
    fontSize: 15,
    fontWeight: '600',
  },
  entryDescription: {
    color: '#8794A6',
    fontSize: 11,
    lineHeight: 16,
  },
  chevron: {
    color: '#748196',
    fontSize: 24,
    marginLeft: 8,
  },
  notice: {
    alignSelf: 'center',
    marginTop: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: '#1A2534',
  },
  noticeText: {
    color: '#BDCCE0',
    fontSize: 12,
  },
  pressed: {
    opacity: 0.76,
  },
});
