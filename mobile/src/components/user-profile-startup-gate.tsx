import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { UserProfileRepository } from '@/repositories';

import { UserProfileSetupScreen } from './user-profile-setup-screen';

type StartupState =
  | { status: 'checking' }
  | { status: 'setup' }
  | { status: 'ready' }
  | { status: 'error'; message: string };

export function UserProfileStartupGate() {
  const database = useSQLiteContext();
  const repository = useMemo(() => new UserProfileRepository(database), [database]);
  const [state, setState] = useState<StartupState>({ status: 'checking' });
  const mountedRef = useRef(false);
  const requestIdRef = useRef(0);

  const checkProfile = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setState({ status: 'checking' });

    try {
      const profile = await repository.getUserProfile();
      if (!mountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setState(profile ? { status: 'ready' } : { status: 'setup' });
    } catch (error) {
      if (!mountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setState({
        status: 'error',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }, [repository]);

  useEffect(() => {
    mountedRef.current = true;
    void checkProfile();

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, [checkProfile]);

  const createProfile = useCallback(
    async (nickname: string) => {
      await repository.createUserProfile({ nickname });
      if (mountedRef.current) {
        setState({ status: 'ready' });
      }
    },
    [repository],
  );

  if (state.status === 'ready') {
    return null;
  }

  return (
    <View accessibilityViewIsModal style={styles.gate}>
      {state.status === 'checking' ? (
        <Text style={styles.message}>正在检查用户资料…</Text>
      ) : state.status === 'setup' ? (
        <UserProfileSetupScreen onCreate={createProfile} />
      ) : (
        <View style={styles.errorContent}>
          <Text accessibilityRole="header" style={styles.errorTitle}>
            无法读取用户资料
          </Text>
          <Text accessibilityRole="alert" style={styles.message}>
            {state.message}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void checkProfile()}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}>
            <Text style={styles.retryText}>重试</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gate: {
    ...StyleSheet.absoluteFill,
    zIndex: 900,
    elevation: 900,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.background,
  },
  message: {
    paddingHorizontal: Spacing.four,
    color: Colors.dark.text,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  errorContent: {
    width: '100%',
    maxWidth: 480,
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
  },
  errorTitle: {
    marginBottom: Spacing.two,
    color: Colors.dark.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryButton: {
    minWidth: 140,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.four,
    paddingHorizontal: Spacing.four,
    borderRadius: 12,
    backgroundColor: '#1677D2',
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.76,
  },
});
