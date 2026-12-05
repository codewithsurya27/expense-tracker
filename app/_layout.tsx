import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DatabaseProvider } from '@/src/db/client';
import { materializeRecurring } from '@/src/features/recurring/service';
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

export default function RootLayout() {
  const { isDark } = useAppTheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <DatabaseProvider>
        <RecurringRunner />
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="expense/new"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="expense/[id]"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
        </Stack>
      </DatabaseProvider>
    </GestureHandlerRootView>
  );
}
