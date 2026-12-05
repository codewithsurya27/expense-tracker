import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { signIn } from '@/src/auth/service';
import { useAuth } from '@/src/auth/context';
import { AuthScreen, AuthField, PrimaryButton, LinkButton } from '@/src/auth/ui';

export default function SignInScreen() {
  const { refresh } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    try {
      setBusy(true);
      await signIn(email, password);
      await refresh();
    } catch (err: any) {
      Alert.alert('Sign in failed', err.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to your expense tracker. Your data is stored on this device."
    >
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <AuthField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
      />
      <PrimaryButton label="Sign in" onPress={submit} disabled={busy} />
      <LinkButton label="Forgot password?" onPress={() => router.push('/auth/forgot')} />
      <LinkButton label="New here? Create an account" onPress={() => router.push('/auth/sign-up')} />
    </AuthScreen>
  );
}
