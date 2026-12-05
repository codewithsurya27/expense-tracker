import React, { useState } from 'react';
import { Alert } from '@/src/lib/alert';
import { router } from 'expo-router';
import { signIn, signInWithGoogle } from '@/src/auth/service';
import { GoogleSignInButton } from '@/src/auth/GoogleButton';
import type { GoogleProfile } from '@/src/auth/google';
import { useAuth } from '@/src/auth/context';
import { AuthScreen, AuthField, PrimaryButton, LinkButton } from '@/src/auth/ui';

export default function SignInScreen() {
  const { refresh } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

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
      <GoogleSignInButton
        containerId="gsi-signin"
        onProfile={handleGoogle}
        onError={(m) => Alert.alert('Google sign-in failed', m)}
      />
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
