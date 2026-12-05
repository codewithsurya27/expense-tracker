import React, { useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
} from 'react-native';
import { Alert } from '@/src/lib/alert';
import { router } from 'expo-router';
import { signUp, establishSession, signInWithGoogle } from '@/src/auth/service';
import { GoogleSignInButton } from '@/src/auth/GoogleButton';
import type { GoogleProfile } from '@/src/auth/google';
import { useAuth } from '@/src/auth/context';
import { AuthScreen, AuthField, PrimaryButton, LinkButton } from '@/src/auth/ui';
import { useAppTheme } from '@/src/theme';

export default function SignUpScreen() {
  const { colors } = useAppTheme();
  const { refresh } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ userId: string; code: string } | null>(null);

  const handleGoogle = async (profile: GoogleProfile, credential: string) => {
    try {
      setBusy(true);
      await signInWithGoogle(profile, credential);
      await refresh();
    } catch (err: any) {
      Alert.alert('Google sign-in failed', err.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (password !== confirm) {
      Alert.alert('Passwords do not match', 'Please re-enter the same password.');
      return;
    }
    try {
      setBusy(true);
      const res = await signUp({ name, email, password });
      if (!res.recoveryCode) {
        // Cloud accounts are signed in right away and have no recovery code.
        await refresh();
        return;
      }
      setCreated({ userId: res.userId, code: res.recoveryCode });
    } catch (err: any) {
      Alert.alert('Could not create account', err.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!created) return;
    await establishSession(created.userId);
    await refresh();
  };

  if (created) {
    return (
      <AuthScreen
        title="Save your recovery code"
        subtitle="This is the only way to reset your password, and it is shown once. Write it down or take a screenshot and keep it somewhere safe."
      >
        <View style={[styles.codeCard, { backgroundColor: colors.surface }]}>
          <Text selectable style={[styles.code, { color: colors.text }]}>
            {created.code}
          </Text>
        </View>
        <Text style={[styles.warning, { color: colors.textSecondary }]}>
          Your data lives only on this device. Without the recovery code and a working password, it cannot be recovered.
        </Text>
        <PrimaryButton label="I've saved it, continue" onPress={finish} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Create account" subtitle="Your expenses are private to this account and stored on this device.">
      <GoogleSignInButton
        containerId="gsi-signup"
        onProfile={handleGoogle}
        onError={(m) => Alert.alert('Google sign-in failed', m)}
      />
      <AuthField label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <AuthField
        label="Password (at least 8 characters)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
      />
      <AuthField
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoCapitalize="none"
      />
      <PrimaryButton label="Create account" onPress={submit} disabled={busy} />
      <LinkButton label="Already have an account? Sign in" onPress={() => router.back()} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  codeCard: { padding: 20, borderRadius: 16, alignItems: 'center', marginBottom: 16 },
  code: { fontSize: 22, fontWeight: '800', letterSpacing: 2 },
  warning: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
});
