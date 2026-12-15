import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { UserProfileStartupGate } from '@/components/user-profile-startup-gate';
import { Colors } from '@/constants/theme';
import { DATABASE_NAME, initializeDatabase } from '@/database';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <DatabaseInitializationErrorBoundary>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
        <ThemeProvider value={DarkTheme}>
          <StatusBar style="light" />
          <AnimatedSplashOverlay />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Colors.dark.background },
            }}
          />
          <UserProfileStartupGate />
        </ThemeProvider>
      </SQLiteProvider>
    </DatabaseInitializationErrorBoundary>
  );
}

interface DatabaseInitializationErrorBoundaryState {
  error: Error | null;
}

class DatabaseInitializationErrorBoundary extends Component<
  { children: ReactNode },
  DatabaseInitializationErrorBoundaryState
> {
  state: DatabaseInitializationErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): DatabaseInitializationErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('SQLite initialization failed.', error, errorInfo);
  }

  render() {
    if (this.state.error) {
      return <DatabaseInitializationFailure error={this.state.error} />;
    }
    return this.props.children;
  }
}

function DatabaseInitializationFailure({ error }: { error: Error }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch((hideError: unknown) => {
      console.error('Unable to hide the native splash screen after a database error.', hideError);
    });
  }, []);

  return (
    <View style={styles.errorScreen}>
      <StatusBar style="light" />
      <Text accessibilityRole="header" style={styles.errorTitle}>
        Database initialization failed
      </Text>
      <Text style={styles.errorMessage}>{error.message}</Text>
      <Text style={styles.errorHint}>The app cannot continue until the database issue is resolved.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  errorScreen: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: Colors.dark.background,
  },
  errorTitle: {
    marginBottom: 12,
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  errorMessage: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  errorHint: {
    marginTop: 16,
    color: '#FFFFFF',
    fontSize: 14,
  },
});
