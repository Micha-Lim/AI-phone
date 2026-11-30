import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProfileShowcase } from '@/components/profile-showcase';
import { Colors } from '@/constants/theme';
import { userProfileMockData } from '@/constants/profile-mock-data';

export default function UserProfileScreen() {
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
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
          <Text style={styles.headerTitle}>我的主页</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ProfileShowcase profile={userProfileMockData} kind="user" />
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
    paddingBottom: 24,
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
  pressed: {
    opacity: 0.72,
  },
});
