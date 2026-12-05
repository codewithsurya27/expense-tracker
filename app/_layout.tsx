import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DatabaseProvider } from '@/src/db/client';
import { materializeRecurring } from '@/src/features/recurring/service';
import { SyncRunner } from '@/src/cloud/SyncRunner';
import { AuthProvider, useAuth } from '@/src/auth/context';
import { useAppTheme } from '@/src/theme';

function RecurringRunner() {
  useEffect(() => {
    // Materialize due recurring transactions once DatabaseProvider is ready
    materializeRecurring().catch((err) => {
      console.warn('Could not run recurring rules on startup:', err);
    });
  }, []);

  return null;
}

function AppGate() {
  const { ready, session } = useAuth();
  const { isDark } = useAppTheme();
  const segments = useSegments();
  const router = useRouter();

  // Signed out users are sent to sign-in; signed in users are kept out of the auth screens.
  useEffect(() => {
    if (!ready) return;
    const inAuth = segments[0] === 'auth';
    if (!session && !inAuth) router.replace('/auth/sign-in');
    else if (session && inAuth && (segments as string[])[1] !== 'reset') router.replace('/');
  }, [ready, session, segments, router]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#6366F1" />
      </View>
    );
  }

  const screens = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="expense/new" options={{ presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="expense/[id]" options={{ presentation: 'modal', headerShown: false }} />
    </Stack>
  );

  if (!session) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }} />
      </>
    );
  }

  // Each account has its own database; keyed so switching users reopens the right one.
  return (
    <DatabaseProvider key={session.userId} dbName={session.dbName}>
      <RecurringRunner />
      <SyncRunner />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {screens}
    </DatabaseProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <AppGate />
      </GestureHandlerRootView>
    </AuthProvider>
  );
}
