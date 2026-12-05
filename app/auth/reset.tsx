import React, { useState } from 'react';
import { Alert } from '@/src/lib/alert';
import { router } from 'expo-router';
import { setNewPassword } from '@/src/auth/service';
import { AuthScreen, AuthField, PrimaryButton } from '@/src/auth/ui';

// Opened from the password-reset email link.
export default function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (password !== confirm) {
      Alert.alert('Passwords do not match', 'Please re-enter the same password.');
      return;
    }
    try {
      setBusy(true);
      await setNewPassword(password);
      Alert.alert('Password updated', 'You are now signed in with your new password.', [
        { text: 'OK', onPress: () => router.replace('/') },
      ]);
    } catch (err: any) {
      Alert.alert('Could not update password', err.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen title="Set a new password" subtitle="Choose a new password for your account.">
      <AuthField label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      <AuthField label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" />
      <PrimaryButton label="Save password" onPress={submit} disabled={busy} />
    </AuthScreen>
  );
}
