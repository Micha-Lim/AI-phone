import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContactAvatar } from '@/components/contact-avatar';
import { Colors, Spacing } from '@/constants/theme';
import { mockContacts } from '@/constants/mock-data';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>AI PHONE</Text>
          <Text style={styles.title}>联系人</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="打开功能中心"
          onPress={() => router.push('/features')}
          style={({ pressed }) => [styles.featureButton, pressed && styles.pressed]}>
          <Text style={styles.featureButtonText}>功能中心</Text>
          <Text style={styles.featureButtonArrow}>›</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionLabel}>最近对话</Text>
      <FlatList
        data={mockContacts}
        keyExtractor={(contact) => contact.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: contact }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`与${contact.name}聊天，${contact.lastMessage}`}
            onPress={() =>
              router.push({
                pathname: '/chat/[contactId]',
                params: { contactId: contact.id },
              })
            }
            style={({ pressed }) => [styles.contactRow, pressed && styles.pressed]}>
            <ContactAvatar
              label={contact.avatarLabel}
              accessibilityLabel={`${contact.name}的头像`}
              backgroundColor={contact.avatarColor}
            />
            <View style={styles.contactDetails}>
              <View style={styles.contactHeading}>
                <Text style={styles.contactName}>{contact.name}</Text>
                <Text style={styles.contactTime}>{contact.time}</Text>
              </View>
              <Text style={styles.lastMessage} numberOfLines={1}>
                {contact.lastMessage}
              </Text>
            </View>
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <Text style={styles.footerText}>每一次对话，都是新的相遇</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    paddingHorizontal: Spacing.four,
  },
  header: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  eyebrow: {
    color: '#91A0B7',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    color: Colors.dark.text,
    fontSize: 30,
    fontWeight: '700',
    marginTop: 4,
  },
  featureButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#303847',
    backgroundColor: '#151B25',
  },
  featureButtonText: {
    color: '#E8EDF5',
    fontSize: 13,
    fontWeight: '600',
  },
  featureButtonArrow: {
    color: '#A8B6CB',
    fontSize: 23,
    lineHeight: 24,
  },
  sectionLabel: {
    color: '#8995A8',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 12,
  },
  listContent: {
    gap: 8,
    paddingBottom: 24,
  },
  contactRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: '#111720',
    borderWidth: 1,
    borderColor: '#1C2430',
  },
  contactDetails: {
    flex: 1,
    marginLeft: 14,
  },
  contactHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  contactName: {
    color: '#F1F4F9',
    fontSize: 16,
    fontWeight: '600',
  },
  contactTime: {
    color: '#7D899A',
    fontSize: 11,
  },
  lastMessage: {
    color: '#929EAE',
    fontSize: 13,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  footerText: {
    color: '#667386',
    fontSize: 11,
    letterSpacing: 0.4,
  },
  pressed: {
    opacity: 0.76,
  },
});
