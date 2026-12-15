import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';

interface UserProfileSetupScreenProps {
  onCreate: (nickname: string) => Promise<void>;
}

export function UserProfileSetupScreen({ onCreate }: UserProfileSetupScreenProps) {
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const submit = async () => {
    if (submittingRef.current || nickname.length === 0) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      await onCreate(nickname);
    } catch (error) {
      if (mountedRef.current) {
        setErrorMessage(error instanceof Error ? error.message : String(error));
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoidingView}>
        <View style={styles.content}>
          <Text style={styles.eyebrow}>AI PHONE</Text>
          <Text accessibilityRole="header" style={styles.title}>
            欢迎使用 AI-phone
          </Text>
          <Text style={styles.description}>先设置你的昵称，之后可以在个人主页中查看。</Text>

          <Text style={styles.label}>你的昵称</Text>
          <TextInput
            accessibilityLabel="你的昵称"
            autoCapitalize="none"
            editable={!submitting}
            onChangeText={(value) => {
              setNickname(value);
              if (errorMessage) {
                setErrorMessage(null);
              }
            }}
            onSubmitEditing={() => void submit()}
            placeholder="输入昵称"
            placeholderTextColor="#7D899A"
            returnKeyType="done"
            style={styles.input}
            value={nickname}
          />

          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.error}>
              创建失败：{errorMessage}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: submitting || nickname.length === 0 }}
            disabled={submitting || nickname.length === 0}
            onPress={() => void submit()}
            style={({ pressed }) => [
              styles.submitButton,
              (submitting || nickname.length === 0) && styles.disabledButton,
              pressed && !submitting && nickname.length > 0 && styles.pressed,
            ]}>
            <Text style={styles.submitButtonText}>
              {submitting ? '正在创建…' : '确认并继续'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.dark.background,
  },
  keyboardAvoidingView: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
  },
  eyebrow: {
    color: '#91A0B7',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    marginTop: Spacing.two,
    color: Colors.dark.text,
    fontSize: 28,
    fontWeight: '700',
  },
  description: {
    marginTop: Spacing.two,
    marginBottom: Spacing.five,
    color: Colors.dark.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  label: {
    marginBottom: Spacing.two,
    color: '#E8EDF5',
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    minHeight: 50,
    paddingHorizontal: Spacing.three,
    borderWidth: 1,
    borderColor: '#303847',
    borderRadius: 12,
    color: Colors.dark.text,
    backgroundColor: '#111720',
    fontSize: 16,
  },
  error: {
    marginTop: Spacing.two,
    color: '#FF9A9A',
    fontSize: 13,
    lineHeight: 19,
  },
  submitButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.four,
    borderRadius: 12,
    backgroundColor: '#1677D2',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.76,
  },
});
