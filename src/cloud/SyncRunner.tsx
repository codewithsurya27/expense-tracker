import { useEffect } from 'react';
import { AppState } from 'react-native';
import { cloudEnabled } from './supabase';
import { syncNow } from './sync';

const INTERVAL_MS = 30_000;

/** Keeps the local database in step with the cloud while the user is signed in. */
export function SyncRunner() {
  useEffect(() => {
    if (!cloudEnabled()) return;
    syncNow();
    const timer = setInterval(() => {
      syncNow();
    }, INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  return null;
}
