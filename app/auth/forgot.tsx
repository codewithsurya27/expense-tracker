import React, { useState } from 'react';
import { Alert } from '@/src/lib/alert';
import { router } from 'expo-router';
import { resetPassword, sendPasswordReset } from '@/src/auth/service';
import { cloudEnabled } from '@/src/cloud/supabase';
import { AuthScreen, AuthField, PrimaryButton, LinkButton } from '@/src/auth/ui';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (cloudEnabled()) {
      try {
        setBusy(true);
        await sendPasswordReset(email);
        Alert.alert('Check your email', 'We sent you a link to reset your password.', [
          { text: 'OK', onPress: () => router.replace('/auth/sign-in') },
        ]);
      } catch (err: any) {
        Alert.alert('Could not send the email', err.message || 'Please try again.');
      } finally {
        setBusy(false);
      }
      return;
    }
    if (password !== confirm) {
      Alert.alert('Passwords do not match', 'Please re-enter the same password.');
      return;
    }
    try {
      setBusy(true);
      const newCode = await resetPassword({ email, recoveryCode: code, newPassword: password });
      Alert.alert(
        'Password changed',
        `Your new recovery code is:\n\n${newCode}\n\nThe old code no longer works. Save this one.`,
        [{ text: 'OK', onPress: () => router.replace('/auth/sign-in') }]
      );
    } catch (err: any) {
      Alert.alert('Could not reset password', err.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      title="Reset password"
      subtitle="Enter the email on your account, the recovery code you saved when you signed up, and a new password."
    >
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      {cloudEnabled() ? null : (
      <>
      <AuthField
        label="Recovery code"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        placeholder="XXXX-XXXX-XXXX-XXXX"
      />
      <AuthField label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      <AuthField label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" />
      </>
      )}
      <PrimaryButton label="Reset password" onPress={submit} disabled={busy} />
      <LinkButton label="Back to sign in" onPress={() => router.back()} />
    </AuthScreen>
  );
}
