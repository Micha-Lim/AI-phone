import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { characterProfileMockData } from '@/constants/profile-mock-data';

export default function CharacterDiaryPlaceholderScreen() {
  const { characterId: rawCharacterId } = useLocalSearchParams<{
    characterId?: string | string[];
  }>();
  const characterId = Array.isArray(rawCharacterId) ? rawCharacterId[0] : rawCharacterId;
  const profile = characterId ? characterProfileMockData[characterId] : undefined;

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (characterId) {
      router.replace({
        pathname: '/characters/[characterId]',
        params: { characterId },
      });
    } else {
      router.replace('/');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="返回角色主页"
          onPress={goBack}
          hitSlop={10}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>角色日记</Text>
        <View style={styles.headerSpacer} />
      </View>
      <View style={styles.content}>
        <View style={styles.icon}>
          <Text style={styles.iconText}>日</Text>
        </View>
        <Text style={styles.title}>{profile ? `${profile.displayName}的独立日记本` : '角色日记'}</Text>
        <View style={styles.readOnlyBadge}>
          <Text style={styles.readOnlyText}>只读浏览</Text>
        </View>
        <Text style={styles.description}>
          {profile
            ? '这是该角色专属的日记入口。本阶段仅提供只读页面占位，不包含编辑或生成能力。'
            : '未找到对应角色资料。'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    borderBottomWidth: 1,
    borderBottomColor: '#202733',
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
  headerTitle: {
    color: '#EEF2F8',
    fontSize: 16,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  icon: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#3B304A',
    marginBottom: 4,
  },
  iconText: {
    color: '#E5D8F4',
    fontSize: 22,
    fontWeight: '700',
  },
  title: {
    color: '#EEF2F8',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  readOnlyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#292335',
    borderWidth: 1,
    borderColor: '#514461',
  },
  readOnlyText: {
    color: '#D2C0E5',
    fontSize: 11,
    fontWeight: '600',
  },
  description: {
    color: '#8794A6',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
