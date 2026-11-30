import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContactAvatar } from '@/components/contact-avatar';
import { Colors } from '@/constants/theme';
import { mockContacts, mockConversations, type ChatMessage } from '@/constants/mock-data';
import { userProfileMockData } from '@/constants/profile-mock-data';

function getTimestamp() {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ChatScreen() {
  const { contactId: rawContactId } = useLocalSearchParams<{ contactId?: string | string[] }>();
  const contactId = Array.isArray(rawContactId) ? rawContactId[0] : rawContactId;
  const contact = mockContacts.find((item) => item.id === contactId);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    contact ? mockConversations[contact.id] ?? [] : [],
  );
  const [draft, setDraft] = useState('');
  const scrollViewRef = useRef<ScrollViewInstance | null>(null);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text || !contact) {
      return;
    }

    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `${Date.now()}-${currentMessages.length}`,
        sender: 'user',
        text,
        time: getTimestamp(),
      },
    ]);
    setDraft('');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      {contact ? (
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="返回联系人列表"
              onPress={goBack}
              hitSlop={10}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <Text style={styles.backArrow}>‹</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`打开${contact.name}的角色主页`}
              onPress={() =>
                router.push({
                  pathname: '/characters/[characterId]',
                  params: { characterId: contact.id },
                })
              }
              style={({ pressed }) => pressed && styles.avatarPressed}>
              <ContactAvatar
                label={contact.avatarLabel}
                accessibilityLabel={`${contact.name}的头像`}
                backgroundColor={contact.avatarColor}
                size={42}
              />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.contactName}>{contact.name}</Text>
              <Text style={styles.status}>AI 角色 · 在线互动</Text>
            </View>
          </View>

          <ScrollView
            ref={scrollViewRef}
            style={styles.messages}
            contentContainerStyle={styles.messageList}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}>
            <Text style={styles.dayLabel}>今天</Text>
            {messages.map((message) => {
              const isUser = message.sender === 'user';
              return (
                <View key={message.id} style={[styles.messageRow, isUser && styles.userMessageRow]}>
                  {!isUser && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`打开${contact.name}的角色主页`}
                      onPress={() =>
                        router.push({
                          pathname: '/characters/[characterId]',
                          params: { characterId: contact.id },
                        })
                      }
                      style={({ pressed }) => pressed && styles.avatarPressed}>
                      <ContactAvatar
                        label={contact.avatarLabel}
                        accessibilityLabel={`${contact.name}的头像`}
                        backgroundColor={contact.avatarColor}
                        size={30}
                      />
                    </Pressable>
                  )}
                  <View style={[styles.messageGroup, isUser && styles.userMessageGroup]}>
                    <View
                      style={[
                        styles.bubble,
                        isUser ? styles.userBubble : styles.characterBubble,
                      ]}>
                      <Text style={[styles.messageText, isUser && styles.userMessageText]}>
                        {message.text}
                      </Text>
                    </View>
                    <Text style={[styles.messageTime, isUser && styles.userMessageTime]}>
                      {message.time}
                    </Text>
                  </View>
                  {isUser && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="打开我的主页"
                      onPress={() => router.push('/profile')}
                      style={({ pressed }) => pressed && styles.avatarPressed}>
                      <ContactAvatar
                        label={userProfileMockData.avatarLabel}
                        accessibilityLabel="我的头像"
                        backgroundColor={userProfileMockData.avatarColor}
                        size={30}
                      />
                    </Pressable>
                  )}
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.composer}>
            <TextInput
              accessibilityLabel="输入消息"
              value={draft}
              onChangeText={setDraft}
              placeholder="发送一条消息…"
              placeholderTextColor="#778396"
              multiline
              maxLength={2000}
              style={styles.input}
              textAlignVertical="center"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="发送消息"
              disabled={!draft.trim()}
              onPress={handleSend}
              style={({ pressed }) => [
                styles.sendButton,
                !draft.trim() && styles.sendButtonDisabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.sendButtonText}>发送</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.invalidContact}>
          <Text style={styles.invalidTitle}>找不到这个联系人</Text>
          <Pressable accessibilityRole="button" onPress={goBack} style={styles.returnButton}>
            <Text style={styles.returnButtonText}>返回联系人列表</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  container: {
    flex: 1,
  },
  header: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#202733',
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 42,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    color: '#E8EDF5',
    fontSize: 36,
    lineHeight: 40,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  contactName: {
    color: '#F2F5FA',
    fontSize: 16,
    fontWeight: '600',
  },
  status: {
    color: '#8794A7',
    fontSize: 11,
  },
  messages: {
    flex: 1,
  },
  messageList: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 20,
    gap: 16,
  },
  dayLabel: {
    alignSelf: 'center',
    color: '#8190A5',
    fontSize: 11,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#151C27',
    marginBottom: 4,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  messageGroup: {
    maxWidth: '78%',
    gap: 5,
    alignItems: 'flex-start',
  },
  userMessageGroup: {
    alignItems: 'flex-end',
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  characterBubble: {
    backgroundColor: '#18212E',
    borderBottomLeftRadius: 6,
  },
  userBubble: {
    backgroundColor: '#456FBC',
    borderBottomRightRadius: 6,
  },
  messageText: {
    color: '#E8EDF5',
    fontSize: 14,
    lineHeight: 21,
  },
  userMessageText: {
    color: '#FFFFFF',
  },
  messageTime: {
    color: '#718096',
    fontSize: 10,
    paddingHorizontal: 4,
  },
  userMessageTime: {
    textAlign: 'right',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: '#202733',
    backgroundColor: '#0A0D13',
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    color: '#F0F3F8',
    backgroundColor: '#151C27',
    borderRadius: 23,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 14,
  },
  sendButton: {
    minWidth: 58,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
    backgroundColor: '#456FBC',
  },
  sendButtonDisabled: {
    backgroundColor: '#28364C',
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  invalidContact: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    padding: 24,
  },
  invalidTitle: {
    color: '#F2F5FA',
    fontSize: 18,
    fontWeight: '600',
  },
  returnButton: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: '#456FBC',
  },
  returnButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.76,
  },
  avatarPressed: {
    opacity: 0.72,
  },
});
