import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProfileShowcase } from '@/components/profile-showcase';
import { Colors } from '@/constants/theme';
import { characterProfileMockData } from '@/constants/profile-mock-data';

export default function CharacterProfileScreen() {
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
        pathname: '/chat/[contactId]',
        params: { contactId: characterId },
      });
    } else {
      router.replace('/');
    }
  };

  const openCharacterFeature = (feature: 'worldbook' | 'diary') => {
    if (!characterId) {
      return;
    }
    router.push({
      pathname: `/features/${feature}/[characterId]`,
      params: { characterId },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="返回上一页"
            onPress={goBack}
            hitSlop={10}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>角色主页</Text>
          <View style={styles.headerSpacer} />
        </View>

        {profile ? (
          <>
            <ProfileShowcase profile={profile} kind="character" />
            <View style={styles.shortcuts}>
              <Text style={styles.shortcutsTitle}>角色空间</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => openCharacterFeature('worldbook')}
                style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}>
                <View style={styles.worldbookIcon}>
                  <Text style={styles.shortcutIconText}>W</Text>
                </View>
                <View style={styles.shortcutText}>
                  <Text style={styles.shortcutTitle}>世界书</Text>
                  <Text style={styles.shortcutDescription}>查看该角色的世界与背景设定</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => openCharacterFeature('diary')}
                style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}>
                <View style={styles.diaryIcon}>
                  <Text style={styles.shortcutIconText}>日</Text>
                </View>
                <View style={styles.shortcutText}>
                  <Text style={styles.shortcutTitle}>角色日记</Text>
                  <Text style={styles.shortcutDescription}>只读浏览该角色的独立日记本</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.notFound}>
            <Text style={styles.notFoundTitle}>暂未找到该角色资料</Text>
            <Text style={styles.notFoundDescription}>请从联系人聊天页面打开角色主页。</Text>
          </View>
        )}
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
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  shortcuts: {
    gap: 10,
    marginTop: 26,
  },
  shortcutsTitle: {
    color: '#E8EDF5',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  shortcut: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#242D3A',
    backgroundColor: '#111720',
  },
  worldbookIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#253A4A',
  },
  diaryIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#3B304A',
  },
  shortcutIconText: {
    color: '#D9E5F5',
    fontSize: 15,
    fontWeight: '700',
  },
  shortcutText: {
    flex: 1,
    marginLeft: 12,
    gap: 4,
  },
  shortcutTitle: {
    color: '#EDF1F7',
    fontSize: 14,
    fontWeight: '600',
  },
  shortcutDescription: {
    color: '#8794A6',
    fontSize: 10,
  },
  chevron: {
    color: '#748196',
    fontSize: 24,
    marginLeft: 8,
  },
  notFound: {
    alignItems: 'center',
    paddingTop: 100,
    gap: 10,
  },
  notFoundTitle: {
    color: '#EEF2F8',
    fontSize: 16,
    fontWeight: '600',
  },
  notFoundDescription: {
    color: '#8794A6',
    fontSize: 12,
  },
  pressed: {
    opacity: 0.76,
  },
});
