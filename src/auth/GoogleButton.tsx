import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { decodeGoogleCredential, GoogleProfile, googleClientId } from './google';

/**
 * Renders Google's sign-in button on the web. Renders nothing on other platforms
 * or when EXPO_PUBLIC_GOOGLE_CLIENT_ID is not set.
 */
export function GoogleSignInButton({
  containerId,
  onProfile,
  onError,
}: {
  containerId: string;
  onProfile: (profile: GoogleProfile, credential: string) => void;
  onError: (message: string) => void;
}) {
  const clientId = googleClientId();

  useEffect(() => {
    if (Platform.OS !== 'web' || !clientId) return;
    let cancelled = false;
    let attempts = 0;

    const render = () => {
      if (cancelled) return;
      const google = (window as any).google;
      const el = document.getElementById(containerId);
      if (!google?.accounts?.id || !el) {
        // Google's script loads asynchronously; retry for a few seconds.
        if (++attempts < 30) setTimeout(render, 300);
        return;
      }
      google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: 'popup',
        callback: (resp: { credential: string }) => {
          try {
            onProfile(decodeGoogleCredential(resp.credential, clientId), resp.credential);
          } catch (err: any) {
            onError(err.message || 'Google sign-in failed.');
          }
        },
      });
      google.accounts.id.renderButton(el, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 300,
      });
    };

    render();
    return () => {
      cancelled = true;
    };
  }, [clientId, containerId]);

  if (Platform.OS !== 'web' || !clientId) return null;
  return <View nativeID={containerId} style={{ alignItems: 'center', marginBottom: 12 }} />;
}
