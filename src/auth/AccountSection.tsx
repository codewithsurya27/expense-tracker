import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Alert } from '@/src/lib/alert';
import { useAuth } from './context';
import { updateName, changePassword } from './service';
import { useAppTheme } from '@/src/theme';
import { cloudEnabled } from '@/src/cloud/supabase';
import { getSyncState, subscribeSync, syncNow, SyncState } from '@/src/cloud/sync';

function describeSync(s: SyncState): string {
  if (s.status === 'syncing') return 'Syncing…';
  if (s.status === 'error') return `Sync problem: ${s.error}`;
  if (s.lastSynced) return `Last synced ${new Date(s.lastSynced).toLocaleTimeString()}`;
  return 'Not synced yet';
}

export function AccountSection() {
  const { colors } = useAppTheme();
  const { session, refresh, signOut } = useAuth();
  const [nameDraft, setNameDraft] = useState(session?.name ?? '');
  const [pwOpen, setPwOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [sync, setSync] = useState<SyncState>(getSyncState());

  useEffect(() => subscribeSync(setSync), []);

  if (!session) return null;

  const saveName = async () => {
    try {
      await updateName(session.userId, nameDraft);
      await refresh();
      Alert.alert('Saved', 'Your name has been updated.');
    } catch (err: any) {
      Alert.alert('Could not save', err.message);
    }
  };

  const savePassword = async () => {
    if (next !== confirm) {
      Alert.alert('Passwords do not match', 'Please re-enter the same new password.');
      return;
    }
    try {
      await changePassword(session.userId, current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setPwOpen(false);
      Alert.alert('Password changed');
    } catch (err: any) {
      Alert.alert('Could not change password', err.message);
    }
  };

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your data stays on this phone. Sign in again to see it.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);

  const input = [styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.text }];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>{session.email}</Text>

      <Text style={[styles.label, { color: colors.textSecondary }]}>Name</Text>
      <View style={styles.row}>
        <TextInput style={[...input, styles.flex]} value={nameDraft} onChangeText={setNameDraft} />
        <TouchableOpacity style={[styles.smallBtn, { backgroundColor: colors.primary }]} onPress={saveName}>
          <Text style={styles.smallBtnText}>Save</Text>
        </TouchableOpacity>
      </View>

      {session.hasPassword ? (
        <>
          <TouchableOpacity onPress={() => setPwOpen((o) => !o)} style={styles.toggle}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>
              {pwOpen ? 'Cancel password change' : 'Change password'}
            </Text>
          </TouchableOpacity>
          {pwOpen ? (
            <View>
              <TextInput style={[...input, styles.mb]} placeholder="Current password" placeholderTextColor={colors.textSecondary} secureTextEntry value={current} onChangeText={setCurrent} autoCapitalize="none" />
              <TextInput style={[...input, styles.mb]} placeholder="New password (8+ characters)" placeholderTextColor={colors.textSecondary} secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" />
              <TextInput style={[...input, styles.mb]} placeholder="Confirm new password" placeholderTextColor={colors.textSecondary} secureTextEntry value={confirm} onChangeText={setConfirm} autoCapitalize="none" />
              <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={savePassword}>
                <Text style={styles.buttonText}>Update password</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </>
      ) : (
        <Text style={[styles.sub, { color: colors.textSecondary, marginTop: 8 }]}>
          You sign in with Google, so there is no app password to change.
        </Text>
      )}

      {cloudEnabled() ? (
        <View style={styles.syncRow}>
          <Text style={[styles.sub, styles.flex, { color: colors.textSecondary, marginBottom: 0 }]}>
            {describeSync(sync)}
          </Text>
          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: colors.primary }]} onPress={() => syncNow()}>
            <Text style={styles.smallBtnText}>Sync now</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <TouchableOpacity style={[styles.button, { backgroundColor: colors.danger }]} onPress={confirmSignOut}>
        <Text style={styles.buttonText}>Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 16, padding: 18, borderRadius: 18 },
  title: { fontSize: 16, fontWeight: '700' },
  sub: { fontSize: 13, marginTop: 2, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  flex: { flex: 1 },
  input: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, fontSize: 15 },
  mb: { marginBottom: 8 },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  smallBtn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  smallBtnText: { color: '#FFF', fontWeight: '700' },
  toggle: { paddingVertical: 12 },
  button: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
});
